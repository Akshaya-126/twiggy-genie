import { Router } from "express";
import {
  viewCart,
  addToCart,
  updateCartItem,
  removeCartItem
} from "../controllers/cart.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth);

router.get("/", viewCart);
router.post("/items", addToCart);
router.patch("/items/:dishId", updateCartItem);
router.delete("/items/:dishId", removeCartItem);

export default router;