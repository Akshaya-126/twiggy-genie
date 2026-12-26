
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "database";
import { isDishAllowed } from "./restaurant.service.js";

const DELIVERY_FEE = 30;
const CONFIRMATION_MINUTES = 10;
const HIGH_VALUE_LIMIT = 2000;

// --------------------------------------------------
// HASH HELPERS
// --------------------------------------------------

function hashValue(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// --------------------------------------------------
// CART HELPER
// --------------------------------------------------

async function getCartForUser(userId: string) {
  return prisma.cart.findFirst({
    where: {
      userId,
      status: "ACTIVE"
    },
    include: {
      items: {
        include: {
          dish: {
            include: {
              restaurant: true
            }
          }
        },
        orderBy: {
          dishId: "asc"
        }
      }
    }
  });
}

type CartWithItems = NonNullable<
  Awaited<ReturnType<typeof getCartForUser>>
>;

// --------------------------------------------------
// CART HASH
// --------------------------------------------------

function calculateCartHash(
  cart: CartWithItems,
  deliveryAddress: string
): string {
  return hashValue({
    userId: cart.userId,
    cartId: cart.id,
    deliveryAddress,
    items: cart.items.map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      price: Number(item.dish.price),
      restaurantId: item.dish.restaurantId
    }))
  });
}

// --------------------------------------------------
// ORDER PREVIEW
// --------------------------------------------------

export async function previewOrder(
  userId: string,
  deliveryAddress: string
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true }
  });

  if (!user?.profile) {
    throw new Error("User profile not found");
  }

  const cart = await getCartForUser(userId);

  if (!cart || cart.items.length === 0) {
    throw new Error("Your cart is empty");
  }

  const restaurantId = cart.items[0].dish.restaurantId;

  if (
    cart.items.some(
      (item) => item.dish.restaurantId !== restaurantId
    )
  ) {
    throw new Error("All cart items must belong to one restaurant");
  }

  for (const item of cart.items) {
    if (!item.dish.restaurant.isOpen) {
      throw new Error("The restaurant is currently closed");
    }

    if (!isDishAllowed(item.dish, user.profile)) {
      throw new Error(
        `Dish ${item.dish.name} violates your dietary or allergen restrictions`
      );
    }
  }

  const subtotal = cart.items.reduce(
    (sum, item) =>
      sum + Number(item.dish.price) * item.quantity,
    0
  );

  const total = subtotal + DELIVERY_FEE;

  const cartHash = calculateCartHash(
    cart,
    deliveryAddress
  );

  const confirmationId = randomBytes(32).toString("hex");
  const confirmationHash = hashToken(confirmationId);

  const expiresAt = new Date(
    Date.now() + CONFIRMATION_MINUTES * 60 * 1000
  );

  await prisma.orderConfirmation.create({
    data: {
      confirmationHash,
      userId,
      cartId: cart.id,
      cartHash,
      deliveryAddress,
      expiresAt
    }
  });

  return {
    confirmationId,
    expiresAt,
    restaurant: cart.items[0].dish.restaurant.name,
    deliveryAddress,
    deliveryCity: user.profile.city,

    items: cart.items.map((item) => ({
      dishId: item.dishId,
      name: item.dish.name,
      quantity: item.quantity,
      unitPrice: Number(item.dish.price),
      itemTotal:
        Number(item.dish.price) * item.quantity
    })),

    subtotal: Number(subtotal.toFixed(2)),
    deliveryFee: DELIVERY_FEE,
    total: Number(total.toFixed(2)),

    budget: Number(user.profile.defaultBudget ?? 0),
    overBudget:
      total > Number(user.profile.defaultBudget ?? 0),

    requiresHighValueConfirmation:
      total > HIGH_VALUE_LIMIT,

    confirmationRequired: true
  };
}

// --------------------------------------------------
// PLACE ORDER
// --------------------------------------------------

export async function placeOrder(
  userId: string,
  confirmationId: string,
  confirmHighValue: boolean
) {
  const confirmationHash = hashToken(confirmationId);

  return prisma.$transaction(async (tx) => {
    const confirmation =
      await tx.orderConfirmation.findUnique({
        where: { confirmationHash },

        include: {
          cart: {
            include: {
              items: {
                include: {
                  dish: {
                    include: {
                      restaurant: true
                    }
                  }
                },
                orderBy: {
                  dishId: "asc"
                }
              }
            }
          },

          user: {
            include: {
              profile: true
            }
          }
        }
      });

    if (!confirmation || confirmation.userId !== userId) {
      throw new Error("Invalid confirmation ID");
    }

    if (confirmation.consumedAt) {
      throw new Error(
        "This confirmation ID has already been used"
      );
    }

    if (confirmation.expiresAt <= new Date()) {
      throw new Error(
        "Confirmation ID has expired. Preview your order again"
      );
    }

    if (
      confirmation.cart.status !== "ACTIVE" ||
      confirmation.cart.items.length === 0
    ) {
      throw new Error("Your cart is no longer available");
    }

    const profile = confirmation.user.profile;

    if (!profile) {
      throw new Error("User profile not found");
    }

    const restaurantId =
      confirmation.cart.items[0].dish.restaurantId;

    if (
      confirmation.cart.items.some(
        (item) => item.dish.restaurantId !== restaurantId
      )
    ) {
      throw new Error(
        "Your cart contains multiple restaurants"
      );
    }

    for (const item of confirmation.cart.items) {
      if (!item.dish.restaurant.isOpen) {
        throw new Error("The restaurant is currently closed");
      }

      if (!isDishAllowed(item.dish, profile)) {
        throw new Error(
          `Dish ${item.dish.name} violates your dietary or allergen restrictions`
        );
      }
    }

    // Verify that the cart has not changed since preview.
    const currentCartHash = calculateCartHash(
      confirmation.cart,
      confirmation.deliveryAddress
    );

    if (currentCartHash !== confirmation.cartHash) {
      throw new Error(
        "Your cart or delivery details have changed. Preview your order again"
      );
    }

    const subtotal = confirmation.cart.items.reduce(
      (sum, item) =>
        sum + Number(item.dish.price) * item.quantity,
      0
    );

    const total = subtotal + DELIVERY_FEE;

    // Additional confirmation for orders above ₹2,000.
    if (
      total > HIGH_VALUE_LIMIT &&
      !confirmHighValue
    ) {
      throw new Error(
        "Order exceeds ₹2,000. Additional confirmation is required"
      );
    }

    // Consume confirmation only once.
    const consumed = await tx.orderConfirmation.updateMany({
      where: {
        id: confirmation.id,
        consumedAt: null,
        expiresAt: {
          gt: new Date()
        }
      },
      data: {
        consumedAt: new Date()
      }
    });

    if (consumed.count !== 1) {
      throw new Error(
        "Confirmation is expired or already used"
      );
    }

    // Create the order.
    const order = await tx.order.create({
      data: {
        userId,
        status: "PLACED",

        subtotal,
        deliveryFee: DELIVERY_FEE,
        total,

        deliveryAddress: confirmation.deliveryAddress,
        deliveryCity: profile.city,

        items: {
          create: confirmation.cart.items.map((item) => ({
            dishId: item.dishId,
            dishName: item.dish.name,
            quantity: item.quantity,
            unitPrice: item.dish.price
          }))
        },

        events: {
          create: {
            status: "PLACED",
            description: "Order placed successfully"
          }
        }
      },

      include: {
        items: true,
        events: true
      }
    });

    // Close the checked-out cart.
    await tx.cart.update({
      where: {
        id: confirmation.cart.id
      },
      data: {
        status: "CHECKED_OUT"
      }
    });

    return {
      success: true,
      message: "Order placed successfully",
      order
    };
  });
}

// --------------------------------------------------
// TRACK ORDER
// --------------------------------------------------

export async function trackOrder(
  userId: string,
  orderId: string
) {
  return prisma.order.findFirst({
    where: {
      id: orderId,
      userId
    },

    include: {
      items: true,

      events: {
        orderBy: {
          createdAt: "asc"
        }
      }
    }
  });
}

export async function listOrders(userId: string) {
  return prisma.order.findMany({
    where: {
      userId
    },
    include: {
      items: true,
      events: {
        orderBy: {
          createdAt: "asc"
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

// --------------------------------------------------
// ORDER STATUS SIMULATOR
// --------------------------------------------------

const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED"
] as const;

export async function advanceOrderStatus(
  userId: string,
  orderId: string
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        userId
      }
    });

    if (!order) {
      throw new Error("Order not found");
    }

    const currentIndex = ORDER_STATUSES.indexOf(
      order.status as (typeof ORDER_STATUSES)[number]
    );

    if (
      currentIndex === -1 ||
      currentIndex >= ORDER_STATUSES.length - 1
    ) {
      throw new Error(
        "Order cannot be advanced further"
      );
    }

    const nextStatus =
      ORDER_STATUSES[currentIndex + 1];

    await tx.order.update({
      where: {
        id: order.id
      },
      data: {
        status: nextStatus
      }
    });

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        status: nextStatus,
        description: `Order status updated to ${nextStatus}`
      }
    });

    return {
      orderId: order.id,
      status: nextStatus
    };
  });
}

// --------------------------------------------------
// CANCEL ORDER
// --------------------------------------------------

export async function cancelOrder(
  userId: string,
  orderId: string
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        userId
      }
    });

    if (!order) {
      throw new Error("Order not found");
    }

    if (
      !["PLACED", "ACCEPTED"].includes(order.status)
    ) {
      throw new Error(
        "This order can no longer be cancelled"
      );
    }

    await tx.order.update({
      where: {
        id: order.id
      },
      data: {
        status: "CANCELLED"
      }
    });

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        status: "CANCELLED",
        description: "Order cancelled by user"
      }
    });

    return {
      orderId: order.id,
      status: "CANCELLED"
    };
  });
}
