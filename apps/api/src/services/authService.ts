import bcrypt from "bcryptjs";
import { adminRepository } from "../repositories/adminRepository.js";
import { unauthorized, badRequest, conflict } from "../lib/errors.js";

export const authService = {
  verifyCredentials: async (email: string, password: string) => {
    const user = await adminRepository.findByEmail(email);
    if (!user || !user.isActive) throw unauthorized("Invalid email or password");

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw unauthorized("Invalid email or password");

    await adminRepository.markLogin(user.id);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      lastLoginAt: user.lastLoginAt,
      passwordChangedAt: user.passwordChangedAt
    };
  },

  updateProfile: async (userId: string, data: { name: string; email: string }) => {
    const existing = await adminRepository.findByEmail(data.email);
    if (existing && existing.id !== userId) {
      throw conflict("That email is already in use");
    }

    const user = await adminRepository.updateProfile(userId, data);
    return { id: user.id, name: user.name, email: user.email };
  },

  changePassword: async (
    userId: string,
    currentPassword: string,
    newPassword: string
  ) => {
    const user = await adminRepository.findById(userId);
    if (!user) throw unauthorized();

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw badRequest("Current password is incorrect");

    if (currentPassword === newPassword) {
      throw badRequest("New password must be different");
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await adminRepository.updatePassword(userId, passwordHash);
  }
};
