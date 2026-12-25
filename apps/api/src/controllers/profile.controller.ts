import type { Request, Response } from "express";
import { prisma } from "database";

export async function getProfile(
  _req: Request,
  res: Response
) {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: res.locals.userId
      },
      include: {
        profile: true
      }
    });

    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found"
      });
      return;
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        profile: user.profile
      }
    });
  } catch (error) {
    console.error("Profile error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch profile"
    });
  }
}