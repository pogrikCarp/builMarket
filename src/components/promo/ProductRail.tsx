"use client";

import ArrowIcon from "@/components/ArrowIcon";
import { useRef } from "react";
import ProductOfferCard from "./ProductOfferCard";
import type { ResolvedPromoItem } from "@/lib/promo";

export default function ProductRail({ items, label }: { items: ResolvedPromoItem[]; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const move = (direction: number) => track.current?.scrollBy({ left: direction * track.current.clientWidth * .85, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  return <div className="product-rail-wrapper min-w-0">
    <div className="product-rail-controls mb-3 flex items-center justify-between gap-3 text-xs text-slate-500">
      <span>Листайте подборку</span>
      <div className="flex gap-2">
        <button type="button" aria-label={`Назад: ${label}`} onClick={() => move(-1)} className="h-10 w-10 rounded-full border border-stone-200 bg-white text-lg text-slate-800"><ArrowIcon className="mr-1 inline-block h-4 w-4 shrink-0 rotate-180 align-middle" /></button>
        <button type="button" aria-label={`Далее: ${label}`} onClick={() => move(1)} className="h-10 w-10 rounded-full border border-stone-200 bg-white text-lg text-slate-800"><ArrowIcon /></button>
      </div>
    </div>
    <div ref={track} role="region" aria-label={label} tabIndex={0} className="product-rail">
      {items.map(({ promoId, ...props }) => <div key={promoId} className="product-rail__item"><ProductOfferCard {...props} /></div>)}
    </div>
  </div>;
}
