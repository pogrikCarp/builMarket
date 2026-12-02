"use client";

import Image from "next/image";
import { ChatBubbleOvalLeftEllipsisIcon, XMarkIcon, ClipboardDocumentIcon, CheckIcon } from "@heroicons/react/24/outline";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { DEFAULT_STORE_LINKS, STORE_PHONE, STORE_PHONE_LABEL, type StoreLinks } from "@/lib/store-links";
import styles from "./ContactMenu.module.css";

function TelegramIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.5 3.2 18.2 20c-.2 1.2-.9 1.5-1.9.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1L17.6 6c.4-.4-.1-.6-.6-.2L5.5 13l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6l19-7.3c.9-.3 1.8.2 1.7.6Z" /></svg>;
}

export default function ContactMenu({ chatOpen, onOpenChat, onCloseChat, triggerRef }: {
  chatOpen: boolean; onOpenChat: () => void; onCloseChat: () => void; triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [maxOpen, setMaxOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [links, setLinks] = useState<StoreLinks>(DEFAULT_STORE_LINKS);
  const root = useRef<HTMLDivElement>(null);
  const maxPanel = useRef<HTMLDivElement>(null);
  const wasDialogOpen = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => { void fetch("/api/store-links", { cache: "no-store", signal: controller.signal }).then(response => response.ok ? response.json() : null).then(data => { if (data?.links) setLinks(data.links); }).catch(() => {}); };
    refresh();
    window.addEventListener("store-links-updated", refresh);
    return () => { controller.abort(); window.removeEventListener("store-links-updated", refresh); };
  }, []);

  useEffect(() => {
    if (expanded) root.current?.querySelector<HTMLElement>('[role="group"] a, [role="group"] button')?.focus();
  }, [expanded]);

  useEffect(() => {
    if (maxOpen) maxPanel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    if (wasDialogOpen.current && !chatOpen && !maxOpen) triggerRef.current?.focus();
    wasDialogOpen.current = chatOpen || maxOpen;
  }, [chatOpen, maxOpen, triggerRef]);

  useEffect(() => {
    if (!expanded && !maxOpen) return;
    const dismiss = (event: PointerEvent) => { if (event.target instanceof Node && !root.current?.contains(event.target)) { setExpanded(false); setMaxOpen(false); } };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [expanded, maxOpen]);

  async function copyNumber() {
    try { await navigator.clipboard.writeText(STORE_PHONE); setCopied(true); }
    catch { setCopied(false); }
  }

  return <div ref={root} className={styles.root} onKeyDown={event => {
    if (event.key === "Escape") { setExpanded(false); setMaxOpen(false); triggerRef.current?.focus(); }
    if (event.key === "Tab" && maxOpen) {
      const items = maxPanel.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      if (!items?.length) return;
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus(); }
      if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus(); }
    }
  }}>
    {expanded && <div id={`${id}-choices`} className={styles.choices} role="group" aria-label="Способы связи с магазином">
      {links.maxUrl ? <a href={links.maxUrl} target="_blank" rel="noreferrer" className={styles.action} onClick={() => setExpanded(false)} aria-label="Написать в MAX"><span className={styles.label}>MAX</span><span className={`${styles.circle} ${styles.max}`}><Image src="/icons/max.svg" alt="" width={27} height={27} /></span></a> : <button type="button" className={styles.action} aria-label="Связаться через MAX" onClick={() => { setExpanded(false); setCopied(false); setMaxOpen(true); }}><span className={styles.label}>MAX</span><span className={`${styles.circle} ${styles.max}`}><Image src="/icons/max.svg" alt="" width={27} height={27} /></span></button>}
      <a href={links.telegramUrl} target="_blank" rel="noreferrer" className={styles.action} onClick={() => setExpanded(false)} aria-label="Написать в Telegram"><span className={styles.label}>Telegram</span><span className={`${styles.circle} ${styles.telegram}`}><TelegramIcon /></span></a>
      <button type="button" className={styles.action} onClick={() => { setExpanded(false); onOpenChat(); }} aria-label="Открыть онлайн-чат"><span className={styles.label}>Онлайн-чат</span><span className={`${styles.circle} ${styles.online}`}><ChatBubbleOvalLeftEllipsisIcon strokeWidth={1.6} /></span></button>
    </div>}
    {maxOpen && <div ref={maxPanel} role="dialog" aria-labelledby={`${id}-max-title`} className={styles.maxPanel}>
      <div className={styles.maxHeading}><span className={`${styles.circle} ${styles.max}`}><Image src="/icons/max.svg" alt="" width={27} height={27} /></span><h2 id={`${id}-max-title`}>Напишите нам в MAX</h2><button type="button" onClick={() => setMaxOpen(false)} aria-label="Закрыть контакты MAX"><XMarkIcon /></button></div>
      <p>Найдите ДомСтрой по номеру телефона в разделе «Контакты» MAX.</p>
      <p className={styles.phone}>{STORE_PHONE_LABEL}</p>
      <button type="button" className={styles.copy} onClick={copyNumber}>{copied ? <CheckIcon /> : <ClipboardDocumentIcon />}{copied ? "Номер скопирован" : "Скопировать номер"}</button>
      <p role="status" className={styles.copyStatus}>{copied ? "Вставьте номер в поиск контактов MAX." : "Если поиск по номеру недоступен, напишите в онлайн-чат."}</p>
      <button type="button" className={styles.chatFallback} onClick={() => { setMaxOpen(false); onOpenChat(); }}>Открыть онлайн-чат</button>
    </div>}
    <button ref={triggerRef} type="button" className={`${styles.trigger} contact-launcher`} aria-label={chatOpen ? "Закрыть чат с магазином" : expanded ? "Закрыть способы связи" : "Связаться с магазином"} aria-expanded={expanded || chatOpen || maxOpen} aria-controls={expanded ? `${id}-choices` : undefined} onClick={() => { if (chatOpen) { onCloseChat(); return; } setMaxOpen(false); setExpanded(value => !value); }}>
      {expanded || chatOpen || maxOpen ? <XMarkIcon strokeWidth={1.7} /> : <ChatBubbleOvalLeftEllipsisIcon strokeWidth={1.6} />}
      <span className={styles.hint}>Напишите нам</span>
    </button>
  </div>;
}
