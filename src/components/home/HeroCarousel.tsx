"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type TouchEvent } from "react";
import ArrowIcon from "@/components/ArrowIcon";
import MediaImage from "@/components/MediaImage";
import SaleDeadline from "@/components/promo/SaleDeadline";
import { HERO_IMAGES, HERO_MOBILE_IMAGES } from "@/lib/default-media";
import styles from "./HeroCarousel.module.css";

export type HeroSlide = {
  id: number;
  mediaSlot: number;
  brand: string;
  caption: string;
  image: string;
  highlights: string[];
  highlightHrefs?: string[];
  href: string;
  imageContainsText?: boolean;
  ctaLabel?: string;
  mobileImage?: string;
};

export default function HeroCarousel({ slides, saleEndsAt }: { slides: HeroSlide[]; saleEndsAt?: string | null }) {
  const [active, setActive] = useState(0);
  const [interacting, setInteracting] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [fallbacks, setFallbacks] = useState<Record<string, boolean>>({});
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const move = (offset: number) => setActive(index => (index + offset + slides.length) % slides.length);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onPreference = () => setReducedMotion(preference.matches);
    const onVisibility = () => setVisible(!document.hidden);
    onPreference();
    onVisibility();
    preference.addEventListener("change", onPreference);
    document.addEventListener("visibilitychange", onVisibility);
    return () => { preference.removeEventListener("change", onPreference); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);

  useEffect(() => {
    if (interacting || !visible || reducedMotion || slides.length < 2) return;
    const timer = window.setTimeout(() => setActive(index => (index + 1) % slides.length), 2000);
    return () => window.clearTimeout(timer);
  }, [active, interacting, visible, reducedMotion, slides.length]);

  function touchStart(event: TouchEvent) {
    touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    swiped.current = false;
    setInteracting(true);
  }

  function touchEnd(event: TouchEvent) {
    if (touch.current && event.changedTouches.length) {
      const dx = event.changedTouches[0].clientX - touch.current.x;
      const dy = event.changedTouches[0].clientY - touch.current.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        swiped.current = true;
        move(dx < 0 ? 1 : -1);
      }
    }
    touch.current = null;
    setInteracting(false);
  }

  return <section aria-label="Главные предложения" aria-roledescription="карусель" className={styles.carousel}
    onPointerEnter={event => { if (event.pointerType === "mouse") setInteracting(true); }} onPointerLeave={() => setInteracting(false)}
    onFocusCapture={event => { if (event.target.matches(":focus-visible")) setInteracting(true); }} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false); }}
    onTouchStart={touchStart} onTouchEnd={touchEnd} onTouchCancel={() => { touch.current = null; setInteracting(false); }}
    onClickCapture={event => { if (swiped.current) { event.preventDefault(); swiped.current = false; } }}>
    {slides.map((slide, index) => {
      const slot = slide.mediaSlot;
      const originalImage = HERO_IMAGES[slot];
      const seasonal = slide.image === "/header-themes/new-year-light.webp";
      const artwork = !seasonal && (slide.imageContainsText || slot === 0 || (slide.image !== originalImage && !fallbacks[slide.image]));
      const mobileBrandArtwork = Boolean(slide.mobileImage && slide.ctaLabel);
      const artworkSizes = "(min-width: 1280px) 1200px, (min-width: 768px) calc(100vw - 80px), calc(100vw - 32px)";
      const headline = ["Электроинструменты", "Щебень и песок", "Технониколь"][slot] ?? slide.brand;
      const descriptions = [slide.caption, "Материалы с карьера для вашего участка и стройки.", "Решения для надёжной кровли и теплоизоляции."];
      const labels = slot === 1 ? ["Щебень", "Песок", "Доставка"] : slide.highlights;
      const links = slide.highlights.flatMap((label, linkIndex) => slide.highlightHrefs?.[linkIndex] ? [{ label: labels[linkIndex] ?? label, href: slide.highlightHrefs[linkIndex] }] : []);
      return <article key={slide.id} inert={active !== index} aria-hidden={active !== index} aria-label={`${index + 1} из ${slides.length}: ${headline}`} className={`${styles.slide} ${seasonal ? styles.seasonal : ""} ${artwork ? styles.artwork : ""} ${slide.ctaLabel ? styles.brandArtwork : ""} ${slide.mobileImage ? styles.hasMobileImage : ""} ${mobileBrandArtwork ? styles.mobileBrandArtwork : ""} ${active === index ? styles.active : ""}`}>
        {seasonal && <Image src={slide.image} alt="" fill preload={index === 0} sizes="100vw" className={styles.decoration} />}
        <div className={styles.inner}>
          {!artwork && <div className={styles.copy}>
            <p className={styles.eyebrow}>{seasonal ? "ДомСтрой · время дарить" : "ДомСтрой · для ваших планов"}</p>
            <h2>{seasonal ? <><span className={styles.desktopTitle}>Подарки для тех,<br />кто любит делать</span><span className={styles.mobileTitle}>Подарки<br />для мастера</span></> : headline}</h2>
            <p className={styles.description}>{seasonal ? "Инструмент и готовые наборы — подарки с характером." : descriptions[slot] ?? slide.caption}</p>
            <Link href={slide.href} prefetch={false} className={styles.cta}>{seasonal ? "Выбрать подарок" : "Смотреть в каталоге"}<ArrowIcon /></Link>
            {seasonal && <SaleDeadline endsAt={saleEndsAt} />}
          </div>}
          <div className={styles.photo}>
            <MediaImage src={seasonal ? "/card/nabor-4v1.jpg" : slide.image} fallbackSrc={originalImage} alt={seasonal ? "Набор аккумуляторных инструментов в кейсе — идея новогоднего подарка" : headline} fill preload={index === 0} sizes={artwork ? artworkSizes : "(min-width: 768px) 60vw, 100vw"} quality={75} className={`${artwork ? styles.contain : styles.cover} ${slide.mobileImage ? styles.desktopMedia : ""}`} onFallback={() => setFallbacks(current => ({ ...current, [slide.image]: true }))} />
            {slide.mobileImage && <MediaImage src={slide.mobileImage} fallbackSrc={HERO_MOBILE_IMAGES[slot] ?? slide.image} alt={`${slide.brand} — предложение магазина ДомСтрой`} fill sizes="(max-width: 767px) calc(100vw - 32px), 1px" className={styles.mobileMedia} />}
            <Link href={slide.href} prefetch={false} tabIndex={active === index ? 0 : -1} aria-label={slide.ctaLabel ?? `${headline} — открыть подборку товаров`} className={styles.photoLink}>{artwork && slide.ctaLabel && <span className={styles.artworkAction}>{slide.ctaLabel}<ArrowIcon /></span>}</Link>
            {links.length > 0 && <nav aria-label={slot === 0 ? "Бренды электроинструментов" : "Разделы баннера"} className={styles.links}>{links.map(link => <Link key={link.href} href={link.href} prefetch={false}>{link.label}</Link>)}</nav>}
          </div>
          {mobileBrandArtwork && <div className={styles.mobileBrandFooter}>
            <p>{slide.caption}</p>
            <Link href={slide.href} prefetch={false} aria-label={`Подробнее о бренде ${slide.brand}`} className={styles.mobileBrandCta}>О бренде<ArrowIcon /></Link>
          </div>}
        </div>
      </article>;
    })}
    <div className={styles.controls}>
      <button type="button" aria-label="Предыдущий слайд" className={styles.arrow} onClick={() => move(-1)}><ArrowIcon className="h-4 w-4 rotate-180" /></button>
      <div className={styles.pagination}>{slides.map((slide, index) => <button key={slide.id} type="button" onClick={() => setActive(index)} aria-label={`Показать слайд ${index + 1}`} aria-current={active === index ? "true" : undefined} className={styles.dot}><span /></button>)}</div>
      <button type="button" aria-label="Следующий слайд" className={styles.arrow} onClick={() => move(1)}><ArrowIcon className="h-4 w-4" /></button>
    </div>
  </section>;
}
