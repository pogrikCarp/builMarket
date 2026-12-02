"use client";

import Link from "next/link";
import { ChatBubbleOvalLeftEllipsisIcon, XMarkIcon, PaperAirplaneIcon, PhoneIcon } from "@heroicons/react/24/outline";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

type Message = { id: string; sender: string; text: string; createdAt: string; deliveredAt: string | null };
const EXAMPLE: Message[] = [
  { id: "example-1", sender: "CUSTOMER", text: "Здравствуйте! Поможете выбрать шуруповёрт в подарок?", createdAt: "2026-12-01T10:00:00Z", deliveredAt: "2026-12-01T10:00:00Z" },
  { id: "example-2", sender: "OPERATOR", text: "Здравствуйте! Конечно. Подскажите, для каких работ нужен инструмент и какой бюджет рассматриваете?", createdAt: "2026-12-01T10:01:00Z", deliveredAt: "2026-12-01T10:01:00Z" },
];

export default function ChatWidget({ preview = false }: { preview?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(preview);
  const [ready, setReady] = useState(false);
  const [messages, setMessages] = useState<Message[]>(preview ? EXAMPLE : []);
  const [text, setText] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const stream = useRef<HTMLDivElement>(null);
  const sendId = useRef<string | null>(null);

  useEffect(() => {
    if (!open || preview) return;
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/chat", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        setReady(data.ready === true); setMessages(data.messages ?? []);
        setError(current => current.startsWith("Не удалось обновить чат.") || (current.startsWith("Сообщение сохранено.") && (data.messages ?? []).every((message: Message) => message.sender !== "CUSTOMER" || message.deliveredAt)) ? "" : current);
      } catch { if (!controller.signal.aborted) setError("Не удалось обновить чат. Проверьте соединение."); }
    }
    void refresh();
    const timer = window.setInterval(refresh, 4000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [open, preview]);

  const lastMessage = messages.at(-1)?.id;
  useEffect(() => { if (stream.current) stream.current.scrollTop = stream.current.scrollHeight; }, [lastMessage, open]);
  useEffect(() => { if (open && !preview) panel.current?.querySelector<HTMLButtonElement>("button")?.focus(); }, [open, preview]);

  // Keep the mobile composer inside the visible area when the keyboard opens.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || preview || !viewport) return;
    const resize = () => {
      panel.current?.style.setProperty("--chat-viewport-height", `${viewport.height}px`);
      panel.current?.style.setProperty("--chat-viewport-top", `${viewport.offsetTop}px`);
      panel.current?.setAttribute("data-keyboard", String(window.innerHeight - viewport.height > 150));
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => { viewport.removeEventListener("resize", resize); viewport.removeEventListener("scroll", resize); };
  }, [open, preview]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !text.trim() || !consent || pending || preview) return;
    setPending(true); setError("");
    sendId.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: sendId.current, text: text.trim(), consent, website: "" }), signal: AbortSignal.timeout(90000) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setMessages(data.messages ?? []); setText(""); sendId.current = null;
      if (data.pending) setError("Сообщение сохранено. Связь с менеджером восстанавливается — отправим его автоматически.");
    } catch (reason) { setError(reason instanceof Error && reason.name !== "TimeoutError" ? reason.message : "Связь прервалась. Попробуйте отправить ещё раз."); }
    finally { setPending(false); }
  }

  function close() { setOpen(false); trigger.current?.focus(); }

  return <div className={preview ? "relative" : "store-chat fixed bottom-[calc(16px+env(safe-area-inset-bottom))] right-4 z-[90]"}>
    {open && <div ref={panel} role={preview ? "region" : "dialog"} aria-labelledby={`${id}-title`} onKeyDown={event => {
      if (preview) return;
      if (event.key === "Escape") close();
      if (event.key === "Tab") {
        const elements = panel.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled])');
        if (elements?.length) {
          const first = elements[0], last = elements[elements.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      }
    }} className={`${preview ? "w-full max-w-[390px]" : "absolute bottom-16 right-0 w-[min(390px,calc(100vw-32px))]"} flex h-[min(560px,calc(100dvh-110px))] min-h-72 flex-col overflow-hidden rounded-3xl border border-[#dfe5d6] bg-[#fafbf7] text-slate-800 shadow-[0_16px_80px_#18392330]`}>
      <div className="flex shrink-0 items-center gap-3 border-b border-[#e1e7db] bg-white px-5 py-4"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#edf2e8] text-[#286144]"><ChatBubbleOvalLeftEllipsisIcon className="h-6 w-6" strokeWidth={1.5} /></div><div className="min-w-0 flex-1"><h2 id={`${id}-title`} className="text-base font-semibold text-[#244535]">ДомСтрой на связи</h2><p className="mt-0.5 text-xs text-slate-500">{preview ? "Пример диалога" : "Поможем с выбором и заказом"}</p></div>{!preview && <button type="button" onClick={close} aria-label="Закрыть чат" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-stone-100"><XMarkIcon className="h-5 w-5" /></button>}</div>
      <div ref={stream} role="log" aria-live="polite" aria-relevant="additions" className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-5">
        <p className="mb-5 text-center text-xs leading-5 text-slate-500">{preview ? "Менеджер отвечает из Telegram, покупатель видит ответ здесь." : "Напишите вопрос. Ответ менеджера появится в этом окне. Не отправляйте пароли и данные банковских карт."}</p>
        {messages.map(message => <div key={message.id} className={`max-w-[90%] rounded-2xl px-4 py-3 ${message.sender === "CUSTOMER" ? "ml-auto rounded-br-sm bg-[#286144] text-white" : "mr-auto rounded-bl-sm border border-stone-200 bg-white text-slate-800"}`}><p className="whitespace-pre-wrap break-words text-sm leading-6 [overflow-wrap:anywhere]">{message.text}</p><p className={`mt-1.5 text-[10px] ${message.sender === "CUSTOMER" ? "text-white/65" : "text-slate-400"}`}>{message.sender === "OPERATOR" ? "Менеджер · " : "Вы · "}{new Date(message.createdAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}{message.sender === "CUSTOMER" && !message.deliveredAt && " · ожидает доставки"}</p></div>)}
        {!preview && !ready && <div className="rounded-2xl border border-[#e1e7db] bg-white p-4 text-sm leading-6"><p>Чат скоро заработает. Пока мы ответим по телефону:</p><a href="tel:+79160045522" className="mt-3 inline-flex items-center gap-2 font-semibold text-[#286144]"><PhoneIcon className="h-4 w-4" />+7 916 004-55-22</a></div>}
      </div>
      <form onSubmit={send} className="shrink-0 border-t border-[#e1e7db] bg-white p-4">
        {error && <p role="alert" className="mb-2 text-xs leading-5 text-amber-800">{error}</p>}
        <div className="flex items-end gap-2"><label htmlFor={`${id}-text`} className="sr-only">Сообщение менеджеру</label><textarea id={`${id}-text`} value={text} onChange={event => { setText(event.target.value); sendId.current = null; }} maxLength={2000} rows={2} placeholder="Чем можем помочь?" disabled={!ready || pending || preview} className="min-w-0 flex-1 resize-none rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-base leading-6 outline-none focus:border-[#286144] disabled:opacity-60" /><button disabled={!ready || pending || !consent || !text.trim() || preview} aria-label="Отправить сообщение" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#286144] text-white disabled:opacity-40"><PaperAirplaneIcon className="h-5 w-5" strokeWidth={1.5} /></button></div>
        <label className="mt-3 flex items-start gap-2 text-[10px] leading-4 text-slate-500"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={preview || !ready} className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#286144]" /><span>Согласен на обработку обращения и передачу текста менеджеру через Telegram. <Link href="/privacy#communications" className="underline">Подробнее</Link></span></label>
        {preview && <p className="mt-2 text-xs text-slate-500">Демонстрация — сообщения не отправляются.</p>}
      </form>
    </div>}
    {!preview && <button ref={trigger} type="button" onClick={() => setOpen(value => !value)} aria-label={open ? "Закрыть чат с магазином" : "Открыть чат с магазином"} aria-expanded={open} className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#286144] px-4 text-sm font-medium text-white shadow-lg transition hover:bg-[#204d36] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#286144]"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5 shrink-0"><path d="M21.5 3.2 18.2 20c-.2 1.2-.9 1.5-1.9.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1L17.6 6c.4-.4-.1-.6-.6-.2L5.5 13l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6l19-7.3c.9-.3 1.8.2 1.7.6Z" /></svg><span>Напишите нам</span></button>}
  </div>;
}
