import { NextRequest, NextResponse } from "next/server";
import { getSiteContext, writeSiteContext } from "@/lib/site-context";

export async function GET() {
  return NextResponse.json({ content: getSiteContext() });
}

export async function POST(req: NextRequest) {
  try {
    const { content } = await req.json();
    if (typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }
    writeSiteContext(content);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
