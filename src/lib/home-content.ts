import { prisma } from "./prisma";

export async function getHomeContent() {
  const now = new Date();
  return prisma.banner.findMany({
    where: {
      type: { in: ["HERO", "LOOKBOOK", "CERTIFICATE", "BRAND"] }, active: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { updatedAt: "desc" }, { id: "asc" }],
  });
}
