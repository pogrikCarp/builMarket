// Real local PostgreSQL + actual route handlers, with external transport mocked.
// No real email, Telegram messages or API credentials are used.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import ts from "typescript";
import { PrismaClient } from "@prisma/client";

assert(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL).hostname), "local database only");
const require = createRequire(import.meta.url);
const prisma = new PrismaClient();
const key = randomUUID();
const email = `check-${key}@example.test`;
const beforeLimits = new Set((await prisma.communicationRateLimit.findMany({ select: { key: true } })).map(row => row.key));
const createdConversations = [];
const nativeFetch = globalThis.fetch;
Object.assign(process.env, { AUTH_SECRET: key, SUPPORT_CHAT_ENABLED: "true", TELEGRAM_BOT_TOKEN: "test:fake", TELEGRAM_SUPPORT_CHAT_ID: "-123456", TELEGRAM_WEBHOOK_SECRET: "x".repeat(32), TELEGRAM_OPERATOR_IDS: "444", TELEGRAM_PROXY_URL: "socks5h://127.0.0.1:9050", NEWSLETTER_ENABLED: "true", UNISENDER_API_KEY: "fake", UNISENDER_LIST_ID: "12345", CATALOG_SYNC_SECRET: key });
let providerDown = false, telegramId = 100, currentWebhook = "", newsletterCalls = 0;
const deliveries = [];
const context = new AsyncLocalStorage();
const cache = new Map();

globalThis.fetch = async (url, options) => {
  assert.equal(String(url), "https://api.unisender.com/ru/api/subscribe?format=json");
  const params = options.body;
  assert.equal(params.get("double_optin"), "0");
  assert.equal(params.get("fields[email]"), email);
  assert.equal(params.get("list_ids"), "12345");
  newsletterCalls++;
  return Response.json({ result: { person_id: 123 } });
};

const mockHttps = { request(url, options, callback) {
  assert(String(url).startsWith("https://api.telegram.org/bottest:fake/"));
  assert.equal(options.agent.constructor.name, "SocksProxyAgent");
  const req = new EventEmitter();
  req.destroy = error => req.emit("error", error);
  req.end = payload => setImmediate(() => {
    if (providerDown) { req.emit("error", new Error("offline")); return; }
    const body = JSON.parse(payload);
    const method = String(url).split("/").at(-1);
    let result;
    if (method === "sendMessage") { deliveries.push(body); result = { message_id: ++telegramId }; }
    else if (method === "getMe") result = { username: "local_test_bot" };
    else if (method === "getWebhookInfo") result = { url: currentWebhook };
    else { assert.equal(method, "setWebhook"); currentWebhook = body.url; result = true; }
    const response = new PassThrough(); response.statusCode = 200;
    callback(response); response.end(JSON.stringify({ ok: true, result }));
  });
  return req;
} };

function load(file) {
  file = resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const loadedModule = { exports: {} }; cache.set(file, loadedModule);
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const localRequire = name => {
    if (name === "@/lib/prisma") return { prisma };
    if (name === "@/auth") return { auth: async () => ({ user: { role: context.getStore()?.role ?? "USER" } }) };
    if (name === "next/headers") return { cookies: async () => ({ get: name => context.getStore().jar.get(name), set: (name, value, options) => { assert(options.httpOnly); assert.equal(options.sameSite, "strict"); context.getStore().jar.set(name, { value }); } }) };
    if (name === "node:https") return mockHttps;
    if (name.startsWith("@/")) return load(resolve("src", `${name.slice(2)}.ts`));
    if (name.startsWith(".")) return load(resolve(dirname(file), `${name}.ts`));
    return require(name);
  };
  new Function("require", "module", "exports", compiled)(localRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

const chat = load("src/app/api/chat/route.ts");
const webhook = load("src/app/api/chat/telegram/route.ts");
const newsletter = load("src/app/api/newsletter/route.ts");
const maintenance = load("src/app/api/communications/maintenance/route.ts");
const admin = load("src/app/api/admin/communications/route.ts");
const requests = load("src/lib/communications/requests.ts");
const a = new Map(), b = new Map();
const make = (path, body, extra = {}) => new Request(`http://localhost:3100${path}`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3100", "x-real-ip": key, ...extra }, body: JSON.stringify(body) });
const inContext = (jar, action, role) => context.run({ jar, role }, action);
const get = jar => inContext(jar, () => chat.GET(new Request("http://localhost:3100/api/chat")));
const send = (jar, text, id = randomUUID()) => inContext(jar, () => chat.POST(make("/api/chat", { id, text, consent: true })));
const update = (original, text, update_id = 1234, chatId = -123456, operator = 444) => webhook.POST(make("/api/chat/telegram", { update_id, message: { chat: { id: chatId }, from: { id: operator }, text, reply_to_message: { message_id: original } } }, { "x-telegram-bot-api-secret-token": "x".repeat(32) }));

try {
  assert(requests.sameOrigin(new Request("http://localhost:3100/api/newsletter", { headers: { origin: "http://127.0.0.1:3100", host: "127.0.0.1:3100" } })), "Next internal hostname differs from browser Host");
  assert(!requests.sameOrigin(new Request("http://localhost:3100/api/newsletter", { headers: { origin: "http://other.invalid", host: "127.0.0.1:3100" } })));
  const nodeEnv = process.env.NODE_ENV; process.env.NODE_ENV = "production";
  assert(requests.secureChatCookie(new Request("http://localhost:4001/api/chat", { headers: { host: "marketdomstroy.ru" } })), "secure production cookie behind TLS proxy");
  assert(!requests.secureChatCookie(new Request("http://localhost:3100/api/chat", { headers: { host: "127.0.0.1:3100" } })));
  if (nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = nodeEnv;
  assert.equal((await chat.POST(make("/api/chat", { id: randomUUID(), text: "hello", consent: true }, { origin: "https://other.invalid" }))).status, 403);
  assert.equal((await chat.POST(make("/api/chat", { id: randomUUID(), text: "hello" }))).status, 400);
  assert.equal((await chat.POST(make("/api/chat", { id: randomUUID(), text: "x".repeat(2001), consent: true }))).status, 400);
  assert.equal((await chat.POST(make("/api/chat", { id: randomUUID(), text: "x".repeat(9000), consent: true }))).status, 400);
  const firstId = randomUUID();
  assert.equal((await send(a, "Customer A", firstId)).status, 200);
  const first = await prisma.supportMessage.findUniqueOrThrow({ where: { id: firstId } });
  createdConversations.push(first.conversationId);
  assert(first.deliveredAt); assert.equal(first.telegramMessageId, 101);
  assert.equal(deliveries[0].chat_id, "-123456");
  assert.equal((await send(a, "Customer A", firstId)).status, 200);
  assert.equal(deliveries.length, 1, "idempotent browser resend");
  assert.deepEqual((await (await get(b)).json()).messages, [], "another browser sees no messages");
  assert.equal((await update(101, "Reply A")).status, 200);
  assert.equal((await update(101, "Reply A")).status, 200);
  assert.equal((await (await get(a)).json()).messages.length, 2, "webhook deduplicated");
  assert.equal((await update(101, "Wrong staff", 2222, -123456, 555)).status, 200);
  assert.equal((await update(101, "Wrong group", 3333, -789)).status, 200);
  assert.equal((await (await get(a)).json()).messages.length, 2);
  assert.equal((await webhook.POST(make("/api/chat/telegram", { update_id: 4444 }))).status, 403);
  assert.equal((await webhook.POST(make("/api/chat/telegram", { update_id: 45678, message: { chat: { id: -123456 }, from: { id: 444 }, text: "Ответ ".repeat(500), reply_to_message: { message_id: 101, text: "Вопрос ".repeat(300) } } }, { "x-telegram-bot-api-secret-token": "x".repeat(32) }))).status, 200, "UTF-8 webhook with quoted message exceeds public form limit but fits Telegram limit");
  await prisma.supportMessage.update({ where: { id: firstId }, data: { telegramScope: "previous-bot:-123456" } });
  await update(101, "Reply to retired bot must not be routed", 45679);
  assert(!(await (await get(a)).json()).messages.some(message => message.text.includes("retired bot")));
  await prisma.supportMessage.update({ where: { id: firstId }, data: { telegramScope: "test:-123456" } });
  assert.equal((await send(b, "Customer B")).status, 200);
  const other = await (await get(b)).json();
  const otherRow = await prisma.supportMessage.findUniqueOrThrow({ where: { id: other.messages[0].id } });
  createdConversations.push(otherRow.conversationId);
  await update(otherRow.telegramMessageId, "Reply B", 5555);
  assert(!(await (await get(a)).json()).messages.some(message => message.text.includes("Reply B")), "reply isolation");
  assert.equal((await send(b, "Customer A", firstId)).status, 409, "cannot reuse another conversation message");
  const pendingId = randomUUID(); providerDown = true;
  assert.equal((await (await send(a, "Queued message", pendingId)).json()).pending, true);
  assert.equal((await prisma.supportMessage.findUniqueOrThrow({ where: { id: pendingId } })).deliveredAt, null);
  providerDown = false;
  assert.equal((await maintenance.POST(make("/api/communications/maintenance", {}))).status, 403);
  assert.equal((await maintenance.POST(make("/api/communications/maintenance", {}, { authorization: `Bearer ${key}` }))).status, 200);
  assert((await prisma.supportMessage.findUniqueOrThrow({ where: { id: pendingId } })).deliveredAt);
  let limited = false;
  for (let attempt = 0; attempt < 15; attempt++) {
    if ((await send(a, "Customer A", firstId)).status === 429) { limited = true; break; }
  }
  assert(limited, "persisted public-form rate limit");
  console.log("PASS: separate browsers, two-way replies, webhook authorization, retry deduplication and pending delivery");

  assert.equal((await newsletter.POST(make("/api/newsletter", { email, consent: false }))).status, 400);
  assert.equal((await newsletter.POST(make("/api/newsletter", { email: "bad", consent: true }))).status, 400);
  process.env.NEWSLETTER_ENABLED = "false";
  assert.equal((await newsletter.POST(make("/api/newsletter", { email, consent: true }))).status, 503);
  assert.equal(await prisma.newsletterConsent.count({ where: { email } }), 0);
  process.env.NEWSLETTER_ENABLED = "true";
  assert.equal((await newsletter.POST(make("/api/newsletter", { email, consent: true }))).status, 200);
  assert.equal((await newsletter.POST(make("/api/newsletter", { email, consent: true }))).status, 200);
  assert.equal(newsletterCalls, 1, "repeat form does not resend opt-in within 15 minutes");
  const consent = await prisma.newsletterConsent.findUniqueOrThrow({ where: { email } });
  assert.equal(consent.consentVersion, "2026-12-01"); assert(consent.submittedAt);
  console.log("PASS: explicit consent, disabled-service behavior, double opt-in and minimum consent record");

  assert.equal((await inContext(a, () => admin.POST(make("/api/admin/communications", {})))).status, 403);
  currentWebhook = "https://other.invalid/receiver";
  assert.equal((await inContext(a, () => admin.POST(make("/api/admin/communications", {})), "ADMIN")).status, 409);
  currentWebhook = "";
  assert.equal((await inContext(a, () => admin.POST(make("/api/admin/communications", {})), "ADMIN")).status, 200);
  assert(currentWebhook.endsWith("/api/chat/telegram"));
  console.log("PASS: admin authorization, bot takeover guard, SOCKS5 transport and webhook setup");
} finally {
  globalThis.fetch = nativeFetch;
  await prisma.supportConversation.deleteMany({ where: { id: { in: createdConversations } } });
  await prisma.newsletterConsent.deleteMany({ where: { email } });
  const newKeys = (await prisma.communicationRateLimit.findMany({ select: { key: true } })).filter(row => !beforeLimits.has(row.key)).map(row => row.key);
  await prisma.communicationRateLimit.deleteMany({ where: { key: { in: newKeys } } });
  await prisma.$disconnect();
}
