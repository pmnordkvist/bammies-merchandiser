import { NextResponse } from "next/server";
import { listShopifyPages } from "@/lib/shopify";

export async function GET() {
  try {
    const pages = await listShopifyPages();
    return NextResponse.json({ pages });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
