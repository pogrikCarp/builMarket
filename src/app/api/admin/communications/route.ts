import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { readSmallJson, sameOrigin } from "@/lib/communications/requests";
import { telegramCall } from "@/lib/communications/telegram";
import { encryptTelegramCredentials, getTelegramAdminState, getTelegramConfig, type TelegramConfig } from "@/lib/communications/telegram-settings";
import { SITE_URL } from "@/lib/seo";

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  if ((await auth())?.user?.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: noStore });
  return NextResponse.json(await getTelegramAdminState(), { headers: noStore });
}

export async function POST(request: Request) {
  if ((await auth())?.user?.role !== "ADMIN" || !sameOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await readSmallJson(request);
  if (!body || typeof body.chatId !== "string" || !/^-?[1-9]\d{0,15}$/.test(body.chatId.trim()) || !Number.isSafeInteger(Number(body.chatId)) || typeof body.useTopics !== "boolean" || (body.token !== undefined && typeof body.token !== "string")) {
    return NextResponse.json({ error: "Укажите числовой ID чата и режим тем." }, { status: 400 });
  }
  const previous = await getTelegramConfig(true);
  const token = (body.token as string | undefined)?.trim() || previous?.token;
  if (!token || !/^\d{6,16}:[A-Za-z0-9_-]{20,100}$/.test(token)) return NextResponse.json({ error: "Введите полный токен, полученный в BotFather." }, { status: 400 });
  const config: TelegramConfig = { token, chatId: body.chatId.trim(), useTopics: body.useTopics, enabled: true, operatorIds: previous?.operatorIds ?? [], webhookSecret: previous?.token === token ? previous.webhookSecret : randomBytes(32).toString("hex") };
  let encryptedCredentials: string;
  try { encryptedCredentials = encryptTelegramCredentials(config.token, config.webhookSecret); }
  catch { return NextResponse.json({ error: "На сервере не настроен ключ шифрования AUTH_SECRET. Обратитесь к администратору сервера." }, { status: 503 }); }

  try {
    const bot = await telegramCall<{ id: number; is_bot: boolean; username: string; has_topics_enabled?: boolean }>("getMe", {}, config);
    if (!bot.is_bot || !Number.isSafeInteger(bot.id)) throw new Error("Invalid bot");
    let chat: { id: number; type: string; is_forum?: boolean };
    try { chat = await telegramCall("getChat", { chat_id: config.chatId }, config); }
    catch { return NextResponse.json({ error: "Бот не видит указанный чат. Проверьте ID и сначала нажмите «Старт» в личном диалоге с ботом. Для группы добавьте в неё бота." }, { status: 400 }); }
    if (String(chat.id) !== config.chatId || !["private", "supergroup"].includes(chat.type)) return NextResponse.json({ error: "Нужен личный чат с ботом или закрытая супергруппа." }, { status: 400 });
    if (config.useTopics) {
      if (chat.type === "private" && !bot.has_topics_enabled) return NextResponse.json({ error: "Включите темы для этого бота в BotFather: настройки бота → Topics in Private Chats. Затем повторите подключение." }, { status: 400 });
      if (chat.type === "supergroup") {
        if (!chat.is_forum) return NextResponse.json({ error: "Включите темы в настройках группы Telegram." }, { status: 400 });
        const member = await telegramCall<{ status: string; can_manage_topics?: boolean }>("getChatMember", { chat_id: config.chatId, user_id: bot.id }, config);
        if (member.status !== "creator" && !(member.status === "administrator" && member.can_manage_topics)) return NextResponse.json({ error: "Выдайте боту права администратора группы и право управлять темами." }, { status: 400 });
      }
    }
    const current = await telegramCall<{ url: string }>("getWebhookInfo", {}, config);
    const url = `${SITE_URL}/api/chat/telegram`;
    if (current.url && current.url !== url) return NextResponse.json({ error: "Этот бот уже подключён к другому адресу. Создайте отдельного бота для сайта или сначала отключите прежнее подключение." }, { status: 409 });

    // Serialize competing admin submissions. Persist a disabled configuration
    // on setup failure so unverified credentials cannot route replies.
    const connected = await prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"telegram:settings"}))`;
      const settings = { encryptedCredentials, chatId: config.chatId, useTopics: config.useTopics, enabled: false, verifiedAt: null, botUsername: bot.username };
      await tx.supportTelegramSettings.upsert({ where: { id: "main" }, create: { id: "main", ...settings }, update: settings });
      try { await telegramCall("setWebhook", { url, secret_token: config.webhookSecret, allowed_updates: ["message"], max_connections: 1 }, config); }
      catch { return false; }
      await tx.supportTelegramSettings.update({ where: { id: "main" }, data: { enabled: true, verifiedAt: new Date() } });
      return true;
    }, { timeout: 35000, maxWait: 40000 });
    if (!connected) return NextResponse.json({ error: "Токен сохранён зашифрованным, но Telegram не подтвердил подключение. Чат пока выключен. Повторите проверку; токен можно не вводить заново.", tokenStored: true }, { status: 502 });
    return NextResponse.json({ ok: true, username: bot.username, chatId: config.chatId, useTopics: config.useTopics }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Не удалось подключить Telegram. Проверьте токен, SOCKS5-прокси и службу Tor на сервере." }, { status: 502 });
  }
}
