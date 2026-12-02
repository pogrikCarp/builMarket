"use client";

import Image from "next/image";
import MediaImage from "@/components/MediaImage";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import CallbackModal from "@/components/CallbackModal";
import { LOOKBOOKS } from "@/lib/lookbooks";
import type { BrandSummary } from "@/lib/brand-profiles";
import { buildFolderTree } from "@/lib/folder-tree";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import type { ResolvedPromoItem } from "@/lib/promo";
import StoreVisitCard from "@/components/StoreVisitCard";
import ProductRail from "@/components/promo/ProductRail";
import HeroCarousel, { type HeroSlide } from "@/components/home/HeroCarousel";
import ArrowIcon from "@/components/ArrowIcon";
import MobileBenefits from "@/components/home/MobileBenefits";
import NewsletterForm from "@/components/communications/NewsletterForm";
import StoreReviews from "@/components/home/StoreReviews";
import type { MoyskladAssortmentItem } from "@/lib/moysklad";
import { CubeIcon, WrenchScrewdriverIcon, PaintBrushIcon, BoltIcon, BeakerIcon, HomeModernIcon } from "@heroicons/react/24/outline";
import { CERTIFICATES, HERO_IMAGES, HERO_DISPLAY_ORDER, HERO_MOBILE_IMAGES } from "@/lib/default-media";

function formatPrice(value?: number | null) {
  if (value == null) return null;
  return (value / 100).toLocaleString("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
}

type LinkItem = { label: string; href: string; image?: string | null };
type HomeMedia = {
  id: string;
  type: "HERO" | "LOOKBOOK" | "CERTIFICATE" | "BRAND";
  title: string;
  image: string | null;
  mobileImage?: string | null;
  sortOrder: number;
  link?: string | null;
};

const CONTACTS = {
  phones: [
    { label: "+7 916 004-55-22", href: "tel:+79160045522" },
    { label: "+7 916 004-55-22", href: "tel:+79160045522", note: "Звонок бесплатный" },
  ],
  email: { label: "info@marketdomstroy.ru", href: "mailto:info@marketdomstroy.ru" },
};

const QUICK_LINKS: LinkItem[] = [
  { label: "Акции и подборки", href: "/promo" },
];

const SETS = LOOKBOOKS.map((lookbook) => ({
  title: lookbook.title,
  href: `/lookbooks/${lookbook.slug}`,
  accent: lookbook.accent,
  image: lookbook.image,
  imagePosition: lookbook.imagePosition ?? "top",
  productId: lookbook.moyskladId,
}));

const BRAND_LINKS: LinkItem[] = [
  { label: "Все бренды", href: "/brands" },
  { label: "Все сертификаты", href: "/certificates" },
];

const CERT_PLACEHOLDERS = CERTIFICATES.map((item) => ({ ...item, label: `${item.title} — ДомСтрой, документ ${item.id}` }));

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 1,
    mediaSlot: 0,
    brand: "ЭЛЕКТРОИНСТРУМЕНТЫ",
    caption: "Прямые поставки из Китая",
    image: HERO_IMAGES[0],
    href: "/catalog?q=электроинструмент",
    highlights: ["Fengbao", "Edon", "Redbo"],
    // Названия брендов на этом баннере кликабельны - ведут в каталог с поиском по бренду.
    highlightHrefs: ["/catalog?q=FBH", "/catalog?q=Edon", "/catalog?q=Redbo"],
  },
  {
    id: 2,
    mediaSlot: 1,
    brand: "ЩЕБЕНЬ И ПЕСОК",
    caption: "Домстрой — прямые поставки с карьера",
    image: HERO_IMAGES[1],
    href: "/catalog?q=песок",
    highlights: ["Щебень разных фракций", "Карьерный и мытый песок", "Доставка на объект"],
    highlightHrefs: ["/catalog?q=щебень", "/catalog?q=песок", "/services/dostavka"],
  },
  {
    id: 3,
    mediaSlot: 2,
    brand: "ТЕХНОНИКОЛЬ",
    caption: "Материалы для кровли и изоляции",
    image: HERO_IMAGES[2],
    href: "/catalog?q=Технониколь",
    highlights: ["Кровля и изоляция", "Самовывоз со склада", "Подбор материалов"],
  },
  {
    id: 4,
    mediaSlot: 3,
    brand: "Artella",
    caption: "Смесители для кухни и ванной",
    image: HERO_IMAGES[3],
    href: "/brands/artella",
    highlights: [],
    imageContainsText: true,
    ctaLabel: "О бренде Artella",
    mobileImage: HERO_MOBILE_IMAGES[3],
  },
];

type MsFolder = {
  id: string;
  name: string;
  meta: { href: string };
  pathName?: string;
  productFolder?: { meta: { href: string } };
};

type FolderGroup = {
  id: string;
  title: string;
  folder: MsFolder;
  children: MsFolder[];
};

// Экспорт сохранён для возможного повторного подключения полноэкранного меню.
// Основная навигация сейчас использует SiteHeader.
export const CatalogMegaMenu = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const [folders, setFolders] = useState<MsFolder[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  // Каждый корневой раздел МойСклад становится группой в левом меню,
  // а его подкатегории (найденные по ссылке productFolder.meta.href) — подпунктами справа.
  const { roots, childrenByParent } = useMemo(() => buildFolderTree(folders), [folders]);

  const groups = useMemo<FolderGroup[]>(
    () =>
      roots
        .map((root) => ({
          id: root.id,
          title: root.name,
          folder: root,
          children: (childrenByParent.get(root.meta.href) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "ru")),
        }))
        .sort((a, b) => a.title.localeCompare(b.title, "ru")),
    [roots, childrenByParent]
  );

  const activeGroup = useMemo(
    () => groups.find((group) => group.id === activeGroupId) ?? groups[0] ?? null,
    [groups, activeGroupId]
  );

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoadingFolders(true);
      fetch("/api/moysklad/folders", { signal: controller.signal })
        .then((r) => r.json())
        .then((foldersData) => {
          setFolders(foldersData.rows ?? []);
        })
        .catch(() => {})
        .finally(() => setLoadingFolders(false));
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const handleGroupSelect = (group: FolderGroup) => {
    setActiveGroupId(group.id);
  };

  const getFolderHref = (folder: MsFolder) => `/catalog?folder=${encodeURIComponent(folder.id)}`;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[120] bg-black/20 backdrop-blur-sm" onClick={onClose}>
      <div
        className="mx-auto flex h-full w-full max-w-7xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Шапка */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.4em] text-amber-500">Каталог</p>
            {activeGroup && (
              <>
                <span className="text-slate-300">/</span>
                <p className="text-sm font-semibold text-slate-800">{activeGroup.title}</p>
              </>
            )}
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-400 transition hover:text-slate-900" aria-label="Закрыть">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        {loadingFolders ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
          </div>
        ) : (
          <div className="flex flex-1 overflow-hidden">
            {/* Sidebar групп */}
            <aside className="w-48 shrink-0 overflow-y-auto border-r border-slate-100 py-4 sm:w-56 md:w-60">
              <p className="px-5 pb-3 text-[10px] font-semibold uppercase tracking-[0.35em] text-slate-400">Группы товаров</p>
              {groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => handleGroupSelect(group)}
                  className={`flex w-full items-center gap-2 px-5 py-2.5 text-left text-sm transition ${
                    activeGroupId === group.id
                      ? "bg-amber-50 font-semibold text-amber-700"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <svg className="h-4 w-4 shrink-0 text-slate-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 012-2h3.586a1 1 0 01.707.293L10.414 6.5A1 1 0 0011.121 7H19a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                  </svg>
                  <span className="leading-tight">{group.title}</span>
                </button>
              ))}
            </aside>

            {/* Область подгрупп и товаров */}
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="border-b border-slate-100 px-6 py-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-500">Подгруппы</p>
                    <h3 className="mt-2 text-xl font-semibold text-slate-900">{activeGroup?.title ?? "Каталог"}</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/catalog"
                      onClick={onClose}
                      prefetch={false}
                      className="rounded-full border border-transparent bg-amber-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                    >
                      Открыть каталог <ArrowIcon />
                    </Link>
                  </div>
                </div>
                <div className="mt-6 max-h-[calc(100vh-14rem)] overflow-y-auto pr-2">
                  {activeGroup ? (
                    <div className="flex flex-col gap-6">
                      <Link
                        href={getFolderHref(activeGroup.folder)}
                        onClick={onClose}
                        prefetch={false}
                        className="inline-flex items-center gap-2 text-base font-semibold text-slate-900 transition hover:text-amber-600"
                      >
                        Все товары раздела «{activeGroup.title}»
                        <span aria-hidden><ArrowIcon /></span>
                      </Link>
                      {activeGroup.children.length > 0 && (
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-slate-400">Подкатегории</p>
                          <div className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {activeGroup.children.map((child) => (
                              <Link
                                key={child.id}
                                href={getFolderHref(child)}
                                onClick={onClose}
                                prefetch={false}
                                className="text-sm leading-snug text-slate-500 transition hover:text-amber-600"
                              >
                                {child.name}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">Для этой группы пока нет подгрупп</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const SectionTitle = ({ title, subtitle, className = "" }: { title: string; subtitle?: string; className?: string }) => (
  <div className={`home-section-title mb-8 ${className}`}>
    <p className="text-sm uppercase tracking-[0.3em] text-amber-600">{subtitle ?? ""}</p>
    <h2 className="text-2xl font-semibold text-slate-900 lg:text-3xl">{title}</h2>
  </div>
);

const CONTENT_CONTAINER = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

type CertificateCard = { id: string | number; label: string; image: string; fallbackSrc: string };

const CertificatesCarousel = ({ cards }: { cards: CertificateCard[] }) => {
  const CARD_MIN_WIDTH = 200;
  const CARD_GAP = 24;
  const MAX_VISIBLE = 6;
  const containerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [visibleCount, setVisibleCount] = useState(3);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleResize = () => {
      const width = container.clientWidth;
      setViewportWidth(width);
      const computedVisible = Math.max(
        1,
        Math.min(
          MAX_VISIBLE,
          Math.min(
            cards.length,
            Math.floor((width + CARD_GAP) / (CARD_MIN_WIDTH + CARD_GAP))
          )
        )
      );
      setVisibleCount(computedVisible);
      setIndex((prev) => Math.min(prev, Math.max(0, cards.length - computedVisible)));
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    handleResize();
    return () => resizeObserver.disconnect();
  }, [cards.length]);

  const cardWidth = viewportWidth
    ? (viewportWidth - CARD_GAP * Math.max(visibleCount - 1, 0)) / visibleCount
    : CARD_MIN_WIDTH;
  const cardFullWidth = cardWidth + CARD_GAP;
  const trackWidth = cardFullWidth * cards.length - CARD_GAP;
  const maxIndex = Math.max(0, cards.length - visibleCount);
  const offset = index * cardFullWidth;

  const handlePrev = () => setIndex((prev) => Math.max(prev - 1, 0));
  const handleNext = () => setIndex((prev) => Math.min(prev + 1, maxIndex));

  const navButtonBase =
    "absolute top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-black/55 text-lg text-white opacity-100 shadow-lg transition duration-300 hover:bg-black/75 md:opacity-0 md:group-hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-30";

  return (
    <div className="group relative w-full min-w-0">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-0 hidden w-32 bg-gradient-to-r from-[#fdf2e9] to-transparent sm:block" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden w-32 bg-gradient-to-l from-[#fdf2e9] to-transparent sm:block" />

      <button
        type="button"
        onClick={handlePrev}
        disabled={index === 0}
        className={`${navButtonBase} left-2 sm:left-4`}
        aria-label="Предыдущий сертификат"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <button
        type="button"
        onClick={handleNext}
        disabled={index === maxIndex}
        className={`${navButtonBase} right-2 sm:right-4`}
        aria-label="Следующий сертификат"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 6l6 6-6 6" />
        </svg>
      </button>

      <div className="w-full min-w-0 overflow-hidden rounded-3xl border border-white/40 bg-white/30 p-3 shadow-[0_25px_120px_rgba(8,5,1,0.08)] sm:rounded-[40px] sm:p-6">
        <div ref={containerRef} className="w-full min-w-0 overflow-hidden">
          <div
            className="flex items-stretch gap-6 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(-${offset}px)`, width: trackWidth }}
          >
          {cards.map((card, idx) => (
            <div
              key={card.id}
              style={{ width: cardWidth, animationDelay: `${idx * 80}ms` }}
              className="group relative flex-shrink-0 overflow-hidden rounded-[32px] border border-amber-100 bg-white/90 p-4 text-center shadow-[0_35px_80px_rgba(19,12,3,0.12)] transition duration-500 hover:-translate-y-2 hover:border-amber-300 animate-fade-up"
            >
              <div className="relative mx-auto h-44 w-full sm:h-48">
                <MediaImage src={card.image} fallbackSrc={card.fallbackSrc} alt={card.label} fill className="object-contain" sizes="(max-width: 640px) calc(100vw - 56px), 18vw" />
              </div>
            </div>
          ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function HomeClient({ brands, homeMedia, promoItems, setProducts, popularCategories, winterCategories, heroHrefs, gifts, saleEndsAt, twoGisUrl }: {
  saleEndsAt?: string | null;
  brands: BrandSummary[]; homeMedia: HomeMedia[]; promoItems: ResolvedPromoItem[];
  setProducts: { id: string; price: number | null; quantity: number | null }[];
  popularCategories: LinkItem[]; winterCategories: LinkItem[]; heroHrefs: string[]; gifts: MoyskladAssortmentItem[]; twoGisUrl: string | null;
}) {
  const [callbackOpen, setCallbackOpen] = useState(false);
  const heroSlides = useMemo(() => HERO_DISPLAY_ORDER.map(slot => {
    const slide = HERO_SLIDES[slot];
    const override = homeMedia.find(item => item.type === "HERO" && item.sortOrder === slot);
    const safeLink = override?.link?.startsWith("/") && !override.link.startsWith("//") && !/[\\\u0000-\u0020]/.test(override.link) ? override.link : null;
    const image = override?.image || slide.image;
    return { ...slide, image, mobileImage: override?.mobileImage || (image === slide.image ? slide.mobileImage : undefined), href: safeLink || heroHrefs[slot] || slide.href };
  }), [homeMedia, heroHrefs]);
  const sets = useMemo(() => SETS.map((set, index) => ({
    ...set, image: homeMedia.find(item => item.type === "LOOKBOOK" && item.sortOrder === index)?.image || set.image,
    product: setProducts.find(item => item.id === set.productId),
  })), [homeMedia, setProducts]);
  const certificates = useMemo(
    () => [
      ...CERT_PLACEHOLDERS.map((certificate, index) => ({
        ...certificate,
        image: homeMedia.find((item) => item.type === "CERTIFICATE" && item.sortOrder === index)?.image || certificate.image,
        fallbackSrc: certificate.image,
      })),
      ...homeMedia
        .filter((item) => item.type === "CERTIFICATE" && item.sortOrder >= CERT_PLACEHOLDERS.length && item.image)
        .map((item) => ({ id: item.id, label: item.title, image: item.image as string, fallbackSrc: item.image as string })),
    ],
    [homeMedia]
  );


  return (
    <div className="home-store min-h-screen bg-[#f6f3ee] text-slate-900">
      {callbackOpen && <CallbackModal onClose={() => setCallbackOpen(false)} />}
      <SiteHeader onRequestCallback={() => setCallbackOpen(true)} />

      <header className="hidden bg-white text-slate-800 border-b border-slate-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-2 text-xs md:text-sm">
          <div className="flex flex-wrap items-center gap-4">
            <a href={CONTACTS.phones[0].href} className="font-semibold tracking-wide hover:text-amber-500">
              {CONTACTS.phones[0].label}
            </a>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setCallbackOpen(true)}
              className="text-slate-500 transition hover:text-amber-500"
            >
              Заказать звонок
            </button>
            <span className="hidden h-4 w-px bg-slate-200 md:block" />
            <a href="https://vk.ru/domstroy_market" className="flex items-center gap-1 text-slate-500 hover:text-blue-600 transition" target="_blank" rel="noreferrer">
              <svg className="h-4 w-4" viewBox="0 0 48 48" fill="currentColor"><path d="M41.2 13.6c.3-1 0-1.6-1.3-1.6h-4.4c-1.1 0-1.6.6-1.9 1.2 0 0-2.2 5.5-5.4 9-1 1-1.5 1.4-2.1 1.4-.3 0-.7-.4-.7-1.4V13.6c0-1.1-.3-1.6-1.2-1.6h-6.9c-.7 0-1.1.5-1.1 1 0 1.1 1.6 1.3 1.7 4.3v6.5c0 1.4-.3 1.7-.8 1.7-1.5 0-5.1-5.5-7.2-11.8-.4-1.2-.9-1.7-2-1.7H4.5c-1.2 0-1.5.6-1.5 1.2 0 1.1 1.5 6.7 7 14.1C13.7 33.3 19.4 36 24.6 36c3.2 0 3.6-.7 3.6-1.8v-4c0-1.2.3-1.5 1.1-1.5.6 0 1.7.3 4.2 2.8 2.9 2.9 3.3 4.5 4.9 4.5h4.4c1.2 0 1.8-.6 1.5-1.8-.4-1.2-1.8-2.9-3.6-4.9-1-1.2-2.5-2.4-3-3.1-.6-.8-.4-1.1 0-1.8 0 0 5.2-7.4 5.5-9.8z"/></svg>
              ВКонтакте
            </a>
            <a href="https://t.me/domstroy_market" className="flex items-center gap-1 text-slate-500 hover:text-sky-500 transition" target="_blank" rel="noreferrer">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
              Телеграм
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {QUICK_LINKS.map((link) => (
              <a key={link.label} href={link.href} className="text-slate-600 hover:text-slate-900" target="_blank" rel="noreferrer">
                {link.label}
              </a>
            ))}
            <span className="hidden h-4 w-px bg-slate-200 md:block" />
            <Link
              href="/login"
              className="group flex items-center gap-1.5 text-slate-600 transition hover:text-slate-900"
              aria-label="Войти в личный кабинет"
            >
              <svg
                className="h-5 w-5 transition group-hover:text-amber-500"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0zM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
              </svg>
              <span className="transition group-hover:text-amber-500">войти</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="home-main space-y-12">
        <HeroCarousel slides={heroSlides} saleEndsAt={saleEndsAt} />

        {/* 5 карточек-ссылок под каруселью */}
        <section className="home-desktop-benefits section-surface py-8">
          <div className={CONTENT_CONTAINER}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {[
                {
                  label: "РАСПИЛ\nПОГРУЗКА\nКОЛЕРОВКА",
                  href: "/services",
                  image: "/podcarus/podcarus1.png",
                },
                {
                  label: "ДОСТАВКА",
                  href: "/services/dostavka",
                  image: "/podcarus/podcarus5.png",
                },
                {
                  label: "НАЛИЧНЫМИ\nБЕЗНАЛИЧНЫМИ\nКРЕДИТ",
                  href: "/help/payment",
                  image: "/podcarus/podcarus2.png",
                },
                {
                  label: "ВАШЕ\nДОВЕРИЕ —\nНАША РАБОТА",
                  href: "/company",
                  image: "/podcarus/podcarus3.png",
                },
                {
                  label: "БОЛЕЕ 40 000\nНАИМЕНОВАНИЙ\nТОВАРОВ",
                  href: "/catalog",
                  image: "/podcarus/podcarus4.png",
                },
              ].map((card) => (
                <Link
                  key={card.label}
                  href={card.href}
                  prefetch={card.href !== "/catalog"}
                  className="group premium-card relative overflow-hidden rounded-xl shadow-sm"
                  style={{ aspectRatio: "1.54" }}
                >
                  <Image
                    src={card.image}
                    alt={card.label.replace(/\n/g, " ")}
                    fill
                    sizes="(min-width:1024px) 20vw,(min-width:640px) 33vw,50vw"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3">
                    <p className="whitespace-pre-line text-xs font-bold uppercase leading-snug tracking-wider text-white drop-shadow">
                      {card.label}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>


        {popularCategories.length > 0 && <section className="home-categories section-surface py-8">
          <div className={CONTENT_CONTAINER}>
            <SectionTitle title="Всё для ваших планов" subtitle="популярные категории" className="home-desktop-heading" />
            <div className="home-mobile-heading"><h2>Категории товаров</h2><Link href="/catalog" prefetch={false}>Все категории <ArrowIcon /></Link></div>
            <div className="home-category-grid grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {popularCategories.map((category, index) => {
                const Icon = [CubeIcon, PaintBrushIcon, WrenchScrewdriverIcon, BeakerIcon, BoltIcon, HomeModernIcon][index % 6];
                return <Link key={category.href} href={category.href} prefetch={false} className="group rounded-2xl border border-stone-200 bg-white p-5 transition hover:border-amber-400">
                  {category.image && <Image src={category.image} alt="" width={120} height={72} unoptimized className="home-category-photo" />}
                  <Icon aria-hidden="true" className="mb-4 h-8 w-8 text-amber-600" /><span className="home-category-full-label text-sm font-semibold leading-6">{category.label}</span><span className="home-category-short-label">{category.label.startsWith("Краски") ? "Краски и лаки" : category.label.startsWith("Сантехника") ? "Сантехника" : category.label === "Электроинструмент" ? "Инструменты" : category.label === "Крепёж и метизы" ? "Крепёж" : category.label}</span>
                </Link>;
              })}
            </div>
          </div>
        </section>}

        <MobileBenefits />

        <section className="home-offers section-surface py-10" id="offers">
          <div className={CONTENT_CONTAINER}>
            <div className="home-section-head mb-6 flex flex-wrap items-end justify-between gap-4">
              <SectionTitle title="Предложения по акции" subtitle="выгодные покупки" className="mb-0" />
              <Link href="/promo" prefetch={false} className="text-sm font-semibold text-amber-700 hover:text-slate-900">Все акции <ArrowIcon /></Link>
            </div>
            <div className="home-offers-layout grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
              <Link href="/promo?view=gifts" prefetch={false} className="winter-offer relative flex min-h-64 flex-col justify-end overflow-hidden rounded-3xl bg-[#edf2e8] p-7">
                <Image src="/header-themes/new-year-light.webp" alt="Ёлочные украшения — новогодняя подборка подарков" fill sizes="(min-width: 1024px) 280px, 100vw" className="object-cover object-right-top" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#f7f8f2] via-[#f7f8f2]/90 to-transparent" />
                <div className="relative"><p className="text-xs font-semibold uppercase tracking-widest text-[#286144]">С заботой о близких</p><h3 className="mt-3 text-3xl font-semibold leading-tight text-[#244535]">Подарок<br />с характером</h3><span className="mt-5 inline-block text-sm font-semibold text-[#286144]">Выбрать по бюджету <ArrowIcon /></span></div>
              </Link>
              {promoItems.length ? <ProductRail items={promoItems.slice(0, 12)} label="Предложения по акции" /> : <p className="py-8 text-slate-500">Сейчас нет активных акций. Посмотрите идеи для подарков в новогодней подборке.</p>}
            </div>
          </div>
        </section>

        {gifts.length > 0 && <section className="home-gifts section-surface py-10">
          <div className={CONTENT_CONTAINER}>
            <div className="home-section-head mb-5 flex flex-wrap items-end justify-between gap-4"><SectionTitle title="Подарок мастеру" subtitle="новогодняя подборка" className="mb-0" /><Link href="/promo?view=gifts" prefetch={false} className="text-sm font-semibold text-[#286144]">Все идеи для подарков <ArrowIcon /></Link></div>
            <div className="home-gift-budgets mb-5 flex flex-wrap gap-2">{[3000, 5000, 10000].map(budget => <Link key={budget} href={`/promo?view=gifts&budget=${budget}`} prefetch={false} className="rounded-full border border-stone-300 bg-white px-5 py-3 text-sm font-medium hover:border-[#286144]">До {budget.toLocaleString("ru-RU")} ₽</Link>)}</div>
            <ProductRail items={gifts.map(item => ({ promoId: item.id, item, oldPrice: null, discount: null }))} label="Подарок мастеру" />
          </div>
        </section>}

        {winterCategories.length > 0 && <section className="home-winter section-surface py-8">
          <div className={CONTENT_CONTAINER}>
            <div className="rounded-3xl border border-[#dce6da] bg-[#f2f6ef] p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#286144]">Зима под контролем</p><h2 className="mt-3 text-2xl font-semibold text-[#244535]">Тепло, свет и порядок на участке</h2>
              <div className="mt-5 flex flex-wrap gap-3">{winterCategories.map(category => <Link key={category.href} href={category.href} prefetch={false} className="rounded-xl bg-white px-4 py-3 text-sm font-medium text-[#244535] shadow-sm">{category.label} <ArrowIcon /></Link>)}</div>
              <Link href="/promo?view=winter" prefetch={false} className="mt-5 inline-block text-sm font-semibold text-[#286144]">Все товары для зимы <ArrowIcon /></Link>
            </div>
          </div>
        </section>}

        <section className="home-sets section-surface py-12">
          <div className={CONTENT_CONTAINER}>
            <div className="home-section-head mb-6 flex flex-col items-start gap-3 sm:flex-row sm:items-start sm:justify-between">
              <SectionTitle title="Готовые наборы электроинструментов" subtitle="lookbooks" className="mb-0" />
              <Link
                href="/lookbooks"
                className="shrink-0 text-xs font-semibold uppercase tracking-[0.25em] text-amber-600 transition hover:text-slate-900 sm:pt-5 sm:tracking-[0.35em]"
              >
                Все наборы <ArrowIcon />
              </Link>
            </div>
            <div className="home-set-grid grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {sets.map((set) => (
                <Link
                  key={set.title}
                  href={set.href}
                  className="group premium-card relative overflow-hidden rounded-2xl shadow-[0_20px_45px_rgba(0,0,0,0.18)] transition hover:-translate-y-1"
                  style={{
                    backgroundColor: "#0b0907",
                    backgroundSize: "cover",
                    backgroundPosition: set.imagePosition,
                    backgroundRepeat: "no-repeat",
                    aspectRatio: "0.72",
                    minHeight: "320px",
                  }}
                >
                  <Image src={set.image} alt={`${set.title} — готовый набор электроинструментов`} fill sizes="(min-width:1024px) 25vw,(min-width:480px) 50vw,100vw" className="object-cover" style={{ objectPosition: set.imagePosition }} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent transition group-hover:from-black/65"></div>
                  <div className="absolute inset-0 flex flex-col justify-end p-5 text-white sm:p-7">
                    <p className="break-words text-[11px] uppercase tracking-wider text-white/80">{set.accent}</p>
                    <h3 className="mt-2 text-xl font-semibold leading-snug sm:text-2xl">{set.title}</h3>
                    <p className="mt-3 text-xl font-bold">{set.product?.price && set.product.price > 0 ? formatPrice(set.product.price) : "Цена по запросу"}</p>
                    <p className="mt-1 text-xs text-white/80">{set.product?.quantity != null ? set.product.quantity > 0 ? "В наличии" : "Нет в наличии" : "Наличие уточняется"}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="home-company section-surface py-10">
          <div className={`${CONTENT_CONTAINER} grid gap-8 lg:grid-cols-[1.1fr_0.9fr]`}>
            <div>
              <p className="text-sm uppercase tracking-[0.4em] text-amber-600">о компании</p>
              <h1 className="mt-3 text-3xl font-semibold text-slate-900">ДомСтрой — всё для ремонта, стройки и благоустройства</h1>
              <p className="mt-3 text-base text-slate-600">
                <strong className="text-slate-800">ДомСтрой</strong> — это магазин строительных и отделочных материалов, где в одном каталоге собраны решения для жилья, коммерческих помещений и участков. Мы работаем для частных клиентов и профессионалов, чтобы нужные позиции были под рукой без лишних поездок и переплат.
              </p>
              <p className="mt-3 text-base text-slate-600">
                В арсенале — смеси, краски, инженерная сантехника, электрика, крепёж, инструмент и отделка. Мы помогаем подобрать комплект, рассчитать объём, организовать доставку, разгрузку и дополнительные услуги, чтобы стройка или ремонт двигались ровно по плану.
              </p>
              <Link
                href="/company"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-amber-600 transition hover:text-amber-700"
              >
                Подробнее
                <span aria-hidden><ArrowIcon /></span>
              </Link>
            </div>
            <StoreVisitCard />
          </div>
        </section>

        <section className="home-brands section-surface py-12">
          <div className={CONTENT_CONTAINER}>
            <div className="home-section-head mb-6 flex flex-col items-start gap-3 sm:flex-row sm:items-start sm:justify-between">
              <SectionTitle title="Бренды" subtitle="партнёры" className="mb-0" />
              <Link
                href={BRAND_LINKS[0].href}
                className="shrink-0 text-xs font-semibold uppercase tracking-[0.25em] text-amber-600 transition hover:text-slate-900 sm:pt-5 sm:tracking-[0.35em]"
              >
                Все бренды <ArrowIcon />
              </Link>
            </div>
            <div className="home-brand-grid grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {brands.map((brand, idx) => {
                const logo = (
                  <MediaImage
                    src={brand.logo}
                    fallbackSrc={brand.fallbackSrc}
                    alt={`Логотип ${brand.name}`}
                    width={idx === 0 ? 300 : 160}
                    height={idx === 0 ? 96 : 64}
                    className={`object-contain opacity-80 transition group-hover:opacity-100 group-hover:scale-105 ${
                      idx === 0 ? "max-h-16 w-auto max-w-full" : "max-h-14 w-auto max-w-full"
                    }`}
                    style={{ imageRendering: "auto" }}
                  />
                );
                const cardClassName =
                  "group premium-card flex h-24 items-center justify-center rounded-xl border border-slate-100 bg-white px-4 shadow-sm transition hover:-translate-y-1 hover:border-amber-300 hover:shadow-lg";
                return brand.slug ? (
                  <Link key={brand.slug} href={`/brands/${brand.slug}`} prefetch={false} className={cardClassName} title={`О бренде ${brand.name}`}>
                    {logo}
                  </Link>
                ) : (
                  <div key={brand.slug} className={cardClassName}>
                    {logo}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <StoreReviews twoGisUrl={twoGisUrl} />

        <section className="home-certificates relative w-full overflow-hidden bg-gradient-to-r from-[#fdf7ef] via-[#fffaf4] to-[#fdf7ef] py-12 sm:py-20">
          <div className={`${CONTENT_CONTAINER} mb-4`}>
            <div className="home-section-head flex flex-col gap-4 text-start lg:flex-row lg:items-start lg:justify-between">
              <SectionTitle title="Сертификаты и награды" subtitle="карусель" className="mb-0" />
              <Link href={BRAND_LINKS[1].href} className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-600 transition hover:text-slate-900 sm:tracking-[0.35em] lg:pt-5">
                Все сертификаты <ArrowIcon />
              </Link>
            </div>
          </div>
          <div className="mx-auto w-full px-4 sm:px-6 lg:px-12">
            <CertificatesCarousel cards={certificates} />
          </div>
        </section>

        <div className={`home-newsletter ${CONTENT_CONTAINER}`}><NewsletterForm /></div>

        <section className="home-map map-section">
          <div className={`${CONTENT_CONTAINER} flex flex-col gap-4 py-10`}>
            <SectionTitle title="Наш магазин ДомСтрой на карте" subtitle="как доехать" />
          </div>
          <div className="map-frame">
            <iframe
              src="https://yandex.ru/map-widget/v1/-/CTqv7Dnm"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="ДомСтрой на карте"
            />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
