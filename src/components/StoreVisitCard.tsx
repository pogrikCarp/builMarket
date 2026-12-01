import { BUSINESS } from "@/lib/seo";

export default function StoreVisitCard() {
  return <section className="rounded-3xl border border-stone-200 bg-[#f7f8f3] p-6 text-slate-900 sm:p-8" aria-label="Адрес и время работы магазина">
    <p className="text-xs font-semibold uppercase tracking-widest text-[#286144]">Приезжайте в ДомСтрой</p>
    <h2 className="mt-3 text-2xl font-semibold">Магазин и самовывоз</h2>
    <address className="mt-4 text-base not-italic leading-7">{BUSINESS.addressRegion}, {BUSINESS.addressLocality}, {BUSINESS.streetAddress}</address>
    <p className="mt-4 font-semibold">Ежедневно, 10:00–18:00</p>
    <p className="mt-1 text-sm leading-6 text-slate-500">Часы работы в праздничные дни уточняйте по телефону.</p>
    <a className="mt-4 inline-block text-lg font-semibold hover:text-amber-700" href="tel:+79160045522">+7 916 004-55-22</a>
    <div className="mt-5 flex flex-wrap gap-3">
      <a href={`https://yandex.ru/maps/?rtext=~${BUSINESS.latitude},${BUSINESS.longitude}&rtt=auto`} target="_blank" rel="noreferrer" className="rounded-xl bg-[#286144] px-5 py-3 text-sm font-semibold text-white hover:bg-[#204c36]">Построить маршрут</a>
      <a href="/contacts" className="rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold">Все контакты</a>
    </div>
  </section>;
}
