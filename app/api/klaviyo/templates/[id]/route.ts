import { NextRequest, NextResponse } from "next/server";
import { getKlaviyoTemplate, updateKlaviyoTemplate, deleteKlaviyoTemplate } from "@/lib/klaviyo";
import {
  editEmailTemplate,
  uploadFileToAnthropic,
  deleteAnthropicFile,
  isImageMimeType,
  type ImageAttachment,
} from "@/lib/anthropic";
import { extractUrls, crawlUrls, formatCrawledContext } from "@/lib/crawler";

export const maxDuration = 180;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const template = await getKlaviyoTemplate(id);
    return NextResponse.json({ template });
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
  const uploadedFileIds: string[] = [];

  try {
    const formData = await req.formData();
    const prompt = formData.get("prompt") as string;
    const files = formData.getAll("files") as File[];

    if (!prompt?.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // Crawl URLs
    const urls = extractUrls(prompt);
    const crawledContext = urls.length > 0
      ? formatCrawledContext(await crawlUrls(urls))
      : "";

    // Fetch existing template
    const existing = await getKlaviyoTemplate(id);

    // Split files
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

    const { html, changes } = await editEmailTemplate(
      existing.html,
      prompt,
      uploadedFileIds,
      crawledContext,
      images
    );

    const template = await updateKlaviyoTemplate(id, html);

    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));

    return NextResponse.json({ success: true, template, changes });
  } catch (err) {
    await Promise.all(uploadedFileIds.map(deleteAnthropicFile));
    console.error("Klaviyo edit error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await deleteKlaviyoTemplate(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
