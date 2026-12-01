import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTelegramConfig, telegramConfigScope } from "@/lib/communications/telegram-settings";
import { readSmallJson, secretMatches } from "@/lib/communications/requests";

export async function POST(request: Request) {
  const config = await getTelegramConfig();
  if (!config || !secretMatches(request.headers.get("x-telegram-bot-api-secret-token"), config.webhookSecret)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const update = await readSmallJson(request, 65536);
  if (!update || !Number.isSafeInteger(update.update_id)) return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  const message = update.message as { chat?: { id: number }; from?: { id: number; is_bot?: boolean }; text?: unknown; message_thread_id?: number; reply_to_message?: { message_id: number } } | undefined;
  if (String(message?.chat?.id) !== config.chatId || !Number.isSafeInteger(message?.from?.id) || message?.from?.is_bot || typeof message?.text !== "string") return NextResponse.json({ ok: true });
  if (config.operatorIds.length && !config.operatorIds.includes(String(message.from?.id))) return NextResponse.json({ ok: true });
  const replyId = message.reply_to_message?.message_id;
  const scope = telegramConfigScope(config);
  const original = Number.isSafeInteger(replyId) ? await prisma.supportMessage.findUnique({ where: { telegramScope_telegramMessageId: { telegramScope: scope, telegramMessageId: replyId! } } }) : null;
  let conversationId: string | undefined;
  if (config.useTopics && Number.isSafeInteger(message.message_thread_id)) {
    const topic = await prisma.supportTelegramTopic.findUnique({ where: { telegramScope_threadId: { telegramScope: scope, threadId: message.message_thread_id! } } });
    if (!topic || (original && original.conversationId !== topic.conversationId)) return NextResponse.json({ ok: true });
    conversationId = topic.conversationId;
  } else if (original?.sender === "CUSTOMER") conversationId = original.conversationId;
  if (!conversationId) return NextResponse.json({ ok: true });
  const text = message.text.trim().slice(0, 4000);
  if (!text) return NextResponse.json({ ok: true });
  // Unique update ID makes Telegram retries harmless; no customer ID is accepted
  // from message text. Routing uses our own saved Telegram message mapping.
  await prisma.supportMessage.upsert({ where: { telegramScope_telegramUpdateId: { telegramScope: scope, telegramUpdateId: BigInt(update.update_id as number) } }, create: { conversationId, sender: "OPERATOR", text, deliveredAt: new Date(), telegramScope: scope, telegramUpdateId: BigInt(update.update_id as number) }, update: {} });
  await prisma.supportConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
