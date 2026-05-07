import Anthropic from "@anthropic-ai/sdk";
import { getSiteContext } from "./site-context";

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface ImageAttachment {
  base64: string;
  mediaType: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
}

const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"]);

export function isImageMimeType(mimeType: string): boolean {
  return IMAGE_MIME_TYPES.has(mimeType);
}

/** Build content blocks for file attachments (Files API docs) and inline images.
 *  Returns `any[]` to avoid type conflicts between Beta and standard API content types. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildAttachmentBlocks(fileIds: string[], images: ImageAttachment[] = []): any[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const blocks: any[] = [];

  for (const fileId of fileIds) {
    blocks.push({
      type: "document",
      source: { type: "file", file_id: fileId },
    });
  }

  for (const img of images) {
    blocks.push({
      type: "image",
      source: { type: "base64", media_type: img.mediaType, data: img.base64 },
    });
  }

  return blocks;
}

/** Whether we need the files-api beta header (only if docs are attached) */
function needsFilesBeta(fileIds: string[]): boolean {
  return fileIds.length > 0;
}

/** Call Claude, always streaming to keep the connection alive on long responses */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function callClaudeApi(params: any, useFilesBeta: boolean): Promise<{ text: string; stopReason: string | null }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let res: any;
  if (useFilesBeta) {
    res = await anthropic.beta.messages.stream(params, { headers: { "anthropic-beta": "files-api-2025-04-14" } }).finalMessage();
  } else {
    res = await anthropic.messages.stream(params).finalMessage();
  }
  const block = res.content.find((b: { type: string }) => b.type === "text");
  if (!block || block.type !== "text") throw new Error("No text in Claude response");
  return { text: block.text, stopReason: res.stop_reason ?? null };
}

export async function generateLandingPage(
  prompt: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = []
): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const userContent: any[] = buildAttachmentBlocks(fileIds, images);

  userContent.push({
    type: "text",
    text: `Create a professional, conversion-focused landing page based on the following prompt (and any documents, images, or crawled pages provided above).

Prompt: ${prompt}${crawledContext}

Requirements:
- Output ONLY the HTML content that goes inside the Shopify page body (no <html>, <head>, or <body> tags)
- Use inline styles matching the store's design system (see site context in the system prompt)
- Include a compelling hero section, key benefits, and a clear call-to-action
- Make it visually appealing and mobile-friendly
- Use semantic HTML

Return only the HTML code with no markdown code fences, no explanations — just the raw HTML.`,
  });

  const { text } = await callClaudeApi({
    model: "claude-opus-4-6",
    max_tokens: 8192,
    messages: [{ role: "user", content: userContent }],
    system:
      "You are an expert web designer and copywriter specializing in high-converting Shopify landing pages. Generate clean, professional HTML that renders beautifully inside a Shopify page template.\n\n" + getSiteContext(),
  }, needsFilesBeta(fileIds));

  // Strip any accidental markdown fences
  return text
    .replace(/^```html\n?/i, "")
    .replace(/^```\n?/, "")
    .replace(/\n?```$/, "")
    .trim();
}

function stripFences(text: string): string {
  return text
    .replace(/^```[a-z]*\n?/im, "")
    .replace(/\n?```$/m, "")
    .trim();
}

export async function generateTemplateFromClone(
  sourceTemplate: string,
  sourceIsLiquid: boolean,
  prompt: string,
  slug: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = []
): Promise<string> {
  const attachments = buildAttachmentBlocks(fileIds, images);

  const userText = sourceIsLiquid
    ? `The source page uses a Liquid template (not a JSON section template). Use the Liquid code below only as a visual/structural reference to understand the layout and sections used.

Source Liquid template (reference only):
<source_template>
${sourceTemplate.slice(0, 4000)}
</source_template>

Request: ${prompt}${crawledContext}

Your job is to produce a NEW Shopify JSON page template that recreates a similar section structure using standard Online Store 2.0 section types (e.g. image-banner, rich-text, multicolumn, collapsible-content, featured-collection, etc.).

Rules:
- Infer what section types best match the layout shown in the Liquid source
- Fill in appropriate content settings based on the request
- The new template name is: "${slug}"
- Return ONLY the raw JSON in valid Shopify page template format — no markdown fences, no explanation

Example format:
{
  "sections": {
    "hero": { "type": "image-banner", "settings": { "heading": "...", "subheading": "..." } },
    "body": { "type": "rich-text", "settings": { "heading": "...", "text": "..." } }
  },
  "order": ["hero", "body"]
}`
    : `You are given a Shopify JSON page template that defines sections and their settings. Your job is to produce a new JSON template with the same structure but with content settings updated to match the request below.

Source template (structural reference):
<source_template>
${sourceTemplate}
</source_template>

Request: ${prompt}${crawledContext}

Rules:
- Keep ALL section types, block types, and their order exactly as-is
- Keep ALL structural/visual settings exactly as-is (layout, colors, spacing, image_overlay_opacity, etc.)
- Update ONLY content settings — text fields like heading, title, subheading, description, button_label, announcement, text, caption, and similar — to match the request
- Leave image/video/media settings unchanged (keep existing values or leave empty)
- IMPORTANT: For richtext / "text" settings, Shopify only allows these top-level tags: <p>, <ul>, <ol>, <h1>–<h6>. Do NOT use <div>, <span>, <section>, or any other tags at the top level. Do NOT add id or class attributes to any tags. Wrap all text in <p> tags.
- The new template name is: "${slug}"
- Return ONLY the raw JSON — no markdown fences, no explanation`;

  const system = "You are an expert Shopify theme developer specializing in the Juli Theme (Pitch schema). Output only valid JSON with no explanation, no markdown fences, and no text outside the JSON object.\n\n" + getSiteContext();

  const content = [...attachments, { type: "text", text: userText }];
  const { text: rawText, stopReason } = await callClaudeApi({
    model: "claude-opus-4-6",
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content }],
  }, needsFilesBeta(fileIds));

  if (stopReason === "max_tokens") {
    console.warn("Clone template response was truncated (hit max_tokens)");
  }
  console.log("Clone template raw response (first 500 chars):", rawText.slice(0, 500));
  console.log("Clone template raw response (last 200 chars):", rawText.slice(-200));

  // Extract the JSON object robustly — find the outermost { ... } in the response
  const start = rawText.indexOf("{");
  const end = rawText.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Claude did not return a JSON object for the cloned template");
  }
  let cleaned = rawText.slice(start, end + 1);

  // If truncated, try to repair by closing open braces/brackets
  try {
    JSON.parse(cleaned);
  } catch {
    if (stopReason === "max_tokens") {
      // Attempt basic repair: count unmatched braces/brackets and close them
      let braces = 0;
      let brackets = 0;
      let inString = false;
      let escape = false;
      for (const ch of cleaned) {
        if (escape) { escape = false; continue; }
        if (ch === "\\") { escape = true; continue; }
        if (ch === '"') { inString = !inString; continue; }
        if (inString) continue;
        if (ch === "{") braces++;
        else if (ch === "}") braces--;
        else if (ch === "[") brackets++;
        else if (ch === "]") brackets--;
      }
      // Strip any trailing incomplete key/value
      cleaned = cleaned.replace(/,\s*"[^"]*"?\s*:?\s*"?[^"]*$/, "");
      cleaned = cleaned.replace(/,\s*$/, "");
      cleaned += "]".repeat(Math.max(0, brackets)) + "}".repeat(Math.max(0, braces));
      console.log("Attempted JSON repair, added", brackets, "brackets and", braces, "braces");
    }

    try {
      JSON.parse(cleaned);
    } catch (e) {
      console.error("JSON parse failed after repair attempt. First 1000 chars:", cleaned.slice(0, 1000));
      throw new Error(
        stopReason === "max_tokens"
          ? "Claude's response was too long and the JSON was truncated. Try cloning a simpler page."
          : "Claude returned malformed JSON for the cloned template"
      );
    }
  }

  return cleaned;
}

/** Extract only fully-written section objects from a truncated template JSON string.
 *  Returns a valid minimal template, or null if nothing usable was found. */
function extractCompleteSections(text: string): string | null {
  const marker = '"sections"';
  const markerIdx = text.indexOf(marker);
  if (markerIdx === -1) return null;

  let idx = text.indexOf("{", markerIdx + marker.length);
  if (idx === -1) return null;
  idx++; // move past the opening `{` of the sections object

  const completeSections: string[] = [];
  const sectionIds: string[] = [];

  while (idx < text.length) {
    // skip whitespace and commas
    while (idx < text.length && /[\s,]/.test(text[idx])) idx++;
    if (idx >= text.length || text[idx] === "}") break;
    if (text[idx] !== '"') break;

    // read the section key
    const keyStart = ++idx; // skip opening quote
    while (idx < text.length && text[idx] !== '"') {
      if (text[idx] === "\\") idx++;
      idx++;
    }
    const sectionId = text.slice(keyStart, idx);
    idx++; // skip closing quote

    // skip colon
    while (idx < text.length && /[\s:]/.test(text[idx])) idx++;
    if (idx >= text.length || text[idx] !== "{") break;

    // scan for the matching closing brace of this section object
    let depth = 0;
    let inStr = false;
    let esc = false;
    const sectionStart = idx;
    let sectionEnd = -1;

    for (let i = idx; i < text.length; i++) {
      const ch = text[i];
      if (esc) { esc = false; continue; }
      if (ch === "\\") { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) { sectionEnd = i; break; }
      }
    }

    if (sectionEnd === -1) break; // incomplete — stop here

    completeSections.push(`    "${sectionId}": ${text.slice(sectionStart, sectionEnd + 1)}`);
    sectionIds.push(sectionId);
    idx = sectionEnd + 1;
  }

  if (completeSections.length === 0) return null;

  return `{\n  "sections": {\n${completeSections.join(",\n")}\n  },\n  "order": [${sectionIds.map((id) => `"${id}"`).join(", ")}]\n}`;
}

export async function generateNativeSectionTemplate(
  prompt: string,
  slug: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = [],
  referenceTemplateJson?: string,
  referenceLabel?: string
): Promise<string> {
  const attachments = buildAttachmentBlocks(fileIds, images);

  const referenceBlock = referenceTemplateJson
    ? `\n\nReference page${referenceLabel ? ` ("${referenceLabel}")` : ""} — use this as inspiration for section choices, content tone, and any reusable image/link assets, but compose a FRESH structure suited to the brief (do NOT copy it verbatim):
<reference_template>
${referenceTemplateJson}
</reference_template>`
    : "";

  const userText = `Compose a Shopify JSON page template for the following brief. Build it from native Juli Theme section types — no custom Liquid sections.${referenceBlock}

Brief: ${prompt}${crawledContext}

Template name: "${slug}"

Choose 5–9 sections that best tell this page's story. Every section must use a type from the site context. Configure every setting with real, specific Swedish-language content — no placeholder text.

Return ONLY raw JSON in this exact format:

{
  "sections": {
    "hero": {
      "type": "hero",
      "blocks": {
        "heading": { "type": "text", "settings": { "text": "<h1>...</h1>", "type_preset": "h1", "alignment": "left", "color": "var(--color-foreground)", "wrap": "pretty" } },
        "cta":     { "type": "button", "settings": { "label": "...", "link": "shopify://collections/all", "style_class": "button", "width": "fit-content" } }
      },
      "block_order": ["heading", "cta"],
      "settings": { "section_height": "medium", "overlay_style": "gradient", "color_scheme": "scheme-5" }
    },
    "marquee_1": {
      "type": "marquee",
      "blocks": {
        "t1": { "type": "text", "settings": { "text": "<p>Item one</p>", "type_preset": "custom", "font_size": "1rem", "wrap": "nowrap" } },
        "t2": { "type": "text", "settings": { "text": "<p>Item two</p>", "type_preset": "custom", "font_size": "1rem", "wrap": "nowrap" } }
      },
      "block_order": ["t1", "t2"],
      "settings": { "movement_direction": "normal" }
    },
    "feature": {
      "type": "love-shape",
      "blocks": {},
      "block_order": [],
      "settings": {
        "heading": "...",
        "body": "<p>...</p>",
        "button_label": "...",
        "button_link": "shopify://collections/all",
        "heading_color": "#761e0b",
        "body_color": "#761e0b",
        "button_bg": "#ffa891",
        "button_text": "#761e0b",
        "button_bg_hover": "#ff967a",
        "button_text_hover": "#761e0b",
        "button_font_weight": 600
      }
    },
    "contact": {
      "type": "section",
      "blocks": {
        "heading": { "type": "text", "settings": { "text": "<h2>...</h2>", "type_preset": "h2", "alignment": "center" } },
        "form":    { "type": "contact-form", "settings": {} }
      },
      "block_order": ["heading", "form"],
      "settings": { "color_scheme": "scheme-1", "section_width": "page-width", "content_direction": "column", "horizontal_alignment_flex_direction_column": "center" }
    }
  },
  "order": ["hero", "marquee_1", "feature", "contact"]
}

Structural rules:
- All IDs (section keys, block keys) must be short and unique within their scope
- "block_order" must list every block key in the blocks object
- "section_width" should be "page-width" on most sections
- Color schemes: use the exact IDs from the site context. NEVER invent scheme IDs — scheme-8 through scheme-14 do not exist. Proven contrast sequence: scheme-5 (dark maroon hero) → scheme-5d6e63a1 (sky blue marquee) → scheme-1 (cream content) → scheme-2 or scheme-4 (lavender/peach accent) → scheme-3 (purple contrast) → scheme-1fe1f58b or scheme-5d6e63a1 (mint/sky CTA) → scheme-5 (dark close). Never place the same scheme on two consecutive sections.
- For richtext / "text" settings: use ONLY <p>, <ul>, <ol>, <h1>–<h6> — no <div>, <span>, no id/class attributes
- CTA button colors: bg #ffa891, text #761e0b, hover bg #ff967a, font-weight 600
- Include at least one marquee section with short brand phrases or key benefits
- "love-shape" and "floating-story" have no blocks — all content is in settings
- The "section" type is the most flexible — use it for feature rows, image+text combos, accordions, and contact forms
- Numeric settings (gap, padding_top, padding_bottom, border_radius, image_height, etc.) must be plain numbers — no units, no quotes. E.g. "gap": 20 not "gap": "20px".
- font_size must be a STRING with units — e.g. "font_size": "1rem" or "font_size": "16px".
- IMPORTANT — image-free rendering: hero, love-shape, and floating-story sections rely on images to look good. When no images are available, AVOID these section types. Use the "section" type with text/button blocks instead for the hero — set color_scheme to "scheme-5" and content_direction to "column". This ensures every section renders visible content even without images.`;

  const system =
    "You are an expert Shopify theme developer specializing in the Juli Theme (Pitch schema). " +
    "Compose rich, multi-section page templates using ONLY the native section and block types defined in the site context. " +
    "Output only valid JSON — no explanation, no markdown fences, no text outside the JSON object.\n\n" +
    getSiteContext();

  const content = [...attachments, { type: "text", text: userText }];
  const { text: rawText, stopReason } = await callClaudeApi(
    {
      model: "claude-opus-4-6",
      max_tokens: 32000,
      system,
      messages: [{ role: "user", content }],
    },
    needsFilesBeta(fileIds)
  );

  if (stopReason === "max_tokens") {
    console.warn("Compose template response truncated (hit max_tokens)");
  }

  const start = rawText.indexOf("{");
  const end = rawText.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Claude did not return a JSON object for the composed template");
  }
  const cleaned = rawText.slice(start, end + 1);

  console.log("Compose template raw response (first 500 chars):", rawText.slice(0, 500));
  console.log("Compose template raw response (last 200 chars):", rawText.slice(-200));

  try {
    JSON.parse(cleaned);
    return cleaned;
  } catch {
    // Try to salvage complete sections from a truncated response
    if (stopReason === "max_tokens") {
      const repaired = extractCompleteSections(rawText.slice(start));
      if (repaired) {
        console.log("Repaired truncated template — kept", JSON.parse(repaired).order?.length ?? "?", "complete sections");
        return repaired;
      }
    }
    console.error("JSON parse failed. First 1000 chars:", cleaned.slice(0, 1000));
    throw new Error(
      stopReason === "max_tokens"
        ? "Claude's response was too long and the JSON was truncated. Try a simpler brief or fewer sections."
        : "Claude returned invalid JSON for the composed template"
    );
  }
}

export async function editTemplateJson(
  existingTemplateJson: string,
  prompt: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = []
): Promise<{ json: string; changes: string }> {
  const userText = `Here is an existing Shopify JSON page template that defines sections with their settings:

<existing_template>
${existingTemplateJson}
</existing_template>

Edit instructions: ${prompt}${crawledContext}

You MUST respond using EXACTLY this structure — no other text outside these tags:

<changes_summary>
List every specific change you made as bullet points (be precise, e.g. "Changed hero heading from X to Y")
</changes_summary>
<json_output>
The complete updated JSON template here (valid JSON, no markdown fences)
</json_output>

Rules:
- Keep the same section types, blocks, and order unless the edit instructions specifically ask to add/remove/reorder sections
- Only change settings values that the edit instructions require
- Keep all structural/visual settings (colors, spacing, layout options) unchanged unless explicitly asked to change them
- The output must be valid Shopify JSON page template format
- IMPORTANT: For richtext / "text" settings, Shopify only allows these top-level tags: <p>, <ul>, <ol>, <h1>–<h6>. Do NOT use <div>, <span>, <section>, or any other tags at the top level. Do NOT add id or class attributes to any tags. Wrap all text in <p> tags.`;

  const system = "You are an expert Shopify theme developer specializing in the Juli Theme (Pitch schema). Edit the provided JSON template according to the instructions. Always respond in the exact tagged format requested.\n\n" + getSiteContext();

  const content = [...buildAttachmentBlocks(fileIds, images), { type: "text", text: userText }];
  const { text: rawText } = await callClaudeApi({
    model: "claude-opus-4-6",
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content }],
  }, needsFilesBeta(fileIds));

  const changesMatch = rawText.match(/<changes_summary>([\s\S]*?)<\/changes_summary>/);
  const jsonMatch = rawText.match(/<json_output>([\s\S]*?)<\/json_output>/);

  let jsonStr: string;
  if (jsonMatch) {
    jsonStr = jsonMatch[1].trim();
  } else {
    // Fallback: extract JSON object from raw response
    const start = rawText.indexOf("{");
    const end = rawText.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) {
      throw new Error("Claude did not return a JSON template in the response");
    }
    jsonStr = rawText.slice(start, end + 1);
  }

  // Validate JSON
  try {
    JSON.parse(jsonStr);
  } catch {
    throw new Error("Claude returned invalid JSON for the edited template");
  }

  return {
    json: jsonStr,
    changes: changesMatch ? changesMatch[1].trim() : "Template settings updated (details unavailable).",
  };
}

export async function editSectionLiquid(
  existingLiquid: string,
  prompt: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = []
): Promise<{ liquid: string; changes: string }> {
  const userText = `Here is an existing Shopify Liquid section file:

<existing_section>
${existingLiquid}
</existing_section>

Edit instructions: ${prompt}${crawledContext}

You MUST respond using EXACTLY this structure — no other text outside these tags:

<changes_summary>
List every specific change you made as bullet points (be precise)
</changes_summary>
<liquid_output>
The complete updated Liquid section file here (including the {% schema %} block, no markdown fences)
</liquid_output>

Rules:
- Keep the same section structure, schema settings, and CSS custom properties unless the instructions specifically ask to change them
- Only modify what the edit instructions require
- Preserve {% schema %} block — update default values inside it if content changed
- Output the complete file, not a partial diff`;

  const system = "You are an expert Shopify theme developer specializing in the Juli Theme (Pitch schema). Edit the provided Liquid section according to the instructions. Always respond in the exact tagged format requested.\n\n" + getSiteContext();

  const content = [...buildAttachmentBlocks(fileIds, images), { type: "text", text: userText }];
  const { text: rawText } = await callClaudeApi({
    model: "claude-opus-4-6",
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content }],
  }, needsFilesBeta(fileIds));

  const changesMatch = rawText.match(/<changes_summary>([\s\S]*?)<\/changes_summary>/);
  const liquidMatch = rawText.match(/<liquid_output>([\s\S]*?)<\/liquid_output>/);

  if (!liquidMatch) {
    console.warn("Claude did not follow the structured format for section edit — using raw response");
    return {
      liquid: stripFences(rawText),
      changes: "Section updated (details unavailable — Claude did not follow the expected format).",
    };
  }

  return {
    liquid: liquidMatch[1].trim(),
    changes: changesMatch ? changesMatch[1].trim() : "Section updated.",
  };
}

export async function uploadFileToAnthropic(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<string> {
  const file = new File([buffer as unknown as BlobPart], filename, { type: mimeType });
  const response = await (anthropic.beta.files as any).upload(
    { file },
    { headers: { "anthropic-beta": "files-api-2025-04-14" } }
  );
  return response.id;
}

export async function editLandingPage(
  existingHtml: string,
  prompt: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = []
): Promise<{ html: string; changes: string }> {
  const instructionText = `Here is the existing HTML for a Shopify landing page:

<existing_html>
${existingHtml || "(empty page — generate appropriate HTML from scratch)"}
</existing_html>

Edit instructions: ${prompt}${crawledContext}

You MUST respond using EXACTLY this structure — no other text outside these tags:

<changes_summary>
List every specific change you made as bullet points (be precise, e.g. "Changed hero headline from X to Y")
</changes_summary>
<html_output>
Complete updated HTML body content here (no <html>/<head>/<body> tags, no markdown fences)
</html_output>`;

  const system = "You are an expert web designer specializing in Shopify landing pages. Edit the provided HTML according to the instructions, maintaining quality and consistency. Always respond in the exact tagged format requested.";

  const userContent = [...buildAttachmentBlocks(fileIds, images), { type: "text", text: instructionText }];
  const { text: rawText } = await callClaudeApi({
    model: "claude-opus-4-6",
    max_tokens: 8192,
    system,
    messages: [{ role: "user", content: userContent }],
  }, needsFilesBeta(fileIds));

  // Parse the structured response
  const changesMatch = rawText.match(/<changes_summary>([\s\S]*?)<\/changes_summary>/);
  const htmlMatch = rawText.match(/<html_output>([\s\S]*?)<\/html_output>/);

  if (!htmlMatch) {
    // Fallback: if Claude didn't follow the format, treat the whole response as HTML
    console.warn("Claude did not follow the structured format — using raw response as HTML");
    return {
      html: rawText
        .replace(/^```html\n?/i, "")
        .replace(/^```\n?/, "")
        .replace(/\n?```$/, "")
        .trim(),
      changes: "Changes applied (details unavailable — Claude did not follow the expected format).",
    };
  }

  return {
    html: htmlMatch[1].trim(),
    changes: changesMatch ? changesMatch[1].trim() : "No change summary provided.",
  };
}

// ─── Klaviyo email template generation ────────────────────────────────────────

export async function generateEmailTemplate(
  prompt: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = [],
  productIds: string[] = []
): Promise<string> {
  const productInstructions = productIds.length > 0
    ? `\n\nInclude the following products using Klaviyo catalog tags. For EACH product ID, use this exact pattern:
{% catalog <PRODUCT_ID> %}
  <tr>
    <td style="padding: 15px;">
      <img src="{{ catalog_item.featured_image.full.src }}" alt="{{ catalog_item.title }}" style="max-width: 100%;">
      <h3>{{ catalog_item.title }}</h3>
      <p>{{ catalog_item.description|truncatewords:30 }}</p>
      <p style="font-weight: bold;">{% currency_format catalog_item.metadata|lookup:"price" %}</p>
      <a href="{{ catalog_item.url }}">Visa produkt</a>
    </td>
  </tr>
{% endcatalog %}

Product IDs to include: ${productIds.join(", ")}`
    : `\n\nIf the prompt mentions products, use Klaviyo catalog tags to display them dynamically:
{% catalog PRODUCT_ID %}
  {{ catalog_item.title }}
  {{ catalog_item.featured_image.full.src }}
  {% currency_format catalog_item.metadata|lookup:"price" %}
  {{ catalog_item.url }}
{% endcatalog %}`;

  const userContent = buildAttachmentBlocks(fileIds, images);
  userContent.push({
    type: "text",
    text: `Create a professional, responsive email template for Klaviyo.

Prompt: ${prompt}${crawledContext}${productInstructions}

Requirements:
- Output a COMPLETE HTML email document (<!DOCTYPE html>, <html>, <head>, <body>)
- Use tables-based layout for email client compatibility (NOT flexbox or grid)
- All CSS must be INLINE on elements (email clients strip <style> blocks)
- Include a media query in <style> inside <head> ONLY for responsive width adjustments
- Include Klaviyo personalization variables where appropriate: {{ first_name|default:"" }}, {{ organization.name }}
- Include an unsubscribe link: <a href="{{ manage_subscription_url }}">Avsluta prenumeration</a>
- Include view-in-browser link: <a href="{{ view_in_browser_url }}">Visa i webbläsare</a>
- Mobile-friendly (600px max-width main table)
- Clean, modern e-commerce design
- The Klaviyo template tags ({% catalog %}, {{ catalog_item.* }}, etc.) must be output LITERALLY — do not escape them

Return ONLY the raw HTML — no markdown fences, no explanation.`,
  });

  const { text } = await callClaudeApi({
    model: "claude-opus-4-6",
    max_tokens: 8192,
    messages: [{ role: "user", content: userContent }],
    system: "You are an expert email designer specializing in Klaviyo email templates for e-commerce brands. Generate clean, responsive HTML email templates that render correctly across Gmail, Outlook, Apple Mail, and other major email clients. Always use tables for layout, inline CSS, and include proper Klaviyo template tags for dynamic content.",
  }, needsFilesBeta(fileIds));

  return stripFences(text);
}

export async function editEmailTemplate(
  existingHtml: string,
  prompt: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = []
): Promise<{ html: string; changes: string }> {
  const instructionText = `Here is an existing Klaviyo email template:

<existing_html>
${existingHtml}
</existing_html>

Edit instructions: ${prompt}${crawledContext}

You MUST respond using EXACTLY this structure — no other text outside these tags:

<changes_summary>
List every specific change you made as bullet points
</changes_summary>
<html_output>
Complete updated HTML email template here (full document with <!DOCTYPE>, no markdown fences)
</html_output>

Rules:
- Preserve ALL Klaviyo template tags ({% catalog %}, {{ first_name }}, {{ manage_subscription_url }}, etc.)
- Keep tables-based layout and inline CSS
- Only change what the edit instructions require
- The Klaviyo template tags must be output LITERALLY — do not escape them`;

  const system = "You are an expert email designer specializing in Klaviyo email templates. Edit the provided template according to the instructions. Always respond in the exact tagged format requested. Preserve all Klaviyo template tags.";

  const userContent = [...buildAttachmentBlocks(fileIds, images), { type: "text", text: instructionText }];
  const { text: rawText } = await callClaudeApi({
    model: "claude-opus-4-6",
    max_tokens: 8192,
    system,
    messages: [{ role: "user", content: userContent }],
  }, needsFilesBeta(fileIds));

  const changesMatch = rawText.match(/<changes_summary>([\s\S]*?)<\/changes_summary>/);
  const htmlMatch = rawText.match(/<html_output>([\s\S]*?)<\/html_output>/);

  if (!htmlMatch) {
    console.warn("Claude did not follow the structured format for email edit — using raw response");
    return {
      html: stripFences(rawText),
      changes: "Changes applied (details unavailable).",
    };
  }

  return {
    html: htmlMatch[1].trim(),
    changes: changesMatch ? changesMatch[1].trim() : "No change summary provided.",
  };
}

export async function deleteAnthropicFile(fileId: string): Promise<void> {
  try {
    await (anthropic.beta.files as any).delete(fileId, {
      headers: { "anthropic-beta": "files-api-2025-04-14" },
    });
  } catch {
    // Best-effort cleanup — don't fail the request if deletion fails
  }
}
