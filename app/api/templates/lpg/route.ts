import { NextRequest, NextResponse } from "next/server";
import { getActiveThemeId, listLpgTemplates, listShopifyPages, deleteThemeAsset } from "@/lib/shopify";

export async function GET() {
  try {
    const [themeId, pages] = await Promise.all([getActiveThemeId(), listShopifyPages()]);
    const templates = await listLpgTemplates(themeId);

    const suffixToPage: Record<string, { title: string; id: number }> = {};
    for (const p of pages) {
      if (p.template_suffix) suffixToPage[p.template_suffix] = { title: p.title, id: p.id };
    }

    return NextResponse.json({
      templates: templates.map((t) => ({
        ...t,
        pageTitle: suffixToPage[t.slug]?.title ?? null,
        pageId: suffixToPage[t.slug]?.id ?? null,
      })),
    });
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
