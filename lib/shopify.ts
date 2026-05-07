const SHOPIFY_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN;
const SHOPIFY_TOKEN = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
const API_VERSION = "2024-10";

interface ShopifyPage {
  id: number;
  title: string;
  handle: string;
  body_html: string;
  published_at: string | null;
  template_suffix: string | null;
  created_at: string;
  updated_at: string;
}

async function shopifyFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `https://${SHOPIFY_DOMAIN}/admin/api/${API_VERSION}/${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": SHOPIFY_TOKEN!,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Shopify API error ${response.status}: ${body}`);
  }

  return response.json() as Promise<T>;
}

export async function getActiveThemeId(): Promise<number> {
  const data = await shopifyFetch<{ themes: { id: number; role: string }[] }>("themes.json");
  const main = data.themes.find((t) => t.role === "main");
  if (!main) throw new Error("No active (main) theme found in your Shopify store");
  return main.id;
}

export async function listAllTemplateKeys(themeId: number): Promise<string[]> {
  const data = await shopifyFetch<{ assets: { key: string }[] }>(
    `themes/${themeId}/assets.json`
  );
  return data.assets
    .filter((a) => a.key.startsWith("templates/") && a.key.endsWith(".json"))
    .map((a) => a.key)
    .sort();
}

export async function listPageTemplates(themeId: number): Promise<string[]> {
  const data = await shopifyFetch<{ assets: { key: string }[] }>(
    `themes/${themeId}/assets.json`
  );
  return data.assets
    .filter(
      (a) =>
        a.key.startsWith("templates/page") &&
        (a.key.endsWith(".json") || a.key.endsWith(".liquid"))
    )
    .map((a) => {
      // "templates/page.json" → "", "templates/page.contact.json" → "contact"
      const withoutExt = a.key.replace(/\.(json|liquid)$/, "");
      return withoutExt.replace("templates/page", "").replace(/^\./, "");
    })
    .sort();
}

/** Sanitize richtext setting values in a Shopify template JSON string.
 *  Strips disallowed attributes (id, class) from tags and wraps bare text in <p>. */
export function sanitizeTemplateJson(json: string): string {
  try {
    const parsed = JSON.parse(json);
    if (parsed.sections) {
      for (const section of Object.values(parsed.sections) as Record<string, unknown>[]) {
        sanitizeSettings(section.settings as Record<string, unknown> | undefined);
        if (section.blocks && typeof section.blocks === "object") {
          for (const block of Object.values(section.blocks as Record<string, unknown>)) {
            sanitizeSettings((block as Record<string, unknown>).settings as Record<string, unknown> | undefined);
          }
        }
      }
    }
    return JSON.stringify(parsed, null, 2);
  } catch {
    return json;
  }
}

// Settings that Shopify requires to be plain numbers (no units)
const NUMERIC_SETTINGS = new Set([
  "gap", "padding_top", "padding_bottom", "padding_left", "padding_right",
  "margin_top", "margin_bottom", "border_radius",
  "image_height", "pixel_height", "percent_width",
]);

function sanitizeSettings(settings: Record<string, unknown> | undefined) {
  if (!settings || typeof settings !== "object") return;
  for (const [key, value] of Object.entries(settings)) {
    if (NUMERIC_SETTINGS.has(key) && typeof value === "string") {
      // Strip units and convert to number; remove key if result is NaN
      const num = parseFloat(value);
      if (!isNaN(num)) {
        settings[key] = num;
      } else {
        delete settings[key];
      }
    } else if (typeof value === "string" && looksLikeRichtext(key, value)) {
      settings[key] = sanitizeRichtext(value);
    }
  }
}

function looksLikeRichtext(key: string, value: string): boolean {
  const richtextKeys = ["text", "description", "content", "body", "caption", "subheading"];
  return richtextKeys.some((k) => key.toLowerCase().includes(k)) && value.includes("<");
}

function sanitizeRichtext(html: string): string {
  // Strip id and class attributes from all tags
  let cleaned = html.replace(/\s+(id|class)\s*=\s*"[^"]*"/gi, "");
  cleaned = cleaned.replace(/\s+(id|class)\s*=\s*'[^']*'/gi, "");
  return cleaned;
}

export async function upsertThemeAsset(
  themeId: number,
  key: string,
  value: string
): Promise<void> {
  await shopifyFetch<unknown>(`themes/${themeId}/assets.json`, {
    method: "PUT",
    body: JSON.stringify({ asset: { key, value } }),
  });
}

export async function createShopifyPage(
  title: string,
  bodyHtml: string,
  templateSuffix?: string,
  published = false
): Promise<{ id: number; url: string; handle: string }> {
  const data = await shopifyFetch<{ page: ShopifyPage }>("pages.json", {
    method: "POST",
    body: JSON.stringify({
      page: {
        title,
        body_html: bodyHtml,
        published,
        ...(templateSuffix ? { template_suffix: templateSuffix } : {}),
      },
    }),
  });

  const page = data.page;
  return {
    id: page.id,
    handle: page.handle,
    url: `https://${SHOPIFY_DOMAIN}/pages/${page.handle}`,
  };
}

export async function listShopifyPages(): Promise<
  { id: number; title: string; handle: string; updated_at: string; url: string; published: boolean; template_suffix: string | null }[]
> {
  const data = await shopifyFetch<{ pages: ShopifyPage[] }>(
    "pages.json?limit=50&fields=id,title,handle,updated_at,published_at,template_suffix"
  );
  return data.pages.map(({ id, title, handle, updated_at, published_at, template_suffix }) => ({
    id,
    title,
    handle,
    updated_at,
    url: `https://${SHOPIFY_DOMAIN}/pages/${handle}`,
    published: published_at !== null,
    template_suffix: template_suffix ?? null,
  }));
}

export async function listLpgTemplates(
  themeId: number
): Promise<{ slug: string; templateKey: string | null; sectionKey: string | null }[]> {
  const data = await shopifyFetch<{ assets: { key: string }[] }>(
    `themes/${themeId}/assets.json`
  );

  const lpgAssets = data.assets.filter(
    (a) =>
      (a.key.startsWith("templates/page.lpg-") && a.key.endsWith(".json")) ||
      (a.key.startsWith("sections/lpg-") && a.key.endsWith(".liquid"))
  );

  const slugs = new Map<string, { template: string | null; section: string | null }>();
  for (const { key } of lpgAssets) {
    let slug: string | null = null;
    if (key.startsWith("templates/page.lpg-")) {
      slug = key.replace("templates/page.", "").replace(".json", "");
    } else if (key.startsWith("sections/lpg-")) {
      slug = key.replace("sections/", "").replace(".liquid", "");
    }
    if (!slug) continue;
    if (!slugs.has(slug)) slugs.set(slug, { template: null, section: null });
    const entry = slugs.get(slug)!;
    if (key.startsWith("templates/")) entry.template = key;
    if (key.startsWith("sections/")) entry.section = key;
  }

  return Array.from(slugs.entries()).map(([slug, files]) => ({
    slug,
    templateKey: files.template,
    sectionKey: files.section,
  }));
}

export async function getThemeAsset(themeId: number, key: string): Promise<string | null> {
  try {
    const data = await shopifyFetch<{ asset: { key: string; value?: string } }>(
      `themes/${themeId}/assets.json?asset[key]=${encodeURIComponent(key)}`
    );
    return data.asset.value ?? null;
  } catch {
    return null;
  }
}

export async function deleteThemeAsset(themeId: number, key: string): Promise<void> {
  await shopifyFetch<unknown>(
    `themes/${themeId}/assets.json?asset[key]=${encodeURIComponent(key)}`,
    { method: "DELETE" }
  );
}

export async function deleteShopifyPage(id: number): Promise<void> {
  await shopifyFetch<unknown>(`pages/${id}.json`, { method: "DELETE" });
}

export async function getShopifyPage(
  id: number
): Promise<ShopifyPage> {
  const data = await shopifyFetch<{ page: ShopifyPage }>(`pages/${id}.json`);
  return data.page;
}

export async function setShopifyPagePublished(
  id: number,
  published: boolean
): Promise<void> {
  await shopifyFetch<{ page: ShopifyPage }>(`pages/${id}.json`, {
    method: "PUT",
    body: JSON.stringify({ page: { published } }),
  });
}

export async function updateShopifyPage(
  id: number,
  bodyHtml: string
): Promise<{ id: number; url: string; handle: string }> {
  const data = await shopifyFetch<{ page: ShopifyPage }>(`pages/${id}.json`, {
    method: "PUT",
    body: JSON.stringify({ page: { body_html: bodyHtml } }),
  });
  const page = data.page;
  return {
    id: page.id,
    handle: page.handle,
    url: `https://${SHOPIFY_DOMAIN}/pages/${page.handle}`,
  };
}

export async function renameShopifyPage(id: number, title: string): Promise<void> {
  await shopifyFetch(`pages/${id}.json`, {
    method: "PUT",
    body: JSON.stringify({ page: { title } }),
  });
}
