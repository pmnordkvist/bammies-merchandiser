import { NextRequest, NextResponse } from "next/server";
import { listKlaviyoTemplates, createKlaviyoTemplate } from "@/lib/klaviyo";
import {
  generateEmailTemplate,
  uploadFileToAnthropic,
  deleteAnthropicFile,
  isImageMimeType,
  type ImageAttachment,
} from "@/lib/anthropic";
import { extractUrls, crawlUrls, formatCrawledContext } from "@/lib/crawler";

export async function GET() {
  try {
    const templates = await listKlaviyoTemplates();
    return NextResponse.json({ templates });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const maxDuration = 180;

export async function POST(req: NextRequest) {
  const uploadedFileIds: string[] = [];

  try {
    const formData = await req.formData();
    const prompt = formData.get("prompt") as string;
    const templateName = formData.get("templateName") as string;
    const productIdsRaw = formData.get("productIds") as string | null;
    const files = formData.getAll("files") as File[];

    if (!templateName?.trim()) {
      return NextResponse.json({ error: "Template name is required" }, { status: 400 });
    }
    if (!prompt?.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const productIds = productIdsRaw
      ? productIdsRaw.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    // Crawl URLs in the prompt
    const urls = extractUrls(prompt);
    const crawledContext = urls.length > 0
      ? formatCrawledContext(await crawlUrls(urls))
      : "";

    // Split files into images and documents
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

    const html = await generateEmailTemplate(
      prompt,
      uploadedFileIds,
      crawledContext,
      images,
      productIds
    );

    const template = await createKlaviyoTemplate(templateName, html);

    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));

    return NextResponse.json({ success: true, template });
  } catch (err) {
    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));
    console.error("Klaviyo generate error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
