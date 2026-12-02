import { NextResponse } from "next/server";
import { getStoreLinks } from "@/lib/store-links-server";

export async function GET() {
  return NextResponse.json({ links: await getStoreLinks() }, { headers: { "Cache-Control": "no-store" } });
}
