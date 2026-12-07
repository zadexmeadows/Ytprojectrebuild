import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
  const name = process.env.SEED_ADMIN_NAME ?? "Owner";
  const password =
    process.env.SEED_ADMIN_PASSWORD ?? "ChangeThisPasswordBeforeUse123!";

  if (password.length < 12) {
    throw new Error("SEED_ADMIN_PASSWORD must be at least 12 characters.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.adminUser.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      isActive: true
    },
    create: {
      email,
      name,
      passwordHash,
      isActive: true
    }
  });

  await prisma.systemSetting.upsert({
    where: { key: "capture" },
    update: {},
    create: {
      key: "capture",
      value: {
        capturePollIntervalMs: Number(process.env.CAPTURE_POLL_INTERVAL_MS ?? 1500),
        captureIdleTimeoutMs: Number(process.env.CAPTURE_IDLE_TIMEOUT_MS ?? 120000),
        maxConcurrentStreams: Number(process.env.MAX_CONCURRENT_STREAMS ?? 4),
        defaultTimezone: process.env.DEFAULT_TIMEZONE ?? "Asia/Karachi"
      }
    }
  });

  await prisma.systemSetting.upsert({
    where: { key: "retention" },
    update: {},
    create: {
      key: "retention",
      value: {
        enabled: false,
        retainMessagesDays: 365,
        retainExportsDays: 90
      }
    }
  });

  await prisma.systemSetting.upsert({
    where: { key: "compliance" },
    update: {},
    create: {
      key: "compliance",
      value: {
        publicDataOnly: true,
        bypassRestrictions: false,
        note: "Capture public YouTube live chat only. Do not bypass login, captchas, private content, paywalls or deleted content."
      }
    }
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: admin.id,
      action: "system.seed",
      entityType: "AdminUser",
      entityId: admin.id,
      metadata: {
        email: admin.email
      }
    }
  });

  console.log(`Seeded single admin: ${email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
