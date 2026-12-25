import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "database";
import { isDishAllowed } from "../services/restaurant.service.js";

async function getActiveCart(userId: string) {
  let cart = await prisma.cart.findFirst({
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
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
      include: {
        items: {
          include: {
            dish: {
              include: {
                restaurant: true
              }
            }
          }
        }
      }
    });
  }

  return cart;
}

function formatCart(
  cart: {
    id: string;
    items: {
      dishId: string;
      quantity: number;
      dish: {
        name: string;
        price: unknown;
        restaurant: { name: string };
      };
    }[];
  },
  budget: number
) {
  const items = cart.items.map((item) => ({
    dishId: item.dishId,
    name: item.dish.name,
    restaurant: item.dish.restaurant.name,
    quantity: item.quantity,
    unitPrice: Number(item.dish.price),
    itemTotal: Number(item.dish.price) * item.quantity
  }));

  const subtotal = items.reduce(
    (total, item) => total + item.itemTotal,
    0
  );

  return {
    cartId: cart.id,
    items,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    subtotal: Number(subtotal.toFixed(2)),
    budget,
    overBudget: subtotal > budget
  };
}

export async function viewCart(
  _req: Request,
  res: Response
) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: res.locals.userId },
      include: { profile: true }
    });

    if (!user?.profile) {
      res.status(404).json({
        success: false,
        message: "User profile not found"
      });
      return;
    }

    const cart = await getActiveCart(user.id);

    res.json({
      success: true,
      data: formatCart(
        cart,
        Number(user.profile.defaultBudget ?? 0)
      )
    });
  } catch (error) {
    console.error("View cart error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve cart"
    });
  }
}

export async function addToCart(
  req: Request,
  res: Response
) {
  try {
    const parsed = z.object({
      dishId: z.string().min(1),
      quantity: z.number().int().min(1).max(20).default(1)
    }).safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        errors: parsed.error.flatten()
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: res.locals.userId },
      include: { profile: true }
    });

    if (!user?.profile) {
      res.status(400).json({
        success: false,
        message: "User profile not found"
      });
      return;
    }

    const dish = await prisma.dish.findUnique({
      where: { id: parsed.data.dishId },
      include: { restaurant: true }
    });

    if (!dish) {
      res.status(404).json({
        success: false,
        message: "Dish not found"
      });
      return;
    }

    if (!dish.restaurant.isOpen) {
      res.status(400).json({
        success: false,
        message: "Restaurant is currently closed"
      });
      return;
    }

    if (!isDishAllowed(dish, user.profile)) {
      res.status(400).json({
        success: false,
        message:
          "This dish does not satisfy your dietary or allergen restrictions"
      });
      return;
    }

    const cart = await getActiveCart(user.id);

    const existingRestaurantId =
      cart.items[0]?.dish.restaurantId;

    if (
      existingRestaurantId &&
      existingRestaurantId !== dish.restaurantId
    ) {
      res.status(400).json({
        success: false,
        message:
          "Your cart already contains dishes from another restaurant. Clear your cart before choosing a different restaurant."
      });
      return;
    }

    const existingItem = cart.items.find(
      (item) => item.dishId === dish.id
    );

    const newQuantity =
      (existingItem?.quantity ?? 0) + parsed.data.quantity;

    if (newQuantity > 20) {
      res.status(400).json({
        success: false,
        message: "Maximum quantity for a dish is 20"
      });
      return;
    }

    await prisma.cartItem.upsert({
      where: {
        cartId_dishId: {
          cartId: cart.id,
          dishId: dish.id
        }
      },
      create: {
        cartId: cart.id,
        dishId: dish.id,
        quantity: parsed.data.quantity
      },
      update: {
        quantity: newQuantity
      }
    });

    const updatedCart = await getActiveCart(user.id);

    const subtotal = updatedCart.items.reduce(
      (total, item) =>
        total + Number(item.dish.price) * item.quantity,
      0
    );

    res.json({
      success: true,
      message: "Dish added to cart",
      data: {
        cartId: updatedCart.id,
        itemCount: updatedCart.items.reduce(
          (total, item) => total + item.quantity,
          0
        ),
        subtotal: Number(subtotal.toFixed(2)),
        budget: Number(user.profile.defaultBudget ?? 0),
        overBudget:
          subtotal > Number(user.profile.defaultBudget ?? 0)
      }
    });
  } catch (error) {
    console.error("Add to cart error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to add dish to cart"
    });
  }
}

export async function updateCartItem(
  req: Request,
  res: Response
) {
  try {
    const parsed = z.object({
      quantity: z.number().int().min(1).max(20)
    }).safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        errors: parsed.error.flatten()
      });
      return;
    }

    const dishId = String(req.params.dishId);

    const cart = await prisma.cart.findFirst({
      where: {
        userId: res.locals.userId,
        status: "ACTIVE"
      }
    });

    if (!cart) {
      res.status(404).json({
        success: false,
        message: "Active cart not found"
      });
      return;
    }

    const result = await prisma.cartItem.updateMany({
      where: {
        cartId: cart.id,
        dishId
      },
      data: {
        quantity: parsed.data.quantity
      }
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        message: "Dish not found in cart"
      });
      return;
    }

    res.json({
      success: true,
      message: "Cart quantity updated"
    });
  } catch (error) {
    console.error("Update cart error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update cart"
    });
  }
}

export async function removeCartItem(
  req: Request,
  res: Response
) {
  try {
    const dishId = String(req.params.dishId);

    const cart = await prisma.cart.findFirst({
      where: {
        userId: res.locals.userId,
        status: "ACTIVE"
      }
    });

    if (!cart) {
      res.status(404).json({
        success: false,
        message: "Active cart not found"
      });
      return;
    }

    const result = await prisma.cartItem.deleteMany({
      where: {
        cartId: cart.id,
        dishId
      }
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        message: "Dish not found in cart"
      });
      return;
    }

    res.json({
      success: true,
      message: "Dish removed from cart"
    });
  } catch (error) {
    console.error("Remove cart item error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to remove dish"
    });
  }
}