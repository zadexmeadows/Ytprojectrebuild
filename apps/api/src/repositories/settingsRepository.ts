import { prisma } from "@ytproject/db";

export const settingsRepository = {
  get: async <T>(key: string, fallback: T): Promise<T> => {
    const row = await prisma.systemSetting.findUnique({ where: { key } });
    return row ? ((row.value as unknown) as T) : fallback;
  },

  set: async <T>(key: string, value: T) => {
    const row = await prisma.systemSetting.upsert({
      where: { key },
      update: { value: value as never },
      create: { key, value: value as never }
    });
    return (row.value as unknown) as T;
  },

  all: () => prisma.systemSetting.findMany({ orderBy: { key: "asc" } })
};
