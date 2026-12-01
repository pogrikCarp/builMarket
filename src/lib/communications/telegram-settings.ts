import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

export type TelegramConfig = {
  token: string;
  webhookSecret: string;
  chatId: string;
  useTopics: boolean;
  enabled: boolean;
  operatorIds: string[];
};

function encryptionKey() {
  if (!process.env.AUTH_SECRET) throw new Error("Server encryption key is not configured");
  return createHash("sha256").update(`domstroy:telegram:v1:${process.env.AUTH_SECRET}`).digest();
}

// Random IV + authenticated encryption. Neither tokens nor webhook secrets are
// returned by the admin API or stored as plaintext in the database.
export function encryptTelegramCredentials(token: string, webhookSecret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from("domstroy:telegram:main:v1"));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify({ token, webhookSecret }), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

function decryptTelegramCredentials(value: string): { token: string; webhookSecret: string } {
  const [version, iv, tag, ciphertext] = value.split(".");
  if (version !== "v1" || !iv || !tag || !ciphertext) throw new Error("Invalid encrypted credentials");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAAD(Buffer.from("domstroy:telegram:main:v1"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8"));
}

export async function getTelegramConfig(includeDisabled = false): Promise<TelegramConfig | null> {
  const stored = await prisma.supportTelegramSettings.findUnique({ where: { id: "main" } });
  const operatorIds = process.env.TELEGRAM_OPERATOR_IDS?.split(",").map(value => value.trim()).filter(Boolean) ?? [];
  if (stored) {
    if (!includeDisabled && (!stored.enabled || !stored.verifiedAt)) return null;
    try { return { ...decryptTelegramCredentials(stored.encryptedCredentials), chatId: stored.chatId, useTopics: stored.useTopics, enabled: stored.enabled && Boolean(stored.verifiedAt), operatorIds }; }
    catch { return null; }
  }
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_SUPPORT_CHAT_ID;
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const enabled = process.env.SUPPORT_CHAT_ENABLED === "true";
  if ((!enabled && !includeDisabled) || !token || !/^-?\d+$/.test(chatId ?? "") || !/^[\w-]{32,256}$/.test(webhookSecret ?? "")) return null;
  return { token, chatId: chatId!, webhookSecret: webhookSecret!, enabled, useTopics: process.env.TELEGRAM_USE_TOPICS === "true", operatorIds };
}

export async function getTelegramAdminState() {
  const stored = await prisma.supportTelegramSettings.findUnique({ where: { id: "main" } });
  const config = await getTelegramConfig(true);
  return { tokenStored: Boolean(config), chatId: stored?.chatId ?? config?.chatId ?? "", useTopics: stored?.useTopics ?? config?.useTopics ?? true, connected: config?.enabled ?? false, botUsername: stored?.botUsername ?? null };
}

export function telegramConfigScope(config: TelegramConfig) {
  return `${config.token.split(":")[0]}:${config.chatId}`;
}
