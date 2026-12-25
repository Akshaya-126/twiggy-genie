import type { Request, Response, NextFunction } from "express";
import { createHash } from "node:crypto";
import { prisma } from "database";

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Authentication token required"
      });
      return;
    }

    const token = authorization.slice(7);

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const apiToken = await prisma.apiToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            profile: true
          }
        }
      }
    });

    if (
      !apiToken ||
      apiToken.revokedAt ||
      (apiToken.expiresAt && apiToken.expiresAt <= new Date())
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired token"
      });
      return;
    }

    res.locals.user = apiToken.user;
    res.locals.userId = apiToken.userId;

    next();
  } catch (error) {
    console.error("Authentication error:", error);

    res.status(500).json({
      success: false,
      message: "Authentication failed"
    });
  }
}