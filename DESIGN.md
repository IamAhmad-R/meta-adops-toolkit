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
