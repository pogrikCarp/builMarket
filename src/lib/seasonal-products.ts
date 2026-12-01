import { prisma } from "./prisma";
import { getCatalogItemsByIds } from "./catalog-db";

const FAMILIES = {
  gifts: [
    ["набор", "комбо"], ["шуруповерт", "шуруповёрт"], ["ушм", "болгарк"],
    ["фонарь", "фонарик"], ["гравер", "гравёр"], ["дальномер"],
  ],
  winter: [
    ["пушка", "обогреватель", "отопитель", "радиатор масляный"],
    ["генератор", "электростанция"], ["удлинитель"], ["лопата", "снегоубор"], ["реагент", "антиголол"],
  ],
} as const;

// Read-only merchandising on top of the existing mirror. No new stock, price or sync rules.
export async function getSeasonalProducts(kind: keyof typeof FAMILIES, limit = 12, budget?: number) {
  const families = FAMILIES[kind];
  const rows = await prisma.catalogProduct.findMany({
    where: {
      archived: false,
      price: { gt: 0, ...(budget ? { lte: budget * 100 } : {}) },
      AND: [
        { OR: [{ quantity: null }, { quantity: { gt: 0 } }] },
        { OR: families.flatMap(terms => terms.map(term => ({ name: { contains: term, mode: "insensitive" as const } }))) },
      ],
    },
    select: { id: true, name: true }, orderBy: [{ price: "asc" }, { id: "asc" }], take: 500,
  });
  const groups = families.map((terms, familyIndex) => rows.filter(row => {
    const name = row.name.toLowerCase();
    if (!terms.some(term => name.includes(term))) return false;
    // Accessories mentioning a drill/grinder are not the tool itself.
    if (kind === "gifts" && (familyIndex === 1 || familyIndex === 2)) {
      return !/(?:^|\s)бит[аы]?(?:\s|$)|биты|сверл|щ[её]тк|насадк|патрон|держател|переходник|круг|диск|для\s/.test(name);
    }
    return true;
  }));
  const ids = new Set<string>();
  for (let index = 0; index < rows.length && ids.size < limit; index++) {
    for (const group of groups) {
      if (group[index] && ids.size < limit) ids.add(group[index].id);
    }
  }
  const items = await getCatalogItemsByIds([...ids]);
  return [...ids].flatMap(id => items.get(id) ? [items.get(id)!] : []);
}
