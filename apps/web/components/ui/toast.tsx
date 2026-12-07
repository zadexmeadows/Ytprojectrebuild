"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { X } from "lucide-react";

type Toast = { id: number; message: string; kind: "success" | "error" | "info" };
const Context = createContext<{ push: (message: string, kind?: Toast["kind"]) => void }>({ push: () => undefined });
export const useToast = () => useContext(Context);

export function ToastProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((message: string, kind: Toast["kind"] = "success") => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { id, message, kind }]);
    setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4500);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  return <Context.Provider value={value}>{children}<div className="fixed bottom-5 right-5 z-50 grid gap-2" aria-live="polite">{items.map((item) => <div key={item.id} className={"flex max-w-sm items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm shadow-panel " + (item.kind === "error" ? "border-red-200 text-red-700" : "border-stone-200")}><span>{item.message}</span><button className="ml-auto" aria-label="Dismiss notice" onClick={() => setItems((current) => current.filter((x) => x.id !== item.id))}><X size={15} /></button></div>)}</div></Context.Provider>;
}
