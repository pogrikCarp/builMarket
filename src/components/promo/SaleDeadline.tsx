"use client";

import { useEffect, useState } from "react";
import { deadlineLabel } from "@/lib/campaign-dates";

export default function SaleDeadline({ endsAt, compact = false }: { endsAt?: string | null; compact?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!endsAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  if (!endsAt) return null;
  const remaining = Math.max(0, new Date(endsAt).getTime() - (now ?? 0));
  if (now && !remaining) return <span className="text-xs text-slate-500">Акция завершена</span>;
  const seconds = Math.floor(remaining / 1000);
  const counter = now == null ? `До ${deadlineLabel(endsAt)} МСК` : `${Math.floor(seconds / 86400)} д ${String(Math.floor(seconds / 3600) % 24).padStart(2, "0")}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  return <span className={compact ? "campaign__countdown" : "mt-3 block text-sm font-semibold text-[#286144]"} title={`Окончание акции: ${deadlineLabel(endsAt)} МСК`} aria-live="off">{counter}</span>;
}
