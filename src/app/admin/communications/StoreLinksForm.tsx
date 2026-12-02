"use client";

import { useState, type FormEvent } from "react";
import { STORE_PHONE_LABEL, YANDEX_REVIEWS_URL, type StoreLinks } from "@/lib/store-links";

export default function StoreLinksForm({ initial }: { initial: StoreLinks }) {
  const [values, setValues] = useState(initial);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setNotice(""); setError("");
    try {
      const response = await fetch("/api/admin/store-links", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось сохранить ссылки");
      setValues(data.links);
      setNotice("Ссылки сохранены. Кнопки связи и блок отзывов обновятся после обновления страницы сайта.");
      window.dispatchEvent(new Event("store-links-updated"));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось сохранить ссылки"); }
    finally { setPending(false); }
  }
  const fields = [
    { key: "telegramUrl" as const, label: "Telegram · ссылка на контакт", placeholder: "https://t.me/+79160045522", help: "Можно указать имя профиля или номер. По умолчанию используется номер магазина. Аккаунт должен существовать и разрешать поиск по номеру." },
    { key: "maxUrl" as const, label: "MAX · ссылка на профиль", placeholder: "https://max.ru/u/…", help: `MAX → Контакты → «+» → «Пригласить по ссылке». Пока поле пустое, кнопка показывает ${STORE_PHONE_LABEL} с возможностью скопировать номер.` },
    { key: "twoGisUrl" as const, label: "2ГИС · ссылка на карточку магазина", placeholder: "https://2gis.ru/moscow/firm/…", help: "Добавьте именно свой ДомСтрой: проверьте адрес в Кутузово и номер телефона. Пока поле пустое, 2ГИС на сайте не отображается." },
  ];
  return <section className="rounded-2xl border border-stone-200 bg-white p-5">
    <h2 className="text-lg font-semibold">Кнопки связи и отзывы на картах</h2>
    <p className="mt-2 text-sm leading-6 text-slate-500">Одна плавающая кнопка открывает Telegram, MAX и онлайн-чат. Эти ссылки не меняют подключение бота, принимающего сообщения с сайта.</p>
    <form onSubmit={save} className="mt-5 max-w-2xl space-y-5">
      {fields.map(field => <div key={field.key}><label htmlFor={`store-${field.key}`} className="block text-sm font-medium">{field.label}</label><input id={`store-${field.key}`} type="url" maxLength={2048} value={values[field.key] ?? ""} onChange={event => setValues(current => ({ ...current, [field.key]: event.target.value }))} placeholder={field.placeholder} disabled={pending} className="mt-2 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#286144]" /><p className="mt-2 text-xs leading-5 text-slate-500">{field.help}</p></div>)}
      <div className="rounded-xl bg-stone-50 p-4 text-sm leading-6"><p className="font-medium">Яндекс Карты · ДомСтрой в Кутузово</p><p className="mt-1 text-slate-500">Карточка подтверждена по телефону и сайту. Официальный виджет сам показывает актуальные отзывы и рейтинг.</p><a href={YANDEX_REVIEWS_URL} target="_blank" rel="noreferrer" className="mt-2 inline-block font-medium text-[#286144] underline">Открыть подтверждённую карточку</a></div>
      <button disabled={pending} className="rounded-xl bg-[#286144] px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">{pending ? "Сохранение…" : "Сохранить ссылки"}</button>
      {notice && <p role="status" className="text-sm leading-6 text-[#286144]">{notice}</p>}
      {error && <p role="alert" className="text-sm leading-6 text-red-700">{error}</p>}
    </form>
  </section>;
}
