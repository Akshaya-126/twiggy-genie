import { Router } from "express";
import {
  createEvaluationToken
} from "../controllers/auth.controller.js";

const router = Router();

router.post("/token", createEvaluationToken);

export default router;