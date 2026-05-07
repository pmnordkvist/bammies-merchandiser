import { NextRequest, NextResponse } from "next/server";
import { editLandingPage, editTemplateJson, editSectionLiquid, uploadFileToAnthropic, deleteAnthropicFile, isImageMimeType, type ImageAttachment } from "@/lib/anthropic";
import { getShopifyPage, updateShopifyPage, renameShopifyPage, setShopifyPagePublished, getActiveThemeId, deleteThemeAsset, getThemeAsset, upsertThemeAsset, sanitizeTemplateJson } from "@/lib/shopify";
import { extractUrls, crawlUrls, formatCrawledContext } from "@/lib/crawler";

export const maxDuration = 120;

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const pageId = parseInt(id, 10);

  try {
    const page = await getShopifyPage(pageId);
    const suffix = page.template_suffix;

    if (!suffix?.startsWith("lpg-")) {
      return NextResponse.json({ error: "Page does not use an app-generated template" }, { status: 400 });
    }

    const themeId = await getActiveThemeId();
    await Promise.all([
      deleteThemeAsset(themeId, `templates/page.${suffix}.json`).catch(() => {}),
      deleteThemeAsset(themeId, `sections/${suffix}.liquid`).catch(() => {}),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const pageId = parseInt(id, 10);
  try {
    const body = await req.json() as { published?: boolean; title?: string };
    if (body.title !== undefined) {
      await renameShopifyPage(pageId, body.title);
      return NextResponse.json({ success: true, title: body.title });
    }
    await setShopifyPagePublished(pageId, body.published!);
    return NextResponse.json({ success: true, published: body.published });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const pageId = parseInt(id, 10);
  const uploadedFileIds: string[] = [];

  try {
    const formData = await req.formData();
    const prompt = formData.get("prompt") as string;
    const files = formData.getAll("files") as File[];

    if (!prompt?.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // Crawl any URLs found in the prompt
    const urls = extractUrls(prompt);
    const crawledContext = urls.length > 0
      ? formatCrawledContext(await crawlUrls(urls))
      : "";

    // Fetch existing page from Shopify
    const existing = await getShopifyPage(pageId);
    const suffix = existing.template_suffix;

    // Split files into images (inline base64) and documents (Files API)
    const images: ImageAttachment[] = [];
    for (const file of files) {
      if (file.size === 0) continue;
      const buffer = Buffer.from(await file.arrayBuffer());
      const mimeType = file.type || "application/octet-stream";

      if (isImageMimeType(mimeType)) {
        images.push({
          base64: buffer.toString("base64"),
          mediaType: mimeType as ImageAttachment["mediaType"],
        });
      } else {
        const fileId = await uploadFileToAnthropic(buffer, file.name, mimeType);
        uploadedFileIds.push(fileId);
      }
    }

    let page: { id: number; url: string; handle: string };
    let changes: string;

    if (suffix) {
      // Template-based page — edit the theme template/section files, not body_html
      const themeId = await getActiveThemeId();

      // Try to find the JSON template
      const templateKey = `templates/page.${suffix}.json`;
      const templateJson = await getThemeAsset(themeId, templateKey);

      // Try to find the Liquid section (lpg-* pages have a custom section)
      const sectionKey = `sections/${suffix}.liquid`;
      const sectionLiquid = await getThemeAsset(themeId, sectionKey);

      if (templateJson && sectionLiquid) {
        // Has both JSON template + custom Liquid section (app-generated lpg-* pages)
        const [sectionResult, templateResult] = await Promise.all([
          editSectionLiquid(sectionLiquid, prompt, uploadedFileIds, crawledContext, images),
          editTemplateJson(templateJson, prompt, uploadedFileIds, crawledContext, images),
        ]);

        await upsertThemeAsset(themeId, sectionKey, sectionResult.liquid);
        await upsertThemeAsset(themeId, templateKey, sanitizeTemplateJson(templateResult.json));

        changes = `Section file:\n${sectionResult.changes}\n\nTemplate JSON:\n${templateResult.changes}`;
      } else if (templateJson) {
        // JSON template only (cloned pages, standard theme sections)
        const result = await editTemplateJson(templateJson, prompt, uploadedFileIds, crawledContext, images);
        await upsertThemeAsset(themeId, templateKey, sanitizeTemplateJson(result.json));
        changes = result.changes;
      } else if (sectionLiquid) {
        // Section file only
        const result = await editSectionLiquid(sectionLiquid, prompt, uploadedFileIds, crawledContext, images);
        await upsertThemeAsset(themeId, sectionKey, result.liquid);
        changes = result.changes;
      } else {
        // Template suffix set but no files found — fall back to body_html edit
        const { html: updatedHtml, changes: htmlChanges } = await editLandingPage(
          existing.body_html, prompt, uploadedFileIds, crawledContext, images
        );
        const updated = await updateShopifyPage(pageId, updatedHtml);
        await Promise.all(uploadedFileIds.map(deleteAnthropicFile));
        console.log(`Page ${pageId} updated (fallback to body_html). Changes:\n${htmlChanges}`);
        return NextResponse.json({ success: true, page: updated, changes: htmlChanges });
      }

      page = {
        id: existing.id,
        handle: existing.handle,
        url: `https://${process.env.SHOPIFY_STORE_DOMAIN}/pages/${existing.handle}`,
      };
    } else {
      // No template — classic body_html page
      const { html: updatedHtml, changes: htmlChanges } = await editLandingPage(
        existing.body_html, prompt, uploadedFileIds, crawledContext, images
      );
      page = await updateShopifyPage(pageId, updatedHtml);
      changes = htmlChanges;
    }

    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));

    console.log(`Page ${pageId} updated. Changes:\n${changes}`);

    return NextResponse.json({ success: true, page, changes });
  } catch (err) {
    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));
    console.error("Edit error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
