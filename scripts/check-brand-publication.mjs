// Run against a LOCAL running app: node --env-file=.env scripts/check-brand-publication.mjs
// Creates only named QA brand/banner fixtures; catalog products/folders are read-only.
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";

const base = process.argv[2] ?? "http://localhost:3100";
assert.equal(new URL(base).hostname, "localhost", "QA must run locally");
assert.equal(new URL(process.env.DATABASE_URL).hostname, "localhost", "QA database must be local");
const prisma = new PrismaClient();
const slug = `qa-brand-${randomUUID()}`;
const legacyId = `qa-legacy-${randomUUID()}`;
const legacySlug = `brand-${legacyId}`;
let artellaBannerId;
const gravelBannerId = `qa-gravel-${randomUUID()}`;
const catalogHash = async () => createHash("sha256").update(JSON.stringify({
  products: await prisma.catalogProduct.findMany({ orderBy: { id: "asc" } }),
  folders: await prisma.catalogFolder.findMany({ orderBy: { id: "asc" } }),
})).digest("hex");
const before = await catalogHash();
const originalArtella = await prisma.brandProfile.findUnique({ where: { slug: "artella" } });
const cookieName = "authjs.session-token";
const cookie = await encode({ secret: process.env.AUTH_SECRET, salt: cookieName,
  token: { id: "local-brand-qa", email: "local-qa@example.invalid", role: "ADMIN" }, maxAge: 600 });
const request = (path, method = "GET", body) => fetch(`${base}${path}`, {
  method, headers: { Cookie: `${cookieName}=${cookie}`, "Content-Type": "application/json" },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
const html = async path => (await fetch(`${base}${path}`)).text();
const payload = { name: "Проверка публикации бренда", logo: "/comp/edon.jpg", tagline: "Тестовая страница",
  description: ["Первый абзац.", "Второй абзац."], categories: ["Инструменты"], advantages: ["Подборка"],
  searchTerm: "Edon", productIds: [], active: true, showOnHome: true, sortOrder: 9000,
  seoTitle: "QA Brand SEO", seoDescription: "QA description" };

try {
  const managed = await (await request("/api/admin/brands")).json();
  const artella = managed.brands.find(brand => brand.slug === "artella");
  assert(artella?.active && artella.showOnHome, "Artella must be published and editable in the existing brand constructor");
  assert.equal(artella.searchTerm, "Artella");
  assert.equal(artella.logo, "/brands/artella/logo.png");
  assert.equal((await request("/api/admin/brands/artella", "PUT", { ...artella, tagline: "Artella QA edit", logo: "/comp/edon.jpg" })).status, 200);
  assert((await html("/brands/artella")).includes("Artella QA edit"), "Admin edits to the built-in Artella page must be visible");
  if (originalArtella) await prisma.brandProfile.update({ where: { slug: "artella" }, data: originalArtella });
  else await prisma.brandProfile.delete({ where: { slug: "artella" } });
  assert((await html("/brands/artella")).includes("Смесители для кухни и ванной"));
  assert((await html("/brands")).includes('href="/brands/artella"'));
  assert((await html("/sitemap.xml")).includes("/brands/artella</loc>"));
  assert((await (await request("/admin/brands")).text()).includes("Artella"), "The brand constructor must list Artella");
  const homepage = await html("/");
  assert(homepage.includes('aria-label="2 из 4: Artella"'), "Artella must be the second visible slide");
  assert(homepage.includes('aria-label="3 из 4: Щебень и песок"'), "Moving Artella must preserve gravel identity");
  assert(homepage.includes('aria-label="4 из 4: Технониколь"'), "Moving Artella must preserve roofing identity");
  assert(homepage.includes("%2Fbrands%2Fartella%2Fmobile-campaign.png"), "The protected mobile artwork must be rendered");
  await prisma.banner.create({ data: { id: gravelBannerId, type: "HERO", sortOrder: 1, title: "Gravel upload binding QA", image: "/comp/makita.jpg", link: "/catalog?q=gravel-qa" } });
  const withGravelUpload = await html("/");
  const gravelArticle = withGravelUpload.split('aria-label="3 из 4: Щебень и песок"')[1]?.split('aria-label="4 из 4: Технониколь"')[0];
  assert(gravelArticle?.includes("%2Fcomp%2Fmakita.jpg") && gravelArticle.includes('href="/catalog?q=gravel-qa"'), "An existing slot 1 upload and link must follow gravel to visible position 3");
  await prisma.banner.delete({ where: { id: gravelBannerId } });
  assert.equal(await prisma.banner.count({ where: { type: "HERO", sortOrder: 3 } }), 0, "Artella banner QA requires an empty local override slot");
  const replacement = await request("/api/admin/banners", "POST", { type: "HERO", title: "Artella banner QA", sortOrder: 3, image: "/comp/edon.jpg", link: "/brands/artella", active: true });
  assert.equal(replacement.status, 201);
  artellaBannerId = (await replacement.json()).banner.id;
  let content = (await (await request("/api/admin/banners")).json()).banners;
  assert.equal(content.find(banner => banner.id === artellaBannerId).image, "/comp/edon.jpg", "Admin can replace the Artella artwork");
  assert.equal((await request(`/api/admin/banners/${artellaBannerId}`, "PATCH", { link: "/catalog?q=Artella" })).status, 200);
  content = (await (await request("/api/admin/banners")).json()).banners;
  assert.equal(content.find(banner => banner.id === artellaBannerId).link, "/catalog?q=Artella", "Admin can edit its destination");
  assert.equal((await request(`/api/admin/banners/${artellaBannerId}`, "PATCH", { mobileImage: "https://example.com/image.jpg" })).status, 400);
  assert.equal((await request("/api/admin/banners", "POST", { type: "HERO", title: "Invalid mobile image", mobileImage: "//example.com/image.jpg" })).status, 400);
  assert.equal((await request(`/api/admin/banners/${artellaBannerId}`, "PATCH", { mobileImage: "/comp/redbo.jpg?mobile-qa=1" })).status, 400, "Unsupported local image query strings must be rejected");
  const mobileImage = "/comp/redbo.jpg";
  let edited = await (await request(`/api/admin/banners/${artellaBannerId}`, "PATCH", { mobileImage })).json();
  assert.equal(edited.banner.mobileImage, mobileImage);
  assert.equal(edited.banner.image, "/comp/edon.jpg", "Mobile replacement must preserve desktop artwork");
  const artellaArticle = (await html("/")).split('aria-label="2 из 4: Artella"')[1]?.split('aria-label="3 из 4: Щебень и песок"')[0];
  assert(artellaArticle?.includes("%2Fcomp%2Fredbo.jpg"), "The mobile upload must reach the correct storefront slide");
  edited = await (await request(`/api/admin/banners/${artellaBannerId}`, "PATCH", { image: null })).json();
  assert.equal(edited.banner.mobileImage, mobileImage, "Desktop reset must preserve the mobile image");
  assert.equal(edited.banner.link, "/catalog?q=Artella", "Image reset must preserve the link");
  edited = await (await request(`/api/admin/banners/${artellaBannerId}`, "PATCH", { mobileImage: null })).json();
  assert.equal(edited.banner.mobileImage, null);
  assert((await html("/")).includes("%2Fbrands%2Fartella%2Fmobile-campaign.png"), "Mobile reset must restore the protected generated image");
  assert.equal((await request(`/api/admin/banners/${artellaBannerId}`, "DELETE")).status, 200);
  assert((await html("/")).includes("%2Fbrands%2Fartella%2Fbanner-v2.png"), "Reset must restore the protected Artella banner");
  assert.equal((await fetch(`${base}/api/admin/banners/${artellaBannerId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mobileImage }) })).status, 403, "Mobile uploads require administrator authorization");
  for (const [path, method, body] of [["/api/admin/brands", "GET"], ["/api/admin/brands", "POST", payload], [`/api/admin/brands/${slug}`, "PUT", payload]]) {
    const result = await fetch(`${base}${path}`, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
    assert.equal(result.status, 403, `${method} must require admin`);
  }
  assert.equal((await request("/api/admin/brands", "POST", { ...payload, slug, logo: "https://example.com/logo.png" })).status, 400);
  const selected = await prisma.catalogProduct.findFirstOrThrow({ where: { archived: false, name: { contains: "Edon", mode: "insensitive" } } });
  payload.productIds = [selected.id];
  assert.equal((await request("/api/admin/brands", "POST", { ...payload, slug })).status, 201);
  assert.equal((await request("/api/admin/brands", "POST", { ...payload, slug })).status, 409, "Duplicate slugs must not overwrite a page");
  let page = await html(`/brands/${slug}`);
  assert(page.includes("QA Brand SEO") && page.includes("QA description"));
  assert(page.includes(`/brands/${slug}`) && page.includes('"@type":"Brand"'));
  assert(page.includes(`/catalog/${selected.id}`), "Selected catalog product must appear");
  assert(page.includes("/catalog?q=Edon"), "Brand must link to filtered catalog");
  assert(page.includes("Первый абзац.") && page.includes("Второй абзац."));
  assert((await html("/")).includes(`href="/brands/${slug}"`), "Homepage logo must be a link");
  let sitemap = await html("/sitemap.xml");
  assert(sitemap.includes(`/brands/${slug}</loc>`) && sitemap.includes("<lastmod>"));
  const ids = await prisma.catalogProduct.findMany({ where: { archived: false }, select: { id: true } });
  assert(ids.every(product => sitemap.includes(`/catalog/${product.id}</loc>`)), "Every active local product must be in sitemap");
  assert((await html("/robots.txt")).includes("/sitemap.xml"));
  assert.equal((await request(`/api/admin/brands/${slug}`, "PUT", { ...payload, productIds: [], showOnHome: false })).status, 200);
  assert(!(await html("/")).includes(`href="/brands/${slug}"`));
  assert((await html("/brands")).includes(`href="/brands/${slug}"`));
  assert((await html(`/brands/${slug}`)).includes("Популярные товары"), "Automatic selection must use existing catalog search");

  // Existing logo-only brands also get linked pages and can be edited in place.
  await prisma.banner.create({ data: { id: legacyId, type: "BRAND", title: "Legacy QA", image: "/comp/edon.jpg", sortOrder: 5 } });
  assert((await html("/")).includes(`href="/brands/${legacySlug}"`));
  assert((await html(`/brands/${legacySlug}`)).includes("Legacy QA"));
  const withLegacy = await (await request("/api/admin/brands")).json();
  assert.equal(withLegacy.brands.find(brand => brand.slug === "artella").logo, "/brands/artella/logo.png", "A new built-in brand must not consume the old logo slot 5");
  assert.equal((await request(`/api/admin/banners/${legacyId}`, "DELETE")).status, 200);
  assert.equal(await prisma.banner.count({ where: { id: legacyId } }), 0, "Legacy logo must remain removable as a custom banner");
  await prisma.banner.create({ data: { id: legacyId, type: "BRAND", title: "Legacy QA", image: "/comp/edon.jpg", sortOrder: 5 } });
  assert.equal((await request(`/api/admin/brands/${legacySlug}`, "PUT", { ...payload, active: false })).status, 200);
  assert(!(await html("/")).includes(`href="/brands/${legacySlug}"`), "Hidden legacy profile must not fall back to its old banner");

  assert.equal((await request(`/api/admin/brands/${slug}`, "PUT", { ...payload, active: false })).status, 200);
  assert(!(await html("/")).includes(`href="/brands/${slug}"`));
  sitemap = await html("/sitemap.xml");
  assert(!sitemap.includes(`/brands/${slug}</loc>`));
  page = await html(`/brands/${slug}`);
  assert(page.includes("noindex"), "Draft pages must not be indexed");
  assert.equal(await catalogHash(), before, "Catalog products/folders must remain byte-for-byte unchanged");
  console.log(`PASS: admin authorization, validation, duplicate slugs, publication, selected products, homepage links, legacy logos, drafts, metadata, robots and ${ids.length} sitemap products; catalog unchanged.`);
} finally {
  if (originalArtella) await prisma.brandProfile.upsert({ where: { slug: "artella" }, create: originalArtella, update: originalArtella });
  else await prisma.brandProfile.deleteMany({ where: { slug: "artella" } });
  await prisma.brandProfile.deleteMany({ where: { slug: { in: [slug, legacySlug] } } });
  await prisma.banner.deleteMany({ where: { id: legacyId } });
  if (artellaBannerId) await prisma.banner.deleteMany({ where: { id: artellaBannerId } });
  await prisma.banner.deleteMany({ where: { id: gravelBannerId } });
  await prisma.$disconnect();
}
