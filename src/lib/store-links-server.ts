import "server-only";
import { prisma } from "@/lib/prisma";
import { DEFAULT_STORE_LINKS, normalizeStoreLink, type StoreLinks } from "./store-links";

export async function getStoreLinks(): Promise<StoreLinks> {
  const settings = await prisma.storeLinksSettings.findUnique({ where: { id: "main" } });
  return {
    telegramUrl: normalizeStoreLink(settings?.telegramUrl, "telegramUrl") || DEFAULT_STORE_LINKS.telegramUrl,
    maxUrl: normalizeStoreLink(settings?.maxUrl, "maxUrl"),
    twoGisUrl: normalizeStoreLink(settings?.twoGisUrl, "twoGisUrl"),
  };
}
