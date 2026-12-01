import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { chatConfigured, telegramScope } from "@/lib/communications/config";
import { readSmallJson, secretMatches } from "@/lib/communications/requests";

export async function POST(request: Request) {
  if (!chatConfigured() || !secretMatches(request.headers.get("x-telegram-bot-api-secret-token"), process.env.TELEGRAM_WEBHOOK_SECRET)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const update = await readSmallJson(request, 65536);
  if (!update || !Number.isSafeInteger(update.update_id)) return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  const message = update.message as { chat?: { id: number }; from?: { id: number; is_bot?: boolean }; text?: unknown; reply_to_message?: { message_id: number } } | undefined;
  if (String(message?.chat?.id) !== process.env.TELEGRAM_SUPPORT_CHAT_ID || message?.from?.is_bot || typeof message?.text !== "string") return NextResponse.json({ ok: true });
  const allowed = process.env.TELEGRAM_OPERATOR_IDS?.split(",").map(value => value.trim()).filter(Boolean);
  if (allowed?.length && !allowed.includes(String(message.from?.id))) return NextResponse.json({ ok: true });
  const replyId = message.reply_to_message?.message_id;
  if (!Number.isSafeInteger(replyId)) return NextResponse.json({ ok: true });
  const scope = telegramScope();
  const original = await prisma.supportMessage.findUnique({ where: { telegramScope_telegramMessageId: { telegramScope: scope, telegramMessageId: replyId! } } });
  if (!original || original.sender !== "CUSTOMER") return NextResponse.json({ ok: true });
  const text = message.text.trim().slice(0, 4000);
  if (!text) return NextResponse.json({ ok: true });
  // Unique update ID makes Telegram retries harmless; no customer ID is accepted
  // from message text. Routing uses our own saved Telegram message mapping.
  await prisma.supportMessage.upsert({ where: { telegramScope_telegramUpdateId: { telegramScope: scope, telegramUpdateId: BigInt(update.update_id as number) } }, create: { conversationId: original.conversationId, sender: "OPERATOR", text, deliveredAt: new Date(), telegramScope: scope, telegramUpdateId: BigInt(update.update_id as number) }, update: {} });
  await prisma.supportConversation.update({ where: { id: original.conversationId }, data: { updatedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
