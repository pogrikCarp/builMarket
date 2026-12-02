"use client";

import Image from "next/image";
import SaleDeadline from "./SaleDeadline";
import Link from "next/link";
import type { MoyskladAssortmentItem } from "@/lib/moysklad";
import { getItemGalleryThumbnailUrls } from "@/lib/moysklad-format";
import ProductFavoriteToggle from "@/components/favorites/ProductFavoriteToggle";
import ProductCartControl from "@/components/cart/ProductCartControl";

export function offerPrice(value: number) {
  return (value / 100).toLocaleString("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
}

export default function ProductOfferCard({ item, oldPrice, discount, endsAt }: { endsAt?: string | null; item: MoyskladAssortmentItem; oldPrice?: number | null; discount?: number | null }) {
  const image = getItemGalleryThumbnailUrls(item)[0];
  const price = item.salePrices?.[0]?.value;
  const showOld = price != null && price > 0 && oldPrice != null && oldPrice > price;
  return <article className="product-offer relative flex h-full min-w-0 flex-col rounded-2xl border border-stone-200 bg-white p-3 sm:p-4">
    <ProductFavoriteToggle item={item} imageUrl={image ?? null} size="sm" className="absolute right-3 top-3 z-10" />
    {showOld && discount != null && discount > 0 && <span className="absolute left-3 top-3 z-10 rounded-md bg-amber-500 px-2 py-1 text-xs font-bold">−{discount}%</span>}
    <Link href={`/catalog/${item.id}`} prefetch={false} className="min-w-0" title={item.name}>
      <div className="product-offer__image flex h-40 items-center justify-center sm:h-44">
        {image ? <Image src={image} alt={item.name} width={240} height={176} className="h-full w-full object-contain" unoptimized /> : <span className="text-sm text-slate-400">Фото готовится</span>}
      </div>
      <h3 className="mt-3 line-clamp-2 min-h-[2.8em] break-words text-sm font-medium leading-snug text-slate-900 hover:text-amber-700">{item.name}</h3>
    </Link>
    {(item.article || item.code) && <p className="mt-2 truncate text-xs text-slate-500">{item.article ? `Артикул: ${item.article}` : `Код: ${item.code}`}</p>}
    <p className={`mt-2 text-xs ${item.quantity != null && item.quantity <= 0 ? "text-slate-500" : "text-green-700"}`}>{item.quantity == null ? "Наличие уточняется" : item.quantity > 0 ? "В наличии" : "Нет в наличии"}</p>
    <div className="mt-auto pt-3">
      <p className="text-lg font-bold">{price != null && price > 0 ? offerPrice(price) : "Цена по запросу"}</p>
      <p className="min-h-5 text-xs text-slate-400 line-through">{showOld ? offerPrice(oldPrice!) : ""}</p>
      <div className="offer-cart"><ProductCartControl item={item} size="sm" /></div>
      <SaleDeadline endsAt={endsAt} />
    </div>
  </article>;
}
