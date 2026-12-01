import { prisma } from "@/lib/prisma";
import { CONSENT_VERSION } from "./config";

export async function requestNewsletterSubscription(email: string) {
  const saved = await prisma.newsletterConsent.upsert({ where: { email }, create: { email, consentVersion: CONSENT_VERSION }, update: { consentVersion: CONSENT_VERSION, requestedAt: new Date() } });
  if (saved.submittedAt && Date.now() - saved.submittedAt.getTime() < 15 * 60 * 1000) return;
  const body = new URLSearchParams({ api_key: process.env.UNISENDER_API_KEY!, list_ids: process.env.UNISENDER_LIST_ID!, "fields[email]": email, double_optin: "0", overwrite: "0" });
  const response = await fetch("https://api.unisender.com/ru/api/subscribe?format=json", { method: "POST", body, signal: AbortSignal.timeout(15000), cache: "no-store" });
  const result = await response.json();
  // Never log provider responses: they may include contacts or credentials.
  if (!response.ok || result.error || !result.result?.person_id) throw new Error("Newsletter provider rejected request");
  await prisma.newsletterConsent.update({ where: { id: saved.id }, data: { submittedAt: new Date() } });
}
