import authRoutes from "./routes/auth.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import evalRoutes from "./routes/eval.routes.js";
import express from "express";
import cartRoutes from "./routes/cart.routes.js";
import cors from "cors";
import dotenv from "dotenv";
import { prisma } from "database";
import restaurantRoutes from "./routes/restaurant.routes.js";

dotenv.config({
  path: "../../packages/database/.env"
});

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/eval", evalRoutes);
app.use("/api/cart", cartRoutes);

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

app.use("/api/restaurants", restaurantRoutes);

app.listen(PORT, () => {
  console.log(`Twiggy API running at http://localhost:${PORT}`);
});
