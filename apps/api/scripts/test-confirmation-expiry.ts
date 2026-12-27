import assert from "node:assert/strict";
import dotenv from "dotenv";
import { createHash } from "node:crypto";
import { prisma } from "database";

import {
  cancelOrder,
  placeOrder,
  previewOrder
} from "../src/services/order.service.js";
import { isDishAllowed } from "../src/services/restaurant.service.js";

dotenv.config({
  path: "../../packages/database/.env"
});

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function main() {
  const user = await prisma.user.create({
    data: {
      profile: {
        create: {
          diet: "VEG",
          allergens: [],
          city: "Chennai",
          defaultBudget: 500,
          address: "Expiry Test Address 10"
        }
      }
    },
    include: { profile: true }
  });

  try {
    assert.ok(user.profile, "Test user profile must exist");

    const restaurants = await prisma.restaurant.findMany({
      where: { city: "Chennai", isOpen: true },
      include: { dishes: true }
    });

    const compatibleDish = restaurants
      .flatMap((restaurant) => restaurant.dishes)
      .find((dish) => isDishAllowed(dish, user.profile!));

    assert.ok(compatibleDish, "Expected at least one compatible Chennai veg dish");

    const cart = await prisma.cart.create({
      data: {
        userId: user.id,
        status: "ACTIVE",
        items: {
          create: {
            dishId: compatibleDish.id,
            quantity: 1
          }
        }
      }
    });

    // 1. Generate preview 1 and expire only this test row in PostgreSQL.
    const expiredPreview = await previewOrder(
      user.id,
      "Expiry Test Address 10"
    );

    const expiredUpdate = await prisma.orderConfirmation.updateMany({
      where: {
        confirmationHash: hashToken(expiredPreview.confirmationId),
        userId: user.id
      },
      data: {
        expiresAt: new Date(Date.now() - 60_000)
      }
    });
    assert.equal(expiredUpdate.count, 1, "Expected to backdate test confirmation");

    // 2. Expired confirmation ID must be rejected and cannot place an order.
    await assert.rejects(
      () => placeOrder(user.id, expiredPreview.confirmationId, false),
      /expired/i,
      "Expired confirmation ID must be rejected"
    );

    // 3. No order created and cart must remain unchanged.
    const ordersAfterExpiry = await prisma.order.count({
      where: { userId: user.id }
    });
    assert.equal(ordersAfterExpiry, 0, "Expired confirmation must not create an order");

    const cartAfterExpiry = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: { items: true }
    });
    assert.equal(cartAfterExpiry?.status, "ACTIVE", "Cart must remain ACTIVE");
    assert.equal(cartAfterExpiry?.items.length, 1, "Cart item count must be unchanged");
    assert.equal(cartAfterExpiry?.items[0].dishId, compatibleDish.id);
    assert.equal(cartAfterExpiry?.items[0].quantity, 1);

    // 4. User can generate a fresh preview and place the order before expiry.
    const freshPreview = await previewOrder(
      user.id,
      "Expiry Test Address 10"
    );
    assert.ok(freshPreview.expiresAt > new Date(), "Fresh confirmation must not be expired");

    const placed = await placeOrder(
      user.id,
      freshPreview.confirmationId,
      freshPreview.requiresHighValueConfirmation
    );
    assert.equal(placed.success, true);
    assert.equal(placed.order.status, "PLACED");

    // 5. Previously consumed confirmation ID remains unusable.
    await assert.rejects(
      () =>
        placeOrder(
          user.id,
          freshPreview.confirmationId,
          freshPreview.requiresHighValueConfirmation
        ),
      /already been used/i,
      "Consumed confirmation ID must remain unusable"
    );

    // Cleanly cancel the placed test order.
    const cancelled = await cancelOrder(user.id, placed.order.id);
    assert.equal(cancelled.status, "CANCELLED");

    console.log("PASS | Order confirmation expiry runtime verification passed (6/6 assertions).");
  } finally {
    // Clean up only the ephemeral test user and its dependent rows.
    await prisma.orderEvent.deleteMany({
      where: { order: { userId: user.id } }
    });
    await prisma.orderItem.deleteMany({
      where: { order: { userId: user.id } }
    });
    await prisma.order.deleteMany({
      where: { userId: user.id }
    });
    await prisma.orderConfirmation.deleteMany({
      where: { userId: user.id }
    });
    await prisma.cartItem.deleteMany({
      where: { cart: { userId: user.id } }
    });
    await prisma.cart.deleteMany({
      where: { userId: user.id }
    });
    await prisma.apiToken.deleteMany({
      where: { userId: user.id }
    });
    await prisma.userProfile.deleteMany({
      where: { userId: user.id }
    });
    await prisma.user.deleteMany({
      where: { id: user.id }
    });
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("FAIL | Order confirmation expiry test:", error);
  process.exit(1);
});
