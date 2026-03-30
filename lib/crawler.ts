export interface CrawledPage {
  url: string;
  content: string;
  error?: string;
}

/** Pull all http/https URLs out of a string, deduplicated, max 5 */
export function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s)>"',]+/g) ?? [];
  return [...new Set(matches)].slice(0, 5);
}

/** Fetch a URL server-side and return its text content with HTML stripped */
export async function crawlUrl(url: string): Promise<CrawledPage> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; ShopifyLandingPageGenerator/1.0; +https://thebammies.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      return { url, content: "", error: `HTTP ${res.status}` };
    }

    const html = await res.text();

    const content = html
      // Remove non-content blocks
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      // Strip all remaining tags
      .replace(/<[^>]+>/g, " ")
      // Decode common entities
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, " ")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      // Collapse whitespace
      .replace(/\s+/g, " ")
      .trim()
      // Cap at 15 000 chars per page so we don't blow the context window
      .slice(0, 15000);

    return { url, content };
  } catch (err) {
    return {
      url,
      content: "",
      error: err instanceof Error ? err.message : "Failed to fetch",
    };
  }
}

export async function crawlUrls(urls: string[]): Promise<CrawledPage[]> {
  return Promise.all(urls.map(crawlUrl));
}

/** Format crawled pages as a context block for Claude */
export function formatCrawledContext(pages: CrawledPage[]): string {
  const successful = pages.filter((p) => p.content);
  if (successful.length === 0) return "";

  return (
    "\n\nThe following web pages were fetched for additional context:\n\n" +
    successful
      .map(
        (p) =>
          `<crawled_page url="${p.url}">\n${p.content}\n</crawled_page>`
      )
      .join("\n\n")
  );
}
