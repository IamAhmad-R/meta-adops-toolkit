# MASTER_CLAUDE.md

- **Project** Meta AdOps Toolkit
- **Repository** `IamAhmad-R/meta-adops-toolkit`
- **Local Windows checkout** `D:\opencode\meta-ads-ops-toolkit`
- **Current source version** `v2.8.0`. The Ads Library content build marker is `2.8.0`.
- **Latest published version and tag** [v2.8.0](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.0), published 2026-12-07 at 20:18:13 UTC (December 8 at 01:18:13 PKT).
- **Tagged release commit** `f2ba932c5b3ac493a406566a4db230c8eb21eb33`.
- **Production assets** [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.0/meta-adops-toolkit-2.8.0.zip) · [SHA-256 sidecar](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.0/meta-adops-toolkit-2.8.0.zip.sha256).
- **Published ZIP SHA-256** `d7b5730a7f3a0935cae1bccf606ec853ac4dcf048035e6f51f7b2b9d52b47630`.
- **Public verification** The 367,861-byte ZIP matches the approved candidate and all 107 tagged runtime files. The published v2.7.1 extension offered v2.8.0 using direct GitHub requests from Chromium. The installer verified every file in a controlled folder, and a same-folder upgrade in the original disposable profile retained theme, downloader and sync preferences, the saved column preset and IndexedDB research. The native desktop picker and live Meta interactions remain outside this check. See [release notes](docs/release-v2.8.0.md) and [public verification](docs/verification.md#v280-publication-verification).
- **Visual system** v2.8 uses the approved obsidian, lime and pastel system. V5.4 names the historical v2.7.0 iteration. See [DESIGN.md](DESIGN.md).
- **Last updated** 2026-12-07

This file records the current architecture, permanent rules, permissions and release
workflow. For dated engineering history use `SESSION_HISTORY.md`. For the UI system use `DESIGN.md`. Do not put session
summaries or debugging logs here.

---

## Approved design and research contracts

### Visual system

- The owner approved compact, Purse-inspired craftsmanship using warm-neutral light surfaces, graphite dark surfaces, restrained depth, and locally bundled variable Plus Jakarta Sans WOFF2. Electric lime identifies primary actions and current focus. Lavender, butter yellow and mint support categorical and analytical roles. Use the semantic tokens in `extension/ui/design-system.css` and their equivalents in isolated shadow roots. The stored appearance choice is shared across extension surfaces. The vendored host toolbar follows the browser color scheme.
- Design around a task, data hierarchy and clear next action. Use compact navigation, readable operational tables, one clear primary action and status text alongside color. Retain aligned popup Open buttons and green detection evidence. Keep image aspect ratios in Creative Gallery. Place lower-priority controls in real disclosures. Avoid decorative gradients, fake data, generic KPI-card grids, oversized padding, and attention drawn to unimportant numbers. The reference image set the direction for palette and hierarchy. Its illustrative values and survival labels were never product requirements. The old lavender/orange scheme, decorative Creative Watchlist and unsupported winning-ad metrics were rejected. See [Design system](DESIGN.md).

### Chart intelligence

- Use the existing Manifest V3 modules and native HTML, CSS and SVG. `reports.js` owns pure filters and aggregations. `analytics.js` owns the session, cached matching population and exact selection. `analytics-views.js` composes the reports and reuses the age panel. `analytics-charts.js` supplies segmented controls, accessible marks, shared readouts, roving keyboard navigation and native chart geometry. Shared CSS supplies theme-safe series and duration tokens. The references informed specific primitives rather than supplying runtime code. Bklit informs centered rings, immediate readouts and cells. Evil Charts informs format stacks and linear area. Tremor informs bars and proportional strips. Nivo and ECharts inform real-date grids, zero vs unavailable, and shared scales. shadcn/ui informs centralized color labels, Recharts informs keyboard and responsive behavior, and Visx informs explicit SVG mark geometry. This keeps the existing build-free deployment, avoids framework and CDN dependencies, and preserves native focus. See [Chart research and source links](docs/CHART-RESEARCH.md).
- Session collection coverage is unique collected IDs divided by the requested scan limit. Meta’s reported result estimate is separate. Report cards and charts use the matching observations unless labeled session-wide. Only `active === true` counts as reported active. Verified advertiser metrics group explicit Page IDs and disclose unresolved rows. Overview ranks three verified groups relative to the leading verified count. Trends shows up to eight and scales to all matching ads. The format donut divides each of five exclusive counts by the matching total. Image is butter yellow, Video lavender, Carousel mint, Mixed soft blue, and Other or unknown gray. These mappings survive sort, filter and theme changes.
- Age is today’s UTC day minus the valid non-future reported launch day. The inclusive bands are 0–6, 7–13, 14–20, 21–29, 30–59, 60–89 and 90+. The cumulative thresholds are ≥7, ≥14, ≥21, ≥30, ≥60 and ≥90. Both divide by all matching ads, including the unavailable-age population. Thresholds overlap. The format-age matrix divides percentage cells by dated ads within that format. Counts use a common maximum and shares use a fixed 0–100% scale. The comparative format bars divide by their own dated 0–6 or 7+ cohort. Keep missing dates explicit in each view.
- Launch periods are complete UTC intervals anchored to the latest valid matching launch. Overview uses four five-day buckets. Trends uses ten daily or ten Monday-aligned weekly buckets. Preserve zeros, out-of-window counts and the separation of launch date from observation date. Total marks use lavender, format stacks use the categorical palette, and area mode connects exact totals linearly to a zero baseline. The calendar uses actual UTC dates, Monday alignment, 30/90/180 days and a common scale for each selected window. A neutral cell means zero, a dot means a positive count and a dashed outline means outside the window. Compatible saved samples compare exact ID sets and known status changes using the current filters and clock.
- A chart selection intersects exact Library IDs with existing report filters. Gallery shows and focuses the selection context. **Clear associated ads** clears the local IDs and keeps ordinary filters. Report or session navigation can clear the selection, and reopening the report never restores transient IDs or chart modes. Ordinary filters remain in the URL. Age-band selections instead intersect age bounds and open dated Top Ads. Preserve the reported status explicitly when changing views so Top Ads defaults cannot silently narrow the result.
- Prefer chart forms that answer a supported question. Omit fake survival, spend or conversion views, decorative sparklines, smoothed count curves and unsupported performance scores. Treemaps, bump charts, brush selection, the advertiser-week matrix and the optional Overview status strip were deferred for lack of a clear need or longitudinal evidence. Budgets are configured amounts, with separate daily and lifetime denominators and lavender ABO/mint CBO. See [Chart formulas and drill-down contracts](docs/CHART-ANALYTICS.md).

### Landing Page Intelligence

- `normalize.js` accepts valid HTTP(S) links up to 4,096 characters and rejects embedded credentials. It strips recognized tracking and credential query keys while preserving meaningful parameters, case-sensitive paths and fragments. `destinations.js` groups normalized full URL, exact parsed hostname or conservative case-sensitive URL-pattern type. Subdomains stay separate. Homepage-only captures and unavailable destinations are disclosed. A type is an inference from a route and carries no evidence of a visit, page content, traffic or conversion.
- `landing-pages.js` renders metadata first and paginates 20 or 50 ranked groups. A hostname can reveal captured URLs in batches of 12. Shared filters define the summary and denominator. Destination-local filters narrow chart, table and CSV without rebasing the summary. Rank or sort by supported counts, name and dates. Share and associated count sort equivalently because the denominator is fixed. Missing destination is a separate unranked group and remains filterable, exportable and selectable.
- The collapsible five-destination chart measures frequency in the matching collection. Details preserves the full normalized URL and only opens it on explicit action with `noopener noreferrer`. Copy and Open stay in Details to keep the ranking table compact. The age breakdown reuses seven UTC bands, with its own reported-active selector and an unavailable-date count. **Show ads** passes exact observation IDs to the shared Gallery path. CSV uses the shared formula-cell guard and exports all locally filtered groups independent of paging. See [Landing Page Intelligence](docs/LANDING-PAGE-INTELLIGENCE.md).

## 1. Current product state

A Manifest V3 Chrome extension in `extension/`, loaded unpacked from that folder.
No build step is required for the shipped extension; it is plain JavaScript, HTML
and CSS. Development-only test tools live outside `extension/`.

Supported surfaces:

- **Popup** (`extension/ui/popup.html`) and **in-page sidebar** (the same popup in an
  iframe) for Ads Manager workflows.
- **Options page** (`extension/ui/options.html`) for settings, Ads Library download
  settings and updates.
- **Meta Ads Library card downloader** on public Ads Library pages.
- **Ad Library Intelligence** in the popup and sidebar, with a full-screen local research dashboard.
- **Find Brand Ads** in the toolbar popup on brand websites, with six launchers for Meta (Facebook and Instagram), TikTok, LinkedIn, Google, Snapchat and X. It reads browser-side tag evidence and gives inspected tabs a confirmed-platform badge. See [Find Brand Ads](docs/find-brand-ads.md).
- **Ads Library brand → brand Ads Library** routing.

Current workflows:

- Export previews, post IDs, post links, ad set and campaign names.
- Review carousel placement assets without writing to Meta. Creative replacement and application of enhancement changes are temporarily unavailable.
- Duplicate ads into ad sets as real **PAUSED** API ads, reusing the source creative ID.
- Account-level budget summaries and reporting column presets.
- Download Ads Library media per card (video/image/carousel).
- Analyze and save bounded samples of Ad Library results and optional user-supplied imports. The collector scrolls the selected source tab to let Meta load successive cards.
- Check GitHub releases and update the unpacked extension from Settings.

Core safety invariants remain:

- API duplicates are always created `PAUSED`, regardless of source status.
- Version fallback and automatic retries are limited to eligible reads. Every Graph write is submitted at most once by the client and redirects are rejected.
- The privileged worker blocks both in-place creative replacement actions. Remaining PAUSED duplication shares its service-worker lease with disabling Creative Operations. A reduced plan requires a new confirmation before creation.

---

## 2. Runtime architecture

### 2.1 Background

`extension/src/background.js` is the MV3 service worker. It:

- observes the existing Graph token only in Ads Manager context and keeps it in session storage when an Ads Manager feature is enabled;
- routes extension messages for previews, enhancements, carousels, duplicates, account utilities and Ads Library brand links;
- owns the context menu for brand Ads Library links;
- registers the website launch, advertiser discovery, and document-bound tag inspection handlers;
- refreshes open Ads Library tabs when `ADS_LIBRARY_BUILD` changes;
- imports the vendored downloader background:
  `import '../vendor/adlibrary/background.js';`

The vendored background registers its own `chrome.runtime.onMessage` listener for
`type` messages (`ad:download`, `job:get`, `settings:get`, `settings:update`, etc.).
The helper’s own listener handles `action` messages. Both check
`sender.id === chrome.runtime.id`. Do not merge these message shapes.

### Ads Manager write outcomes

The Graph client distinguishes a structured explicit rejection from an unconfirmed mutation. Only the read client can fall back on Meta's designated retired-version code or its explicit version-shaped legacy error. Requests with `retry:false` are single-attempt. Write confirmation requires an acknowledged ID or association result. Check unknown outcomes in Ads Manager before submitting again. The extension does not pause, resume, delete or roll back assets to recover a failed response.

Duplicate Ads checks each selected source against the target account and preserves unavailable rows with the result. It waits for a fresh operator confirmation of any reduced source/target plan. Popup progress and confirmation are scoped to an active operation and the extension service worker. Results distinguish created, rejected, skipped and unknown items. Preview reads preserve available rows from successful chunks in selection order. Preview, clipboard, reporting and budget CSV outputs share a text-cell guard while preserving typed numbers and the existing quoting modes.

Creative replacement remains blocked at the worker and in the UI. Read-only carousel review validates every card and preserves serial processing. The local Ad Library Carousel Stitcher is independent. Before re-enabling replacement, require per-ad delivery and creative-pointer review, explicit confirmation, durable receipts, and a supported read-only reconciliation process across disconnects. Any future implementation must preserve distinct applied, verified, partial and unknown outcomes.

### 2.2 Content scripts

| Context | Files | Purpose |
| --- | --- | --- |
| Ads Library, MAIN world | `src/content/ads-library-main.js`, `vendor/adlibrary/bridge.js` | Capture embedded/GraphQL page data; vendor bridge forwards media payloads. |
| Ads Library, isolated | `src/lib/adsLibrary.js`, `src/content/ads-library.js` | Brand-link routing; exact page-ID map; downloader-control guard. |
| Ads Library, isolated | `src/content/research-snapshot.js` | Reads new and recycled rendered cards through a run-scoped port and advances the source scroller. Collection uses measured scroll progress, bounded recovery, and an overall deadline. Evidence of a probable end keeps the saved session partial. Verified exhaustion requires an explicit native end signal. Loading indicators are advisory. The document reader sends heartbeats and can replay the last batch across bounded reconnections. The dashboard can export an opt-in local trace. |
| Ads Library, isolated | `vendor/adlibrary/content.js` | Per-card download controls, page parser, settings summary, job polling. |
| Ads Manager and Ad Library | `src/sidebar.js` | In-page sidebar host and iframe with tab-local visibility. |
| Ads Manager, top frame | `src/content/column-entry.js` | Inline reporting presets, read-only picker discovery and verified application. |

The vendor content script is gated by the sync setting
`adLibraryDownloader` (default `true`). A disabled gate sets the content-script
guard and mounts nothing; **reload the Ads Library tab** after changing it.

### 2.3 Ads Library brand routing

The brand link opens in a background tab. An explicit Page ID on the clicked
link takes precedence. Otherwise the content script uses an exact profile or
advertiser name match backed by fields in the same parsed JSON record. Both
embedded data and result responses preserve this record boundary. Conflicting
identities fall back to a full-name Ad Library search. The resolver does not
infer identity from similar names or nearby cards.

The vendored downloader controls are mounted inside ad cards. `brandLinkFrom()`
must always return `null` for `[data-adlib-inline]` controls, even when the card is
wrapped in an anchor. Do not remove that guard.

### 2.4 Vendored AdLibrary downloader

Location: `extension/vendor/adlibrary/`  
Source: the attached **AdLibrary Bulk Downloader Extension** built assets, MIT.  
See `NOTICE.md`, `LICENSE` and `THIRD_PARTY_NOTICES.md`.

Vendored pieces:

- `background.js` — job manager, direct downloads, recovery, offscreen stitching.
- `content.js` — card detection, media parser, inline buttons, settings summary.
- `bridge.js` — MAIN-world GraphQL/SSR capture.
- `offscreen.html` + `assets/offscreen-*.js` — stitched WebP composition.
- fixed `assets/` modules used by background/offscreen.

Deliberate patches:

1. Offscreen URL → `vendor/adlibrary/offscreen.html`.
2. Settings link → `ui/options.html#adlibrary-downloads`.
3. Standalone side-panel action behavior is disabled; the helper keeps its own
   popup/sidebar action.
4. Content mounting respects `adLibraryDownloader` (sync storage).
5. Partial-success state is an amber **Partial** warning, not the red error state.
   Red means no file was verified saved.
6. The updater ZIP reader normalizes `Compress-Archive` backslashes to `/`.

The downloader keeps its own local-storage keys:

- `adlib.settings.v1`
- `adlib.jobs.v1`
- `adlib.history.v1`
- `adlib.activeJobId.v1`

Download settings are **local**, not sync. Files are saved under
`Downloads/AdLibrary/ad-<LibraryID>/`. The standalone React side panel/history is
not ported; progress and errors are on the card button.

### 2.5 Ad Library Intelligence

Research uses an extension-page dashboard and a scoped isolated content script. The launcher passes the current Ad Library tab, search, and sample limit to the dashboard. The collector reads rendered cards, scrolls the source tab to let Meta load successive batches, and deduplicates by Library ID. On each pass it checks that the source search is unchanged. The dashboard distinguishes Meta's visible result estimate from the collected sample and opens the saved overview. Optional file and pasted-text imports use the same storage and reporting pipeline. Limits are 100, 500, and 1,000 ads, with a six-minute safety deadline. The dashboard saves partial results on stop or source failure. Reader heartbeats, numbered requests, and replay of the last unacknowledged reply support bounded reconnection to the same source document. Normalized ads and historical observations are stored in IndexedDB. Research uses no Graph token or network interceptor. See [architecture](docs/architecture.md), [research](docs/analytics.md), and [permissions](docs/permissions.md).

Research reports share inclusive UTC launch-age boundaries. Top Ads requires a valid non-future reported launch date and defaults to reported active. It ranks the full matching dataset before paginating, and its CSV exports the full sorted selection. Preset counts use candidates before age filtering. The general age filter can show **Unknown launch date**. Read-time CTA normalization also applies to saved sessions. Launch dates, platform names, and creative repetition counts require explicit card evidence, and unavailable labels stay unknown.

The v2.7.0 overview measures collection coverage against the requested limit. Format and longevity panels use the matching collected sample and include unknown formats and missing launch dates. Launch activity groups the most recent dated results into four five-day intervals. Advertiser, format and duration controls open filtered rankings. Creative Gallery remains a dedicated view. The proposed decorative Creative Watchlist was dropped from the overview. [Visual system](DESIGN.md)

Card lookup uses an element-identity rejection cache for each synchronous mutation flush or full reconciliation. It reuses only oversized-text and multiple-distinct-ID rejections. The reader discards the cache before yielding to Meta, so a later scan rechecks reused or replaced containers. Opt-in diagnostics count ancestor text reads and cache hits. Run `node tools/browser-test.mjs --research-boundary-benchmark` for an isolated growing-grid comparison against `f2935d9`.

### 2.6 Ads Manager account utilities

The Ads Manager sidebar and popup launch `ui/account-tools.html` with a verified source tab. **Active Budget Calculator** pins the account ID, reads account metadata and paginates the campaign and ad set edges with Graph GETs, and totals verified configured budgets in Meta currency units. ABO and CBO, daily and lifetime, and partial or unclassified results remain distinct.

**Column Preset Manager** shares a versioned local preset library between Settings and the inline Ads Manager toolbar. It migrates legacy saved lists and retains a backup. Its reporting URL engine preserves ordered metric variants and destination filters, verifies rendered columns, and keeps tab-scoped undo in Chrome session storage. Account discovery reads the visible Meta picker. Custom metrics and conversions require destination account and reporting-level evidence. See [account utilities](docs/account-utilities.md).

The in-page Reporting Desk can open current columns as an unsaved draft and manage a scoped account metric catalog. Virtualized capture requires complete ordered row coverage and stores exposed formula text as display-only metadata. Account discovery expands the native picker when available and uses bounded scrolling in identifiable catalog viewports. It reports partial coverage and uses evidence from the current account and reporting level. Preset application and Undo use same-document URL updates. Standard presets also use Meta’s reporting localStorage key, with conditional restoration to respect later writes from other tabs. A rendered header can establish that a column is present. Verification of saved breakdown options requires matching configuration from the selected list.

The toolbar and Reporting Desk share the capture flow. The dropdown lists saved views before the built-in library. Settings and desk preferences share the floating launcher setting. If a destination custom metric has a unique enabled name match and lacks a verified identifier, the user can stage it in Meta’s native picker. Meta’s Save action remains under the user’s control.

Account utility progress uses the existing CSS animated ellipsis for budget calculations. The reporting toolbar observes the Ads Manager app subtree for reinjection and uses short-lived observers during discovery and verification.

### 2.7 Settings updater

Files:

- `extension/ui/update.js` — update panel controller, progress and native picker.
- `extension/src/lib/updates.js` — version comparison and GitHub release validation.
- `extension/src/lib/update-download.js` — bounded GET retries, byte progress and package validation.
- `extension/src/lib/install-update.js` — folder checks, bounded file writes, verification and recovery.
- `extension/src/lib/update-state.js` — cross-tab lock and local recovery records.
- `extension/src/lib/zip.js` — dependency-free ZIP reader.
- `extension/ui/options.html` / `options.css` / `options.js` — panel, status and
  initialization.

Behavior:

- **Check for updates** fetches the latest release from
  `api.github.com/repos/IamAhmad-R/meta-adops-toolkit/releases/latest`.
- Only the exact release URL and versioned `meta-adops-toolkit-X.Y.Z.zip` asset are accepted. Verify its size and SHA-256 against GitHub metadata.
- GitHub requests run in Settings. Transient GET failures get at most two retries
  after 500 ms and 1,500 ms, starting each ZIP attempt at the stable release URL.
  The first ZIP request uses normal caching. Retries bypass cached redirects.
  Honor rate-limit headers within the retry wait budget. Package validation,
  permission failures and cancellation never restart an installation.
- `Update now` uses the native File System Access picker and validates the
  selected folder and whole package. A cross-tab lock guards update and reload.
  It compares bytes, caches directory handles per operation and writes at most
  four distinct paths concurrently. Read back package bytes and intended removals
  before committing `manifest.json` last and scheduling reload.
- Store a bounded local rollback journal before writing. On failure, wait for
  open streams to settle before restoring and verifying touched files. Pending
  recovery survives Settings reload and requires the same folder. Withhold
  application reload until recovery or installation has been verified.
- If the folder picker is unavailable, **Download ZIP** saves the asset and the UI
  instructs the user to replace the folder and click **Reload extension**.
- `Compress-Archive` ZIPs use backslashes in entry names; `readZip` normalizes them.
- The updater verifies GitHub’s asset digest over TLS. Separate artifact signatures are not configured.
- Chrome cannot silently replace unpacked extension files. Never claim a fully
  automatic update without the folder picker.
- Versions 1.x require a [one-time in-place migration](docs/update-migration.md) because both the repository and manifest name changed.

### 2.8 Find Brand Ads

The toolbar grants access to the current website document. `launch.js` runs the bounded, isolated `website.js` extractor and verifies the origin. `identity.js` combines public site metadata, social profiles and local corrections. The six adapters in `platforms.js` build library navigation URLs. Google uses the domain and X opens its manual search. Separate user-launched library tabs survive popup dismissal. Only Deep Discovery leases disposable Meta sample tabs. It uses public search, rendered cards and record-bounded advertiser identity. Domain matches show promotion evidence and user-confirmed mappings are kept in local storage. Research handoff remains an explicit user action.

`pixel-scan.js` ties both worlds to the authorized document ID and merges initial and delayed samples by evidence type and normalized ID. The isolated pass checks known loader and conversion endpoints, recognized inline/deferred calls, accessible frames, Resource Timing and Shopify Web Pixels Manager bootstrap configuration. Its bounded Shopify pass parses the recognized app list once and reads known client IDs and settings fields for Meta, TikTok, Snapchat and Google & YouTube. Snapchat uses app `2556259` and a UUID in `pixelId`. The Google app provides `google_tag_ids` and event `action_label` destinations, including Merchant Center. These fields supply configuration evidence only. The MAIN-world pass reads named Meta, TikTok and X queues or instances and the standard Google `dataLayer`. It reads own data properties, never invokes tag functions or accessors, and retains only validated IDs. The Google queue probe reads up to 64 recent commands per accessible frame. It checks `config` IDs and at most 16 `send_to` destinations per event, with a cap of 16 IDs per classification. Conversion labels and customer data stay out of the results.

An `AW-` ID in recognized Google Ads configuration or a recognized conversion resource confirms installation evidence. GA4 `G-`, Tag Manager `GTM-`, generic Google `GT-` and Merchant Center `MC-` IDs are separate details and never count as advertising platforms. A possible loader or Resource Timing observation has its own status. Timing establishes a browser observation, with delivery and server processing unverified.

The popup groups detected platforms first, shows Copy ID beside confirmed IDs, and collapses Not detected and Tracking details by default. The native badge counts each confirmed advertising platform once per tab. It clears on navigation, replacement or disabling inspection, then falls back to the Creative Downloads badge. The authorized follow-up can finish after popup dismissal. Feature Management separately gates Find Brand Ads and its default-on pixel detection. Disabling the parent leaves existing mappings intact and does not turn off Ad Library Intelligence.

The default Meta country is present at startup. The full country list is populated on keyboard focus or disclosure. The initial tracking request uses the authorized website document and can run while its display module loads. Rescans and the settled evidence follow-up retain their existing request scopes.

Feature Management uses the same title, description and switch layout for all rows. Pixel detection inherits the enabled fallback from `FEATURE_DEFAULTS` and requires Find Brand Ads. Personalised destinations read `getSyncSettings()` in Settings and share the enabled fallbacks in `SYNC_DEFAULTS` with the creative settings path. Explicit false preferences survive upgrades. Creative enhancements and Speed and refresh use independent, content-sized cards in Ads Manager Settings.

---

## 3. Permissions and data

Manifest permissions:

`activeTab`, `scripting`, `storage`, `tabs`, `webRequest`, `contextMenus`, `clipboardWrite`,
`downloads`, `offscreen`.

Host permissions:

- `https://*.facebook.com/*`
- `https://graph.facebook.com/*`
- `https://*.fbcdn.net/*`
- `https://*.fbsbx.com/*`
- `https://*.cdninstagram.com/*`
- `https://*.instagram.com/*`
- `https://github.com/*`
- `https://*.github.com/*`
- `https://*.githubusercontent.com/*`

Find Brand Ads uses the existing `activeTab` and `scripting` grants for user-authorized website inspection. The manifest has no `<all_urls>` or side-panel permission. There is no extension backend. Tag IDs and evidence stay in popup and short-lived worker memory, with no storage writes, tracking traffic or consent changes. [Permissions and publishing review](docs/permissions.md)

Token handling:

- Graph token is read from Ads Manager’s own request URL via `webRequest`.
- Token lives in `chrome.storage.session`; it is never logged or exported.
- Budget reads use GET only and rebuild pagination URLs. Never follow
  token-bearing `paging.next`.

Downloader security:

- Only HTTPS media URLs on Meta CDN suffixes are accepted.
- Library IDs are digits; output paths cannot escape Downloads.
- `downloads`/`offscreen` are required by the vendored downloader.

Updater security:

- Hardcoded repository only.
- Release and asset URLs must match the repository.
- ZIP manifest name, key and version must match this extension and the release tag.
- Reject unsafe ZIP paths, case aliases and file/directory conflicts before opening a write stream.
- Remove only files confirmed in the previous verified inventory for the same
  folder and version, whose current bytes still match the recorded digest.
- Release notes are displayed as text, never HTML.

---

## 4. Testing and verification

Always run from the repository root:

```powershell
npm test
npm run check
npm run test:brand
npm run test:browser
```

`npm test` covers domain rules, API payloads, mutation concurrency,
Ads Library routing, popup ad-set loading, updater/ZIP parsing and the background
module graph. The browser suite uses real Chromium with a fresh temporary profile
and mocked Graph/download/update responses.

The browser suite covers popup races, the embedded sidebar, downloader and updater flows, account utilities, and research. Research fixtures cover automatic pagination, stale loading signals, partial results, cancellation, reply replay, recycled windows, dataset migration, and metadata preservation. The suite and targeted fixture commands are maintained in `tools/browser-test.mjs`.

Column capture requires all declared positions and consistent row identities. A busy or temporarily empty virtual viewport cannot confirm scroll progress. Account metric discovery waits for native scroll delivery and continues to label catalog results partial.

Website fixtures cover the six launchers, advertiser discovery, Google Ads classification and badge behavior. Use `--brand-discovery` for focused Chromium checks, `--google-ads-blockers` for public markup replay and a blocked-loader fixture, `--unslop-final` for rendered light/dark captures, and `--google-ads-benchmark` for matched published, preview and candidate popup benchmarks. Use `--shopify-native` for the Shopify popup and navigation regression and `--shopify-blockers` for the public Shopify markup replay and inert Snapchat loader check. Use `--updater` for focused network recovery, folder selection and interrupted-installation checks.

The blocker replay reads public homepage captures under `analysis/google-ads-verification/` using the names in `tools/pixel-storefront-replay.mjs`. The separate test profiles load the official unpacked uBO Lite under `analysis/pixel-release-verification/ubol`. The replay prevents storefront scripts and public subresources from running. Test reports must distinguish captured public evidence from synthetic loader and queue behavior.

### Visual audits and performance evidence

Use an exact installed baseline and candidate with matched inputs. The full surface audit used persistent Playwright Chromium to load the unpacked production extension. Capture both themes at 1280/1440/1920 CSS px and the real popup document at 380/440 CSS px. Native toolbar, Chrome menus and file chooser require headed Chromium. Wait for bundled fonts and UI readiness, capture a viewport and the document where useful, and capture internal scrollers separately. Verify PNG decoding, real interaction states, dimensions and a working relative-link offline gallery. Log coverage by surface group and explicitly list gaps. See [Verification and audit method](docs/verification.md).

Reconcile report populations, exact counts, denominator scopes, native focus and destination IDs against fixed UTC fixture datasets. Measure startup from a native toolbar action, and report readiness from navigation to real content and font readiness. Measure filter/search through the next paint. Alternate matched profiles, record cold and warm samples separately, and report medians and variability. Fixtures and shared-cloud timing support bounded comparisons. Use live read-only evidence before claiming hosted Meta behavior. Preserve startup optimizations that overlap the authorized tag request with loading its presenter and defer the extended country list until use.

#### Deep Research verification

| Evidence | Distinct IDs saved | Time to last ID | Final completion | Source-tab CPU |
| --- | ---: | ---: | ---: | ---: |
| Authenticated live working baseline (`342ded8`) | 867 | 142.17 s | 175.50 s | Unmeasured |
| Authenticated Phase 2A + 2B (`172bfe9` collector) | 858 | 252.52 s | 272.20 s | Unmeasured |
| Matched authenticated PK baseline (`342ded8`) | 824 | 97.680 s | 123.743 s | Unmeasured |
| Matched authenticated PK candidate (`f2935d9`) | 824 | 91.510 s | 116.685 s | Unmeasured |
| Authenticated ALL release run A (`342ded8`) | 859 | 114.793 s | 138.537 s | Unmeasured |
| Authenticated ALL release run B (`f2935d9`) | 859 | 118.012 s | 149.795 s | Unmeasured |
| Authenticated ALL release run C (`aec8a0d`) | 859 | 139.767 s | 174.783 s | Unmeasured |
| Matched Chromium baseline fixtures (`342ded8`) | 880 | 7.94 s | 23.02 s | 1,004 ms |
| Matched Chromium candidate fixtures (`172bfe9`) | 880 | 7.84 s | 19.90 s | 885 ms |

The Chromium means come from two matched trial pairs with identical IDs and ad copy. Source-tab CPU is Chromium `TaskDuration`. Phase 2A (`f5d8812`) and the production Phase 2B passed Node and Chromium regression checks. Phase 2C (`0e6d822`) is an opt-in development fixture. Run `node tools/browser-test.mjs --research-phase2-benchmark` or `node tools/browser-test.mjs --research-shadow` as appropriate. The passive observer must stay outside production until live evidence supports adoption. See [research diagnostics](docs/analytics.md#collection-diagnostics).

The earlier `ALL` exports shared 789 IDs and used different document heights and viewports. Phase 2 recovered from two heartbeat gaps in that comparison. The matched PK pair produced the same 824 IDs in the same 28 batches and ended with a source stall in both runs. Both persisted all IDs, used a 695 px viewport and made 280 moves, with zero communication errors. The candidate improved time to last ID by 6.170 s and completion by 7.058 s. It never used a larger step. Platform labels stayed unknown in both CSVs. The candidate added 48 launch dates and collapsed CTA case variants. The PK pair supports retaining Phase 2A and 2B without a rollback. See [controlled live benchmark](SESSION_HISTORY.md#2026-12-03--matched-authenticated-pk-benchmark).

Use `npm run test:browser -- --screenshots --compare-idle` to regenerate the research screenshots and compare synthetic idle resource use against the v1.8.2 base.

Automated fixtures must isolate Meta calls and file operations. Use disposable profiles, mock Graph writes and use temporary or origin-private folders for updater tests. Deep Research live checks use the existing authorized Chrome profile on public Ads Library searches. Account utility checks must follow the safeguards in [account utilities](docs/account-utilities.md).

---

## 5. Release process

Approved and tested changes may be integrated directly into `main` after explicit publication authorization. A separate branch is useful for experiments and optional for release preparation. A pull request is optional. Fetch and compare the actual remote main before publication. Preserve unrelated commits, stop on unexpected conflicts, and use only non-forced updates.

For a new release:

1. Bump `version` in:
   - `extension/manifest.json`
   - `package.json`
   - `package-lock.json` (root and `packages[""].version`)
2. If Ads Library content changes, bump `ADS_LIBRARY_BUILD` in
   `extension/src/background.js`.
3. Run `npm test`, `npm run check`, `npm run test:brand`, and `npm run test:browser`.
4. Commit the tested changes and build the ZIP from the committed extension contents (manifest at ZIP root):

   ```powershell
   git -c core.autocrlf=false -c core.eol=lf archive --format=zip --output=meta-adops-toolkit-X.Y.Z.zip HEAD:extension
   ```

5. Compare every ZIP file byte for byte with the release commit, generate the SHA-256 sidecar, compare manifest permissions with the previous release and test the extracted package and updater.
6. Verify the remote branch and tag are clear, then push the tested commit to `main` and create its version tag without force-pushing.
7. Publish the GitHub release with the ZIP and checksum:

   ```powershell
   gh release create vX.Y.Z --verify-tag --title "Meta AdOps Toolkit vX.Y.Z" --notes-file <notes> --latest <zip> <checksum>
   ```

8. Download both assets, verify the public checksum and exact tagged tree, install the extracted package in Chromium, and validate the real release with the previous Toolkit updater. Verify same-folder settings, presets and IndexedDB research survival in a disposable profile. Record the release commit, links and checksum in a docs-only follow-up. Keep the tagged production tree intact.

Every stable release requires an immutable version tag, the runtime-only production ZIP, a SHA-256 sidecar and release notes. Stage assets before marking a release latest. The updater needs the ZIP, the exact version-bound name and GitHub’s digest. If a supported older updater has an unresolved verification issue, document it before declaring release verification complete.

### Rollback

Preserve published tags and assets and never rewrite `main`. Prefer a Git revert that keeps unrelated commits. If a rollback needs the previous stable implementation, restore the intended files under a higher release version so the version-gated updater can offer it. Check manifest identity, current settings and IndexedDB schema compatibility, presets, backups, and update recovery before tagging or publishing the rollback. Repeat byte, checksum and updater verification. Treat a failed or uncertain Meta write as an independent operational incident and preserve its safeguards during rollback.

---

## 6. Permanent working rules

- Keep the extension loadable from `extension/` via **Load unpacked**.
- Preserve existing Ads Manager workflows when adding Ads Library features.
- Keep new browser/test dependencies development-only; never put `node_modules` in
  the extension.
- Do not use `var`, `==`/`!=`, `eval`, `document.write`, or unsanitized `innerHTML`
  for new code.
- Prefer textContent for release notes, ad names and error text.
- Ads Library downloader controls must never route through brand-link handling.
- A partial download must not be presented as a total failure; preserve saved files
  and show the specific error in the tooltip.
- Do not silently download/update from an arbitrary host. Only the configured
  repository and Meta CDN hosts.
- Do not promise automatic updates for unpacked extensions; the folder picker is
  required.
- Keep ZIP parsing tolerant of both `/` and `\` entry separators.
- Keep `docs/` and README claims aligned with actual permissions and behavior.
- Preserve document-scoped website inspection. Never execute tracking commands, follow blocked tracker URLs, change consent, or scan arbitrary page objects for tag strings.
- Keep mutations single-submission and treat lost confirmations as unknown. Never turn an uncertain write into an automatic fallback, cleanup or recovery mutation.
- When changing shared Ads Manager or Ad Library code, run the full Node and browser suites.

---

## 7. Known limits and follow-ups

- **Deep Research milestone complete.** Published in `v2.3.2` after Node, manifest, 23 Chromium, and controlled DOM benchmark checks passed. The downloaded ZIP matched all 79 committed extension files byte for byte. The owner accepted the existing authenticated coverage and waived further live performance verification. The `ALL` runs saved the same 859 IDs in the same 29 batches with zero duplicates, losses or communication failures. Phase 2 completed faster in the `PK` pair. Phase 3A completed more slowly in `ALL` despite a 90.5% reduction in measured card-boundary lookup time from Phase 2. The post-boundary delay remains unattributed. The adaptive idle budget explained most of the longer final wait and retains its 12–30 s range and delayed-batch protection. Preserve `342ded8`, `f2935d9`, `41316f3` and `aec8a0d` as rollback and evidence checkpoints. Phase 2C remains experimental and outside production. See [release verification](SESSION_HISTORY.md#2026-12-04--published-meta-adops-toolkit-v232).
- **Deep Research metadata.** The reader compares link identities after removing only `fbclid`, retaining other query parameters and fragments. Identical raw URLs keep their existing selection behavior. When click IDs differ, the reader retains a common destination and only the headline and CTA supported across matching links. Keep ambiguous values and unavailable platform labels blank.
- **Chrome session access:** Use the explicit checkout path for commands. A remote chat failed before tab enumeration after the checkout move. Desktop Chrome can list the authenticated source and saved dashboard tabs, but its URL policy can block access to `chrome-extension:` pages. Use the dashboard directly to export CSVs and diagnostics when that policy applies.

- **Account metric discovery:** Meta’s visible picker can expose labels without stable identifiers. These entries require review before they can be applied.
- **Live Paused filter:** verify against a large account with real pagination; the
  automated test uses mocked responses.
- Stitched carousels: offscreen loading is tested, and a live multi-image carousel
  stitched successfully, but live mixed video/image carousels still need checks.
- **Downloader history:** the original React side panel/history is not integrated;
  settings live in options and state is on the card.
- **Updater native picker:** Chromium regression and performance data use an
  isolated OPFS directory and a picker fixture. Desktop picker interaction and
  timings for a user-selected Windows folder remain unmeasured.
- **Updater signing:** GitHub release checksum verification is enabled. Independent signing is unavailable.
- **Stale files:** the first update from a legacy or manually copied folder has
  no verified inventory. Unknown files and locally changed obsolete paths are
  preserved. Automatic cleanup starts with a matching managed inventory.
- **Chrome worker restarts:** download jobs recover through `adlib.jobs.v1`; if a
  red error persists after a file saved, inspect the job’s download/stitch records.
- **Ads Library markup changes:** vendor `content.js` card detection and page parser
  are the first places to update if Meta changes the DOM.
- **Remediation scope:** Keep serial carousel execution intentional. Backup parsing remains synchronous pending representative evidence of unacceptable responsiveness. P2-01 publisher facets and P2-03 exact destination-query fidelity remain deferred pending native examples.
- **Website tag visibility:** Cross-origin sandbox frames, blockers, consent and private tag containers can hide observable installation evidence. Missing evidence cannot establish that tracking is absent. Standard `dataLayer` commands can recover resolved variables when available. The static scan handles recognized literals and simple constants and cannot resolve arbitrary code, custom queues or server-side configurations.

---

## 8. Key file map

```text
extension/
  manifest.json
  src/
    background.js                 helper service worker + vendor import
    config.js                     sync/session defaults
    sidebar.js                    in-page sidebar
    brand/                         website identity, platform adapters, discovery, mappings and tag inspection
    core/features.js               feature defaults and gates
    content/
      ads-library-main.js         page-data capture
      ads-library.js              brand routing + control guard
      research-snapshot.js        rendered-card reader and native pagination
    analytics/                    IndexedDB, collector transport, normalization and reports
    features/
      enhancements.js             enhancement list
      carousel.js                 carousel conversion
      duplicate.js                PAUSED duplication
    lib/
      api.js                      Graph client
      adsLibrary.js               brand URL helpers
      updates.js                  version/release validation
      update-download.js          network retries and verified package loading
      install-update.js           file plan, verification and rollback
      update-state.js             cross-tab lock and persistent recovery
      zip.js                      ZIP reader
  ui/
    popup.html / popup.js / popup.css
    options.html / options.js / options.css
    find-brand.js / tracking-details.js / brand-settings.js
    design-system.css             shared visual tokens and controls
    update.js                     GitHub updater UI
    analytics.js / analytics.html  research dashboard and diagnostics export
  vendor/adlibrary/               vendored downloader (MIT)
tools/
  browser-test.mjs                real Chromium suite
  pixel-test.mjs                  browser tag evidence and privacy fixtures
  pixel-browser-test.mjs          rendered popup, Copy ID and tab badge
  pixel-storefront-replay.mjs     passive public markup with uBO Lite profiles
  popup-test.mjs                  jsdom popup tests
  update-test.mjs                 version/ZIP tests
  check.mjs                       manifest/syntax/vendor checks
  fixtures/                       synthetic UI contracts
docs/
  screenshots/
```
