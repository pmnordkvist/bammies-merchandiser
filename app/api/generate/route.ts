import { NextRequest, NextResponse } from "next/server";
import {
  generateLandingPage,
  generateLandingPageTemplate,
  generateTemplateFromClone,
  uploadFileToAnthropic,
  deleteAnthropicFile,
  isImageMimeType,
  type ImageAttachment,
} from "@/lib/anthropic";
import {
  createShopifyPage,
  getActiveThemeId,
  upsertThemeAsset,
  getShopifyPage,
  getThemeAsset,
  sanitizeTemplateJson,
} from "@/lib/shopify";
import { extractUrls, crawlUrls, formatCrawledContext } from "@/lib/crawler";

export const maxDuration = 180;

/** Convert a page title to a safe slug for section/template filenames */
function toSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

export async function POST(req: NextRequest) {
  const uploadedFileIds: string[] = [];

  try {
    const formData = await req.formData();
    const prompt = formData.get("prompt") as string;
    const pageTitle = formData.get("pageTitle") as string;
    const useTemplate = formData.get("useTemplate") === "true";
    const existingTemplate = formData.get("existingTemplate") as string | null;
    const clonePageId = formData.get("clonePageId") as string | null;
    const styleReferenceUrl = formData.get("styleReferenceUrl") as string | null;
    const files = formData.getAll("files") as File[];

    if (!pageTitle?.trim()) {
      return NextResponse.json({ error: "Page title is required" }, { status: 400 });
    }

    // Existing-template mode needs no prompt — skip validation
    if (!existingTemplate && !prompt?.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // When generating a theme template, always have a style reference.
    // Use the user-supplied URL, or fall back to the store homepage.
    const effectiveStyleRef =
      useTemplate
        ? (styleReferenceUrl || `https://${process.env.SHOPIFY_STORE_DOMAIN}`)
        : styleReferenceUrl || null;

    // Crawl URLs from the prompt + style reference page
    const promptUrls = extractUrls(prompt ?? "");
    const allUrlsToFetch = effectiveStyleRef
      ? [...new Set([...promptUrls, effectiveStyleRef])]
      : promptUrls;

    const crawledPages = allUrlsToFetch.length > 0 ? await crawlUrls(allUrlsToFetch) : [];
    const crawledContext = formatCrawledContext(
      crawledPages.filter((p) => p.url !== effectiveStyleRef)
    );

    // Build style context from the reference page
    const styleContext = effectiveStyleRef
      ? (() => {
          const ref = crawledPages.find((p) => p.url === effectiveStyleRef);
          return ref?.content
            ? `\n\nStyle reference — crawled HTML from an existing page on this store that you must match visually:\n<style_reference url="${effectiveStyleRef}">\n${ref.content.slice(0, 6000)}\n</style_reference>\nMatch its color scheme, typography, spacing, and overall visual language as closely as possible.`
            : "";
        })()
      : "";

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

    let page;

    if (existingTemplate) {
      // Just create the page pointing at the chosen template — no generation needed
      page = await createShopifyPage(pageTitle, "", existingTemplate);
    } else if (clonePageId) {
      // Clone the structure of an existing page's JSON template, fill with new content
      const slug = toSlug(pageTitle);
      const templateSuffix = `lpg-${slug}`;

      const sourcePage = await getShopifyPage(parseInt(clonePageId, 10));
      const suffix = sourcePage.template_suffix;
      const handle = sourcePage.handle;

      const themeId = await getActiveThemeId();

      // Build candidate keys to try, in priority order:
      // suffix-based JSON, suffix-based Liquid, handle-based JSON, handle-based Liquid, default
      const candidates: { key: string; liquid: boolean }[] = [];
      if (suffix) {
        candidates.push({ key: `templates/page.${suffix}.json`, liquid: false });
        candidates.push({ key: `templates/page.${suffix}.liquid`, liquid: true });
      }
      candidates.push({ key: `templates/page.${handle}.json`, liquid: false });
      candidates.push({ key: `templates/page.${handle}.liquid`, liquid: true });
      candidates.push({ key: "templates/page.json", liquid: false });
      candidates.push({ key: "templates/page.liquid", liquid: true });

      let sourceJson: string | null = null;
      let isLiquid = false;
      for (const candidate of candidates) {
        const content = await getThemeAsset(themeId, candidate.key);
        if (content) {
          sourceJson = content;
          isLiquid = candidate.liquid;
          break;
        }
      }

      if (!sourceJson) {
        const tried = candidates.map((c) => c.key).join(", ");
        throw new Error(`Could not find a template for "${sourcePage.title}" in your active theme (tried: ${tried})`);
      }

      const newTemplateJson = await generateTemplateFromClone(
        sourceJson,
        isLiquid,
        prompt,
        slug,
        uploadedFileIds,
        crawledContext,
        images
      );

      await upsertThemeAsset(themeId, `templates/page.${templateSuffix}.json`, sanitizeTemplateJson(newTemplateJson));
      page = await createShopifyPage(pageTitle, "", templateSuffix);
    } else if (useTemplate) {
      const slug = toSlug(pageTitle);
      const templateSuffix = `lpg-${slug}`;

      // Generate Liquid section + JSON template with Claude
      const { sectionLiquid, templateJson } = await generateLandingPageTemplate(
        prompt,
        slug,
        uploadedFileIds,
        crawledContext + styleContext,
        images
      );

      // Upload section first, then template (template references the section — order matters)
      const themeId = await getActiveThemeId();
      await upsertThemeAsset(themeId, `sections/lpg-${slug}.liquid`, sectionLiquid);
      await upsertThemeAsset(themeId, `templates/page.${templateSuffix}.json`, templateJson);

      // Create the page pointing at the new template (body_html stays empty)
      page = await createShopifyPage(pageTitle, "", templateSuffix);
    } else {
      // Original flow: generate raw HTML into body_html
      const html = await generateLandingPage(prompt, uploadedFileIds, crawledContext, images);
      page = await createShopifyPage(pageTitle, html);
    }

    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));

    return NextResponse.json({ success: true, page, useTemplate: useTemplate || !!existingTemplate });
  } catch (err) {
    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));
    console.error("Generate error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
