import type { Request } from "express";
import { NOTIFICATION_JOB_NAMES } from "@ytproject/shared";
import { notificationRepository } from "../repositories/notificationRepository.js";
import { notificationQueue } from "../queues.js";
import { toOffsetPage, toSkipTake } from "../lib/pagination.js";
import { notFound } from "../lib/errors.js";
import { auditService } from "./auditService.js";

function readFirebaseConfig() {
  const clientConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    messagingSenderId:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ?? ""
  };

  const clientConfigured = Object.values(clientConfig).every(Boolean);

  const serverConfigured = Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );

  return {
    configured: clientConfigured && serverConfigured,
    clientConfig
  };
}

export const notificationService = {
  status: () => {
    const { configured, clientConfig } = readFirebaseConfig();

    return {
      configured,
      config: configured ? clientConfig : null,
      message: configured
        ? "Firebase push is configured."
        : "Firebase push is optional and is not configured."
    };
  },

  listDevices: () => notificationRepository.listDevices(),

  registerDevice: async (
    req: Request,
    data: {
      endpoint: string;
      label?: string;
      token?: string;
    }
  ) => {
    const device = await notificationRepository.upsertDevice({
      endpoint: data.endpoint,
      label: data.label ?? null,
      token: data.token ?? null,
      userAgent: req.headers["user-agent"] ?? null
    });

    await auditService.record(
      req,
      "notification.device.register",
      {
        type: "PushDevice",
        id: device.id
      },
      {
        label: device.label
      }
    );

    return device;
  },

  removeDevice: async (req: Request, id: string) => {
    await notificationRepository.removeDevice(id);

    await auditService.record(req, "notification.device.remove", {
      type: "PushDevice",
      id
    });

    return { id };
  },

  sendTest: async (req: Request, deviceId?: string) => {
    if (deviceId) {
      const devices = await notificationRepository.listDevices();
      if (!devices.some((device) => device.id === deviceId)) {
        throw notFound("Push device not found");
      }
    }

    const event = await notificationRepository.createEvent({
      deviceId: deviceId ?? null,
      title: "Test notification",
      body: "Notifications are configured correctly.",
      data: {
        kind: "test",
        createdAt: new Date().toISOString()
      },
      status: "queued"
    });

    await notificationQueue.add(
      NOTIFICATION_JOB_NAMES.send,
      {
        notificationEventId: event.id
      },
      {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5_000
        },
        removeOnComplete: 100,
        removeOnFail: 200
      }
    );

    await auditService.record(req, "notification.test", {
      type: "NotificationEvent",
      id: event.id
    });

    return event;
  },

  listEvents: async (page: number, pageSize: number) => {
    const { skip, take } = toSkipTake(page, pageSize);
    const { items, total } = await notificationRepository.listEvents(
      skip,
      take
    );

    return toOffsetPage(items, total, page, pageSize);
  }
};
