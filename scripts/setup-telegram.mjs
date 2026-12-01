// Operator-only, run on the application server. Credentials arrive on stdin;
// stdout contains only an explicit allowlist of connection diagnostics.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

const require = createRequire(resolve(process.cwd(), "package.json"));
const { PrismaClient } = require("@prisma/client");
const ts = require("typescript");
const socks = await import(pathToFileURL(require.resolve("socks-proxy-agent")).href);
const prisma = new PrismaClient({ log: [] });
const cache = new Map();
function load(file) {
  file = resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const loadedModule = { exports: {} }; cache.set(file, loadedModule);
  const source = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  function localRequire(name) {
    if (name === "@/lib/prisma") return { prisma };
    if (name === "socks-proxy-agent") return socks;
    if (name.startsWith("@/")) return load(resolve("src", `${name.slice(2)}.ts`));
    if (name.startsWith(".")) return load(resolve(dirname(file), `${name}.ts`));
    return require(name);
  }
  new Function("require", "module", "exports", source)(localRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}
const { telegramCall } = load("src/lib/communications/telegram.ts");
const { getTelegramConfig, encryptTelegramCredentials } = load("src/lib/communications/telegram-settings.ts");
let phase = "input";
function report(data) { console.log(JSON.stringify(data)); }
try {
  let input = "";
  for await (const chunk of process.stdin) { input += chunk; if (Buffer.byteLength(input) > 8192) throw new Error("Input limit"); }
  const payload = JSON.parse(input);
  input = "";
  if (!/^\d{6,16}:[A-Za-z0-9_-]{20,100}$/.test(payload.token ?? "") || !/^-100\d{5,13}$/.test(payload.chatId ?? "")) throw new Error("Invalid setup input");
  const previous = await getTelegramConfig(true);
  const config = { token: payload.token, chatId: payload.chatId, useTopics: true, enabled: true, operatorIds: previous?.operatorIds ?? [], webhookSecret: previous?.token === payload.token ? previous.webhookSecret : randomBytes(32).toString("hex") };
  phase = "getMe";
  const bot = await telegramCall("getMe", {}, config);
  if (!bot.is_bot || !Number.isSafeInteger(bot.id)) throw new Error("Invalid bot");
  phase = "webhook-check";
  const webhook = await telegramCall("getWebhookInfo", {}, config);
  const url = "https://marketdomstroy.ru/api/chat/telegram";
  if (webhook.url && webhook.url !== url) {
    report({ ok: false, reason: "bot_has_foreign_webhook", botUsername: bot.username });
    process.exitCode = 2;
  } else {
    phase = "getChat";
    let chat;
    try { chat = await telegramCall("getChat", { chat_id: config.chatId }, config); }
    catch {
      const groups = new Map();
      if (!webhook.url) {
        try {
          const updates = await telegramCall("getUpdates", { timeout: 0, limit: 100 }, config);
          for (const update of updates) {
            const source = update.message?.chat ?? update.my_chat_member?.chat;
            if (source && ["group", "supergroup"].includes(source.type)) groups.set(String(source.id), { id: String(source.id), title: String(source.title ?? "").slice(0, 100), type: source.type, isForum: source.is_forum === true });
          }
        } catch { /* Do not delete a webhook or confirm pending updates. */ }
      }
      report({ ok: false, reason: "group_not_accessible", botUsername: bot.username, requestedChatId: config.chatId, knownGroups: [...groups.values()] });
      process.exitCode = 2;
    }
    if (chat) {
      if (String(chat.id) !== config.chatId || chat.type !== "supergroup" || !chat.is_forum) {
        report({ ok: false, reason: "group_topics_required", chatId: String(chat.id), chatType: chat.type, isForum: chat.is_forum === true });
        process.exitCode = 2;
      } else {
        phase = "bot-permissions";
        const member = await telegramCall("getChatMember", { chat_id: config.chatId, user_id: bot.id }, config);
        if (member.status !== "creator" && !(member.status === "administrator" && member.can_manage_topics)) {
          report({ ok: false, reason: "bot_cannot_manage_topics", chatId: config.chatId });
          process.exitCode = 2;
        } else {
          phase = "encrypted-settings";
          const encryptedCredentials = encryptTelegramCredentials(config.token, config.webhookSecret);
          const connected = await prisma.$transaction(async tx => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"telegram:settings"}))`;
            const data = { encryptedCredentials, chatId: config.chatId, useTopics: true, enabled: false, verifiedAt: null, botUsername: bot.username };
            await tx.supportTelegramSettings.upsert({ where: { id: "main" }, create: { id: "main", ...data }, update: data });
            try { await telegramCall("setWebhook", { url, secret_token: config.webhookSecret, allowed_updates: ["message"], max_connections: 1 }, config); }
            catch { return false; }
            await tx.supportTelegramSettings.update({ where: { id: "main" }, data: { enabled: true, verifiedAt: new Date() } });
            return true;
          }, { timeout: 35000, maxWait: 40000 });
          report({ ok: connected, reason: connected ? "connected" : "webhook_registration_failed", botUsername: bot.username, chatId: config.chatId, chatType: chat.type, isForum: true, proxyConfigured: Boolean(process.env.TELEGRAM_PROXY_URL) });
          if (!connected) process.exitCode = 2;
        }
      }
    }
  }
} catch {
  report({ ok: false, phase, reason: "setup_failed" });
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
