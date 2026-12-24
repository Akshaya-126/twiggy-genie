
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    message: "Welcome to Twiggy Commerce API!",
    status: "running",
  });
});

app.get("/health", (_req, res) => {
  res.json({
    status: "healthy",
    service: "twiggy-commerce-api",
  });
});

app.listen(PORT, () => {
  console.log(`Twiggy API running at http://localhost:${PORT}`);
});
