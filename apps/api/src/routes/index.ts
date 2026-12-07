import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { csrfProtection } from "../middleware/csrf.js";
import { authRoutes } from "./authRoutes.js";
import { streamRoutes } from "./streamRoutes.js";
import { messageRoutes } from "./messageRoutes.js";
import { userRoutes } from "./userRoutes.js";
import { conversationRoutes } from "./conversationRoutes.js";
import { exportRoutes } from "./exportRoutes.js";
import { settingsRoutes } from "./settingsRoutes.js";
import { notificationRoutes } from "./notificationRoutes.js";
import { auditRoutes } from "./auditRoutes.js";
import { dashboardRoutes } from "./dashboardRoutes.js";
import {
  publicHealthRoutes,
  systemRoutes
} from "./systemRoutes.js";
import { savedFilterRoutes } from "./savedFilterRoutes.js";
import { realtimeRoutes } from "./realtimeRoutes.js";

export const apiRoutes = Router();

apiRoutes.use(publicHealthRoutes);
apiRoutes.use("/auth", authRoutes);

apiRoutes.use(requireAuth);
apiRoutes.use(csrfProtection);

apiRoutes.use("/dashboard", dashboardRoutes);
apiRoutes.use("/streams", streamRoutes);
apiRoutes.use("/messages", messageRoutes);
apiRoutes.use("/users", userRoutes);
apiRoutes.use("/conversations", conversationRoutes);
apiRoutes.use("/exports", exportRoutes);
apiRoutes.use("/settings", settingsRoutes);
apiRoutes.use("/notifications", notificationRoutes);
apiRoutes.use("/audit-logs", auditRoutes);
apiRoutes.use("/system", systemRoutes);
apiRoutes.use("/saved-filters", savedFilterRoutes);
apiRoutes.use("/realtime", realtimeRoutes);
