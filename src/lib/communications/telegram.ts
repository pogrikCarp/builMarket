import { request } from "node:https";
import { SocksProxyAgent } from "socks-proxy-agent";
import { prisma } from "@/lib/prisma";
import { getTelegramConfig, telegramConfigScope, type TelegramConfig } from "./telegram-settings";

let cachedAgent: SocksProxyAgent | undefined;
function telegramAgent() {
  const proxy = process.env.TELEGRAM_PROXY_URL;
  if (!proxy) return undefined;
  // socks5h resolves api.telegram.org through the proxy, not the ISP DNS.
  if (!/^socks5h?:\/\//.test(proxy)) throw new Error("Telegram requires a SOCKS5 proxy URL");
  return cachedAgent ??= new SocksProxyAgent(proxy, { timeout: 20000 });
}

type TelegramMethod = "sendMessage" | "getMe" | "getChat" | "getChatMember" | "setWebhook" | "getWebhookInfo" | "createForumTopic" | "reopenForumTopic";

export class TelegramApiError extends Error {
  constructor(public readonly kind: "topic_missing" | "topic_closed" | "other") { super("Telegram API request failed"); }
}

export async function telegramCall<T>(method: TelegramMethod, body: Record<string, unknown> = {}, settings?: TelegramConfig): Promise<T> {
  const config = settings ?? await getTelegramConfig();
  if (!config) throw new Error("Telegram not configured");
  const agent = telegramAgent();
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = request(`https://api.telegram.org/bot${config.token}/${method}`, { method: "POST", agent, headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } }, response => {
      const chunks: Buffer[] = [];
      let size = 0;
      response.on("data", chunk => { size += chunk.length; if (size > 65536) req.destroy(new Error("Telegram response too large")); else chunks.push(chunk); });
      response.on("end", () => {
        clearTimeout(timeout);
        try {
          const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (response.statusCode !== 200 || !result.ok) {
            const description = String(result.description ?? "");
            reject(new TelegramApiError(/TOPIC_CLOSED/i.test(description) ? "topic_closed" : /message thread not found|TOPIC_DELETED|TOPIC_ID_INVALID/i.test(description) ? "topic_missing" : "other"));
          }
          else resolve(result.result as T);
        } catch { reject(new Error("Telegram response invalid")); }
      });
    });
    const timeout = setTimeout(() => req.destroy(new Error("Telegram timeout")), 30000);
    req.on("error", () => { clearTimeout(timeout); reject(new Error("Telegram connection failed")); });
    req.end(payload);
  });
}

async function ensureTopic(conversationId: string, config: TelegramConfig) {
  const scope = telegramConfigScope(config);
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`topic:${scope}:${conversationId}`}))`;
    const existing = await tx.supportTelegramTopic.findUnique({ where: { conversationId_telegramScope: { conversationId, telegramScope: scope } } });
    if (existing) return existing.threadId;
    const topic = await telegramCall<{ message_thread_id: number }>("createForumTopic", { chat_id: config.chatId, name: `Посетитель · ${conversationId.slice(-8).toUpperCase()}`, icon_color: 9367192 }, config);
    if (!Number.isSafeInteger(topic.message_thread_id) || topic.message_thread_id < 1) throw new Error("Invalid Telegram topic");
    await tx.supportTelegramTopic.create({ data: { conversationId, telegramScope: scope, threadId: topic.message_thread_id } });
    return topic.message_thread_id;
  }, { timeout: 35000, maxWait: 40000 });
}

export async function deliverSupportMessage(id: string) {
  const config = await getTelegramConfig();
  if (!config) throw new Error("Telegram not configured");
  const initial = await prisma.supportMessage.findUnique({ where: { id } });
  if (!initial || initial.sender !== "CUSTOMER" || initial.deliveredAt) return;
  const scope = telegramConfigScope(config);
  let threadId = config.useTopics ? await ensureTopic(initial.conversationId, config) : undefined;
  async function send() {
    return prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
      const message = await tx.supportMessage.findUnique({ where: { id } });
      if (!message || message.deliveredAt) return;
      const sent = await telegramCall<{ message_id: number }>("sendMessage", {
        chat_id: config!.chatId,
        ...(threadId ? { message_thread_id: threadId } : {}),
        text: threadId ? message.text : `Чат сайта · ${message.conversationId.slice(-8).toUpperCase()}\n\n${message.text}\n\nЧтобы ответ появился на сайте, ответьте на это сообщение через «Ответить».`,
        link_preview_options: { is_disabled: true },
        ...(!threadId ? { reply_markup: { force_reply: true, selective: false } } : {}),
      }, config!);
      await tx.supportMessage.update({ where: { id }, data: { telegramScope: scope, telegramMessageId: sent.message_id, deliveredAt: new Date() } });
    }, { timeout: 35000, maxWait: 40000 });
  }
  try { await send(); }
  catch (error) {
    if (!threadId || !(error instanceof TelegramApiError)) throw error;
    if (error.kind === "topic_closed") {
      await telegramCall("reopenForumTopic", { chat_id: config.chatId, message_thread_id: threadId }, config);
    } else if (error.kind === "topic_missing") {
      await prisma.supportTelegramTopic.deleteMany({ where: { conversationId: initial.conversationId, telegramScope: scope, threadId } });
      threadId = await ensureTopic(initial.conversationId, config);
    } else throw error;
    await send();
  }
}
