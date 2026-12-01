import { getTelegramConfig } from "./telegram-settings";

export const CONSENT_VERSION = "2026-12-01";

export function newsletterConfigured() {
  return process.env.NEWSLETTER_ENABLED === "true" && Boolean(process.env.UNISENDER_API_KEY?.trim() && /^\d+$/.test(process.env.UNISENDER_LIST_ID ?? ""));
}

export async function chatConfigured() {
  return Boolean(await getTelegramConfig());
}

export async function publicCommunicationStatus() {
  return { newsletter: newsletterConfigured(), chat: await chatConfigured() };
}
