import { prisma, Prisma } from "@ytproject/db";

export const notificationRepository = {
  listDevices: () =>
    prisma.pushDevice.findMany({ orderBy: { createdAt: "desc" } }),

  upsertDevice: (data: {
    endpoint: string;
    label?: string | null;
    token?: string | null;
    userAgent?: string | null;
  }) =>
    prisma.pushDevice.upsert({
      where: { endpoint: data.endpoint },
      update: {
        label: data.label ?? null,
        token: data.token ?? null,
        userAgent: data.userAgent ?? null,
        isActive: true
      },
      create: {
        endpoint: data.endpoint,
        label: data.label ?? null,
        token: data.token ?? null,
        userAgent: data.userAgent ?? null
      }
    }),

  removeDevice: (id: string) => prisma.pushDevice.delete({ where: { id } }),

  createEvent: (data: Prisma.NotificationEventUncheckedCreateInput) =>
    prisma.notificationEvent.create({ data }),

  listEvents: async (skip: number, take: number) => {
    const [items, total] = await Promise.all([
      prisma.notificationEvent.findMany({
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: { device: { select: { id: true, label: true } } }
      }),
      prisma.notificationEvent.count()
    ]);
    return { items, total };
  }
};
