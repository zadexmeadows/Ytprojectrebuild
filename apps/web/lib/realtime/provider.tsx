"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiOrigin } from "@/lib/api/client";
import { keys } from "@/lib/query/keys";

type RealtimeState = "connecting" | "connected" | "reconnecting" | "disconnected";
const Context = createContext<RealtimeState>("disconnected");
export const useRealtimeStatus = () => useContext(Context);

export function RealtimeProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [state, setState] = useState<RealtimeState>("connecting");
  const queryClient = useQueryClient();
  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    let stopped = false;
    const invalidate = (name: string, raw: MessageEvent) => {
      let event: { payload?: Record<string, unknown> } = {};
      try { event = JSON.parse(raw.data) as typeof event; } catch { return; }
      const payload = event.payload || {};
      if (name === "chat.message") {
        queryClient.setQueryData(["messages", "live", String(payload.streamId)], (old: unknown) => {
          const current = Array.isArray(old) ? old : [];
          return [...current, payload].slice(-1500);
        });
        void queryClient.invalidateQueries({ queryKey: keys.dashboard });
      } else if (name === "stream.status") {
        void queryClient.invalidateQueries({ queryKey: keys.streams });
        void queryClient.invalidateQueries({ queryKey: keys.dashboard });
      } else if (name === "stream.log") {
        void queryClient.invalidateQueries({ queryKey: keys.streams });
        void queryClient.invalidateQueries({ queryKey: keys.system });
      } else if (name === "worker.heartbeat") {
        void queryClient.invalidateQueries({ queryKey: keys.system });
        void queryClient.invalidateQueries({ queryKey: [...keys.dashboard, "summary"] });
      } else if (name === "export.status") {
        void queryClient.invalidateQueries({ queryKey: keys.exports });
      } else if (name === "system.alert") {
        void queryClient.invalidateQueries({ queryKey: keys.system });
        void queryClient.invalidateQueries({ queryKey: [...keys.dashboard, "alerts"] });
      } else if (name === "notification.event") {
        void queryClient.invalidateQueries({ queryKey: keys.notifications });
      }
    };
    const connect = () => {
      if (stopped) return;
      setState(attempts ? "reconnecting" : "connecting");
      source = new EventSource(apiOrigin() + "/realtime", { withCredentials: true });
      source.onopen = () => { attempts = 0; setState("connected"); };
      source.onerror = () => {
        source?.close();
        source = null;
        attempts += 1;
        setState(attempts >= 8 ? "disconnected" : "reconnecting");
        if (attempts < 8) timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** Math.min(attempts, 5)));
      };
      for (const name of ["chat.message", "stream.status", "stream.log", "worker.heartbeat", "export.status", "system.alert", "notification.event"]) {
        source.addEventListener(name, (event) => invalidate(name, event as MessageEvent));
      }
    };
    connect();
    return () => { stopped = true; source?.close(); if (timer) clearTimeout(timer); };
  }, [queryClient]);
  const value = useMemo(() => state, [state]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
