"use client";

import { useState } from "react";

export default function ConnectTelegram({ ready }: { ready: boolean }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState("");
  async function connect() {
    setPending(true); setResult("");
    try {
      const response = await fetch("/api/admin/communications", { method: "POST" });
      const data = await response.json();
      setResult(response.ok ? `Подключён @${data.username}. Теперь менеджер может отвечать через Telegram.` : data.error);
    } catch { setResult("Не удалось подключиться. Попробуйте позже."); }
    finally { setPending(false); }
  }
  return <div><button type="button" disabled={!ready || pending} onClick={connect} className="mt-4 rounded-xl bg-[#286144] px-4 py-3 text-sm font-semibold text-white disabled:opacity-40">{pending ? "Проверяем Telegram…" : "Проверить и подключить бота"}</button>{result && <p role="status" className="mt-3 text-sm leading-6">{result}</p>}</div>;
}
