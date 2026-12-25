import type { Request, Response } from "express";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "database";

const dietMap = {
  veg: "VEG",
  nonveg: "NON_VEG",
  jain: "JAIN",
  eggetarian: "EGGETARIAN"
} as const;

const profileSchema = z.object({
  diet: z.enum(["veg", "nonveg", "jain", "eggetarian"]),
  allergens: z.array(z.string()).default([]),
  city: z.string().min(1),
  budget: z.number().positive().default(500),
  address: z.string().optional()
});

const signupSchema = profileSchema.extend({
  email: z.string().email(),
  password: z.string().min(8)
});

async function createApiToken(userId: string) {
  const token = randomBytes(32).toString("hex");

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  await prisma.apiToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }
  });

  return token;
}

export async function signup(req: Request, res: Response) {
  try {
    const parsed = signupSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        errors: parsed.error.flatten()
      });
      return;
    }

    const data = parsed.data;

    const existingUser = await prisma.user.findUnique({
      where: { email: data.email }
    });

    if (existingUser) {
      res.status(409).json({
        success: false,
        message: "Email already registered"
      });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        profile: {
          create: {
            diet: dietMap[data.diet],
            allergens: data.allergens,
            city: data.city,
            defaultBudget: data.budget,
            address: data.address
          }
        }
      },
      include: {
        profile: true
      }
    });

    const token = await createApiToken(user.id);

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      token,
      user: {
        id: user.id,
        email: user.email,
        profile: user.profile
      }
    });
  } catch (error) {
    console.error("Signup error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to create account"
    });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1)
    });

    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        errors: parsed.error.flatten()
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      include: {
        profile: true
      }
    });

    if (
      !user ||
      !user.passwordHash ||
      !(await bcrypt.compare(parsed.data.password, user.passwordHash))
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
      return;
    }

    const token = await createApiToken(user.id);

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        email: user.email,
        profile: user.profile
      }
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to login"
    });
  }
}

export async function createEvaluationToken(
  req: Request,
  res: Response
) {
  try {
    const parsed = profileSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        errors: parsed.error.flatten()
      });
      return;
    }

    const data = parsed.data;

    const user = await prisma.user.create({
      data: {
        profile: {
          create: {
            diet: dietMap[data.diet],
            allergens: data.allergens,
            city: data.city,
            defaultBudget: data.budget,
            address: data.address
          }
        }
      }
    });

    const token = await createApiToken(user.id);

    res.status(201).json({
      token
    });
  } catch (error) {
    console.error("Evaluation token error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to generate evaluation token"
    });
  }
}