import { env } from "../env.js";
import { logger } from "../logger.js";

type Messaging = {
  send: (message: {
    token: string;
    notification: { title: string; body: string };
    data?: Record<string, string>;
  }) => Promise<string>;
};

let messaging: Messaging | null = null;
let initialised = false;

export function firebaseConfigured() {
  return Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);
}

export async function getMessaging(): Promise<Messaging | null> {
  if (initialised) return messaging;
  initialised = true;

  if (!firebaseConfigured()) {
    logger.info("Firebase push not configured; notifications will be skipped");
    return null;
  }

  try {
    const admin = await import("firebase-admin");
    const app = admin.default.initializeApp({
      credential: admin.default.credential.cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, "\n")
      })
    });

    messaging = admin.default.messaging(app) as unknown as Messaging;
    logger.info("Firebase push initialised");
    return messaging;
  } catch (error) {
    logger.error({ err: error }, "Firebase initialisation failed; notifications will be skipped");
    return null;
  }
}
