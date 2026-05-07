import { NextRequest } from "next/server";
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

function toSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 25);
}

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const uploadedFileIds: string[] = [];
      let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      const startHeartbeat = () => {
        heartbeatTimer = setInterval(() => {
          try { send({ type: "heartbeat" }); } catch { stopHeartbeat(); }
        }, 20000);
      };

      const stopHeartbeat = () => {
        if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
      };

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
          send({ type: "error", message: "Page title is required" });
          return;
        }
        if (!existingTemplate && !prompt?.trim()) {
          send({ type: "error", message: "Prompt is required" });
          return;
        }

        // Upload files
        const images: ImageAttachment[] = [];
        const hasFiles = files.some((f) => f.size > 0);
        if (hasFiles) send({ type: "progress", message: "Laddar upp dokument…" });

        for (const file of files) {
          if (file.size === 0) continue;
          const buffer = Buffer.from(await file.arrayBuffer());
          const mimeType = file.type || "application/octet-stream";

          if (isImageMimeType(mimeType)) {
            if (buffer.length > 5 * 1024 * 1024) {
              console.warn(`Skipping image "${file.name}" — exceeds 5 MB`);
            } else {
              images.push({ base64: buffer.toString("base64"), mediaType: mimeType as ImageAttachment["mediaType"] });
            }
          } else {
            const fileId = await uploadFileToAnthropic(buffer, file.name, mimeType);
            uploadedFileIds.push(fileId);
          }
        }

        // Crawl URLs
        const promptUrls = extractUrls(prompt ?? "");
        if (promptUrls.length > 0) send({ type: "progress", message: "Hämtar webbsidor…" });
        const crawledPages = promptUrls.length > 0 ? await crawlUrls(promptUrls) : [];
        const crawledContext = formatCrawledContext(crawledPages);

        let page;

        if (existingTemplate) {
          send({ type: "progress", message: "Skapar sida med befintlig mall…" });
          page = await createShopifyPage(pageTitle, "", existingTemplate, publishPage);

        } else if (clonePageId) {
          const slug = toSlug(pageTitle);
          const templateSuffix = `lpg-${slug}`;
          const themeId = await getActiveThemeId();

          send({ type: "progress", message: "Läser källsidans struktur…" });

          let sourceJson: string | null = null;
          let isLiquid = false;
          let sourceLabel: string;

          if (clonePageId === "homepage") {
            sourceLabel = "Homepage";
            const candidates = [
              { key: "templates/index.json", liquid: false },
              { key: "templates/index.liquid", liquid: true },
            ];
            for (const candidate of candidates) {
              const content = await getThemeAsset(themeId, candidate.key);
              if (content) { sourceJson = content; isLiquid = candidate.liquid; break; }
            }
            if (!sourceJson) throw new Error("Could not read the homepage template from your active theme");
          } else {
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
              if (content) { sourceJson = content; isLiquid = candidate.liquid; break; }
            }
            if (!sourceJson) {
              const tried = candidates.map((c) => c.key).join(", ");
              throw new Error(`Could not find a template for "${sourceLabel}" (tried: ${tried})`);
            }
          }

          send({ type: "progress", message: "Genererar nytt innehåll med Claude…" });
          startHeartbeat();
          const newTemplateJson = await generateTemplateFromClone(sourceJson, isLiquid, prompt, slug, uploadedFileIds, crawledContext, images);
          stopHeartbeat();

          send({ type: "progress", message: "Laddar upp mall till Shopify-tema…" });
          await upsertThemeAsset(themeId, `templates/page.${templateSuffix}.json`, sanitizeTemplateJson(newTemplateJson));
          page = await createShopifyPage(pageTitle, "", templateSuffix, publishPage);

        } else if (composeMode) {
          const slug = toSlug(pageTitle);
          const templateSuffix = `lpg-${slug}`;

          let refTemplateJson: string | undefined;
          let refLabel: string | undefined;

          if (composeRefPageId) {
            send({ type: "progress", message: "Hämtar referenssida…" });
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

          send({ type: "progress", message: "Komponerar sektioner med Claude…" });
          startHeartbeat();
          const nativeTemplateJson = await generateNativeSectionTemplate(prompt, slug, uploadedFileIds, crawledContext, images, refTemplateJson, refLabel);
          stopHeartbeat();

          send({ type: "progress", message: "Laddar upp mall till Shopify-tema…" });
          const themeId = await getActiveThemeId();
          await upsertThemeAsset(themeId, `templates/page.${templateSuffix}.json`, sanitizeTemplateJson(nativeTemplateJson));
          page = await createShopifyPage(pageTitle, "", templateSuffix, publishPage);

        } else {
          send({ type: "progress", message: "Genererar landningssida med Claude…" });
          startHeartbeat();
          const html = await generateLandingPage(prompt, uploadedFileIds, crawledContext, images);
          stopHeartbeat();

          send({ type: "progress", message: "Publicerar till Shopify…" });
          page = await createShopifyPage(pageTitle, html, undefined, publishPage);
        }

        await Promise.all(uploadedFileIds.map(deleteAnthropicFile));
        send({ type: "done", page });

      } catch (err) {
        stopHeartbeat();
        await Promise.all(uploadedFileIds.map(deleteAnthropicFile)).catch(() => {});
        console.error("Generate error:", err);
        send({ type: "error", message: err instanceof Error ? err.message : "Unknown error" });
      } finally {
        stopHeartbeat();
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
