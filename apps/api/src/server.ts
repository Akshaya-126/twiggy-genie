
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import type {
  NextFunction,
  Request,
  Response
} from "express";

import { prisma } from "database";

import authRoutes from "./routes/auth.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import evalRoutes from "./routes/eval.routes.js";
import cartRoutes from "./routes/cart.routes.js";
import restaurantRoutes from "./routes/restaurant.routes.js";
import orderRoutes from "./routes/order.routes.js";

dotenv.config({
  path: "../../packages/database/.env"
});

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json({ limit: "32kb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later."
  }
});

// Keep evaluation token rate limiting isolated from user login/signup
// so automated safety tests asserting HTTP 429 do not lock out auth routes.
const evalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later."
  }
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/eval", evalLimiter, evalRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/orders", orderRoutes);

app.get("/", (_req, res) => {
  res.json({
    message: "Welcome to Twiggy Commerce API!",
    status: "running"
  });
});

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "healthy",
      database: "connected",
      service: "twiggy-commerce-api"
    });

  } catch {
    res.status(503).json({
      status: "unhealthy",
      database: "disconnected"
    });
  }
});

app.use(
  (
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    const errorType =
      typeof error === "object" &&
      error !== null &&
      "type" in error
        ? error.type
        : undefined;

    if (
      error instanceof SyntaxError ||
      errorType === "entity.too.large"
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid request"
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
);

app.listen(PORT, () => {
  console.log(`Twiggy API running at http://localhost:${PORT}`);
});