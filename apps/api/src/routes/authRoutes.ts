import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  changePasswordSchema,
  loginSchema,
  updateProfileSchema
} from "@ytproject/shared";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import {
  csrfProtection,
  issueCsrfToken
} from "../middleware/csrf.js";
import { validate } from "../middleware/validate.js";
import { authService } from "../services/authService.js";
import { auditService } from "../services/auditService.js";
import { env, isProduction } from "../env.js";

export const authRoutes = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: {
      code: "too_many_requests",
      message: "Too many login attempts. Try again in 15 minutes."
    }
  }
});

authRoutes.get("/csrf", (req, res) => {
  const token = issueCsrfToken(req, res);
  res.json({ csrfToken: token });
});

authRoutes.post(
  "/login",
  loginLimiter,
  csrfProtection,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await authService.verifyCredentials(
      req.body.email,
      req.body.password
    );

    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    req.session.userId = user.id;
    const csrfToken = issueCsrfToken(req, res);

    req.currentUser = {
      id: user.id,
      email: user.email,
      name: user.name
    };

    await auditService.record(req, "auth.login", {
      type: "AdminUser",
      id: user.id
    });

    res.json({
      user,
      csrfToken
    });
  })
);

authRoutes.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({
      user: req.currentUser
    });
  })
);

authRoutes.patch(
  "/profile",
  requireAuth,
  csrfProtection,
  validate(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const user = await authService.updateProfile(
      req.currentUser!.id,
      req.body
    );

    req.currentUser = user;

    await auditService.record(req, "auth.profile.update", {
      type: "AdminUser",
      id: user.id
    });

    res.json({ user });
  })
);

authRoutes.post(
  "/change-password",
  requireAuth,
  csrfProtection,
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    await authService.changePassword(
      req.currentUser!.id,
      req.body.currentPassword,
      req.body.newPassword
    );

    await auditService.record(req, "auth.password.change", {
      type: "AdminUser",
      id: req.currentUser!.id
    });

    res.status(204).end();
  })
);

authRoutes.post(
  "/logout",
  requireAuth,
  csrfProtection,
  asyncHandler(async (req, res) => {
    await auditService.record(req, "auth.logout", {
      type: "AdminUser",
      id: req.currentUser!.id
    });

    await new Promise<void>((resolve, reject) => {
      req.session.destroy((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    res.clearCookie(env.COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction
    });

    res.clearCookie(env.CSRF_COOKIE_NAME, {
      httpOnly: false,
      sameSite: "lax",
      secure: isProduction
    });

    res.status(204).end();
  })
);
