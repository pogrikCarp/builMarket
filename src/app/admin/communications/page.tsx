import ChatWidget from "@/components/communications/ChatWidget";
import NewsletterForm from "@/components/communications/NewsletterForm";
import { publicCommunicationStatus } from "@/lib/communications/config";
import { getTelegramAdminState } from "@/lib/communications/telegram-settings";
import { prisma } from "@/lib/prisma";
import ConnectTelegram from "./ConnectTelegram";
import StoreLinksForm from "./StoreLinksForm";
import { getStoreLinks } from "@/lib/store-links-server";

export const dynamic = "force-dynamic";

export default async function CommunicationsPage() {
  const status = await publicCommunicationStatus();
  const telegram = await getTelegramAdminState();
  const pending = await prisma.supportMessage.count({ where: { sender: "CUSTOMER", deliveredAt: null } });
  const links = await getStoreLinks();
  return <div className="space-y-7">
    <div><h1 className="text-2xl font-semibold">Рассылка и чат</h1><p className="mt-2 text-sm leading-6 text-slate-500">Настройки связи с покупателями. Доступ к подключению есть только у администраторов магазина.</p></div>
    <StoreLinksForm initial={links} />
    <section className="rounded-2xl border border-stone-200 bg-white p-5"><h2 className="text-lg font-semibold">Подписка на акции · {status.newsletter ? "настроена" : "ожидает подключения"}</h2><p className="mt-3 text-sm leading-6 text-slate-600">Создайте аккаунт Unisender, подтвердите адрес отправителя, настройте домен отправки и письмо подтверждения подписки. Создайте отдельный список «Акции ДомСтрой». Новые адреса получают письмо подтверждения; сами рекламные кампании запускаются в Unisender.</p><p className="mt-3 text-sm leading-6">На сервере потребуются <code>UNISENDER_API_KEY</code>, <code>UNISENDER_LIST_ID</code> и <code>NEWSLETTER_ENABLED=true</code>. Пока они не заданы, форма честно сообщает, что подписка скоро откроется.</p><a href="https://www.unisender.com/ru/support/api/contacts/subscribe/" target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-medium text-amber-700 underline">Инструкция Unisender</a><NewsletterForm /></section>
    <section className="rounded-2xl border border-stone-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Чат через Telegram · {status.chat ? "подключён" : "ожидает подключения"}</h2>
      <p className="mt-3 text-sm leading-6 text-slate-600">Покупатель пишет в окне сайта. Для каждого посетителя бот создаёт отдельную тему в вашем личном чате с ботом. Пишите ответ прямо в этой теме — покупатель увидит его на сайте. Повторные сообщения посетителя приходят в ту же тему. Поддерживается текст. Ожидают доставки: {pending}.</p>
      <p className="mt-3 text-sm leading-6">Бот магазина: <strong>@{telegram.botUsername ?? "domstroy_agent"}</strong>. Сначала откройте бота в Telegram и нажмите «Старт». В BotFather включите темы в личных чатах для этого бота. Затем введите токен и свой числовой ID ниже. Не отправляйте токен в переписку.</p>
      <ConnectTelegram initial={telegram} />
      <p className="mt-4 text-xs leading-5 text-slate-500">Исходящие запросы Telegram используют SOCKS5-прокси сервера. Клиенту Telegram устанавливать не нужно. После подключения проверьте два обращения из разных браузеров и ответы в соответствующих темах.</p>
      <div className="mt-6"><ChatWidget preview /></div>
    </section>
  </div>;
}
