import type { Metadata } from "next";
import HomeClient from "./HomeClient";
import { getPublishedBrands, brandSummary } from "@/lib/brand-profiles";
import { buildMetadata } from "@/lib/seo";
import { getCatalogFolders, getCatalogItemsByIds, getCatalogList } from "@/lib/catalog-db";
import { getResolvedPromoItems } from "@/lib/promo";
import { getHomeContent } from "@/lib/home-content";
import { getSeasonalProducts } from "@/lib/seasonal-products";
import { getHeaderCampaignState } from "@/lib/header-campaign-server";
import { offerItem } from "@/lib/offer-item";
import { LOOKBOOKS } from "@/lib/lookbooks";
import { getStoreLinks } from "@/lib/store-links-server";

// Интерактивная вёрстка находится в HomeClient. Опубликованные бренды приходят
// с сервера, поэтому новые ссылки видны и покупателю, и поисковому роботу сразу.
export const metadata: Metadata = buildMetadata({
  titleAbsolute: "ДомСтрой — строительные материалы, электроинструменты и наборы для ремонта",
  description:
    "Магазин строительных и отделочных материалов в Домодедово: смеси, краски, крепёж, сантехника, электрика, электроинструменты и готовые наборы. Доставка по Москве и Московской области, самовывоз со склада.",
  path: "/",
});

export const dynamic = "force-dynamic";

export default async function Home() {
  const [profiles, folders, products, promoItems, media, gifts, header, storeLinks] = await Promise.all([
    getPublishedBrands(), getCatalogFolders(), getCatalogItemsByIds(LOOKBOOKS.map(item => item.moyskladId)),
    getResolvedPromoItems(), getHomeContent(), getSeasonalProducts("gifts", 8), getHeaderCampaignState(), getStoreLinks(),
  ]);
  const linkFor = (pattern: RegExp) => {
    const folder = folders.rows.find(folder => pattern.test(folder.name));
    return folder ? { label: folder.name, href: `/catalog?folder=${folder.id}` } : null;
  };
  const popularCategories = [/^сухие смеси$/i, /^краски/i, /^крепёж и метизы$/i, /^сантехника/i, /^электрика$/i, /^электроинструмент$/i]
    .map(linkFor).filter((item): item is NonNullable<typeof item> => Boolean(item));
  // Reuse the catalog reader: category images always belong to that category.
  const mobileCategoryImages = await Promise.all(popularCategories.map(async category => {
    const folderId = new URL(category.href, "https://marketdomstroy.ru").searchParams.get("folder");
    const folder = folders.rows.find(item => item.id === folderId)!;
    const items = await getCatalogList({ folderHref: folder.meta.href, limit: 8 });
    return { ...category, image: items.rows.find(item => item.galleryThumbnails?.length)?.galleryThumbnails?.[0] ?? null };
  }));
  const winterCategories = [/^тепловая техника$/i, /^генераторы$/i, /^удлинители$/i, /снегоубороч/i, /антигололед/i]
    .map(linkFor).filter((item): item is NonNullable<typeof item> => Boolean(item));
  const heroHrefs = [linkFor(/^электроинструмент$/i)?.href ?? "/catalog", linkFor(/^щебень/i)?.href ?? "/catalog?q=песок", "/catalog?q=Технониколь", "/brands/artella"];
  const setProducts = [...products.values()].map(item => ({ id: item.id, price: item.salePrices?.[0]?.value ?? null, quantity: item.quantity ?? null }));
  return <HomeClient brands={profiles.filter(brand => brand.showOnHome).map(brandSummary)} homeMedia={media.map(({ id, type, title, image, mobileImage, sortOrder, link }) => ({ id, type: type as "HERO" | "LOOKBOOK" | "CERTIFICATE" | "BRAND", title, image, mobileImage, sortOrder, link }))}
    saleEndsAt={header.hasPromos ? header.campaign.saleEndsAt : null} promoItems={promoItems.slice(0, 12).map(promo => ({ ...promo, item: offerItem(promo.item) }))} setProducts={setProducts} popularCategories={mobileCategoryImages} winterCategories={winterCategories} heroHrefs={heroHrefs} gifts={gifts.map(offerItem)} twoGisUrl={storeLinks.twoGisUrl} />;
}
