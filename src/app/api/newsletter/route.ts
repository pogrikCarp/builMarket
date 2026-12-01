import { NextResponse } from "next/server";
import { newsletterConfigured } from "@/lib/communications/config";
import { requestNewsletterSubscription } from "@/lib/communications/newsletter";
import { rateLimited, readSmallJson, sameOrigin } from "@/lib/communications/requests";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Недопустимый источник запроса" }, { status: 403 });
  const body = await readSmallJson(request);
  if (!body) return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
  if (body.website) return NextResponse.json({ ok: true });
  if (body.consent !== true) return NextResponse.json({ error: "Подтвердите согласие на рассылку" }, { status: 400 });
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) return NextResponse.json({ error: "Укажите корректный email" }, { status: 400 });
  if (!newsletterConfigured()) return NextResponse.json({ error: "Подписка скоро откроется. Пока следите за акциями в Telegram магазина." }, { status: 503 });
  try {
    if (await rateLimited(request, "newsletter-ip", 5, 3600000) || await rateLimited(request, "newsletter-email", 3, 3600000, email)) return NextResponse.json({ error: "Проверьте почту или попробуйте подписаться позже" }, { status: 429 });
    await requestNewsletterSubscription(email);
    return NextResponse.json({ ok: true, message: "Проверьте почту: подтвердите подписку по ссылке из письма." });
  } catch {
    console.error("[newsletter] Subscription request failed");
    return NextResponse.json({ error: "Не удалось отправить письмо подтверждения. Попробуйте позже." }, { status: 502 });
  }
}
