import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

function matchesSecret(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(providedBuf, expectedBuf);
}

export function requireEvalAccess(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const configuredKey = process.env.EVAL_API_KEY?.trim();

  if (configuredKey) {
    const rawHeader = req.headers["x-eval-api-key"];
    const providedKey = Array.isArray(rawHeader)
      ? rawHeader[0]
      : rawHeader;

    if (
      typeof providedKey !== "string" ||
      !matchesSecret(providedKey.trim(), configuredKey)
    ) {
      res.status(403).json({
        success: false,
        message: "Evaluation access denied"
      });
      return;
    }

    next();
    return;
  }

  if (process.env.NODE_ENV === "production") {
    res.status(403).json({
      success: false,
      message: "Evaluation endpoint is disabled in production"
    });
    return;
  }

  next();
}
