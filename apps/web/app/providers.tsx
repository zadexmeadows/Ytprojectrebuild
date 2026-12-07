"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { RealtimeProvider } from "@/lib/realtime/provider";
import { ToastProvider } from "@/components/ui/toast";

export function Providers({ children }: Readonly<{ children: React.ReactNode }>) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false } } }));
  return <QueryClientProvider client={client}><ToastProvider><RealtimeProvider>{children}</RealtimeProvider></ToastProvider></QueryClientProvider>;
}
