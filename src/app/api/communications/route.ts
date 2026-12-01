import { NextResponse } from "next/server";
import { publicCommunicationStatus } from "@/lib/communications/config";

export async function GET() {
  return NextResponse.json(await publicCommunicationStatus(), { headers: { "Cache-Control": "no-store" } });
}
