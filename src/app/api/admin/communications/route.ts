import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { publicCommunicationStatus } from "@/lib/communications/config";
import { sameOrigin } from "@/lib/communications/requests";
import { telegramCall } from "@/lib/communications/telegram";
import { SITE_URL } from "@/lib/seo";

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN" || !sameOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!publicCommunicationStatus().chat) return NextResponse.json({ error: "Сначала настройте переменные Telegram на сервере" }, { status: 503 });
  try {
    const bot = await telegramCall<{ username: string }>("getMe");
    const current = await telegramCall<{ url: string }>("getWebhookInfo");
    const url = `${SITE_URL}/api/chat/telegram`;
    // Do not silently take over a bot already connected to another application.
    if (current.url && current.url !== url) return NextResponse.json({ error: "Этот бот уже подключён к другому адресу. Создайте отдельного бота для сайта или сначала отключите прежнее подключение." }, { status: 409 });
    await telegramCall("setWebhook", { url, secret_token: process.env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ["message"], max_connections: 1 });
    return NextResponse.json({ ok: true, username: bot.username });
  } catch {
    return NextResponse.json({ error: "Telegram недоступен. Проверьте токен, SOCKS5-прокси и службу Tor на сервере." }, { status: 502 });
  }
}
