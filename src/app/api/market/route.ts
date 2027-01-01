import { NextResponse } from "next/server";
import { normalizeCategory } from "@/lib/categories";
import { fetchMarketSnapshot } from "@/lib/poe-ninja";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const league = searchParams.get("league")?.trim();
    if (!league) {
      return NextResponse.json(
        { error: "Missing required query parameter: league" },
        { status: 400 }
      );
    }

    const category = normalizeCategory(searchParams.get("category"));
    const refresh = searchParams.get("refresh") === "1";
    const snapshot = await fetchMarketSnapshot(league, category, refresh);
    return NextResponse.json(snapshot);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to load market snapshot from poe.ninja";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
