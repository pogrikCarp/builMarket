import { prisma } from "@/lib/prisma";
import { EMPTY_HEADER_CAMPAIGN, isHeaderTheme, type HeaderCampaignState } from "./header-campaign";

export async function getHeaderCampaignState(includeExpired = false): Promise<HeaderCampaignState> {
  const [saved, promos] = await Promise.all([
    prisma.headerCampaign.findUnique({ where: { id: "main" } }),
    prisma.promoItem.findMany({ where: { active: true, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] }, select: { productId: true } }),
  ]);
  // Match the promo catalog: active entries pointing to existing, unarchived products.
  const product = promos.length ? await prisma.catalogProduct.findFirst({
    where: { id: { in: promos.map((item) => item.productId) }, archived: false }, select: { id: true },
  }) : null;
  return {
    campaign: saved ? {
      theme: !includeExpired && saved.endsAt && saved.endsAt <= new Date() ? "none" : isHeaderTheme(saved.theme) ? saved.theme : "none",
      customImage: saved.customImage, customTitle: saved.customTitle, buttonLabel: saved.buttonLabel, endsAt: saved.endsAt?.toISOString() ?? null, saleEndsAt: saved.saleEndsAt?.toISOString() ?? null,
    } : EMPTY_HEADER_CAMPAIGN,
    hasPromos: Boolean(product),
  };
}
