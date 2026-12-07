import { prisma } from "@ytproject/db";

export const adminRepository = {
  findByEmail: (email: string) =>
    prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } }),

  findById: (id: string) => prisma.adminUser.findUnique({ where: { id } }),

  markLogin: (id: string) =>
    prisma.adminUser.update({
      where: { id },
      data: { lastLoginAt: new Date() }
    }),

  updateProfile: (id: string, data: { name: string; email: string }) =>
    prisma.adminUser.update({
      where: { id },
      data: { name: data.name, email: data.email.toLowerCase() }
    }),

  updatePassword: (id: string, passwordHash: string) =>
    prisma.adminUser.update({
      where: { id },
      data: { passwordHash, passwordChangedAt: new Date() }
    })
};
