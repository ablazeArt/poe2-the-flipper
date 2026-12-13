import { NextResponse } from "next/server";
import { fetchLeagues } from "@/lib/poe-ninja";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const refresh = searchParams.get("refresh") === "1";
    const leagues = await fetchLeagues(refresh);
    return NextResponse.json({ leagues });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load leagues from poe.ninja";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
