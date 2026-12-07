import { checkDatabaseConnection } from "@ytproject/db";
import type { HealthStatus } from "@ytproject/shared";
import { checkRedisConnection } from "../redis.js";
import { getQueueDepths } from "../queues.js";
import { redis } from "../redis.js";
import { exportService } from "./exportService.js";
import { realtimeListenerCount } from "../realtime/bus.js";

export const WORKER_HEARTBEAT_KEY = "worker:heartbeat";
const WORKER_STALE_MS = 45_000;

export const healthService = {
  workerStatus: async () => {
    const raw = await redis.get(WORKER_HEARTBEAT_KEY);
    if (!raw) {
      return { online: false, lastHeartbeatAt: null, workerId: null, activeCaptures: 0 };
    }

    const parsed = JSON.parse(raw) as {
      workerId: string;
      createdAt: string;
      activeCaptures: number;
      maxCaptures: number;
    };

    const age = Date.now() - new Date(parsed.createdAt).getTime();

    return {
      online: age < WORKER_STALE_MS,
      ageMs: age,
      lastHeartbeatAt: parsed.createdAt,
      workerId: parsed.workerId,
      activeCaptures: parsed.activeCaptures,
      maxCaptures: parsed.maxCaptures
    };
  },

  full: async () => {
    const [database, redisHealth, queues, worker, storage] = await Promise.all([
      checkDatabaseConnection(),
      checkRedisConnection(),
      getQueueDepths(),
      healthService.workerStatus(),
      exportService.storageUsage()
    ]);

    let status: HealthStatus = "healthy";
    if (!database.ok || !redisHealth.ok) status = "unhealthy";
    else if (!worker.online) status = "degraded";

    return {
      status,
      checkedAt: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database,
      redis: redisHealth,
      worker,
      queues,
      storage,
      realtimeClients: realtimeListenerCount(),
      node: process.version
    };
  }
};
