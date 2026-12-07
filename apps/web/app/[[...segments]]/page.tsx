"use client";

import { Suspense } from "react";
import { Workspace } from "@/components/pages/workspace";

export default function Page() {
  return <Suspense fallback={<div className="grid min-h-screen place-items-center">Loading console…</div>}><Workspace /></Suspense>;
}
