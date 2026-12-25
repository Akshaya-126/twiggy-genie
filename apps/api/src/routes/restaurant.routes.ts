import { Router } from "express";
import {
  getRestaurants,
  getRestaurantMenu
} from "../controllers/restaurant.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", requireAuth, getRestaurants);
router.get("/:id/menu", requireAuth, getRestaurantMenu);

export default router;