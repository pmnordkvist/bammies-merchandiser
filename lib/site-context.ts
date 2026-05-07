import fs from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "data", "site-context.md");

export function getSiteContext(): string {
  try {
    const content = fs.readFileSync(DATA_FILE, "utf-8").trim();
    if (content) return content;
  } catch {
    // fall through to builtin
  }
  return BUILTIN_CONTEXT;
}

export function writeSiteContext(content: string): void {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, content.trim() + "\n", "utf-8");
}

// Keep for any legacy callers — reads from file each module load
export const SITE_CONTEXT = getSiteContext();

const BUILTIN_CONTEXT = `
## Store: thebammies.com (humblebummies-3865.myshopify.com)
Active theme: Juli Theme (Shopify theme store #3620, "Pitch" schema v2.1.6)
Language: Swedish (sv). All user-facing copy must be in Swedish unless the brief explicitly requests English.

---

## Design System

### Colors
- Page background:     #fffaf7  (warm cream — css var: rgb(var(--color-base-background-1)))
- Brand heading/text:  #761e0b / #7a2e1b  (deep warm red-brown)
- Foreground text:     rgb(var(--color-base-text))
- CTA button bg:       #ffa891  (salmon/peach)
- CTA button hover:    #ff967a
- CTA button text:     #761e0b
- Button font-weight:  600

### Typography
- Font family: "Bricolage Grotesque", sans-serif (weights 400, 600, 700)
- CSS vars: font-family: var(--font-heading-family) / var(--font-body-family)
- Heading sizes use fluid clamp() scaling, e.g. H1: clamp(3.0rem, 7.2vw, 4.5rem)

### Layout
- Max page width: var(--page-width, 120rem)
- Sidebar width:  var(--sidebar-width, 25rem)
- Spacing scale:  --margin-3xs … --margin-6xl

### Color Schemes
scheme-1 (#fffaf7 cream) | scheme-2 (#e2c8f3 lavender) | scheme-3 (#6453a7 purple) |
scheme-4 (#ffa891 peach) | scheme-5 (#531003 maroon) | scheme-6/7 (transparent overlays) |
scheme-5d6e63a1 (#aacbeb sky blue) | scheme-1fe1f58b (#93e6b4 mint)
`.trim();
