import { NextResponse } from "next/server";
import { getHomeContent } from "@/lib/home-content";

export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({ content: await getHomeContent() });
}
