import { NextRequest, NextResponse } from "next/server";
import {
  generateLandingPage,
  generateNativeSectionTemplate,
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
    .slice(0, 25);
}

export async function POST(req: NextRequest) {
  const uploadedFileIds: string[] = [];

  try {
    const formData = await req.formData();
    const prompt = formData.get("prompt") as string;
    const pageTitle = formData.get("pageTitle") as string;
    const composeMode = formData.get("composeMode") === "true";
    const existingTemplate = formData.get("existingTemplate") as string | null;
    const clonePageId = formData.get("clonePageId") as string | null;
    const composeRefPageId = formData.get("composeRefPageId") as string | null;
    const publishPage = formData.get("publishPage") === "true";
    const files = formData.getAll("files") as File[];

    if (!pageTitle?.trim()) {
      return NextResponse.json({ error: "Page title is required" }, { status: 400 });
    }

    // Existing-template mode needs no prompt — skip validation
    if (!existingTemplate && !prompt?.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // Crawl any URLs mentioned in the prompt
    const promptUrls = extractUrls(prompt ?? "");
    const crawledPages = promptUrls.length > 0 ? await crawlUrls(promptUrls) : [];
    const crawledContext = formatCrawledContext(crawledPages);

    // Split files into images (inline base64) and documents (Files API)
    const images: ImageAttachment[] = [];
    for (const file of files) {
      if (file.size === 0) continue;
      const buffer = Buffer.from(await file.arrayBuffer());
      const mimeType = file.type || "application/octet-stream";

      if (isImageMimeType(mimeType)) {
        if (buffer.length > 5 * 1024 * 1024) {
          console.warn(`Skipping image "${file.name}" (${(buffer.length / 1024 / 1024).toFixed(1)} MB) — exceeds Claude's 5 MB limit`);
        } else {
          images.push({
            base64: buffer.toString("base64"),
            mediaType: mimeType as ImageAttachment["mediaType"],
          });
        }
      } else {
        const fileId = await uploadFileToAnthropic(buffer, file.name, mimeType);
        uploadedFileIds.push(fileId);
      }
    }

    let page;

    if (existingTemplate) {
      // Just create the page pointing at the chosen template — no generation needed
      page = await createShopifyPage(pageTitle, "", existingTemplate, publishPage);
    } else if (clonePageId) {
      // Clone the structure of an existing page/homepage JSON template, fill with new content
      const slug = toSlug(pageTitle);
      const templateSuffix = `lpg-${slug}`;

      const themeId = await getActiveThemeId();

      let sourceJson: string | null = null;
      let isLiquid = false;
      let sourceLabel: string;

      if (clonePageId === "homepage") {
        // Clone from the store homepage (templates/index.json)
        sourceLabel = "Homepage";
        const candidates: { key: string; liquid: boolean }[] = [
          { key: "templates/index.json", liquid: false },
          { key: "templates/index.liquid", liquid: true },
        ];
        for (const candidate of candidates) {
          const content = await getThemeAsset(themeId, candidate.key);
          if (content) {
            sourceJson = content;
            isLiquid = candidate.liquid;
            break;
          }
        }
        if (!sourceJson) {
          throw new Error("Could not read the homepage template (templates/index.json) from your active theme");
        }
      } else {
        // Clone from an existing page
        const sourcePage = await getShopifyPage(parseInt(clonePageId, 10));
        sourceLabel = sourcePage.title;
        const suffix = sourcePage.template_suffix;
        const handle = sourcePage.handle;

        const candidates: { key: string; liquid: boolean }[] = [];
        if (suffix) {
          candidates.push({ key: `templates/page.${suffix}.json`, liquid: false });
          candidates.push({ key: `templates/page.${suffix}.liquid`, liquid: true });
        }
        candidates.push({ key: `templates/page.${handle}.json`, liquid: false });
        candidates.push({ key: `templates/page.${handle}.liquid`, liquid: true });
        candidates.push({ key: "templates/page.json", liquid: false });
        candidates.push({ key: "templates/page.liquid", liquid: true });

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
          throw new Error(`Could not find a template for "${sourceLabel}" in your active theme (tried: ${tried})`);
        }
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
      page = await createShopifyPage(pageTitle, "", templateSuffix, publishPage);
    } else if (composeMode) {
      // Compose a multi-section JSON template from native Juli Theme section types
      const slug = toSlug(pageTitle);
      const templateSuffix = `lpg-${slug}`;

      // Optionally fetch a reference page template to guide Claude's composition
      let refTemplateJson: string | undefined;
      let refLabel: string | undefined;
      if (composeRefPageId) {
        const themeIdForRef = await getActiveThemeId();
        if (composeRefPageId === "homepage") {
          refLabel = "Startsida";
          const content = await getThemeAsset(themeIdForRef, "templates/index.json");
          if (content) refTemplateJson = content;
        } else {
          const refPage = await getShopifyPage(parseInt(composeRefPageId, 10));
          refLabel = refPage.title;
          const candidates = refPage.template_suffix
            ? [`templates/page.${refPage.template_suffix}.json`, `templates/page.${refPage.handle}.json`, "templates/page.json"]
            : [`templates/page.${refPage.handle}.json`, "templates/page.json"];
          for (const key of candidates) {
            const content = await getThemeAsset(themeIdForRef, key);
            if (content) { refTemplateJson = content; break; }
          }
        }
      }

      const nativeTemplateJson = await generateNativeSectionTemplate(
        prompt,
        slug,
        uploadedFileIds,
        crawledContext,
        images,
        refTemplateJson,
        refLabel
      );

      const themeId = await getActiveThemeId();
      await upsertThemeAsset(themeId, `templates/page.${templateSuffix}.json`, sanitizeTemplateJson(nativeTemplateJson));
      page = await createShopifyPage(pageTitle, "", templateSuffix, publishPage);
    } else {
      // HTML mode: generate raw HTML into body_html
      const html = await generateLandingPage(prompt, uploadedFileIds, crawledContext, images);
      page = await createShopifyPage(pageTitle, html, undefined, publishPage);
    }

    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));

    return NextResponse.json({ success: true, page });
  } catch (err) {
    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));
    console.error("Generate error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
