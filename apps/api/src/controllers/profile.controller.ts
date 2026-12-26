import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "database";

const profileUpdateSchema = z.object({
  diet: z.enum(["VEG", "NON_VEG", "JAIN", "EGGETARIAN"]),
  allergens: z.array(z.string().trim().min(1)).default([]),
  city: z.string().trim().min(1),
  budget: z.number().positive(),
  address: z.string().trim().max(500).optional()
});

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
  } catch {
    res.status(500).json({
      success: false,
      message: "Unable to fetch profile"
    });
  }
}

export async function updateProfile(
  req: Request,
  res: Response
) {
  const parsed = profileUpdateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid profile preferences",
      errors: parsed.error.flatten()
    });
    return;
  }

  try {
    const profile = await prisma.userProfile.update({
      where: {
        userId: res.locals.userId
      },
      data: {
        diet: parsed.data.diet,
        allergens: parsed.data.allergens,
        city: parsed.data.city,
        defaultBudget: parsed.data.budget,
        address: parsed.data.address
      }
    });

    res.json({
      success: true,
      data: profile
    });
  } catch {
    res.status(400).json({
      success: false,
      message: "Unable to update profile"
    });
  }
}
