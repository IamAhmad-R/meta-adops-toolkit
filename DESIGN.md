# Meta AdOps Toolkit

**Creative Operations, Account Utilities & Ad Intelligence**

Harbor is the design system for the Toolkit's compact media-buying workspace. Pearl or deep slate surfaces distinguish the current tool, its source context, and its results. Teal carries primary actions, selected navigation, and the launch chart.

## Palette and typography

`extension/ui/design-system.css` defines semantic tokens. Page layouts consume them directly or through contextual aliases.

| Role | Light | Dark |
| --- | --- | --- |
| Page | #f3f6fa | #0e1925 |
| Surface | #ffffff | #162535 |
| Secondary surface | #eaf0f6 | #203347 |
| Primary text | #14233b | #edf5fc |
| Secondary text | #506074 | #aec0d1 |
| Divider | #d4dee9 | #344a60 |
| Interactive border | #788998 | #72899e |
| Accent | #006762 | #77e2d1 |
| Accent fill | #d8f2ee | #183b43 |
| Success | #14623d | #83d9a2 |
| Warning | #80520b | #f4c370 |
| Error | #ab2e32 | #ff9595 |

Use the OS UI font stack, tabular numerals for budgets, and monospace for identifiers and code. Body copy is normally 14 px. Controls use an 8 px radius, panels use 14 px, and modal dialogs use 18 px. The shared tokens cover spacing, focus, layering, surface gradients, and semantic status fills.

## Components and behavior

- The popup and embedded sidebar share their segmented navigation. Ads Manager gives preview and export a full-width entry, groups carousel review and duplication together, and keeps the unavailable enhancement action visible. Find Brand Ads puts site identity first and groups platform evidence, tracking, and discovery below it. Ad Library keeps its research launcher and download controls in separate tabs.
- The research dashboard uses a report rail, compact filter bar, and aligned metrics. Launch activity and Trends use vertical bars derived from reported launch dates in the current sample. Each bar exposes its exact date and count to assistive technology. Top Ads retains the ranking table and responsive rows.
- Settings uses a section rail with trailing switches. The Column Preset Manager groups account selection and discovery separately from the library table, filters, and preset actions. The Budget Calculator places its source account alongside the summary and campaign breakdown on desktop. Narrow pages keep controls above the records they affect.
- Use a filled accent for the current primary action and bordered controls for secondary actions. Keep readable disabled labels. Give keyboard focus a visible outline. Explain destructive or mutating actions before confirmation.
- Progress comes from real operation stages. Animated ellipses are CSS-only and become static with reduced motion. Keep the current result visible when feasible during refresh.
- Preserve text explanations with warnings and failures. Research lifespan and repeated appearances are observations from a collected sample. Each report should make its coverage visible.
- Use one full-width longevity table for Top Ads. Group launch date, age, and status together, and keep the destination text readable at narrow widths by stacking related cells. Keep the age controls above the ranking and reveal larger previews and long copy only on request.
- The app applies Light, Dark, or System through the existing `adLibraryTheme` Chrome storage key. The head script applies a synchronous cache when available and waits for the existing preference on first load.

## Branding

The product mark comprises three rectangular modules within a graphite enclosure. `extension/icons/product-mark.svg` is the vector source. Run `npm run icons` to generate the 16, 32, 48 and 128 px assets. Use locally packaged line symbols and native fonts.

Meta AdOps Toolkit is an independent productivity extension for Meta advertising workflows. It is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc.

Design references include the [Hallmark redesign workflow](https://github.com/Nutlope/hallmark), [Astryx semantic theming](https://github.com/meta/astryx/wiki/Theming-Infrastructure), and the [Astryx accessibility checklist](https://github.com/meta/astryx/wiki/Accessibility-Checklist). This extension uses its own palette, components, and framework-free implementation.

Harbor draws on layered surfaces and segmented controls from [HeroUI](https://github.com/heroui-inc/heroui), compact charts and data grids from [ReUI](https://github.com/keenthemes/reui), navigation hierarchy from [Untitled UI](https://github.com/untitleduico/react), and composition from [Taste Skill](https://github.com/Leonxlnx/taste-skill). The existing framework-free implementation supplies every component.

The v2.4 polish used [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop) (CC BY 4.0) to review spacing, color, icons, copy, type, layout, details, visuals, and motion in that order. Navigation and report layouts retain their existing structure. The launch actions align in a fixed column, detection states include text and a symbol, and actionable borders use `--field`. Platform marks identify external destinations and are separate from the Toolkit's product mark. All assets are local.

### v2.4.0 visual verification

Hallmark's before inventory matched all 27 links, 14 fields and 19 script hooks. The rendered extension checks covered light and dark themes, aligned launcher controls and visible focus at 380 and 440 px, and 18 contrast checks across text, status, focus and borders. The independent finish review verified the recaptured Column Preset Manager and the corrected search field. Hallmark's static report still flags the shadow root's token declarations and mixed legacy gap sizes. The shadow root carries its own palette to prevent Ads Manager styles from affecting it.

The matching screenshots and popup measurements are generated locally with `npm run test:browser -- --ui-audit`. Extract the previous preview into `analysis/ui-release-verification/before-extension` first. The research reports use six synthetic saved ads and the budget capture shows the initial account-selection state.

### v2.5.0 Find Brand Ads polish

The five rows share a fixed Open column and reserve a narrow column for optional actions. Advertiser and pixel statuses use separate text and icons. The click-through chip for TikTok manual search became a native popover that supports keyboard focus and Escape dismissal. Tracking Details sits inside Ad Libraries, starts collapsed, and holds the only pixel IDs in the popup. Long site and advertiser names are truncated visually and retain their full text for reading and editing.

Astryx guided the distinct status states and native disclosure behavior. Hallmark and Unslop guided the targeted layout review, including overflow, label spacing, semantic colors, and focus. The v2.5.0 verification compared it with v2.4.0 and covered 380 and 440 px in both themes.

### v2.6.0 detected-first popup

The Ad Libraries section keeps six shortcuts available during inspection and groups completed results by evidence. Confirmed rows use a 16 px green circle, a white check and a written status. Possible rows use amber and stay separate from the count. The collapsed disclosure holds rows without visible evidence after inspection, while denied access keeps all rows available with a neutral status. The fixed launch column and native row menus keep their keyboard behavior. Pixel IDs have a separate wrapping-safe line and the toolbar uses Chrome's Action badge.

The targeted Hallmark pass kept the existing palette and workspace hierarchy. Astryx guided distinct status semantics and disclosure accessibility. The Unslop polish reviewed spacing, color, icons, copy, type, layout, details, visuals and motion. This change adds no animations. The matched benchmark now uses the published v2.5.0 ZIP extracted to `analysis/pixel-release-verification/baseline-v2.5.0`. The pixel screenshot fixture covers both themes at 380 and 440 px.

In 12 measured popup opens per build on the same storefront fixture, time to visible identity was 152.8 ms in v2.5.0 and 134.5 ms in v2.6.0. First pixel evidence was visible at 172.9 ms and 156.3 ms respectively. Median renderer heap at identity was 3.56 MB and 3.75 MB. These measurements describe synthetic popup opens, with navigation between samples. The matched idle checks recorded no monitored worker calls after the bounded checks finished.

### v2.6.1 Unslop refinement

Find Brand Ads puts the website identity in a compact, borderless heading. Each platform uses the same four columns for its mark, information, Open action and overflow. The platform name leads with a filled 16 px check for confirmed evidence. A separate neutral or amber label identifies verified or conflicting advertiser identity. The ID line uses tabular figures, a keyboard-accessible Copy ID icon, and a full-value tooltip where text truncates. The row retains the advertiser name or search term as accessible text and a tooltip on the platform name.

Possible evidence appears in its own group. The collapsed Not detected disclosure keeps every launch available. Tracking details shows the full IDs and evidence for platforms with visible evidence and surfaces partial inspection in the disclosure header. A rescan keeps the current rows in place until the next result arrives. Loading dots run only during detection and respect reduced motion. The collapsed details and filter rows use neutral text with visible focus, and Deep Discovery is a secondary action.

The audit justified a few shared refinements. Top Ads has a denser filter band and aligned rank and age values on desktop. Preset counts align on their trailing edge. Saved Research deletion and clearing mappings use a distinct destructive text control. The Add domain action shares a row with its field when space permits. Creative Downloads preferences sit under a single divider. The other audited workspaces keep their layouts.

The matched Nutrifactor fixture at 380 px went from a 79 px to a 66 px identity header. The two-platform group including its heading went from 162 px to 131 px. The discovery heading moved from y505 to y461 in the 550 px popup. The 380 px six-platform group went from 431 px to 339 px. Aggregate layout can still tighten when the initial scan groups the results. Long values and expanded evidence can still require scrolling.

In 12 matched measured Chromium popup opens per build, median time to visible identity was 132.6 ms for v2.6.0 and 134.6 ms for the preview. Median first pixel result was 153.8 ms and 159.7 ms. Median renderer heap at visible identity was 3.75 MB and 3.77 MB. Ranges overlapped, and the sampled idle periods after the bounded follow-up recorded no monitored worker activity. The 99-file preview ZIP is 263,430 bytes, 739 bytes larger than the published ZIP. Its manifest matches the published manifest byte for byte. The extracted preview installed successfully and the native badge showed 2 on the replayed Nutrifactor regression fixture.

This refinement uses [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Its installed instructions and references are development-only. The review commands are `npm run test:browser -- --unslop-before`, `--unslop-preview` and `--unslop-benchmark`. The baseline is the verified, unpacked v2.6.0 GitHub ZIP under `analysis/pixel-release-verification/github-download-v2.6.0/unpacked`.

The release keeps this layout and uses the same detected row for Google Ads, regardless of how many conversion IDs are found. Tracking details lists those IDs and distinguishes Google Analytics, Tag Manager and generic Google tags. Use `npm run test:browser -- --unslop-final` for the final render at 380 and 440 px in both themes.

## V5.4 design system, shipped as v2.7.0

The shared typography is locally bundled Plus Jakarta Sans. Warm-white and charcoal canvases, soft violet and peach analytical surfaces, orange primary research actions, semantic green tracking, and tablet-to-desktop layout styling are in `extension/ui/design-system.css` and the relevant workspace stylesheets. The popup and in-page sidebar reuse the same primitives.

Coverage is relative to the requested scan limit. Collection statuses, date windows, format and advertiser drill-down, and the operational table use production research records. The overview includes seven longevity ranges and the count of missing launch dates. The proposed decorative Creative Watchlist was dropped from the overview. Creative Gallery remains a dedicated research report.

The dashboard and popup preload the locally bundled Plus Jakarta Sans WOFF2. It retains the complete variable font, tabular numerals, character coverage and OFL license. The compact popup includes aligned Open actions, detected IDs, Copy ID, tracking details and Deep Discovery. [Release notes](docs/release-v2.7.0.md)
