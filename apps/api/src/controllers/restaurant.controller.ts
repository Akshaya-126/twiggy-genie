import type { Request, Response } from "express";
import { z } from "zod";
import {
  searchRestaurants,
  getSafeRestaurantMenu
} from "../services/restaurant.service.js";

const searchSchema = z.object({
  city: z.string().optional(),
  cuisine: z.string().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxPrice: z.coerce.number().positive().optional(),
  maxDistance: z.coerce.number().positive().optional()
});

export async function getRestaurants(
  req: Request,
  res: Response
) {
  try {
    const parsed = searchSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        errors: parsed.error.flatten()
      });
      return;
    }

    const profile = res.locals.user?.profile;

    if (!profile) {
      res.status(400).json({
        success: false,
        message: "User profile is required"
      });
      return;
    }

    const restaurants = await searchRestaurants(
      profile,
      parsed.data
    );

    res.json({
      success: true,
      count: restaurants.length,
      data: restaurants
    });
  } catch (error) {
    console.error("Restaurant search error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to search restaurants"
    });
  }
}

export async function getRestaurantMenu(
  req: Request,
  res: Response
) {
  try {
    const restaurantId = String(req.params.id);

    const profile = res.locals.user?.profile;

    if (!profile) {
      res.status(400).json({
        success: false,
        message: "User profile is required"
      });
      return;
    }

    const restaurant = await getSafeRestaurantMenu(
      restaurantId,
      profile
    );

    if (!restaurant) {
      res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
      return;
    }

    res.json({
      success: true,
      data: restaurant
    });
  } catch (error) {
    console.error("Menu fetch error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch restaurant menu"
    });
  }
}