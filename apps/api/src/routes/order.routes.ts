
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  createOrderPreview,
  createOrder,
  getOrders,
  getOrder,
  advanceOrder,
  cancelUserOrder
} from "../controllers/order.controller.js";

import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth);

router.post("/preview", createOrderPreview);
router.get("/", getOrders);
router.post(
  "/place",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many order requests. Please try again later."
    }
  }),
  createOrder
);

router.get("/:orderId", getOrder);
router.post("/:orderId/advance", advanceOrder);
router.post(
  "/:orderId/cancel",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many cancellation requests. Please try again later."
    }
  }),
  cancelUserOrder
);

export default router;