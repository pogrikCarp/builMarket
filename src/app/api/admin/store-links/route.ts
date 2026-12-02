import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { readSmallJson, sameOrigin } from "@/lib/communications/requests";
import { getStoreLinks } from "@/lib/store-links-server";
import { normalizeStoreLink } from "@/lib/store-links";

export async function PUT(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Недопустимый источник запроса" }, { status: 403 });
  const body = await readSmallJson(request);
  if (!body) return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
  let data;
  try {
    data = {
      telegramUrl: normalizeStoreLink(body.telegramUrl, "telegramUrl"),
      maxUrl: normalizeStoreLink(body.maxUrl, "maxUrl"),
      twoGisUrl: normalizeStoreLink(body.twoGisUrl, "twoGisUrl"),
    };
  } catch (reason) { return NextResponse.json({ error: reason instanceof Error ? reason.message : "Проверьте ссылки" }, { status: 400 }); }
  await prisma.storeLinksSettings.upsert({ where: { id: "main" }, create: { id: "main", ...data }, update: data });
  return NextResponse.json({ links: await getStoreLinks() }, { headers: { "Cache-Control": "no-store" } });
}
