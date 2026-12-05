# Meta AdOps Toolkit

**Creative Operations, Account Utilities & Ad Intelligence**

The application is a compact operations workspace for media buyers. Its signature is a modular switchboard: a small graphite mark, a clear domain switcher, and tools organized in rows. Workspaces use the same controls at larger scale, with accounts, filters, and evidence above the data they affect.

## Palette and typography

`extension/ui/design-system.css` defines semantic tokens. Page layouts consume them directly or through contextual aliases.

| Role | Light | Dark |
| --- | --- | --- |
| Page | #f5f7f8 | #101416 |
| Surface | #ffffff | #181e21 |
| Secondary surface | #edf1f3 | #222a2f |
| Primary text | #18232c | #edf2f4 |
| Secondary text | #4d606f | #a5b5be |
| Divider | #d8e0e5 | #343f45 |
| Interactive border | #71838f | #70828d |
| Accent | #086d64 | #64d8c2 |
| Accent fill | #e1f3ee | #1c3936 |
| Success | #14623d | #83d9a2 |
| Warning | #80520b | #f4c370 |
| Error | #ab2e32 | #ff9595 |

Use the OS UI font stack, tabular numerals for budgets, and monospace for identifiers and code. Body copy is normally 14 px. Settings and table controls use 13–14 px and 34–40 px control heights. Increase the work surface through purposeful alignment and compact spacing. Treat 6 px as the default control radius.

## Components and behavior

- The popup and embedded sidebar share a screen. Ads Manager keeps **Creative Tools** and **Account Tools** available in the header area. Action rows show what they do and why they may be unavailable. Ad Library uses its own research and download actions.
- Full pages use a brand header, section navigation, concise status messages, and layouts that keep the current toolbar close to the table or gallery. At narrow widths navigation wraps and data tables scroll in their own region.
- Use a filled accent for the current primary action and bordered controls for secondary actions. Keep readable disabled labels. Give keyboard focus a visible outline. Explain destructive or mutating actions before confirmation.
- Progress comes from real operation stages. Animated ellipses are CSS-only and become static with reduced motion. Keep the current result visible when feasible during refresh.
- Preserve text explanations with warnings and failures. Research lifespan and repeated appearances are observations from a collected sample. Each report should make its coverage visible.
- Use one full-width longevity table for Top Ads. Group launch date, age, and status together, and keep the destination text readable at narrow widths by stacking related cells. Keep the age controls above the ranking and reveal larger previews and long copy only on request.
- The app applies Light, Dark, or System through the existing `adLibraryTheme` Chrome storage key. The head script applies a synchronous cache when available and waits for the existing preference on first load.

## Branding

The original mark comprises three rectangular modules within a graphite enclosure. `extension/icons/product-mark.svg` is the vector source. Run `npm run icons` to generate the 16, 32, 48 and 128 px assets. Use locally packaged line symbols and native fonts.

Meta AdOps Toolkit is an independent productivity extension for Meta advertising workflows. It is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc.

Design references include the [Hallmark redesign workflow](https://github.com/Nutlope/hallmark), [Astryx semantic theming](https://github.com/meta/astryx/wiki/Theming-Infrastructure), and the [Astryx accessibility checklist](https://github.com/meta/astryx/wiki/Accessibility-Checklist). This extension uses its own palette, components, and framework-free implementation.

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
