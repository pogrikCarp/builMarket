// Local integration checks. Run with --env-file=.env against npm start -- --port 3100.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";

const base = new URL(process.env.BANNER_TEST_URL || "http://127.0.0.1:3100");
assert(["localhost", "127.0.0.1"].includes(base.hostname));
assert(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL).hostname));
const prisma = new PrismaClient();
const key = `season-check-${randomUUID()}`;
const parentId = `${key}-parent`, childId = `${key}-child`, emptyId = `${key}-empty`;
const cheapId = `${key}-cheap`, expensiveId = `${key}-expensive`;
const folderHref = id => `https://api.moysklad.ru/api/remap/1.2/entity/productfolder/${id}`;
const original = await prisma.headerCampaign.findUnique({ where: { id: "main" } });
const sessionName = "authjs.session-token";
const admin = { Cookie: `${sessionName}=${await encode({ secret: process.env.AUTH_SECRET, salt: sessionName, token: { id: key, role: "ADMIN" }, maxAge: 600 })}`, "Content-Type": "application/json" };
const get = async route => (await fetch(new URL(route, base))).json();
const put = body => fetch(new URL("/api/admin/header-campaign", base), { method: "PUT", headers: admin, body: JSON.stringify(body) });
try {
  for (const [id, name, parentHref] of [[parentId, key, null], [childId, "Крепежные уголоки", folderHref(parentId)], [emptyId, `${key}-Пневмоинструмент`, null]]) {
    await prisma.catalogFolder.create({ data: { id, name, href: folderHref(id), parentHref } });
  }
  for (const [id, name, price] of [[cheapId, `Фонарь ${key}`, 190000], [expensiveId, `Шуруповерт ${key}`, 450000]]) {
    await prisma.catalogProduct.create({ data: { id, name, price, quantity: 2, entityType: "product", folderId: childId, images: [], attributes: [], searchText: name.toLowerCase() } });
  }
  const folders = (await get("/api/moysklad/folders")).rows;
  assert(folders.some(folder => folder.id === parentId), "parents with occupied descendants stay visible");
  assert.equal(folders.find(folder => folder.id === childId).name, "Крепежные уголки");
  assert(!folders.some(folder => folder.id === emptyId), "truly empty category is hidden");
  assert.equal((await prisma.catalogFolder.findUnique({ where: { id: childId } })).name, "Крепежные уголоки", "source mirror unchanged");
  console.log("PASS: empty-category visibility, ancestor chain and display-only spelling correction");

  const giftPage = await (await fetch(new URL("/promo?view=gifts&budget=3000", base))).text();
  assert(giftPage.includes(`href="/catalog/${cheapId}"`), "gift within budget is rendered");
  assert(!giftPage.includes(`href="/catalog/${expensiveId}"`), "over-budget gift is excluded");
  await prisma.catalogProduct.update({ where: { id: cheapId }, data: { quantity: 0 } });
  const soldOutPage = await (await fetch(new URL("/promo?view=gifts&budget=3000", base))).text();
  assert(!soldOutPage.includes(`href="/catalog/${cheapId}"`), "sold-out gift excluded");
  assert((await get("/api/moysklad/folders")).rows.some(folder => folder.id === childId), "stock zero is not an empty category");
  console.log("PASS: real price shelves, stock filtering and zero-stock category preservation");

  const past = new Date(Date.now() - 60000).toISOString();
  const future = new Date(Date.now() + 86400000).toISOString();
  await prisma.promoItem.create({ data: { id: key, productId: cheapId, oldPrice: 3000, endsAt: new Date(past) } });
  assert(!(await get("/api/promo")).items.some(item => item.promoId === key), "expired promo hidden");
  const patch = body => fetch(new URL(`/api/admin/promo/${key}`, base), { method: "PATCH", headers: admin, body: JSON.stringify(body) });
  assert.equal((await patch({ endsAt: "invalid" })).status, 400);
  assert.equal((await patch({ endsAt: future })).status, 200);
  const item = (await get("/api/promo")).items.find(item => item.promoId === key);
  assert.equal(item.endsAt, future);
  assert.equal(item.discount, 37);
  assert.equal(item.oldPrice, 300000);
  assert.equal((await fetch(new URL(`/api/admin/promo/${key}`, base), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endsAt: future }) })).status, 403);
  console.log("PASS: deadline persistence, expired offers, discount arithmetic and admin authorization");

  const campaign = { theme: "new-year", customImage: null, customTitle: "Новогодняя подборка", buttonLabel: "", endsAt: past, saleEndsAt: future };
  assert.equal((await put(campaign)).status, 200);
  assert.equal((await get("/api/header-campaign")).campaign.theme, "none", "expired decoration hidden");
  const saved = await (await fetch(new URL("/api/admin/header-campaign", base), { headers: admin })).json();
  assert.equal(saved.campaign.theme, "new-year", "operator can edit expired decoration");
  assert.equal(saved.campaign.saleEndsAt, future);
  assert.equal((await put({ ...campaign, endsAt: "invalid" })).status, 400);
  console.log("PASS: independent decoration/sale deadlines and invalid-date rejection");
} finally {
  await prisma.promoItem.deleteMany({ where: { id: key } });
  await prisma.catalogProduct.deleteMany({ where: { id: { in: [cheapId, expensiveId] } } });
  await prisma.catalogFolder.deleteMany({ where: { id: { in: [parentId, childId, emptyId] } } });
  if (original) await prisma.headerCampaign.upsert({ where: { id: "main" }, create: original, update: original });
  else await prisma.headerCampaign.deleteMany({ where: { id: "main" } });
  await prisma.$disconnect();
}
