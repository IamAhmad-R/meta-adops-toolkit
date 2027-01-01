# Changelog

## v2.11.0

- Added bulk downloads to Ad Library. Each card has a small checkbox, and a bar at the bottom right shows how many ads and videos are loaded and selected.
- Select all scrolls through the search and loads every ad Meta provides, with live progress.
- Selected ads are saved to one folder without a dialog per file. Files are named by Ad Library rank, such as `1 Brand name.mp4`.
- Bulk downloads save every version of an ad with multiple versions, and every video inside a carousel. The video count covers them too.
- Bulk downloads default to Fast (SD), which saves SD videos and smaller images. Choose HD in the bar for full quality.
- A new brand, keyword or filter in the same tab starts with nothing selected. A Clear button unticks every selected ad.
- Fixed ended ads whose Library ID was read together with the date beside it, which hid their videos.
- Moved the card buttons below the status labels, so they no longer cover “Low impression count”.
- See the [release notes](docs/release-v2.11.0.md).

## v2.10.2

- Clicking a brand name in Ad Library opens that Page’s ads when the Page is verified. The ad’s website, then the brand name, are the fallbacks. See the [release notes](docs/release-v2.10.2.md).

## v2.10.1

- Opening Meta Ad Library from a brand website now searches the website domain instead of the brand name or Page. See the [release notes](docs/release-v2.10.1.md).

## v2.10.0

- Budget calculator totals now include scheduled, in review and processing budgets as well as active ones, with a breakdown by status.
- Added spend against each budget: today for daily budgets and all time for lifetime budgets, with the amount left.
- Added calculation for only the campaigns or ad sets selected in Ads Manager.
- See the [release notes](docs/release-v2.10.0.md).

## v2.9.0

- Clicking a brand name in Ad Library searches the website its ad links to. The Page ID, then the brand name, remain as fallbacks.
- Added a Copy button to Ad Library carousel cards. It copies all cards as one PNG image.
- Added Download videos to Creative Tools. All files save into one remembered folder without a dialog per file. Names start with the purchases in the date window selected in Ads Manager, followed by the ad name.
- Column presets now reload Ads Manager when it ignores the in-page column change, then verify the result. An unverified preset lists the columns Meta shows.
- Fixed column capture and metric discovery on accounts where Meta labels its control “Columns” without a preset name.
- Matched the Column Presets button to the lime floating button.
- Includes the earlier previews: collection progress in Ad Library, Destination Treemap refinements, and reviewed creative enhancement opt-outs for active and paused ads.
- See the [release notes](docs/release-v2.9.0.md).

## v2.8.4

- Added a default interactive Destination Treemap and retained Ranking mode in Landing Pages.
- Added shared destination name search, display limits up to 1,000 URLs, exact coverage, keyboard inspection, expanded view, zoom and pan.
- See the [release notes](docs/release-v2.8.4.md).

## v2.8.3

- Restore day-first Meta launch dates and preserve visible date ranges across nested card markup.
- Explain when an age filter excludes every otherwise matching Landing Pages record because launch dates are unavailable.
- Strengthen format, age-band, advertiser, navigation and control colors while keeping chart and report behavior. See the [release notes](docs/release-v2.8.3.md).

## v2.8.2

- Continue Ad Library collection when a background tab still renders ads. If rendering stalls while the source is hidden, retain saved ads and resume when the user returns before the safety deadline.
- Probe a quiet reader before reconnecting and preserve the request and exact ads across recovery.
- Open full normalized destinations directly from the Landing Pages ranking. See the [release notes](docs/release-v2.8.2.md).

## v2.8.1

- Keep eligible ads from the active Meta search while preserving each ad’s captured advertiser identity. Recognize Library ID labels split across page elements.
- Keep Creative Downloader buttons on their own cards and behind native sticky controls, including when Meta reuses a card.
- Preserve Top Ads scroll on ordinary updates. Start minimum and maximum age blank, with independent bounds and working quick presets.
- See the [release notes](docs/release-v2.8.1.md) for verification and compatibility details.

## v2.8.0

- Updated the workspace palette and clarified collected, matching, verified and unavailable research counts.
- Added the interactive UTC timeline, shared longevity controls, format-age heatmap, comparative format mix, launch calendar and clearer saved-sample comparison.
- Added Landing Page Intelligence. Missing destinations stay unranked and selectable. The promoted destinations chart is collapsible.
- Added separate daily and lifetime ABO/CBO budget share bars. See the [release notes](docs/release-v2.8.0.md).

## v2.7.1

- Aligned all six Feature Management switches and added short descriptions, including for pixel detection.
- Kept Speed and refresh at its natural height when the Creative enhancements key list opens. Long destination identifiers now wrap on narrow screens.
- Read Personalised destinations defaults from shared configuration and reflect preference changes made from another Settings tab. Pixel detection and all three destination opt-outs remain enabled when no preference is set. Explicit choices are preserved.

## v2.7.0

- Redesigned the popup, research dashboard and settings with a Purse-inspired light and dark system and locally bundled Plus Jakarta Sans WOFF2.
- Added interactive research overview charts for collection coverage, creative formats, reported launches, ad longevity and advertiser rankings. The dedicated Creative Gallery, Top Ads and saved research remain available.
- Fixed native picker synchronization for account metric discovery and virtualized column capture.
- Started the authorized tracking request while its display module loads and deferred the full country menu until it is opened. Cold readiness improved in controlled tests, with a remaining warm first-paint cost.
- Kept the same Chrome extension identity, permissions and stored data. See [v2.7.0 release notes](docs/release-v2.7.0.md) for performance and upgrade details.

## v2.6.3

- Retry interrupted GitHub downloads automatically and show progress from received bytes and completed writes.
- Skip byte-identical files, reuse directory handles and write up to four distinct paths concurrently.
- Verify installation before reloading. Recover interrupted updates in the same folder and clean up only previously verified, unchanged managed files.
- Detect the Snapchat Ads app's Shopify configuration and Google Merchant Center destinations in Tracking Details even when trackers cannot load.
- Chrome permissions and third-party dependencies remain unchanged.

## v2.6.2

- Submit Graph writes once and report unknown outcomes separately. Keep version fallback for explicitly rejected reads.
- Require confirmation before duplicating a reduced source selection. Continue to create ads only as PAUSED.
- Temporarily block in-place creative replacement. Keep read-only carousel placement review and the separate Ad Library media tools.
- Protect formula-like CSV text and retain available preview rows after a partial lookup failure.
- Validate media on every carousel card and preserve known creative IDs when association fails. Report successful application and successful verification separately.
- Wait for Tracking details to render in Chromium regression tests.

## v2.6.1

- Recover Google Ads installation evidence from Shopify's Google & YouTube app, Google tag configuration and accessible `dataLayer` destinations, including when external trackers cannot load.
- Keep Google Analytics, Tag Manager and generic Google tags separate in Tracking details. Multiple conversion IDs still contribute one Google Ads platform to the tab badge.
- Ship the reviewed compact Find Brand Ads layout. Detected rows retain green checks, Copy ID, aligned Open buttons and keyboard-accessible menus. Secondary groups and Tracking details stay collapsed on launch.
- Refine the existing filter, settings and reporting controls in both themes. Chrome permissions and Deep Research collection are unchanged.

## v2.6.0

- Detect Meta and TikTok installations in Shopify Web Pixels configuration, plus direct, queued and delayed initialization evidence. Tracking details separates installation evidence from observed activity.
- Add X Ads Repository, X and legacy Twitter profile recognition, a local X logo, and browser-side X Pixel evidence. Open all launches six libraries. X supports manual search with a copyable handle or brand.
- Show confirmed platforms first, with separate possible and collapsed not-detected groups. Row-level Copy ID controls complement the complete Tracking details view.
- Show an on-demand count of confirmed advertising platforms on the authorized tab. The badge clears on navigation or when inspection is disabled and preserves the existing Creative Downloads indicator. Chrome permissions remain unchanged.

## v2.5.0

- Added Snapchat Ads Gallery with a verified advertiser prefill, manual search, and a locally bundled Snapchat Ghost logo. Open all launches the five libraries in background tabs.
- Added browser-side advertising tag detection inside the platform rows. Tracking details shows deduplicated IDs, configuration and request evidence, and optional GA4 and GTM IDs. The default-on preference lives under Find Brand Ads in Feature Management.
- Moved TikTok manual search into a keyboard-accessible overflow menu, aligned launch buttons, and kept long brand names within their column.
- Improved brand selection on product, article and conversation pages by prioritizing website-level signals and saved corrections.

## v2.4.0

- Added Find Brand Ads with four ad library shortcuts, including one shared Meta shortcut for Facebook and Instagram, bounded advertiser discovery, explainable destination evidence and local mapping management.
- Integrated Find Brand Ads into Feature Management. It defaults to on for upgrades and new installations. Turning it off preserves local mappings and leaves Ad Library Intelligence available.
- Refined the toolbar popup with inline identity editing, four locally bundled platform logos, aligned Open actions, Meta filters, and a manual TikTok search option. Shared control and focus styles carry through Settings, Account Tools, and Research.
- Kept user-launched ad libraries open after popup dismissal and isolated temporary Meta samples. Fixed Research panel listener teardown and stale updates when the popup closes or remounts.
- Discovery reflects bounded, accessible Meta evidence. Keyword and domain launch options are labeled separately from confirmed advertisers. No change to live collection speed is claimed.

## v2.3.2

- Deep Research preserves unambiguous CTA, headline and destination metadata when carousel links differ only by a Facebook click ID. Meaningful query parameters and distinct destinations remain separate.
- Deep Research retains recovered launch dates, incremental pagination, connection recovery and partially saved results. The collector reuses shared DOM lookups within a scan and reports collection diagnostics for troubleshooting.
- Existing authenticated tests saved the same 859 ads across all three compared builds. Phase 3A completed more slowly than the baseline in `ALL`, while Phase 2 completed faster in the matched `PK` comparison. The slower `ALL` timing remains unattributed. The project owner waived further authenticated performance verification for this release.

## v2.3.1

- Fixed Ad Library brand links that could send similarly named advertisers to the same Page. Direct links keep their Page IDs. Ambiguous links fall back to a search for the complete advertiser name.
- Added browser coverage for embedded and lazily loaded advertiser records, direct Page links, and conflicting identities.

## v2.3.0

- Moved quick capture and saved views to the top of Column Presets. Added a round, optional Reporting Desk launcher and click-outside dismissal.
- Fixed wheel scrolling in Reporting Desk and Saved views. Capture now reads complete virtualized selections and preserves custom formulas exposed by Meta.
- Expanded account metric discovery through Meta’s Show all metrics control. Custom metric matches without a verified identifier can be selected in Meta’s picker for review and saving.
- Verified six Campaigns URL mappings, including Actions, Ad set name, Campaign ID, and Creative diversity. Retired the built-in Barry’s everyday view.
- Updated migration instructions so v1.x users can install the current ZIP in place after the repository rename.

## v2.2.0

- Added an inline Column Presets menu and Reporting Desk for Ads Manager, plus a full preset library in Settings.
- Added 16 editable reporting views, a custom builder, local import and export, and migration for existing presets.
- Added account-scoped metric discovery and capture of the current column view as a draft.
- Preset switching and Undo update the reporting view in the same tab. Compatibility review distinguishes unavailable metrics from columns whose saved options could not be verified.

## v2.1.0

- Redesigned Top Ads as one paginated Ad Longevity Ranking, with reported-active defaults, four sort modes, and on-demand creative previews.
- Added minimum and maximum launch-age ranges, counted age windows across research reports, and counted quick minimums in Top Ads.
- Replaced hostname-only destination labels with full normalized URLs and added copy actions for ranked ads.
- Removed Top Ads exact-match, emerging-candidate, and reported-repetition panels. Saved repetition values remain available in creative reports and exports.

Published versions are listed in [GitHub Releases](https://github.com/IamAhmad-R/meta-adops-toolkit/releases).
