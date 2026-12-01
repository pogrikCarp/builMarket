import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo";

export function secretMatches(actual: string | null, expected: string | undefined) {
  if (!actual || !expected) return false;
  const left = Buffer.from(actual), right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function sameOrigin(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const url = new URL(request.url);
  if ([url.origin, new URL(SITE_URL).origin].includes(origin)) return true;
  // Next can expose its internal hostname in request.url. The Host header is
  // the browser-facing authority (and cannot be overridden by browser JS).
  try { return origin === new URL(`${url.protocol}//${request.headers.get("host")}`).origin; }
  catch { return false; }
}

export function secureChatCookie(request: Request) {
  const host = request.headers.get("host")?.replace(/:\d+$/, "") ?? new URL(request.url).hostname;
  return process.env.NODE_ENV === "production" && !["localhost", "127.0.0.1", "[::1]"].includes(host);
}

export async function readSmallJson(request: Request, maximumBytes = 8192) {
  if (!request.headers.get("content-type")?.includes("application/json")) return null;
  if (Number(request.headers.get("content-length")) > maximumBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maximumBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : null;
  } catch { return null; }
}

// Persist counters across deploys and both application processes, without storing IPs.
export async function rateLimited(request: Request, scope: string, maximum: number, windowMs: number, identity?: string) {
  const now = new Date();
  const address = identity ?? request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const key = createHash("sha256").update(`${process.env.AUTH_SECRET}:${scope}:${address}:${Math.floor(now.getTime() / windowMs)}`).digest("hex");
  const counter = await prisma.communicationRateLimit.upsert({ where: { key }, create: { key, expiresAt: new Date(now.getTime() + windowMs), count: 1 }, update: { count: { increment: 1 } }, select: { count: true } });
  return counter.count > maximum;
}
