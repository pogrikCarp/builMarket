"use client";

import Link from "next/link";
import { EnvelopeIcon } from "@heroicons/react/24/outline";
import { useEffect, useId, useState, type FormEvent } from "react";
import ArrowIcon from "@/components/ArrowIcon";

export default function NewsletterForm() {
  const id = useId();
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/communications", { signal: controller.signal, cache: "no-store" }).then(response => response.json()).then(data => setReady(data.newsletter === true)).catch(() => {});
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !ready) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: data.get("email"), consent: data.get("consent") === "on", website: data.get("website") }), signal: AbortSignal.timeout(20000) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessage(result.message ?? "Проверьте почту: подтвердите подписку по ссылке из письма.");
      form.reset();
    } catch (reason) { setError(reason instanceof Error && reason.name !== "TimeoutError" ? reason.message : "Сервис пока недоступен. Попробуйте позже."); }
    finally { setPending(false); }
  }

  return <section aria-labelledby={`${id}-title`} className="my-12 grid gap-7 rounded-3xl border border-[#dfe5d6] bg-[#edf2e8] p-6 text-[#244535] sm:p-8 lg:grid-cols-2 lg:gap-12">
    <div><EnvelopeIcon className="mb-4 h-7 w-7" strokeWidth={1.3} /><h2 id={`${id}-title`} className="text-2xl font-semibold tracking-tight sm:text-3xl">Хорошие покупки<br />начинаются с новостей</h2><p className="mt-3 max-w-sm text-sm leading-6 text-[#5b6b53]">Акции, новые поступления и полезные идеи для дома и мастерской — на вашу почту.</p><a href="https://t.me/domstroy_market" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-medium">Или следите за нами в Telegram <ArrowIcon /></a></div>
    <form onSubmit={submit} className="min-w-0 self-center">
      <label htmlFor={`${id}-email`} className="mb-2 block text-sm font-medium">Ваш email</label>
      <div className="flex flex-col gap-2 sm:flex-row"><input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={254} required disabled={!ready || pending} placeholder="name@example.ru" className="min-h-12 min-w-0 flex-1 rounded-xl border border-[#d0dac9] bg-white px-4 text-base outline-none focus:border-[#286144] disabled:opacity-70" /><button disabled={!ready || pending} className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-[#286144] px-5 text-sm font-semibold text-white transition hover:bg-[#204d36] disabled:cursor-not-allowed disabled:opacity-55">{pending ? "Отправляем…" : "Подписаться"}<ArrowIcon /></button></div>
      <div aria-hidden="true" className="hidden"><label>Ваш сайт<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="mt-4 flex items-start gap-2.5 text-xs leading-5 text-[#596851]"><input name="consent" type="checkbox" required disabled={!ready || pending} className="mt-1 h-4 w-4 shrink-0 accent-[#286144]" /><span>Соглашаюсь получать рекламные письма ДомСтрой и на обработку email для рассылки через Unisender. <Link href="/privacy#communications" className="underline underline-offset-2">Условия обработки</Link>. Отписаться можно в каждом письме.</span></label>
      {!ready && <p className="mt-3 text-xs leading-5 text-[#596851]">Подписка скоро откроется. Актуальные акции уже доступны в Telegram магазина.</p>}
      {message && <p role="status" className="mt-3 rounded-xl bg-white/80 p-3 text-sm">{message}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </form>
  </section>;
}
