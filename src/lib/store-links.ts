export const STORE_PHONE = "+79160045522";
export const STORE_PHONE_LABEL = "+7 916 004-55-22";

// Confirmed on 2026-12-02 by matching the website, phone and Kutuzovo location.
export const YANDEX_STORE_ID = "199069201593";
export const YANDEX_REVIEWS_URL = `https://yandex.ru/maps/org/domstroy/${YANDEX_STORE_ID}/reviews/`;
export const YANDEX_REVIEWS_WIDGET = `https://yandex.ru/maps-reviews-widget/${YANDEX_STORE_ID}?comments`;

export type StoreLinks = { telegramUrl: string; maxUrl: string | null; twoGisUrl: string | null };
export const DEFAULT_STORE_LINKS: StoreLinks = {
  telegramUrl: `https://t.me/${STORE_PHONE}`,
  maxUrl: null,
  twoGisUrl: null,
};

// Only service-owned contact URLs are accepted. Never accept arbitrary redirects
// or HTML supplied through the admin editor.
export function normalizeStoreLink(value: unknown, service: keyof StoreLinks): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || value.length > 2048) throw new Error("Укажите ссылку, скопированную из сервиса");
  const text = value.trim();
  if (!text) return null;
  if (/[\\\u0000-\u0020]/.test(text)) throw new Error("В ссылке не должно быть пробелов");
  let url: URL;
  try { url = new URL(text); } catch { throw new Error("Ссылка должна начинаться с https://"); }
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) throw new Error("Скопируйте прямую HTTPS-ссылку на профиль или карточку");
  const valid = service === "telegramUrl"
    ? url.hostname === "t.me" && /^\/(?:\+\d{10,15}|[a-zA-Z][a-zA-Z0-9_]{4,31})\/?$/.test(url.pathname)
    : service === "maxUrl"
      ? url.hostname === "max.ru" && /^\/u\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname)
      : url.hostname === "2gis.ru" && /^\/[a-z0-9_-]+\/firm\/\d+(?:\/tab\/reviews)?\/?$/.test(url.pathname);
  if (!valid) throw new Error(service === "telegramUrl" ? "Нужна ссылка https://t.me/имя или https://t.me/+номер" : service === "maxUrl" ? "Нужна ссылка на профиль https://max.ru/u/…" : "Нужна ссылка на карточку https://2gis.ru/город/firm/…");
  return url.href;
}
