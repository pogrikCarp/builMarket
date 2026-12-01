import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductOfferCard from "@/components/promo/ProductOfferCard";
import { offerItem } from "@/lib/offer-item";
import { getResolvedPromoItems } from "@/lib/promo";
import { getSeasonalProducts } from "@/lib/seasonal-products";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = buildMetadata({
  title: "Акции и идеи для подарков",
  description: "Действующие предложения ДомСтрой с ценами и наличием. Инструмент в подарок до 3 000, 5 000 и 10 000 рублей, товары для зимы в Домодедово.",
  path: "/promo",
});

export default async function PromoPage({ searchParams }: { searchParams: Promise<{ view?: string; budget?: string }> }) {
  const params = await searchParams;
  const view = params.view === "gifts" || params.view === "winter" ? params.view : "offers";
  const budget = [3000, 5000, 10000].includes(Number(params.budget)) ? Number(params.budget) : undefined;
  const offers = view === "offers" ? await getResolvedPromoItems() : (await getSeasonalProducts(view, 60, view === "gifts" ? budget : undefined)).map(item => ({ promoId: item.id, item, oldPrice: null, discount: null }));
  const heading = view === "gifts" ? "Подарок мастеру" : view === "winter" ? "Товары для зимы" : "Предложения по акции";
  return <div className="min-h-screen bg-[#fafaf7] text-slate-900">
    <SiteHeader />
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-12">
      <nav aria-label="Хлебные крошки" className="mb-6 text-sm text-slate-500"><Link href="/">Главная</Link><span aria-hidden="true"> / </span><Link href="/promo">Акции и подборки</Link></nav>
      <p className="text-xs font-semibold uppercase tracking-widest text-[#286144]">Выбирайте с заботой</p>
      <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{heading}</h1>
      <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-600">{view === "offers" ? "Специальные предложения магазина с актуальными ценами и наличием." : view === "gifts" ? "Полезные подарки для ремонта и мастерской. Выбирайте по бюджету." : "Обогреватели, генераторы, удлинители и инвентарь для зимнего сезона — из текущего ассортимента магазина."}</p>
      <nav aria-label="Подборки" className="my-5 flex gap-2 overflow-x-auto pb-2">{[{ value: "offers", label: "Все акции", href: "/promo" }, { value: "gifts", label: "Идеи для подарков", href: "/promo?view=gifts" }, { value: "winter", label: "Товары для зимы", href: "/promo?view=winter" }].map(tab => <Link key={tab.value} href={tab.href} prefetch={false} aria-current={view === tab.value ? "page" : undefined} className={`shrink-0 rounded-xl border px-4 py-3 text-sm font-semibold ${view === tab.value ? "border-[#286144] bg-[#286144] text-white" : "border-stone-200 bg-white"}`}>{tab.label}</Link>)}</nav>
      {view === "gifts" && <nav aria-label="Бюджет подарка" className="mb-7 flex flex-wrap gap-2">{[undefined, 3000, 5000, 10000].map(value => <Link key={value ?? "any"} href={`/promo?view=gifts${value ? `&budget=${value}` : ""}`} aria-current={budget === value ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm ${budget === value ? "border-[#286144] bg-green-50 text-[#286144]" : "border-stone-200 bg-white"}`}>{value ? `До ${value.toLocaleString("ru-RU")} ₽` : "Любой бюджет"}</Link>)}</nav>}
      <p className="mb-5 text-sm text-slate-500">В подборке: {offers.length}</p>
      {offers.length ? <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{offers.map(({ promoId, ...props }) => <ProductOfferCard key={promoId} {...props} item={offerItem(props.item)} />)}</div> : <div className="rounded-2xl border border-stone-200 bg-white p-8"><p>Пока нет товаров для выбранных условий.</p><Link href="/promo?view=gifts" className="mt-4 inline-block font-semibold text-[#286144]">Посмотреть другие идеи для подарков →</Link></div>}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-[#edf2e8] p-6 sm:p-8">
        <div><h2 className="text-xl font-semibold text-[#244535]">Хотите следить за новостями магазина?</h2><p className="mt-2 text-sm text-slate-600">Наши публикации — в Telegram. По вопросам заказа: <a href="tel:+79160045522" className="font-medium">+7 916 004-55-22</a>.</p></div>
        <a href="https://t.me/domstroy_market" target="_blank" rel="noreferrer" className="rounded-xl bg-[#286144] px-5 py-3 text-sm font-semibold text-white">Открыть Telegram</a>
      </div>
      <p className="mt-7 max-w-3xl text-xs leading-6 text-slate-500">Скидка указана только при наличии предыдущей цены. Сроки предложений отображаются на карточках, если магазин их указал. Для предложений без даты уточняйте сроки и условия при оформлении заказа.</p>
      <Link href="/catalog?section=promo" prefetch={false} className="mt-8 inline-block text-sm font-semibold text-amber-700">Открыть акции с фильтрами в каталоге →</Link>
    </main>
    <SiteFooter />
  </div>;
}
