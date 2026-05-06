/**
 * Site context for humblebummies / thebammies.com
 * Used to ground all page and template generation in the store's existing
 * design system, section vocabulary, and layout patterns.
 */

export const SITE_CONTEXT = `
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
- Max page width: var(--page-width, 120rem)  (--normal-page-width: 120rem)
- Sidebar width:  var(--sidebar-width, 25rem)
- Spacing scale:  --margin-3xs … --margin-6xl  (and matching --padding-* vars)

### Color Schemes — all 14 available in the theme
Use these exact IDs in section "color_scheme" settings. The theme has exactly 14 schemes.
NEVER invent scheme IDs (e.g. scheme-8, scheme-9, scheme-10 etc. do NOT exist).

**Numbered schemes (most commonly used across the site):**
| ID       | Background          | Text / feel                        | Site usage              |
|----------|---------------------|------------------------------------|-------------------------|
| scheme-1 | #fffaf7 warm cream  | Brand red-brown text               | ★★★★★ default content sections, most-used |
| scheme-2 | #e2c8f3 soft lavender | Brand red-brown text             | ★★★ product pages, feature accent |
| scheme-3 | #6453a7 deep purple | White / lavender text              | ★★ strong dark accent, FAQ sections |
| scheme-4 | #ffa891 salmon/peach | White text                        | ★★★ brand accent, product info strips |
| scheme-5 | #531003 dark maroon | Lavender/cream text                | ★★★★ dramatic hero, marquee strips, dark contrast |
| scheme-6 | transparent         | White text — only works over media | ★ overlay use only |
| scheme-7 | transparent         | Dark maroon text — ghost overlay   | ★ overlay use only |

**Custom named schemes (use for variety and brand moments):**
| ID                                             | Background           | Feel / usage                         |
|------------------------------------------------|----------------------|--------------------------------------|
| scheme-5d6e63a1-79f2-4905-be3c-3c3f9802d826   | #aacbeb sky blue     | Fresh light contrast — logo/brand footer strips, marquees |
| scheme-1fe1f58b-fc2b-4fcf-a46d-478dcec38c08   | #93e6b4 mint green   | Fresh light contrast — product context sections, marquees |
| scheme-6c506274-dd8b-46fb-97fa-9e6bff0346a3   | #fffaf7 warm cream   | Cream variant with orange CTA button |
| scheme-d9489e2c-68bd-4ddf-b79b-0a516b873b99   | #ffffff pure white   | Clean white, black text              |
| scheme-f925ec04-4b92-4c5e-a274-8c6e7c8c7fe4   | #479468 forest green | Bold green accent                    |
| scheme-80b7af26-20ea-4770-8f4b-888cdd0576f5   | #ffffff pure white   | Clean white, blue accent             |
| scheme-e7b7e8df-ef87-486b-b09f-09df586e2985   | #fffaf7 warm cream   | Cream variant with peach button      |

**Contrast rhythm — proven sequences from the real site:**
For a 6–8 section landing page, alternate light ↔ dark ↔ accent to create visual breathing room:
- Intro hero:     scheme-5  (dark maroon — dramatic opening)
- Marquee:        scheme-5d6e63a1 OR omit (sky blue strip / inherits)
- Feature row:    scheme-1  (warm cream — content breathing space)
- Accent section: scheme-4  (peach) OR scheme-2 (lavender) — warm brand mid-tone
- Deep feature:   scheme-3  (purple — strong contrast moment)
- Contact/CTA:    scheme-1fe1f58b (mint) OR scheme-5d6e63a1 (sky blue)
- Footer/brand:   scheme-5  (dark maroon) OR scheme-5d6e63a1 (sky blue)

Rule: never place the same scheme on two consecutive sections. Aim to alternate between light (cream/lavender/peach) and dark/bold (maroon/purple/green) schemes.

---

## Available Section Types (Juli Theme)

Use ONLY these section types when generating or cloning JSON templates.

### Content & layout sections
| type                 | Purpose & key settings                                                                                      |
|----------------------|-------------------------------------------------------------------------------------------------------------|
| section              | Generic flex container. Holds any block mix. Key settings: content_direction (row/column), horizontal_alignment, vertical_alignment, section_width (page-width/full-width), section_height, background_media (none/image/video), color_scheme, padding-block-start, padding-block-end, border-radius |
| _blocks              | Wrapper for custom AI-generated blocks. No settings of its own; all content is in blocks.                  |
| hero                 | Full-width image/video with overlaid content. Settings: media_type_1 (image/video), image_1, section_height (small/medium/large/auto), overlay_style (none/gradient/solid), color_scheme |
| marquee              | Horizontally scrolling ticker strip. Settings: movement_direction (normal/reverse), speed.                  |
| love-shape           | Organic-shaped feature section. Settings: top_image, bottom_bg, heading, body, button_label, button_link, heading_color, body_color, button_bg, button_text |
| floating-story       | Editorial section with floating text over image. Settings: heading, body, image, color_scheme              |
| media-with-content   | Split layout: media on one side, content blocks on the other. Settings: media_position (left/right), media_width, media_height, section_width, extend_media, color_scheme, padding-block-start, padding-block-end. Blocks: any standard block types. |
| slideshow            | Full-width image slideshow. Settings: autoplay (bool), autoplay_speed, slide_height, slideshow_controls_style, icons_style, section_width, color_scheme. Blocks: _slide |
| divider              | Visual spacer/divider line.                                                                                 |

### Product & collection sections
| type                   | Purpose & key settings                                                                                    |
|------------------------|-----------------------------------------------------------------------------------------------------------|
| product-tiles          | Branded product card grid. Settings: button_bg, button_text, button_bg_hover, button_font_weight. Blocks: card |
| product-list           | Standard product grid from a collection. Settings: collection, layout_type, max_products, columns (default 4), mobile_columns, columns_gap, rows_gap, section_width, horizontal_alignment, color_scheme, padding-block-start, padding-block-end |
| product-recommendations| Related products for a given product. Settings: product, recommendation_type, layout_type, max_products, columns, mobile_columns, columns_gap, rows_gap, section_width, color_scheme |
| featured-product       | Single product buy-box.                                                                                   |
| collection-links       | Collection navigation cards. Blocks: link                                                                  |
| collection-list        | Grid of collection cards. Settings: collection_list, layout_type (grid/bento/carousel), columns, mobile_columns, columns_gap, rows_gap, max_collections, section_width, color_scheme. Blocks: text, icon, image, button, group |

### Page-specific sections (do not use for generated landing pages)
| type              | Purpose                                                         |
|-------------------|-----------------------------------------------------------------|
| main-page         | Renders standard Shopify page title + body_html. Blocks: text  |
| main-collection   | Collection page product grid                                    |
| main-blog         | Blog listing page                                              |
| main-blog-post    | Blog post page                                                  |
| main-cart         | Cart page                                                       |
| main-404          | 404 error page                                                  |
| search-results    | Search results page                                             |

---

## Available Block Types (inside section / _blocks)

| type           | Purpose                                                                                  |
|----------------|------------------------------------------------------------------------------------------|
| text           | Rich text. Settings: text (HTML), type_preset (h1–h6/rte/custom), alignment, color, font_size, case, wrap, width, max_width, background_color |
| image          | Image. Settings: image (shopify://shop_images/…), image_ratio, width, width_mobile, border |
| button         | CTA button. Settings: label, link, style_class (button/link/outline), width, width_mobile  |
| group          | Nested flex container. Same flex settings as section. Enables complex sub-layouts.       |
| video          | Video. Settings: source (uploaded/youtube/vimeo), video (shopify://files/…), aspect_ratio |
| accordion      | Collapsible FAQ item. Settings: heading, content (HTML)                                  |
| contact-form   | Contact/email form. No extra settings.                                                   |
| logo           | Brand logo. Settings: inverse (bool), pixel_height, percent_width                        |
| jumbo-text     | Giant display text. Settings: text, color                                                |
| icon           | SVG icon. Settings: icon, size, color                                                    |
| custom-liquid  | Raw Liquid/HTML injection. Settings: liquid (string)                                     |

---

## AI-Generated Custom Blocks (inside _blocks sections)
These are reusable custom blocks already present in the theme:

| type                    | What it renders                                                                                         |
|-------------------------|---------------------------------------------------------------------------------------------------------|
| ai_gen_block_6f39139    | Full-width hero banner. Separate desktop/mobile images, centered heading (HTML), CTA button. Settings: hero_image_desktop, hero_image_mobile, heading, heading_color, heading_alignment, button_text, button_link, button_background, button_text_color, button_hover_background, button_hover_text_color |
| ai_gen_block_35b555c    | Scrolling retailer/partner logo strip. Settings: background_color, scroll_direction, logo_1…logo_10, logo_N_alt |
| ai_gen_block_2d734ea    | Editorial split feature. Large main image + floating secondary image + text panel + CTA. Settings: main_image, secondary_image, secondary_position, heading_text, body_text (HTML), button_label, button_link, desktop_text_alignment, desktop_text_container_bg, mobile_text_alignment |
| ai_gen_block_b392ed1    | Repeatable feature card. Image + heading + body + CTA. Can be used multiple times in one _blocks section for a card grid. Settings: image, heading, body_text (HTML), button_text, button_link, heading_color, body_color, button_background_color, button_text_color, content_horizontal_alignment, text_alignment |

---

## Established Template Patterns (from crawl of all active templates)

### Pattern A — Homepage (templates/index.json, 18 sections)
section (dark banner, scheme-5d6e63a1) → _blocks (ai hero banner) → marquee (retailers, no scheme) →
hero (scheme-5) → _blocks (logo strip + text) → product-tiles → section (video, no scheme) →
_blocks (editorial split ai_gen_block_2d734ea) → love-shape × 3 → _blocks (feature cards × 3) →
_blocks (editorial split) → section (image+group, scheme-1) → _blocks → _blocks →
section (contact-form, scheme-1) → floating-story

### Pattern B — Standard inner page shell (press, faq, contact)
main-page → section (image+group, no scheme) → marquee (no scheme) →
section (text+accordion, no scheme) → section (contact-form, scheme-1) →
section (logo+text, scheme-5d6e63a1 OR scheme-5d6e63a1-79f2-4905...)

### Pattern C — Editorial/About (page.about.json, page.faq.json)
section (jumbo-text, no scheme) → hero (jumbo-text, scheme-1) →
section (icon+text, scheme-1) → hero (divider image, scheme-5) →
section (text, scheme-5) → hero (divider, scheme-5) → section (text, no scheme)

### Pattern D — Best-practice LPG landing page (lpg-bl-jv-ljare, 7 sections)
section (hero intro text+button, scheme-5) → marquee (benefit phrases, scheme-5d6e63a1) →
section (guide content text+custom-liquid, scheme-1) → section (benefits text+group, scheme-2) →
section (FAQ text+accordions, scheme-3) → section (contact text+form, scheme-5d6e63a1) →
section (footer logo+text, scheme-5)

### Pattern E — Collection pages (collection.json, collection.diapers.json)
media-with-content (scheme-5d6e63a1 or scheme-2) → main-collection →
product-list (scheme-1) × 4–5 → marquee → product-recommendations (scheme-1)

---

## Section type frequency (from full site crawl — most to least used)
1. section                — universal — every template uses it
2. marquee                — 10/14 templates — always include at least one on landing pages
3. _blocks                — 7/14 — homepage & product pages; carries ai_gen custom blocks
4. hero                   — 5/14 — about, faq, homepage
5. product-recommendations — 4/14 — collections & product pages
6. media-with-content     — 3/14 — collection openers
7. product-list           — 3/14 — collection pages
8. love-shape             — homepage only (3×)
9. floating-story         — homepage only
10. product-tiles          — homepage only

## Most common block combinations per section type
- **section as hero/intro**: text (h1) + text (subheading) + button
- **section as feature row**: image + group (text blocks inside)
- **section as FAQ**: text (heading) + accordion × 3–5
- **section as CTA/contact**: text (heading) + text (subtext) + contact-form
- **section as brand footer**: text (small print) + logo
- **marquee**: text blocks × 4–9, each with a short brand phrase

## Key Behaviour Notes
- marquee sections almost always omit color_scheme (inherits from context) OR use scheme-5d6e63a1 (sky blue)
- _blocks and hero sections typically omit color_scheme (set on the blocks inside instead)
- love-shape and floating-story have no blocks — all content is in settings; omit color_scheme
- product-tiles and product-recommendations: use scheme-1 or omit
- section as footer/brand closer: always use scheme-5 (dark maroon) or scheme-5d6e63a1 (sky blue)
- For richtext / "text" settings, Shopify only allows: <p>, <ul>, <ol>, <h1>–<h6>. No <div>, <span>, id or class attributes.
`.trim();
