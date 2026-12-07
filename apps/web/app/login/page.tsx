"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { LockKeyhole, Radio } from "lucide-react";
import { api, setCsrfToken } from "@/lib/api/client";
import { keys } from "@/lib/query/keys";

const schema = z.object({ email: z.string().email("Enter a valid email address"), password: z.string().min(8, "Password must contain at least 8 characters") });
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter(); const search = useSearchParams(); const client = useQueryClient();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });
  useEffect(() => { void api<{ csrfToken: string }>("/auth/csrf").then((value) => setCsrfToken(value.csrfToken)).catch(() => undefined); }, []);
  const login = useMutation({ mutationFn: (value: Values) => api<{ user: unknown; csrfToken: string }>("/auth/login", { method: "POST", body: JSON.stringify(value) }), onSuccess: (result) => { setCsrfToken(result.csrfToken); client.setQueryData(keys.auth, { user: result.user }); const dest = search.get("next"); router.replace(dest?.startsWith("/") ? dest : "/dashboard"); } });
  return <main className="grid min-h-screen bg-canvas lg:grid-cols-2"><section className="hidden flex-col justify-between bg-[#211f29] p-12 text-white lg:flex"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500"><Radio size={20} /></span><strong>YT Intelligence</strong></div><div className="max-w-md"><p className="text-xs font-semibold tracking-[.2em] text-violet-300">LIVE CHAT OPERATIONS</p><h1 className="mt-4 text-4xl font-semibold leading-tight">See every signal in the conversation.</h1><p className="mt-5 text-sm leading-6 text-white/55">A private console for monitoring public YouTube live chat activity.</p></div><p className="text-xs text-white/35">Single administrator · Public chat data</p></section><section className="grid place-items-center px-6 py-12"><div className="w-full max-w-sm"><span className="mb-4 grid h-11 w-11 place-items-center rounded-xl border bg-white text-violet-700"><LockKeyhole size={19} /></span><h2 className="text-2xl font-semibold">Welcome back</h2><p className="mt-2 text-sm text-stone-500">Sign in to your administrator account.</p><form onSubmit={form.handleSubmit((values) => login.mutate(values))} className="mt-8 space-y-5"><label className="block text-xs font-medium">Email<input type="email" autoComplete="username" {...form.register("email")} className="mt-1.5 h-11 w-full rounded-lg border bg-white px-3 text-sm" />{form.formState.errors.email && <small className="mt-1 block text-red-600">{form.formState.errors.email.message}</small>}</label><label className="block text-xs font-medium">Password<input type="password" autoComplete="current-password" {...form.register("password")} className="mt-1.5 h-11 w-full rounded-lg border bg-white px-3 text-sm" />{form.formState.errors.password && <small className="mt-1 block text-red-600">{form.formState.errors.password.message}</small>}</label>{login.isError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{login.error instanceof Error ? login.error.message : "Sign in failed"}</div>}<button disabled={login.isPending} className="h-11 w-full rounded-lg bg-violet-600 text-sm font-medium text-white">{login.isPending ? "Signing in…" : "Sign in"}</button></form><p className="mt-6 text-center text-[11px] text-stone-400">Use the admin credentials configured in the environment.</p></div></section></main>;
}
