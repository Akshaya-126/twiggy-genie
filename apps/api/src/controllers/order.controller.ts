
import type { Request, Response } from "express";
import { z } from "zod";

import {
  previewOrder,
  placeOrder,
  listOrders,
  trackOrder,
  advanceOrderStatus,
  cancelOrder
} from "../services/order.service.js";

// --------------------------------------------------
// ORDER PREVIEW
// --------------------------------------------------

export async function createOrderPreview(
  req: Request,
  res: Response
) {
  const parsed = z.object({
    deliveryAddress: z.string().trim().min(5).max(500)
  }).safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid delivery address",
      errors: parsed.error.flatten()
    });
    return;
  }

  try {
    const result = await previewOrder(
      res.locals.userId,
      parsed.data.deliveryAddress
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Unable to preview order"
    });
  }
}

// --------------------------------------------------
// PLACE ORDER
// --------------------------------------------------

export async function createOrder(
  req: Request,
  res: Response
) {
  const parsed = z.object({
    confirmationId: z.string().min(1),
    confirmHighValue: z.boolean().optional().default(false)
  }).safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid order confirmation",
      errors: parsed.error.flatten()
    });
    return;
  }

  try {
    const result = await placeOrder(
      res.locals.userId,
      parsed.data.confirmationId,
      parsed.data.confirmHighValue
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Unable to place order"
    });
  }
}

// --------------------------------------------------
// TRACK ORDER
// --------------------------------------------------

export async function getOrder(
  req: Request,
  res: Response
) {
  try {
    const order = await trackOrder(
      res.locals.userId,
      String(req.params.orderId)
    );

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found"
      });
      return;
    }

    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Unable to track order"
    });
  }
}

export async function getOrders(
  _req: Request,
  res: Response
) {
  try {
    const orders = await listOrders(
      res.locals.userId
    );

    res.json({
      success: true,
      data: orders
    });
  } catch {
    res.status(500).json({
      success: false,
      message: "Unable to retrieve orders"
    });
  }
}

// --------------------------------------------------
// ADVANCE ORDER STATUS
// --------------------------------------------------

export async function advanceOrder(
  req: Request,
  res: Response
) {
  try {
    const result = await advanceOrderStatus(
      res.locals.userId,
      String(req.params.orderId)
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Unable to update order status"
    });
  }
}

// --------------------------------------------------
// CANCEL ORDER
// --------------------------------------------------

export async function cancelUserOrder(
  req: Request,
  res: Response
) {
  try {
    const result = await cancelOrder(
      res.locals.userId,
      String(req.params.orderId)
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Unable to cancel order"
    });
  }
}
