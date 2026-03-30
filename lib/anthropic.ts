import Anthropic from "@anthropic-ai/sdk";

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

/** Call Claude, using Files API beta only when doc attachments are present */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function callClaudeApi(params: any, useFilesBeta: boolean): Promise<{ text: string; stopReason: string | null }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let res: any;
  if (useFilesBeta) {
    res = await (await anthropic.beta.messages.stream(params, { headers: { "anthropic-beta": "files-api-2025-04-14" } })).finalMessage();
  } else {
    res = await anthropic.messages.create(params);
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
- Use inline styles or Tailwind-compatible classes that work in Shopify themes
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
      "You are an expert web designer and copywriter specializing in high-converting Shopify landing pages. Generate clean, professional HTML that renders beautifully inside a Shopify page template.",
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

export async function generateLandingPageTemplate(
  prompt: string,
  slug: string,
  fileIds: string[],
  crawledContext = "",
  images: ImageAttachment[] = []
): Promise<{ sectionLiquid: string; templateJson: string }> {
  // The JSON template is always the same structure — build it here, no need for Claude
  const templateJson = JSON.stringify(
    {
      sections: { main: { type: `lpg-${slug}`, settings: {} } },
      order: ["main"],
    },
    null,
    2
  );

  async function callClaude(
    system: string,
    userText: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    attachmentBlocks: any[]
  ): Promise<string> {
    const content = [...attachmentBlocks, { type: "text", text: userText }];
    const { text } = await callClaudeApi({
      model: "claude-opus-4-6",
      max_tokens: 8192,
      system,
      messages: [{ role: "user", content }],
    }, needsFilesBeta(fileIds));
    return text;
  }

  const attachments = buildAttachmentBlocks(fileIds, images);

  // ── Call 1: HTML/Liquid template content (no schema block) ──────────────────
  const htmlPart = stripFences(
    await callClaude(
      "You are an expert Shopify theme developer. " +
        "Return ONLY the HTML/Liquid markup for a section — no {% schema %} block, no preamble, no markdown fences.",
      `Create the HTML/Liquid markup for a Shopify page section.

Request: ${prompt}${crawledContext}

Requirements:
- Root CSS class: .lpg-${slug}
- Use {{ section.settings.field_name }} for every piece of editable text
- Include a scoped <style> block. Use Shopify theme CSS custom properties for all colors and fonts so the section inherits the active theme's visual style:
    color:       rgb(var(--color-base-text))
    background:  rgb(var(--color-base-background-1))
    accent:      rgb(var(--color-base-accent-1))
    headings:    font-family: var(--font-heading-family); font-weight: var(--font-heading-weight)
    body text:   font-family: var(--font-body-family); font-weight: var(--font-body-weight)
    max-width:   var(--page-width, 1200px)
  Only use hardcoded colors/fonts when the style reference explicitly calls for something different.
- Mobile-friendly layout
- Any URLs in the request are for reference only; infer content from context
- Do NOT include a {% schema %} block`,
      attachments
    )
  );

  // ── Call 2: Schema block only ────────────────────────────────────────────────
  const schemaRaw = stripFences(
    await callClaude(
      "You are an expert Shopify theme developer. " +
        "Return ONLY a {% schema %}...{% endschema %} block — no other text, no markdown fences.",
      `Generate a {% schema %}...{% endschema %} block for this Shopify Liquid section.

Section name: "${slug}"
Section HTML (to identify which section.settings.xxx variables are used):
${htmlPart.slice(0, 3000)}

Requirements:
- "name": "${slug}"
- "settings" array covering every section.settings.xxx variable used above
- "presets" array with one preset: { "name": "${slug}" }
- Return only the {% schema %}...{% endschema %} block`,
      [] // no file docs needed for the schema call
    )
  );

  // Ensure the schema block is properly formed
  const schemaBlock = schemaRaw.includes("{% schema %}")
    ? schemaRaw
    : `{% schema %}\n${schemaRaw}\n{% endschema %}`;

  const sectionLiquid = `${htmlPart}\n\n${schemaBlock}`;

  return { sectionLiquid, templateJson };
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

  const system = "You are an expert Shopify theme developer. Output only valid JSON with no explanation, no markdown fences, and no text outside the JSON object.";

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

  const system = "You are an expert Shopify theme developer. Edit the provided JSON template according to the instructions. Always respond in the exact tagged format requested.";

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

  const system = "You are an expert Shopify theme developer. Edit the provided Liquid section according to the instructions. Always respond in the exact tagged format requested.";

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

export async function deleteAnthropicFile(fileId: string): Promise<void> {
  try {
    await (anthropic.beta.files as any).delete(fileId, {
      headers: { "anthropic-beta": "files-api-2025-04-14" },
    });
  } catch {
    // Best-effort cleanup — don't fail the request if deletion fails
  }
}
