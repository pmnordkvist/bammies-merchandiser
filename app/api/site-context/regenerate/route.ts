import { getActiveThemeId, getThemeAsset, listAllTemplateKeys } from "@/lib/shopify";
import { crawlUrl } from "@/lib/crawler";
import { anthropic } from "@/lib/anthropic";
import { getSiteContext, writeSiteContext } from "@/lib/site-context";

export const maxDuration = 180;

export async function POST() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      const stopHeartbeat = () => {
        if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
      };

      try {
        // 1. Fetch theme templates
        send({ type: "progress", message: "Hämtar temainställningar…" });
        const themeId = await getActiveThemeId();
        const templateKeys = await listAllTemplateKeys(themeId);

        // Fetch up to 8 templates (homepage + key page templates)
        const keysToFetch = [
          "templates/index.json",
          ...templateKeys.filter((k) => k !== "templates/index.json").slice(0, 7),
        ];

        send({ type: "progress", message: `Läser in ${keysToFetch.length} mallar…` });
        const templateContents = await Promise.all(
          keysToFetch.map(async (key) => {
            const content = await getThemeAsset(themeId, key);
            return content ? `### ${key}\n\`\`\`json\n${content.slice(0, 3000)}\n\`\`\`` : null;
          })
        );
        const templatesBlock = templateContents.filter(Boolean).join("\n\n");

        // Also grab theme settings for color scheme data
        const settingsRaw = await getThemeAsset(themeId, "config/settings_data.json");
        const settingsBlock = settingsRaw
          ? `### config/settings_data.json (first 4000 chars)\n\`\`\`json\n${settingsRaw.slice(0, 4000)}\n\`\`\``
          : "";

        // 2. Crawl live store pages
        send({ type: "progress", message: "Crawlar live-sidor…" });
        const domain = process.env.SHOPIFY_STORE_DOMAIN ?? "";
        const urlsToCrawl = [
          `https://${domain}/`,
          `https://${domain}/collections/all`,
          `https://${domain}/pages/about`,
        ];
        const crawledPages = await Promise.all(urlsToCrawl.map(crawlUrl));
        const crawledBlock = crawledPages
          .filter((p) => p.content)
          .map((p) => `<crawled_page url="${p.url}">\n${p.content}\n</crawled_page>`)
          .join("\n\n");

        // 3. Ask Claude to regenerate the context
        send({ type: "progress", message: "Analyserar med Claude…" });
        heartbeatTimer = setInterval(() => {
          try { send({ type: "heartbeat" }); } catch { stopHeartbeat(); }
        }, 20000);

        const currentContext = getSiteContext();

        const res = await anthropic.messages.stream({
          model: "claude-opus-4-6",
          max_tokens: 8192,
          system:
            "You are an expert Shopify theme analyst. Your job is to produce an accurate, up-to-date site context document in Markdown for use as a system prompt when generating Shopify landing pages. " +
            "Be precise — extract real color scheme IDs and hex values from the settings JSON. " +
            "Summarise template patterns from the provided JSON files. " +
            "Output ONLY the raw Markdown document — no preamble, no code fences around the whole output.",
          messages: [
            {
              role: "user",
              content: `Analyse the data below and rewrite the site context document.

Keep the same overall structure and sections as the CURRENT CONTEXT. Update any information that has changed (color schemes, template patterns, section frequency). Preserve everything that can't be derived from the data (e.g. known block type descriptions, AI-generated block details, key behaviour notes).

## CURRENT CONTEXT
${currentContext}

---

## THEME TEMPLATES
${templatesBlock}

---

## THEME SETTINGS
${settingsBlock}

---

## CRAWLED LIVE PAGES
${crawledBlock}

---

Output the complete updated Markdown document now.`,
            },
          ],
        }).finalMessage();

        stopHeartbeat();

        const block = res.content.find((b: { type: string }) => b.type === "text");
        if (!block || block.type !== "text") throw new Error("No text in Claude response");

        const newContext = block.text.trim();
        writeSiteContext(newContext);

        send({ type: "done", content: newContext });
      } catch (err) {
        stopHeartbeat();
        console.error("Regenerate site context error:", err);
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
