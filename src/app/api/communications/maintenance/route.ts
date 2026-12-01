import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { chatConfigured } from "@/lib/communications/config";
import { secretMatches } from "@/lib/communications/requests";
import { deliverSupportMessage } from "@/lib/communications/telegram";

export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("authorization"), process.env.CATALOG_SYNC_SECRET ? `Bearer ${process.env.CATALOG_SYNC_SECRET}` : undefined)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const now = new Date();
  await prisma.communicationRateLimit.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.supportConversation.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - 90 * 86400000) } } });
  await prisma.newsletterConsent.deleteMany({ where: { requestedAt: { lt: new Date(now.getTime() - 3 * 365 * 86400000) } } });
  let delivered = 0;
  if (await chatConfigured()) {
    const pending = await prisma.supportMessage.findMany({ where: { sender: "CUSTOMER", deliveredAt: null }, orderBy: { createdAt: "asc" }, take: 3, select: { id: true } });
    const started = Date.now();
    for (const message of pending) {
      if (Date.now() - started > 30000) break;
      try { await deliverSupportMessage(message.id); delivered++; } catch { break; }
    }
  }
  return NextResponse.json({ ok: true, delivered });
}
