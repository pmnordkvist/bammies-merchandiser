import { NextResponse } from "next/server";
import { getActiveThemeId, listPageTemplates } from "@/lib/shopify";

export async function GET() {
  try {
    const themeId = await getActiveThemeId();
    const templates = await listPageTemplates(themeId);
    return NextResponse.json({ templates });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
