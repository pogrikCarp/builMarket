import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { chatConfigured } from "@/lib/communications/config";
import { rateLimited, readSmallJson, sameOrigin, secureChatCookie } from "@/lib/communications/requests";
import { deliverSupportMessage } from "@/lib/communications/telegram";

const COOKIE = "domstroy_support";
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

async function findConversation() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? prisma.supportConversation.findUnique({ where: { tokenHash: hash(token) } }) : null;
}

async function messages(conversationId?: string) {
  if (!conversationId) return [];
  const rows = await prisma.supportMessage.findMany({ where: { conversationId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 80, select: { id: true, sender: true, text: true, createdAt: true, deliveredAt: true } });
  return rows.reverse();
}

export async function GET(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const conversation = await findConversation();
  return NextResponse.json({ ready: await chatConfigured(), messages: await messages(conversation?.id) }, { headers: { "Cache-Control": "no-store, private" } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Недопустимый источник запроса" }, { status: 403 });
  const body = await readSmallJson(request);
  if (!body) return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
  if (body.website) return NextResponse.json({ ok: true });
  if (body.consent !== true) return NextResponse.json({ error: "Подтвердите согласие на обработку обращения" }, { status: 400 });
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const id = typeof body.id === "string" ? body.id : "";
  if (!text || text.length > 2000 || !/^[\da-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Напишите сообщение до 2000 символов" }, { status: 400 });
  if (!await chatConfigured()) return NextResponse.json({ error: "Чат пока подключается. Позвоните нам: +7 916 004-55-22." }, { status: 503 });

  try {
    if (await rateLimited(request, "chat-send", 12, 60000)) return NextResponse.json({ error: "Слишком много сообщений. Подождите минуту." }, { status: 429 });
    let conversation = await findConversation();
    if (!conversation) {
      const token = randomBytes(32).toString("hex");
      conversation = await prisma.supportConversation.create({ data: { tokenHash: hash(token) } });
      (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "strict", secure: secureChatCookie(request), path: "/", maxAge: 90 * 86400 });
    }
    const existing = await prisma.supportMessage.findUnique({ where: { id } });
    if (existing && (existing.conversationId !== conversation.id || existing.text !== text || existing.sender !== "CUSTOMER")) return NextResponse.json({ error: "Не удалось отправить сообщение. Обновите страницу." }, { status: 409 });
    if (!existing) await prisma.supportMessage.create({ data: { id, conversationId: conversation.id, text, sender: "CUSTOMER" } });
    await prisma.supportConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
    let pending = false;
    try { await deliverSupportMessage(id); } catch { pending = true; console.error("[support] Telegram delivery pending"); }
    return NextResponse.json({ ok: true, pending, messages: await messages(conversation.id) }, { headers: { "Cache-Control": "no-store, private" } });
  } catch {
    console.error("[support] Could not save message");
    return NextResponse.json({ error: "Не удалось отправить сообщение. Попробуйте ещё раз." }, { status: 500 });
  }
}
