import { Router } from "express";
import { onRealtimeEvent } from "../realtime/bus.js";

export const realtimeRoutes = Router();

realtimeRoutes.get("/", (req, res) => {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  res.write(
    `event: connected\ndata: ${JSON.stringify({
      connectedAt: new Date().toISOString()
    })}\n\n`
  );

  const unsubscribe = onRealtimeEvent((envelope) => {
    res.write(`id: ${envelope.id}\n`);
    res.write(`event: ${envelope.name}\n`);
    res.write(`data: ${JSON.stringify(envelope)}\n\n`);
  });

  const heartbeat = setInterval(() => {
    res.write(
      `event: heartbeat\ndata: ${JSON.stringify({
        createdAt: new Date().toISOString()
      })}\n\n`
    );
  }, 20_000);

  const close = () => {
    clearInterval(heartbeat);
    unsubscribe();

    if (!res.writableEnded) {
      res.end();
    }
  };

  req.on("close", close);
  req.on("aborted", close);
});
