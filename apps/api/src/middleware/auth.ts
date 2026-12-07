import type { NextFunction, Request, Response } from "express";
import { prisma } from "@ytproject/db";
import { unauthorized, forbidden } from "../lib/errors.js";

declare global {
  namespace Express {
    interface Request {
      currentUser?: {
        id: string;
        email: string;
        name: string;
      };
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    const userId = req.session?.userId;
    if (!userId) throw unauthorized();

    const user = await prisma.adminUser.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, isActive: true }
    });

    if (!user) {
      req.session.destroy(() => undefined);
      throw unauthorized("Session no longer valid");
    }

    if (!user.isActive) throw forbidden("This account is disabled");

    req.currentUser = { id: user.id, email: user.email, name: user.name };
    next();
  } catch (error) {
    next(error);
  }
}
