import { NextRequest, NextResponse } from "next/server";
import { getActiveThemeId, listLpgTemplates, deleteThemeAsset } from "@/lib/shopify";

export async function GET() {
  try {
    const themeId = await getActiveThemeId();
    const templates = await listLpgTemplates(themeId);
    return NextResponse.json({ templates });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { slug } = (await req.json()) as { slug: string };
    if (!slug?.startsWith("lpg-")) {
      return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
    }

    const themeId = await getActiveThemeId();
    await Promise.all([
      deleteThemeAsset(themeId, `templates/page.${slug}.json`).catch(() => {}),
      deleteThemeAsset(themeId, `sections/${slug}.liquid`).catch(() => {}),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
