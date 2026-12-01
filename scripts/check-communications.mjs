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
const previousSettings = await prisma.supportTelegramSettings.findUnique({ where: { id: "main" } });
assert(!previousSettings, "Telegram settings must be empty in the local test database");
const nativeFetch = globalThis.fetch;
const fakeToken = "123456789:LocalFakeToken_1234567890_test";
Object.assign(process.env, { AUTH_SECRET: key, SUPPORT_CHAT_ENABLED: "true", TELEGRAM_BOT_TOKEN: fakeToken, TELEGRAM_SUPPORT_CHAT_ID: "-123456", TELEGRAM_WEBHOOK_SECRET: "x".repeat(32), TELEGRAM_OPERATOR_IDS: "444", TELEGRAM_PROXY_URL: "socks5h://127.0.0.1:9050", NEWSLETTER_ENABLED: "true", UNISENDER_API_KEY: "fake", UNISENDER_LIST_ID: "12345", CATALOG_SYNC_SECRET: key });
let providerDown = false, telegramId = 100, currentWebhook = "", newsletterCalls = 0;
let hasTopics = true, topicId = 500, failure = "", failWebhook = false, requestIP = key;
const deliveries = [];
const topics = [], reopened = [];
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
  assert(String(url).startsWith(`https://api.telegram.org/bot${fakeToken}/`));
  assert.equal(options.agent.constructor.name, "SocksProxyAgent");
  const req = new EventEmitter();
  req.destroy = error => req.emit("error", error);
  req.end = payload => setImmediate(() => {
    if (providerDown) { req.emit("error", new Error("offline")); return; }
    const body = JSON.parse(payload);
    const method = String(url).split("/").at(-1);
    let result, description;
    if (method === "sendMessage" && failure) { description = failure; failure = ""; }
    else if (method === "sendMessage") { deliveries.push(body); result = { message_id: ++telegramId }; }
    else if (method === "getMe") result = { id: 123456789, is_bot: true, username: "local_test_bot", has_topics_enabled: hasTopics };
    else if (method === "getChat") result = { id: Number(body.chat_id), type: Number(body.chat_id) > 0 ? "private" : "supergroup", is_forum: true };
    else if (method === "getChatMember") result = { status: "administrator", can_manage_topics: true };
    else if (method === "createForumTopic") { topics.push(body); result = { message_thread_id: ++topicId }; }
    else if (method === "reopenForumTopic") { reopened.push(body); result = true; }
    else if (method === "getWebhookInfo") result = { url: currentWebhook };
    else { assert.equal(method, "setWebhook"); if (failWebhook) description = "provider offline"; else { currentWebhook = body.url; result = true; } }
    const response = new PassThrough(); response.statusCode = description ? 400 : 200;
    callback(response); response.end(JSON.stringify({ ok: !description, result, description }));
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
const transport = load("src/lib/communications/telegram.ts");
const settings = load("src/lib/communications/telegram-settings.ts");
const publicStatus = load("src/lib/communications/config.ts");
const a = new Map(), b = new Map();
const make = (path, body, extra = {}) => new Request(`http://localhost:3100${path}`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3100", "x-real-ip": requestIP, ...extra }, body: JSON.stringify(body) });
const inContext = (jar, action, role) => context.run({ jar, role }, action);
const get = jar => inContext(jar, () => chat.GET(new Request("http://localhost:3100/api/chat")));
const send = (jar, text, id = randomUUID()) => inContext(jar, () => chat.POST(make("/api/chat", { id, text, consent: true })));
const update = (original, text, update_id = 1234, chatId = -123456, operator = 444, threadId) => webhook.POST(make("/api/chat/telegram", { update_id, message: { chat: { id: chatId }, from: { id: operator }, text, ...(original === undefined ? {} : { reply_to_message: { message_id: original } }), message_thread_id: threadId } }, { "x-telegram-bot-api-secret-token": "x".repeat(32) }));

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
  await prisma.supportMessage.update({ where: { id: firstId }, data: { telegramScope: "123456789:-123456" } });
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

  requestIP = `${key}-topics`;
  process.env.TELEGRAM_USE_TOPICS = "true";
  const c = new Map(), d = new Map();
  const cId = randomUUID(), dId = randomUUID();
  assert.equal((await send(c, "Topic C", cId)).status, 200);
  const cRow = await prisma.supportMessage.findUniqueOrThrow({ where: { id: cId } });
  createdConversations.push(cRow.conversationId);
  const cTopic = await prisma.supportTelegramTopic.findFirstOrThrow({ where: { conversationId: cRow.conversationId } });
  assert.equal((await send(c, "Same topic C")).status, 200);
  assert.equal(topics.length, 1, "same browser reuses a saved topic");
  assert.equal(deliveries.at(-1).message_thread_id, cTopic.threadId);
  assert.equal(deliveries.at(-1).reply_markup, undefined, "topics do not force reply-to-message mode");
  assert.equal((await send(d, "Topic D", dId)).status, 200);
  const dRow = await prisma.supportMessage.findUniqueOrThrow({ where: { id: dId } });
  createdConversations.push(dRow.conversationId);
  const dTopic = await prisma.supportTelegramTopic.findFirstOrThrow({ where: { conversationId: dRow.conversationId } });
  assert.notEqual(cTopic.threadId, dTopic.threadId);
  await update(undefined, "Normal topic reply C", 9000, -123456, 444, cTopic.threadId);
  await update(undefined, "Normal topic reply C", 9000, -123456, 444, cTopic.threadId);
  await update(undefined, "Normal topic reply D", 9001, -123456, 444, dTopic.threadId);
  const cMessages = (await (await get(c)).json()).messages;
  assert.equal(cMessages.filter(message => message.text === "Normal topic reply C").length, 1);
  assert(!cMessages.some(message => message.text.includes("reply D")));
  await update(undefined, "Unknown thread", 9002, -123456, 444, 999999);
  await update(dRow.telegramMessageId, "Cross-thread reply", 9003, -123456, 444, cTopic.threadId);
  await update(undefined, "Wrong staff in topic", 9004, -123456, 555, cTopic.threadId);
  await update(undefined, "Wrong chat in topic", 9005, -789, 444, cTopic.threadId);
  assert.equal((await (await get(c)).json()).messages.length, cMessages.length, "unknown and cross-thread responses ignored");

  const concurrent = await prisma.supportConversation.create({ data: { tokenHash: randomUUID() } });
  createdConversations.push(concurrent.id);
  const concurrentIds = [randomUUID(), randomUUID()];
  await prisma.supportMessage.createMany({ data: concurrentIds.map(id => ({ id, conversationId: concurrent.id, sender: "CUSTOMER", text: "Parallel test" })) });
  const beforeTopics = topics.length;
  await Promise.all(concurrentIds.map(id => transport.deliverSupportMessage(id)));
  assert.equal(topics.length, beforeTopics + 1, "concurrent first deliveries create one topic");
  const beforeRetry = deliveries.length;
  await Promise.all(concurrentIds.map(id => transport.deliverSupportMessage(id)));
  assert.equal(deliveries.length, beforeRetry, "concurrent delivered retries are idempotent");
  failure = "Bad Request: TOPIC_CLOSED";
  await send(c, "Reopen topic C");
  assert.equal(reopened.at(-1).message_thread_id, cTopic.threadId);
  failure = "Bad Request: message thread not found";
  await send(c, "Replace deleted topic C");
  const replaced = await prisma.supportTelegramTopic.findFirstOrThrow({ where: { conversationId: cRow.conversationId } });
  assert.notEqual(replaced.threadId, cTopic.threadId);
  assert.equal(deliveries.at(-1).message_thread_id, replaced.threadId);
  console.log("PASS: topic reuse, visitor isolation, ordinary topic replies, concurrent creation and missing/closed topic recovery");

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

  const candidate = { token: fakeToken, chatId: "1234567890", useTopics: true };
  assert.equal((await inContext(a, () => admin.POST(make("/api/admin/communications", candidate)))).status, 403);
  assert.equal((await inContext(a, () => admin.GET())).status, 403);
  assert.equal((await inContext(a, () => admin.POST(make("/api/admin/communications", candidate, { origin: "https://other.invalid" })), "ADMIN")).status, 403);
  assert.equal((await inContext(a, () => admin.POST(make("/api/admin/communications", { ...candidate, token: "invalid" })), "ADMIN")).status, 400);
  hasTopics = false;
  const topicsDisabled = await inContext(a, () => admin.POST(make("/api/admin/communications", candidate)), "ADMIN");
  assert.equal(topicsDisabled.status, 400);
  assert((await topicsDisabled.json()).error.includes("BotFather"));
  assert.equal(await prisma.supportTelegramSettings.count(), 0);
  hasTopics = true;
  currentWebhook = "https://other.invalid/receiver";
  assert.equal((await inContext(a, () => admin.POST(make("/api/admin/communications", candidate)), "ADMIN")).status, 409);
  assert.equal(await prisma.supportTelegramSettings.count(), 0);
  currentWebhook = "";
  failWebhook = true;
  const failedSetup = await inContext(a, () => admin.POST(make("/api/admin/communications", candidate)), "ADMIN");
  assert.equal(failedSetup.status, 502);
  assert.equal((await failedSetup.json()).tokenStored, true);
  assert.equal(await settings.getTelegramConfig(), null, "failed setup is disabled without falling back to environment");
  failWebhook = false;
  const setup = await inContext(a, () => admin.POST(make("/api/admin/communications", { ...candidate, token: "" })), "ADMIN");
  assert.equal(setup.status, 200, "saved token can be reused");
  const setupText = await setup.text();
  assert(!setupText.includes(fakeToken)); assert(!setupText.includes("webhookSecret"));
  assert(currentWebhook.endsWith("/api/chat/telegram"));
  const stored = await prisma.supportTelegramSettings.findUniqueOrThrow({ where: { id: "main" } });
  assert(!stored.encryptedCredentials.includes(fakeToken));
  assert(stored.encryptedCredentials.startsWith("v1."));
  assert.equal((await settings.getTelegramConfig()).token, fakeToken);
  assert.equal((await settings.getTelegramConfig()).chatId, candidate.chatId, "positive personal chat ID supported");
  assert.equal((await publicStatus.publicCommunicationStatus()).chat, true);
  const personal = new Map(), personalId = randomUUID();
  assert.equal((await send(personal, "Personal chat topic", personalId)).status, 200);
  const personalRow = await prisma.supportMessage.findUniqueOrThrow({ where: { id: personalId } });
  createdConversations.push(personalRow.conversationId);
  assert.equal(deliveries.at(-1).chat_id, candidate.chatId);
  const personalThread = deliveries.at(-1).message_thread_id;
  const personalConfig = await settings.getTelegramConfig();
  const personalUpdate = { update_id: 10000, message: { chat: { id: Number(candidate.chatId) }, from: { id: 444 }, message_thread_id: personalThread, text: "Private topic answer" } };
  assert.equal((await webhook.POST(make("/api/chat/telegram", personalUpdate, { "x-telegram-bot-api-secret-token": "wrong" }))).status, 403);
  assert.equal((await webhook.POST(make("/api/chat/telegram", personalUpdate, { "x-telegram-bot-api-secret-token": personalConfig.webhookSecret }))).status, 200);
  assert((await (await get(personal)).json()).messages.some(message => message.text === "Private topic answer"), "database credentials route ordinary private-topic answers");
  const adminState = await inContext(a, () => admin.GET(), "ADMIN");
  assert.equal(adminState.headers.get("cache-control"), "no-store");
  const stateText = await adminState.text();
  assert(!stateText.includes(fakeToken)); assert(!stateText.includes("encryptedCredentials")); assert(!stateText.includes("webhookSecret"));
  const originalKey = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = randomUUID();
  assert.equal(await settings.getTelegramConfig(), null, "wrong encryption key fails closed");
  process.env.AUTH_SECRET = originalKey;
  await prisma.supportTelegramSettings.update({ where: { id: "main" }, data: { encryptedCredentials: `${stored.encryptedCredentials.slice(0, -8)}tampered` } });
  assert.equal(await settings.getTelegramConfig(), null, "tampered ciphertext fails authentication");
  console.log("PASS: admin authorization, bot takeover guard, SOCKS5, private topics validation, encrypted token storage and secret-free API");
} finally {
  globalThis.fetch = nativeFetch;
  await prisma.supportConversation.deleteMany({ where: { id: { in: createdConversations } } });
  await prisma.newsletterConsent.deleteMany({ where: { email } });
  await prisma.supportTelegramSettings.deleteMany({ where: { id: "main" } });
  const newKeys = (await prisma.communicationRateLimit.findMany({ select: { key: true } })).filter(row => !beforeLimits.has(row.key)).map(row => row.key);
  await prisma.communicationRateLimit.deleteMany({ where: { key: { in: newKeys } } });
  await prisma.$disconnect();
}
