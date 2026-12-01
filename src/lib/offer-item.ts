import type { MoyskladAssortmentItem } from "./moysklad";

// Listing cards need neither descriptions nor attribute/image galleries.
// Keep cart/favorite identity, actual price, stock and the first thumbnail.
export function offerItem(item: MoyskladAssortmentItem): MoyskladAssortmentItem {
  return {
    id: item.id, name: item.name, meta: item.meta, article: item.article, code: item.code,
    quantity: item.quantity, salePrices: item.salePrices,
    images: item.images ? { ...item.images, rows: item.images.rows?.slice(0, 1) } : undefined,
  };
}
