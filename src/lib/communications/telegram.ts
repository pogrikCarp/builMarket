import { request } from "node:https";
import { SocksProxyAgent } from "socks-proxy-agent";
import { prisma } from "@/lib/prisma";
import { telegramScope } from "./config";

let cachedAgent: SocksProxyAgent | undefined;
function telegramAgent() {
  const proxy = process.env.TELEGRAM_PROXY_URL;
  if (!proxy) return undefined;
  // socks5h resolves api.telegram.org through the proxy, not the ISP DNS.
  if (!/^socks5h?:\/\//.test(proxy)) throw new Error("Telegram requires a SOCKS5 proxy URL");
  return cachedAgent ??= new SocksProxyAgent(proxy, { timeout: 20000 });
}

export function telegramCall<T>(method: "sendMessage" | "getMe" | "setWebhook" | "getWebhookInfo", body: Record<string, unknown> = {}): Promise<T> {
  if (!process.env.TELEGRAM_BOT_TOKEN) throw new Error("Telegram not configured");
  const agent = telegramAgent();
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = request(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, { method: "POST", agent, headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } }, response => {
      const chunks: Buffer[] = [];
      let size = 0;
      response.on("data", chunk => { size += chunk.length; if (size > 65536) req.destroy(new Error("Telegram response too large")); else chunks.push(chunk); });
      response.on("end", () => {
        clearTimeout(timeout);
        try {
          const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (response.statusCode !== 200 || !result.ok) reject(new Error("Telegram API request failed"));
          else resolve(result.result as T);
        } catch { reject(new Error("Telegram response invalid")); }
      });
    });
    const timeout = setTimeout(() => req.destroy(new Error("Telegram timeout")), 30000);
    req.on("error", () => { clearTimeout(timeout); reject(new Error("Telegram connection failed")); });
    req.end(payload);
  });
}

export async function deliverSupportMessage(id: string) {
  // A transaction lock prevents the maintenance task and HTTP request from
  // forwarding the same pending message concurrently.
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
    const message = await tx.supportMessage.findUnique({ where: { id } });
    if (!message || message.sender !== "CUSTOMER" || message.deliveredAt) return;
    const sent = await telegramCall<{ message_id: number }>("sendMessage", {
      chat_id: process.env.TELEGRAM_SUPPORT_CHAT_ID,
      text: `Чат сайта · ${message.conversationId.slice(-8).toUpperCase()}\n\n${message.text}\n\nЧтобы ответ появился на сайте, ответьте на это сообщение через «Ответить».`,
      link_preview_options: { is_disabled: true },
      reply_markup: { force_reply: true, selective: false },
    });
    await tx.supportMessage.update({ where: { id }, data: { telegramScope: telegramScope(), telegramMessageId: sent.message_id, deliveredAt: new Date() } });
  }, { timeout: 35000, maxWait: 40000 });
}
