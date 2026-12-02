# Mobile storefront QA — 2026-12-02

Scope: adapt the existing storefront below 768 CSS px. Keep existing desktop composition, banner assets, catalog/data readers, product routes, cart/favorites, payments and Telegram delivery.

## Visual target and evidence

Source: `C:/Users/user/Downloads/Мобильный магазин ДомСтрой_ товары и акции.png` (887 × 1774 px). This is a layout reference, not a literal screen to clone. The user explicitly requested existing images and real inventory instead of the reference merchandise, prices, address and ratings.

Evidence directory: `C:/Users/user/.codex/visualizations/2026/10/28/01a182dd-b0fa-7b42-a82b-5aa02569966f/`.

- `mobile-before.png`: live storefront before changes.
- `mobile-after-390.png`: built app at 390 × 844 CSS px, home, first slide, cookie notice already dismissed.
- `mobile-after-full.png`: full-page capture of the same state.
- `mobile-reference-comparison.png`: reference and implementation in one comparison image. Reference device chrome cropped to 774 × 1672 px and normalized to 390 px wide; implementation normalized to the same width. Browser capture rounds CSS dimensions and excludes scrollbars. This compares composition rather than asserting pixel equivalence.
- `mobile-qa-320.png`, `mobile-qa-430.png`, `mobile-qa-768.png`, `mobile-qa-1440.png`: breakpoint evidence.
- `desktop-before.png`, `desktop-after.png` and their `-top.png` crops: original and revised desktop at 1440 × 1000 CSS px. Captures contain normal sticky-header/focus/animation differences; desktop layout rules and original asset paths remain intact.

The full comparison and focused first-screen/product-rail views were inspected. Local data contains only three of the six populated live category groups and no active promotions. Empty promotion state is therefore tested locally; live data is checked after deployment.

## Comparison history and fixes

1. Initial compact layout still wrapped the first banner headline into four short lines. Added a concise mobile headline while preserving the original desktop heading. Re-captured at 320 and 390 px.
2. Initial category-thumbnail lookup passed an ID to the existing reader that expects a folder URL. Corrected the caller to use the actual folder metadata URL. Re-capture and DOM checks confirm all displayed thumbnails load and belong to the linked categories.
3. Brand header action was too close to its heading. Applied mobile-only space-between alignment. Reduced excess newsletter section margins.
4. Kept the existing search-suggestion overlay accessible through the search icon alongside the direct search form. Verified real Edon suggestions in the final production build.

## Required visual checks

- Typography: existing font retained. Mobile section headings 20–21 px, product titles two lines, input text 16 px. Actual phone sizing is deliberately more readable than the extremely dense reference rendering.
- Layout: 16 px page gutters, 26 px section gaps, 296 px carousel including controls (252 px artwork), three category tiles per row, two benefit tiles per row, approximately two purchasable product cards visible in a horizontal rail. Navigation and chat have separate bottom clearances.
- Palette: warm white #f7f6f0, white cards, green #285b45, yellow #f5b83f. Existing season image and theme logic retained.
- Images: existing banner/brand/set photographs preserved. Category thumbnails are from actual products read through the existing catalog API helper. Product photos use contain; no invented product imagery, prices, ratings, stock claims or store contacts.
- Content: real categories/brands/product IDs, existing promotion prices and quantities. Existing out-of-stock behavior and inactive campaign button logic retained.
- Accessibility: named navigation/search controls, active page state, visible focus, native form submit, existing reduced-motion and manual carousel controls. Chat still has close/Escape and focus behavior; its mobile frame follows visualViewport when a keyboard opens.

## Functional verification

- Final production build opened in the Codex in-app browser, http://localhost:3001.
- Direct search for шуруповерт opens the existing mobile catalog and actual results.
- Search-suggestion icon opens the existing overlay; Edon returns real products/prices.
- Category tile opens the proper instrument category and subcategories.
- Product detail route and category breadcrumbs remain present.
- Home product added to cart and favorites; persistent counts update in bottom navigation. Favorites shows the chosen item; basket shows the same item and 190 ₽ total. No checkout/payment performed.
- Product rail next control scrolls the rail; equal card widths confirmed.
- Chat opens/closes at 320 px without clipping the composer. The local bot is intentionally not configured; no test customer message sent.
- 320 and 430 px: mobile nav shown, old photographic benefit block hidden, carousel height 296 px; document scrollWidth equals clientWidth.
- 768 and 1440 px: mobile nav/search form hidden, original desktop benefits and search shown, original desktop carousel sizing (440/562 px).
- Browser console: no errors on the inspected production flow.
- TypeScript, full ESLint and production build pass.
- No database migrations or catalog/order/payment logic changes.

## Accepted differences and limits

The reference uses fictional sample merchandise and compresses a full homepage into one phone frame. The implementation uses real store content and readable touch layouts; it does not copy fictional ratings, unavailable categories or contact details. All original image files are preserved as requested. Physical iOS/Android keyboard behavior was not device-tested; visualViewport sizing is implemented and desktop emulation checks pass.

## Checklist

- [x] Mobile search, compact campaign and carousel.
- [x] Real category photos and product links.
- [x] Compact benefits, product/brand/set rails.
- [x] Bottom navigation and chat clearance.
- [x] Responsive boundary and desktop preservation.
- [x] Production build and interaction checks.

No remaining actionable P0/P1/P2 findings.

final result: passed


## Artella update — 2026-12-02

Fourth hero slide now uses the user-supplied Artella artwork, preserved byte-for-byte in `public/brands/artella/banner.png`. It contains its own text, so no standard headline or caption is overlaid. The visible CTA and full-image link open `/brands/artella`. The brand is present on the home page and brand directory, with existing automatic product search (`Artella`), metadata and sitemap publication.

New built-in brand profiles have no legacy numbered banner slot. The five original slot bindings are explicit, preserving all pre-existing uploaded brand logos and their reset/delete behavior. No database migration or product/order/payment query changes.

The existing constructor exposes Artella's logo, description, categories, benefits, search, product selection and SEO. Its original logo can be restored. The banner editor exposes the fourth image, its destination and the protected original.

Validation: full ESLint, TypeScript and production build pass. `check-brand-publication.mjs` verifies an actual authenticated local Artella logo/description edit, publication, sitemap, banner image/link replacement/reset, and that a legacy logo at slot 5 is neither consumed by Artella nor treated as its default. All 723 local catalog products and folders remain byte-for-byte unchanged. Browser checks at 390 and 1440 CSS px confirm the artwork is contained and CTA opens the brand page. The production database already contains 27 matching Artella products; local test data has none, so live product population is verified after deployment.

Logo provenance: built-in ImageGen, user-provided banner as edit target. Output copied from generated_images into `public/brands/artella/logo.png`; transparent dark-navy wordmark for light brand cards. Final prompt: "Edit target: the attached ARTELLA faucet advertisement. Produce ONLY its original top-left ARTELLA brand wordmark as a clean isolated horizontal logo asset, exact text ARTELLA in the same thin widely spaced uppercase sans-serif, with smaller subtitle SANITARY SOLUTIONS below it. Reproduce the wordmark faithfully with no redesign. Change the lettering color from white to the advertisement's dark navy (#14213f) so it is readable on a white website brand card. Remove all background, faucets, Russian copy, badges and other elements. Genuine transparent alpha background. Tight, balanced horizontal crop with modest transparent padding; landscape approx 4:1. This is a logo extraction, not a new advertising design."

## Artella banner cleanup — 2026-12-02

The newer user-supplied root `Artella.jpg` (1280 × 480) was edited using built-in ImageGen. Final output: `public/brands/artella/banner-v2.png` (2048 × 768). The three outlined badges were removed; the navy composition, logo, main copy and five faucet cards are retained. The source and earlier banner are preserved. A new asset URL avoids reusing cached versions. Full-width artwork now declares its actual responsive width to the image optimizer, while split-layout slides keep their previous size selection. The brand destination and existing administrator override/reset flow remain unchanged.

Validation: full ESLint and production build pass; existing authenticated local brand-publication checks pass, including banner replacement/reset. Browser checks confirm the new asset loads, uses contain without clipping, has no horizontal overflow at 390 px, and the CTA opens `/brands/artella`. Desktop requests a 1920 px image candidate instead of the prior smaller candidate. Evidence: `artella-clean-desktop.png` and `artella-clean-mobile.png` in the evidence directory above.

Generation prompt (built-in tool, no CLI/API fallback):

```text
+Use case: precise-object-edit.
Asset type: existing ARTELLA website hero banner, landscape 8:3.
Input image: the attached Artella.jpg is the edit target, preserve its full existing composition.
Primary request: create a clean high-resolution 2560×960 version of this exact banner. Remove ONLY the three small outlined pill badges in the lower left reading "SUS 304", "5 ЦВЕТОВ", and "НОВЫЕ", reconstructing the continuous dark navy gradient behind them. Enhance clarity and resolve compression artifacts in the existing five faucet photos and lettering without changing the product shapes, finishes, or framing.
Invariants: retain the same navy background, logo placement and typography, all five staggered product photo cards, their captions, the small pale blue horizontal rule, all margins, relative positions, and bottom-right dotted pattern. Do not crop or add objects. Keep the existing headline and descriptive paragraph exactly unchanged, including "SUS 304" inside the descriptive paragraph; remove only the badge with that label.
Text to preserve verbatim: "ARTELLA", "SANITARY SOLUTIONS", "Смесители для кухни", "и ванной", "Нержавеющая сталь SUS 304 · немецкая инженерия", "Кухонные с краном для питьевой воды".
Product card captions left to right: "Кухонный" / "бежевый · хром"; "Кухонный" / "чёрный"; "Для раковины" / "чёрный"; "Для раковины" / "графит"; "Кухонный" / "золото".
Avoid: redesign, new buttons, additional text, watermarks, extra badges, altered logo, oversharpening halos, different faucet models.
```

## Catalog provenance and mobile Artella slide — 2026-12-02

Read-only production/MoySklad comparison at 16:09 UTC: all 991 visible storefront products match the 991 assortment positions in MoySklad by ID, name, article and code; no extra or missing positions. All 27 Artella items also match by current price. They have zero stock and no photos in MoySklad itself. The catalog reads only the server mirror through `catalog-db.ts`; no products, prices, folders or stock were created, removed or altered in production for this task. Private API authorization remained in the local environment and is absent from evidence.

Artella's existing automatic brand query uses the search term `Artella` against the local mirror. A local integration check inserted temporary matching and unrelated mirror fixtures, confirmed automatic inclusion of the matching item and exclusion of unrelated/archived items, and removed the fixtures. Before/after catalog hashes match. New MoySklad items become available through the existing background synchronization and are selected automatically when their indexed name/article/category/attributes contain Artella. No query or synchronization architecture changes are required.

Only the built-in Artella hero slide below 768 px is recomposed: readable HTML copy and a brand-page button beside the existing artwork's two right-hand faucet cards and logo. The existing raster assets are reused without new product imagery. Uploaded replacement banners retain their own full artwork; the compact composition resumes on reset. Desktop keeps the full original banner, the same CTA, 1200 px artwork width and 562 px carousel height at a 1440 px viewport.

Visual checks at 320, 390, 430, 767, 768 and 1440 px: no document overflow; mobile slide height remains 252 px plus 44 px controls; mobile-only copy is hidden from 768 px upward. The mobile CTA opens the existing Artella page. Evidence: `artella-responsive-mobile-390.png`, `artella-responsive-430.png`, `artella-responsive-767.png`, `artella-responsive-768.png`, `artella-responsive-1440.png`. Source-audit results are saved in `artella-source-audit.json` and `catalog-source-audit.json` in the evidence directory above.

Final checks: full ESLint and production build pass. The existing authenticated brand-publication integration script passes against the local production server, including Artella banner replacement/reset, brand editing, publication and SEO. Its catalog before/after hash is unchanged (723 local products). No migrations or catalog, order or payment code changes.

## Artella second slide and mobile campaign — 2026-12-02

Visible hero order is now tools, Artella, gravel/sand, roofing. Persistent banner slot IDs remain unchanged (0, 3, 1, 2 in display order), preserving every existing uploaded image and link. The desktop Artella asset is unchanged.

New mobile promotional artwork: `public/brands/artella/mobile-campaign.png` (1774 × 887), generated with built-in ImageGen from the existing Artella banner. The full-width mobile composition has a large ARTELLA wordmark and three faucets; its caption and brand-page CTA sit in a separate footer. This artwork is a marketing asset and does not create or replace catalog products or their photographs.

The existing Banner model gains one nullable `mobileImage` field. The additive migration preserves existing records and is compatible with the previous application during deployment. All four hero slots expose independent desktop/mobile uploads and resets, previews and size guidance in `/admin/banners`; the editor uses the visible carousel order. Replacing or resetting one image preserves the other image and destination. Without a mobile override, Artella uses its protected mobile original when the desktop original is selected; other uploads reuse the desktop artwork until a separate mobile version is provided.

Validation: full ESLint, TypeScript and production build pass; migration applied successfully to the local database. The authenticated integration script checks visible order, legacy slot/image/link bindings, independent mobile replacement/reset, safe image paths, administrator authorization and unchanged catalog data. In the actual production-build UI, a temporary local admin uploaded a PNG for mobile and a JPEG for desktop, saved both, reset desktop while retaining mobile, then reset mobile; both protected originals returned. A storefront read confirmed the uploaded file reached the correct slide. All local UI accounts, fixture banners and upload files were removed. A dev-only request interrupted during hot reload was retested successfully against the production build.

Browser checks at 320, 390, 430, 768 and 1440 px confirm Artella is second, the mobile/desktop images switch at 768 px, the brand destination is preserved and there is no horizontal overflow. Evidence: `artella-campaign-admin.png`, `artella-campaign-prod-390.png`, `artella-campaign-prod-430.png`, `artella-campaign-prod-1440.png` in the evidence directory above.

Final ImageGen prompt (built-in tool, no CLI/API fallback):

```text
+Use case: compositing.
Asset type: premium ARTELLA mobile website campaign banner, landscape 2:1, 1536 × 768.
Input: the attached navy ARTELLA banner is the brand and faucet reference. Recompose it into one striking photographic campaign visual for a phone carousel.
Primary request: very large, crisp uppercase "ARTELLA" across the upper part of the image. This is the dominant typographic element, elegant geometric lettering inspired by the original wordmark, white with generous spacing. Below it, show three beautiful faucets selected from the supplied image: the curved beige/chrome kitchen model, the angular matte-black basin model, and the curved brushed-gold kitchen model. Preserve their recognizable silhouettes, finishes and components. Create a premium editorial arrangement on pale stone plinths in a deep midnight-navy architectural studio. Sophisticated soft directional light, vivid metal highlights, warm stone, subtle water reflections, beautiful depth; polished and expressive, with larger product closeups rather than tiny catalog cards.
Composition: protect all important lettering and faucet silhouettes inside the central 74% of the width and central 82% of the height, so the image still looks complete when its sides are cropped on narrow phones. Keep the ARTELLA wordmark near the top within that safe zone, then the faucets below, avoiding any overlaps with the text. Balanced wide composition, expensive contemporary bathroom/kitchen campaign aesthetic. It must remain readable at only 320px wide.
Text: ONLY "ARTELLA", spelled A R T E L L A. No other words or numbers.
Constraints: no product cards, no technical badges, no prices, no buttons, no sale claims, no people, no added product types, no watermark. Do not copy the paragraph or small card captions. This is promotional artwork based on the existing brand banner, not new catalog product photography.
```

## Verified store reviews and contact launcher — 2026-12-02

Yandex organization 199069201593 was confirmed in the actual Maps UI by its marketdomstroy.ru website, +7 (916) 004-55-22 phone and position at the Kutuzovo / Verkhnyaya 15/1 building (the organization labels the territory Olimpik). Observed rating: 5.0, 38 ratings and 33 written reviews. The homepage embeds the official, lazy-loaded Yandex reviews widget, with original source and review-writing links. No review text, author or rating is copied into the database or hardcoded. Widget width stays within Yandex's supported 300–760 px range at tested viewports from 320 to 1440 px. The user confirmed that a 2GIS link is not available; no competitor's card is used.

A single round contact launcher expands into MAX, Telegram and online chat, in that visual order. Telegram defaults to the documented phone-number link https://t.me/+79160045522; a registered account and permissive phone-lookup privacy settings are required. MAX uses a phone/copy panel until the administrator supplies an actual max.ru/u/ profile link. The MAX mark is the unmodified official white SVG from https://st.max.ru/brandbook/max-white.zip, linked by https://go.max.ru/brandbook. Contact buttons have visible names, keyboard focus, Escape dismissal and restoration of focus after dialogs. The existing site-to-Telegram chat transport, consent, topic isolation and retry behavior are unchanged.

The existing admin communications page now has three public URL fields (Telegram, MAX and optional 2GIS), persisted in a separate StoreLinksSettings table. The additive migration has no relations to products, orders or bot credentials. Public responses expose only these destinations; writes require an administrator, same origin and bounded JSON. HTTPS host/path validation rejects script URLs, unrelated domains, credentials, query redirects and malformed paths. The verified Yandex organization is fixed separately so editing messenger links cannot attach another store's reviews.

Validation: full ESLint and production build pass; check-store-links.mjs verifies authorization, origin, rejected URLs, persistence, reset to phone defaults, public output and conditional 2GIS publication. The existing check-communications.mjs passes two-way delivery, visitor/topic isolation, retries, deduplication, webhook authorization, newsletter consent and encrypted bot settings, with external transport mocked. Actual local admin UI save/reload was verified; a saved MAX URL appeared on the storefront action and clearing it restored the phone panel. The disposable local account and settings were removed. Browser evidence: contact-menu-mobile.png, contact-max-mobile.png, reviews-mobile-320.png, reviews-mobile-390.png, reviews-desktop-1440.png and store-links-admin.png in the evidence directory above.
