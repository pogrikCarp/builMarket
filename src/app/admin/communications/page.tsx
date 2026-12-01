import ChatWidget from "@/components/communications/ChatWidget";
import NewsletterForm from "@/components/communications/NewsletterForm";
import { publicCommunicationStatus } from "@/lib/communications/config";
import { prisma } from "@/lib/prisma";
import ConnectTelegram from "./ConnectTelegram";

export const dynamic = "force-dynamic";

export default async function CommunicationsPage() {
  const status = publicCommunicationStatus();
  const pending = await prisma.supportMessage.count({ where: { sender: "CUSTOMER", deliveredAt: null } });
  return <div className="space-y-7">
    <div><h1 className="text-2xl font-semibold">Рассылка и чат</h1><p className="mt-2 text-sm leading-6 text-slate-500">Независимые сервисы связи с клиентами. Ключи задаются только в окружении сервера и не показываются в браузере.</p></div>
    <section className="rounded-2xl border border-stone-200 bg-white p-5"><h2 className="text-lg font-semibold">Подписка на акции · {status.newsletter ? "настроена" : "ожидает подключения"}</h2><p className="mt-3 text-sm leading-6 text-slate-600">Создайте аккаунт Unisender, подтвердите адрес отправителя, настройте домен отправки и письмо подтверждения подписки. Создайте отдельный список «Акции ДомСтрой». Новые адреса получают письмо подтверждения; сами рекламные кампании запускаются в Unisender.</p><p className="mt-3 text-sm leading-6">На сервере потребуются <code>UNISENDER_API_KEY</code>, <code>UNISENDER_LIST_ID</code> и <code>NEWSLETTER_ENABLED=true</code>. Пока они не заданы, форма честно сообщает, что подписка скоро откроется.</p><a href="https://www.unisender.com/ru/support/api/contacts/subscribe/" target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-medium text-amber-700 underline">Инструкция Unisender</a><NewsletterForm /></section>
    <section className="rounded-2xl border border-stone-200 bg-white p-5"><h2 className="text-lg font-semibold">Чат через Telegram · {status.chat ? "параметры заданы" : "ожидает подключения"}</h2><p className="mt-3 text-sm leading-6 text-slate-600">Покупатель пишет на сайте. Вопрос приходит администратору в диалог с ботом. Администратор нажимает «Ответить» на сообщение бота — текст появляется в окне покупателя. Поддерживаются текстовые сообщения. Ожидают доставки: {pending}.</p><p className="mt-3 text-sm leading-6">Бот магазина: <strong>@domstroy_agent</strong>. Администратор должен сначала нажать «Старт» в боте. Для подключения нужны токен из BotFather и числовой ID личного чата администратора с ботом; одного @имени недостаточно.</p><p className="mt-3 text-sm leading-6">Переменные сервера: <code>TELEGRAM_BOT_TOKEN</code>, <code>TELEGRAM_SUPPORT_CHAT_ID</code>, <code>TELEGRAM_WEBHOOK_SECRET</code> (32–256 символов), <code>SUPPORT_CHAT_ENABLED=true</code>. При необходимости ограничьте ответы через <code>TELEGRAM_OPERATOR_IDS</code>.</p><p className="mt-3 text-sm leading-6">Для Tor: <code>TELEGRAM_PROXY_URL=socks5h://127.0.0.1:9050</code>. Прокси используется только для Telegram. Настройка сервера описана в <code>docs/customer-communications.md</code>.</p><ConnectTelegram ready={status.chat} /><div className="mt-6"><ChatWidget preview /></div></section>
  </div>;
}
