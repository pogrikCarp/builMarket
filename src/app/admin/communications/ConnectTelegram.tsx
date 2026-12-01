"use client";

import { useState, type FormEvent } from "react";

type Settings = { tokenStored: boolean; chatId: string; useTopics: boolean; connected: boolean; botUsername: string | null };

export default function ConnectTelegram({ initial }: { initial: Settings }) {
  const [token, setToken] = useState("");
  const [chatId, setChatId] = useState(initial.chatId);
  const [useTopics, setUseTopics] = useState(initial.useTopics);
  const [tokenStored, setTokenStored] = useState(initial.tokenStored);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState("");
  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setResult("");
    try {
      const response = await fetch("/api/admin/communications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, chatId, useTopics }), signal: AbortSignal.timeout(180000) });
      const data = await response.json();
      if (response.ok) {
        setTokenStored(true);
        setResult(`Подключён @${data.username}. ${data.useTopics ? "Каждый посетитель получит отдельную тему. Отвечайте прямо в ней — ответ появится на сайте." : "Для ответа покупателю нажимайте «Ответить» на сообщение бота."}`);
      } else { if (data.tokenStored) setTokenStored(true); setResult(data.error || "Не удалось подключить бота."); }
    } catch { setResult("Проверка прервалась. Проверьте соединение и повторите подключение."); }
    finally { setToken(""); setPending(false); }
  }
  return <form onSubmit={connect} className="mt-5 max-w-xl space-y-4 rounded-2xl bg-stone-50 p-4 sm:p-5">
    <div><label htmlFor="telegram-token" className="block text-sm font-medium">Токен бота</label><input id="telegram-token" type="password" autoComplete="new-password" spellCheck={false} value={token} onChange={event => setToken(event.target.value)} required={!tokenStored} disabled={pending} placeholder={tokenStored ? "Сохранён. Оставьте пустым, чтобы использовать его" : "Вставьте токен из BotFather"} className="mt-2 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#286144]" /><p className="mt-2 text-xs leading-5 text-slate-500">Поле скрывает символы. Токен передаётся только серверу магазина, хранится зашифрованным и не показывается после сохранения.</p></div>
    <div><label htmlFor="telegram-chat-id" className="block text-sm font-medium">ID чата администратора с ботом</label><input id="telegram-chat-id" type="text" inputMode="text" autoComplete="off" value={chatId} onChange={event => setChatId(event.target.value)} required disabled={pending} pattern="-?[1-9][0-9]{0,15}" placeholder="Числовой ID личного чата или группы" className="mt-2 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#286144]" /><p className="mt-2 text-xs leading-5 text-slate-500">В личном чате ID положительный. В группе обычно начинается с −100.</p></div>
    <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={useTopics} onChange={event => setUseTopics(event.target.checked)} disabled={pending} className="mt-1 h-4 w-4 shrink-0 accent-[#286144]" /><span>Отдельная тема для каждого посетителя<span className="block text-xs leading-5 text-slate-500">Для личного чата включите Topics in Private Chats в настройках бота в BotFather. В самой группе нужны темы и права бота управлять ими.</span></span></label>
    <button disabled={pending} className="rounded-xl bg-[#286144] px-4 py-3 text-sm font-semibold text-white disabled:opacity-40">{pending ? "Проверяем подключение…" : "Проверить и подключить бота"}</button>
    <p className="text-xs leading-5 text-slate-500">Проверка через Tor может занять до двух минут. Перед подключением нажмите «Старт» в личном чате с ботом.</p>
    {result && <p role="status" className="text-sm leading-6">{result}</p>}
  </form>;
}
