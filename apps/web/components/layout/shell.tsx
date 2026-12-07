"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, Bell, ChevronDown, CircleHelp, Command, FileClock, FileSearch, LayoutDashboard, LogOut, Menu, MessageSquareText, Radio, Settings2, ShieldCheck, Users, Waypoints, type LucideIcon } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/query/keys";
import { useRealtimeStatus } from "@/lib/realtime/provider";
import { useToast } from "@/components/ui/toast";
import { useState } from "react";

const groups: { title: string; items: { label: string; href: string; icon: LucideIcon }[] }[] = [
  { title: "OVERVIEW", items: [{ label: "Command Center", href: "/dashboard", icon: LayoutDashboard }] },
  { title: "MONITOR", items: [{ label: "Streams", href: "/streams", icon: Radio }, { label: "Live Chat", href: "/live-chat", icon: MessageSquareText }] },
  { title: "INVESTIGATE", items: [{ label: "Users", href: "/users", icon: Users }, { label: "Sessions", href: "/sessions", icon: Waypoints }, { label: "Message Search", href: "/message-search", icon: FileSearch }] },
  { title: "REPORT", items: [{ label: "Exports", href: "/exports", icon: FileClock }, { label: "Reports", href: "/reports", icon: Activity }] },
  { title: "ADMIN", items: [{ label: "Notifications", href: "/notifications", icon: Bell }, { label: "Settings", href: "/settings", icon: Settings2 }, { label: "Audit Logs", href: "/audit-logs", icon: ShieldCheck }, { label: "System Health", href: "/system-health", icon: CircleHelp }] }
];

export function Shell({ children }: Readonly<{ children: React.ReactNode }>) {
  const path = usePathname();
  const router = useRouter();
  const status = useRealtimeStatus();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const me = useQuery({ queryKey: keys.auth, queryFn: () => api<{ user: { id: string; name: string; email: string } }>("/auth/me"), retry: false });
  const title = groups.flatMap((group) => group.items).find((item) => path === item.href || path.startsWith(item.href + "/"))?.label || "Command Center";

  async function logout() {
    try { await api("/auth/logout", { method: "POST" }); queryClient.clear(); router.replace("/login"); }
    catch (error) { push(error instanceof Error ? error.message : "Could not sign out", "error"); }
  }

  return <div className="desktop-shell flex min-h-screen">
    <aside className="fixed inset-y-0 left-0 z-30 flex w-[248px] flex-col bg-[#211f29] px-4 py-5 text-white">
      <Link href="/dashboard" className="mb-8 flex items-center gap-3 px-2">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500"><Command size={19} /></span>
        <span><strong className="block text-sm font-semibold tracking-tight">YT Intelligence</strong><small className="text-[11px] text-white/45">OPERATIONS CONSOLE</small></span>
      </Link>
      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto">
        {groups.map((group) => <section key={group.title}><h2 className="mb-2 px-3 text-[10px] font-bold tracking-[.16em] text-white/35">{group.title}</h2><div className="space-y-1">{group.items.map((item) => { const active = path === item.href || path.startsWith(item.href + "/"); const Icon = item.icon; return <Link key={item.href} href={item.href} className={"flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition " + (active ? "bg-white/10 font-medium text-white" : "text-white/60 hover:bg-white/5 hover:text-white")}><Icon size={16} strokeWidth={1.8} />{item.label}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-violet-300" />}</Link>; })}</div></section>)}
      </nav>
      <div className="mt-5 border-t border-white/10 pt-4">
        <div className="mb-3 flex items-center gap-2 px-2 text-[11px] text-white/55"><span className={"h-2 w-2 rounded-full " + (status === "connected" ? "bg-emerald-400" : status === "disconnected" ? "bg-red-400" : "bg-amber-400")} />Realtime {status}</div>
        <button onClick={() => setMenuOpen((open) => !open)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-white/5"><span className="grid h-8 w-8 place-items-center rounded-full bg-violet-500/30 text-xs font-semibold">{me.data?.user.name?.slice(0, 1).toUpperCase() || "A"}</span><span className="min-w-0 flex-1"><strong className="block truncate text-xs">{me.data?.user.name || "Admin"}</strong><small className="block truncate text-[10px] text-white/45">{me.data?.user.email || "Single administrator"}</small></span><ChevronDown size={14} className="text-white/40" /></button>
        {menuOpen && <button onClick={logout} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-white/70 hover:bg-white/10"><LogOut size={14} />Sign out</button>}
      </div>
    </aside>
    <div className="ml-[248px] flex min-h-screen min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-20 flex h-[68px] items-center border-b border-stone-200/80 bg-canvas/95 px-8 backdrop-blur">
        <button className="mr-3 text-stone-500 lg:hidden" aria-label="Menu"><Menu size={18} /></button>
        <div><div className="text-[11px] text-stone-400">Operations / <span className="text-stone-600">{title}</span></div><h1 className="mt-0.5 text-[17px] font-semibold tracking-tight">{title}</h1></div>
        <div className="ml-auto flex items-center gap-5 text-xs text-stone-500"><span className="hidden items-center gap-2 sm:flex"><i className={"h-2 w-2 rounded-full " + (status === "connected" ? "bg-emerald-500" : status === "disconnected" ? "bg-red-500" : "bg-amber-500")} />{status}</span><span className="hidden md:inline">Asia/Karachi</span><span className="rounded-md border border-stone-200 bg-white px-2 py-1 font-mono text-[10px]">ADMIN</span></div>
      </header>
      <main className="w-full flex-1 px-8 py-7">{children}</main>
      <footer className="border-t border-stone-200/80 px-8 py-3 text-[10px] text-stone-400">Public live chat intelligence <span className="px-1">·</span> Local admin console</footer>
    </div>
  </div>;
}
