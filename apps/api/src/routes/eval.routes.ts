import { Router } from "express";
import {
  createEvaluationToken
} from "../controllers/auth.controller.js";
import { requireEvalAccess } from "../middleware/eval.middleware.js";

const router = Router();

router.post("/token", requireEvalAccess, createEvaluationToken);

export default router;