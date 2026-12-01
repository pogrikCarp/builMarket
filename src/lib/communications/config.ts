export const CONSENT_VERSION = "2026-12-01";

export function newsletterConfigured() {
  return process.env.NEWSLETTER_ENABLED === "true" && Boolean(process.env.UNISENDER_API_KEY?.trim() && /^\d+$/.test(process.env.UNISENDER_LIST_ID ?? ""));
}

export function chatConfigured() {
  return process.env.SUPPORT_CHAT_ENABLED === "true" && Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim() && /^-?\d+$/.test(process.env.TELEGRAM_SUPPORT_CHAT_ID ?? "") && /^[\w-]{32,256}$/.test(process.env.TELEGRAM_WEBHOOK_SECRET ?? ""));
}

export function publicCommunicationStatus() {
  return { newsletter: newsletterConfigured(), chat: chatConfigured() };
}

export function telegramScope() {
  return `${process.env.TELEGRAM_BOT_TOKEN?.split(":")[0]}:${process.env.TELEGRAM_SUPPORT_CHAT_ID}`;
}
