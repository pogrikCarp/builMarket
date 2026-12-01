import { NextResponse } from "next/server";
import { publicCommunicationStatus } from "@/lib/communications/config";

export function GET() {
  return NextResponse.json(publicCommunicationStatus(), { headers: { "Cache-Control": "no-store" } });
}
