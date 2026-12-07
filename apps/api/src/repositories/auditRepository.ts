import { prisma, Prisma } from "@ytproject/db";

export type AuditFilters = {
  action?: string;
  entityType?: string;
  entityId?: string;
  from?: Date;
  to?: Date;
};

export const auditRepository = {
  create: (data: Prisma.AuditLogUncheckedCreateInput) =>
    prisma.auditLog.create({ data }),

  list: async (filters: AuditFilters, skip: number, take: number) => {
    const where: Prisma.AuditLogWhereInput = {};

    if (filters.action) where.action = { contains: filters.action, mode: "insensitive" };
    if (filters.entityType) where.entityType = filters.entityType;
    if (filters.entityId) where.entityId = filters.entityId;

    if (filters.from || filters.to) {
      where.createdAt = {};
      if (filters.from) where.createdAt.gte = filters.from;
      if (filters.to) where.createdAt.lte = filters.to;
    }

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: { actor: { select: { id: true, name: true, email: true } } }
      }),
      prisma.auditLog.count({ where })
    ]);

    return { items, total };
  }
};
