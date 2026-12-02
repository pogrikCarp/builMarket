// Local integration only. Restores the original public link settings afterwards.
// No real messenger messages, accounts or catalog records are created.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";

const base = process.argv[2] ?? "http://localhost:3100";
assert.equal(new URL(base).hostname, "localhost", "local app only");
assert.equal(new URL(process.env.DATABASE_URL).hostname, "localhost", "local database only");
const prisma = new PrismaClient();
const original = await prisma.storeLinksSettings.findUnique({ where: { id: "main" } });
const cookieName = "authjs.session-token";
const cookie = await encode({ secret: process.env.AUTH_SECRET, salt: cookieName, token: { id: `qa-links-${randomUUID()}`, role: "ADMIN", email: "links-qa@example.invalid" }, maxAge: 600 });
const update = (body, extra = {}) => fetch(`${base}/api/admin/store-links`, { method: "PUT", headers: { Cookie: `${cookieName}=${cookie}`, Origin: base, "Content-Type": "application/json", ...extra }, body: JSON.stringify(body) });
const publicLinks = async () => (await (await fetch(`${base}/api/store-links`)).json()).links;
const empty = { telegramUrl: "", maxUrl: "", twoGisUrl: "" };
try {
  assert.equal((await fetch(`${base}/api/admin/store-links`, { method: "PUT", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify(empty) })).status, 403);
  assert.equal((await update(empty, { Origin: "https://unrelated.invalid" })).status, 403);
  const member = await encode({ secret: process.env.AUTH_SECRET, salt: cookieName, token: { id: "qa-member", role: "USER" }, maxAge: 600 });
  assert.equal((await update(empty, { Cookie: `${cookieName}=${member}` })).status, 403);
  for (const [field, value] of [
    ["telegramUrl", "javascript:alert(1)"], ["telegramUrl", "https://t.me.evil.invalid/shop"],
    ["telegramUrl", "https://example.invalid/shop"], ["telegramUrl", "https://t.me/shop?redirect=evil"],
    ["maxUrl", "https://max.ru@evil.invalid/u/shop"], ["maxUrl", "https://max.ru/u/name#other"],
    ["maxUrl", "https://max.ru:444/u/name"], ["twoGisUrl", "https://2gis.ru/moscow/search/Домстрой"],
  ]) assert.equal((await update({ ...empty, [field]: value })).status, 400, `${field}: ${value}`);
  const selected = { telegramUrl: "https://t.me/qa_domstroy", maxUrl: "https://max.ru/u/qa_domstroy", twoGisUrl: "https://2gis.ru/moscow/firm/70000000000000000" };
  assert.equal((await update(selected)).status, 200);
  assert.deepEqual(await publicLinks(), selected, "saved links must reach the public widget");
  let homepage = await (await fetch(base)).text();
  assert(homepage.includes(`href="${selected.twoGisUrl}"`), "2GIS appears only after an administrator supplies the card URL");
  assert(homepage.includes("https://yandex.ru/maps-reviews-widget/199069201593?comments"), "only the confirmed Yandex organization may be embedded");
  assert.equal((await update(empty)).status, 200);
  assert.deepEqual(await publicLinks(), { telegramUrl: "https://t.me/+79160045522", maxUrl: null, twoGisUrl: null });
  homepage = await (await fetch(base)).text();
  assert(!homepage.includes("Наш магазин в 2ГИС"), "missing 2GIS destination must not produce a misleading link");
  assert(homepage.includes('title="Отзывы покупателей ДомСтрой на Яндекс Картах"') && homepage.includes('loading="lazy"'));
  console.log("PASS: admin authorization, origin checks, contact URL validation, link persistence, defaults, verified Yandex widget and conditional 2GIS card.");
} finally {
  if (original) await prisma.storeLinksSettings.upsert({ where: { id: "main" }, create: original, update: original });
  else await prisma.storeLinksSettings.deleteMany({ where: { id: "main" } });
  await prisma.$disconnect();
}
