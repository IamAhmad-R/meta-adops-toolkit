# MASTER.md — Meta AdOps Toolkit

- **Project** Meta AdOps Toolkit
- **Repository** `IamAhmad-R/meta-adops-toolkit`
- **Local Windows checkout** `D:\opencode\meta-ads-ops-toolkit`
- **Current source version** `v2.8.1` local hotfix candidate. The Ads Library content build marker is `2.8.1`.
- **Latest published version and tag** [v2.8.0](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.0), published 2026-12-07 at 20:18:13 UTC (December 8 at 01:18:13 PKT).
- **Tagged release commit** `f2ba932c5b3ac493a406566a4db230c8eb21eb33`.
- **Production assets** [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.0/meta-adops-toolkit-2.8.0.zip) · [SHA-256 sidecar](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.0/meta-adops-toolkit-2.8.0.zip.sha256).
- **Published ZIP SHA-256** `d7b5730a7f3a0935cae1bccf606ec853ac4dcf048035e6f51f7b2b9d52b47630`.
- **Public verification** The 367,861-byte ZIP matches the approved candidate and all 107 tagged runtime files. The published v2.7.1 extension offered v2.8.0 using direct GitHub requests from Chromium. The installer verified every file in a controlled folder, and a same-folder upgrade in the original disposable profile retained theme, downloader and sync preferences, the saved column preset and IndexedDB research. The native desktop picker and live Meta interactions remain outside this check. See [release notes](docs/release-v2.8.0.md) and [public verification](docs/verification.md#v280-publication-verification).
- **Visual system** v2.8 uses the approved obsidian, lime and pastel system. V5.4 names the historical v2.7.0 iteration. See [DESIGN.md](DESIGN.md).
- **Last updated** 2026-12-08 (PKT)

This is the authoritative permanent project knowledge plus chronological development history (MASTER + SESSION). Start with [AGENTS.md](AGENTS.md) for operating instructions and the rolling current checkpoint (AGENTS + MEMORY). Current contracts take precedence over old historical entries; guides are supporting references.

---


## Section index

- [Approved design and research contracts](#approved-design-and-research-contracts)
- [Consolidated detailed v2.8 contracts](#consolidated-detailed-v28-contracts-canonical-project-knowledge)
- [1. Current product state](#1-current-product-state)
- [2. Runtime architecture](#2-runtime-architecture)
- [3. Permissions and data](#3-permissions-and-data)
- [4. Testing and verification](#4-testing-and-verification)
- [5. Release process](#5-release-process)
- [6. Permanent working rules](#6-permanent-working-rules)
- [7. Known limits and follow-ups](#7-known-limits-and-follow-ups)
- [8. Key file map](#8-key-file-map)
- [Chronological development history](#chronological-development-history) — newest first; search for dated milestones.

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
- Prefer chart forms that answer a supported question. Omit fake survival, spend or conversion views, decorative sparklines, smoothed count curves and unsupported performance scores. Bump charts, brush selection, the advertiser-week matrix and the optional Overview status strip were deferred for lack of a clear need or longitudinal evidence. Budgets are configured amounts, with separate daily and lifetime denominators and lavender ABO/mint CBO. See [Chart formulas and drill-down contracts](docs/CHART-ANALYTICS.md).

### Landing Page Intelligence

- `normalize.js` accepts valid HTTP(S) links up to 4,096 characters and rejects embedded credentials. It strips recognized tracking and credential query keys while preserving meaningful parameters, case-sensitive paths and fragments. `destinations.js` groups normalized full URL, exact parsed hostname or conservative case-sensitive URL-pattern type. Subdomains stay separate. Homepage-only captures and unavailable destinations are disclosed. A type is an inference from a route and carries no evidence of a visit, page content, traffic or conversion.
- `landing-pages.js` renders metadata first and paginates 20 or 50 ranked groups. A hostname can reveal captured URLs in batches of 12. Shared filters define the summary and denominator. Destination-local filters narrow chart, table and CSV without rebasing the summary. Rank or sort by supported counts, name and dates. Share and associated count sort equivalently because the denominator is fixed. Missing destination is a separate unranked group and remains filterable, exportable and selectable.
- The collapsible five-destination chart measures frequency in the matching collection. Details preserves the full normalized URL and only opens it on explicit action with `noopener noreferrer`. Copy and Open stay in Details to keep the ranking table compact. The age breakdown reuses seven UTC bands, with its own reported-active selector and an unavailable-date count. **Show ads** passes exact observation IDs to the shared Gallery path. CSV uses the shared formula-cell guard and exports all locally filtered groups independent of paging. See [Landing Page Intelligence](docs/LANDING-PAGE-INTELLIGENCE.md).


## Consolidated detailed v2.8 contracts (canonical project knowledge)

The following specific implementation rules are incorporated from the existing specialist guides so a fresh agent can work from the master and history alone. Relative links in the original guides remain available as supporting references. Current v2.8 rules supersede historical design iterations.

### Exact design tokens, geometry and behavior

| Role | Light | Dark |
| --- | --- | --- |
| Canvas | #FAFAF8 | #151515 |
| Surface | #FFFFFF | #232323 |
| Raised | #F3F3EE | #2D2D2D |
| Text | #191919 | #F5F5F3 |
| Muted text | #50534A | #D0D0C4 |
| Field edge | #787A70 | #94948A |
| Text accent | #374816 | #CFEB52 |
| Focus | #556B18 | #CFEB52 |
| Primary action with #191919 text | #CFEB52 | #CFEB52 |
| Confirmed/success | #14623D | #83D9A2 |
| Warning/partial | #80520B | #F4C370 |
| Error/destructive | #AB2E32 | #FF9595 |

The light canvas uses faint warm-neutral and lavender ambient gradients. The dark canvas uses a neutral charcoal gradient. White or charcoal surfaces carry routine operational content. Colored summary cards identify session collection, matching reported-active ads, and verified advertisers among matching records. The selected navigation uses a visible accent and retains its text and selected state. Controls keep residual borders and visible keyboard focus. Dark theme preserves text contrast on the shared lime actions with the same dark foreground as light theme.

Format colors retain their category across themes and stay fixed within a theme and sort order. Image uses **#B08D30** in light and **#C5A13B** in dark. Video is lavender **#9175C4**, Carousel is mint **#4F9C82**, Mixed is blue **#528CB8**, and Other or unknown is gray **#777B75**. Donut arcs, legends, Trends format stacks, comparative bars, badges and the media filter share this mapping. Accessible names and labels preserve values and categories. Launch bars use lavender **#7754AB** in light and **#B69AE8** in dark. Green detection and completion, amber warnings and red errors retain their feature meanings.

The popup and injected sidebar reuse shared tokens. The Column Preset toolbar/Reporting Desk and the vendored download controls use equivalent tokens in their isolated shadow roots. The vendored host control still follows the browser color scheme. Gallery media and operational thumbnails preserve the image aspect ratio with containment. Top Ads remains a dense table with separately scrollable results.

The shared stylesheet retains 8 px controls, 18 px panels and dialogs, tabs with trailing labels, and the existing responsive breakpoints. Overview summary cards are distinct only where the metric scope warrants it. Screenshot evidence is fixture-based.

### Approved design decisions

Use the Purse-inspired care for alignment, hierarchy, contrast and surface finish. The reference image guided composition and palette. Its example winning-ad KPIs and survival labels were rejected because the available records do not measure effectiveness or uninterrupted delivery. Keep the collection ring and meaningful existing components. Avoid decorative watchlists, stock-image visual filler, glowing gradients and repeated generic cards. Favor one main action, concise labels, restrained category accents and useful disclosure. Keep the popup compact and use selected underlines, keyboard focus and icon/text pairs to distinguish states. The purple/orange and older Harbor palettes below describe historical builds.

### Final visual polish

- The Creative Formats donut uses a 13-unit SVG stroke and exact normalized arc lengths. The larger center and aligned legend give the total, count and share a stable reading order. A focused or hovered segment uses a 16-unit stroke without changing arc length.
- Overview and Trends share seven longevity colors. Fresh is gray (**#777E6F** / **#8C9684**), Emerging lavender (**#9E82CE** / **#BB9AF0**), Early violet (**#8767BC** / **#A17BD8**), and Sustained deeper violet (**#6D509A** / **#926EC6**). Established uses the theme’s format gold, Long-term uses format mint, and Evergreen uses **#748722** in light and primary lime in dark. The colors identify elapsed-day bands.
- Advertiser rankings keep one mint series with **#2D8767** in light and **#60BEA0** in dark. The ranking scale remains unchanged.
- The selected popup tab uses the shared focus color for its underline, with the existing accent tint. Secondary button outlines can use **#87897D** in light theme and **#818379** in dark theme on scoped controls. Fields and focus indicators keep their stronger tokens.
- Gallery media uses contained rendering with a shared media frame, a three-line copy excerpt and a consistent action footer. Full copy, launch metadata and destination stay in Creative details. Top Ads keeps the quick age controls and age fields side by side when there is room.
- Budget summaries identify Daily and Lifetime, with the Total in its own row, then spent and left. Lavender represents ABO and mint represents CBO in both period-specific share bars. Budgets are configured amounts; spend comes from Insights.

### Chart intelligence

- Overview keeps the radial sampler and thick format ring. Longevity adds a compact segmented control for overlapping thresholds. Launch bars use the lavender series and expose focus and hover details.
- The Trends timeline uses an evenly spaced UTC grid, compact daily or weekly and bar or area controls, and one stable readout. Total bars and the zero-based linear area are lavender. The stacked view and age cohort bars use the five fixed creative format colors.
- Heatmaps use five steps from neutral zero to high mint. Light uses **#F0F0EB**, **#D0E8DC**, **#A2D5C0**, **#71B99A**, and **#286E54**. Dark uses **#30312E**, **#243F34**, **#325A49**, **#58A383**, and **#80CFAD**, with dark text on the two brightest steps. Marks preserve exact counts and shares. Solid neutral dates indicate zero, a dot indicates positive counts, and dashed positions fall outside the calendar window. Dashes identify percentages without a dated denominator.
- Trends places the launch timeline across the report, then pairs longevity and format mix. Its 30-day calendar shares a row with advertiser activity, the 90-day window receives more room, and the 180-day calendar uses the full row. Verified advertiser bars are 11 CSS pixels high and scale to all matching ads. Comparative format segments gain visible percentage labels as room allows.
- Landing Page Intelligence uses four small coverage tiles in graphite, lavender, lime and butter yellow. The ranking table uses compact text, wrapped hostnames, and truncated paths with access to the full normalized URL. Destination details use the same age colors as Overview and Trends, with media available through Creative Gallery.
- The reports use native HTML, CSS and SVG with no chart animation. Tables and calendars can scroll inside their cards when constrained. The local font and existing layout architecture stay in place.


### Complete chart formulas, scope and actions

| Visualization | Formula and scope | Color, unavailable data and interaction | Research use |
| --- | --- | --- | --- |
| Collection coverage | Unique collected records divided by the requested scan limit. The displayed fraction uses the session, including partial or interrupted collections. | Lime progress uses the requested limit. Coverage is unavailable without a usable limit. The Meta-reported search total is separate. | Check how much of the requested sample was collected. |
| Active and verified summary | Count matching rows explicitly reported active. Count distinct valid Page IDs in matching rows. The 90+ active figure is the intersection of active status and valid age of at least 90 days. | Separate summary surfaces. Unknown status is excluded from active. Rows without Page IDs are disclosed as unresolved. | Check status and verified identity coverage after filtering. |
| Overview launch activity | Count valid launch dates in four consecutive five-day UTC buckets ending on the latest valid matching launch. Hover share equals bucket count divided by all matching ads. | All periods use the same lavender. In-window, outside-window and unavailable counts partition the matching sample. Focus or hover reads the period. Select it to open its ads. | Inspect launch clusters without leaving Overview first. |
| Creative format donut | Count each matching ad once in Image, Video, Carousel, Mixed or Other or unknown. Divide by all matching ads, including unclassified formats. Arc length is the exact fraction and text is rounded. | Fixed category hues keyed by format. Native legend buttons and keyboard-enabled arcs open Gallery filtered by format. The ring is absent if there are no matches. | Measure the creative mix and inspect its creatives. |
| Overview longevity | Count matching records in Fresh 0–6, Emerging 7–13, Early 14–20, Sustained 21–29, Established 30–59, Long-term 60–89 and Evergreen 90+ inclusive. Threshold mode counts valid ages ≥7, ≥14, ≥21, ≥30, ≥60 and ≥90. Divide both by all matching ads including unavailable ages. | Fixed duration colors. A cumulative bar uses the color associated with its minimum age band. Unavailable ages are disclosed separately. Thresholds overlap. Selecting a nonzero band or threshold intersects current age bounds and opens Top Ads. | Compare age bands or inspect the creatives past a chosen minimum age. |
| Advertiser rankings | Group by verified Page ID and sort by matching row count. Overview displays the top three and scales bars to the largest verified group. Trends shows up to eight and divides by all matching ads. | Overview uses mint. Trends uses mint bars scaled against all matching ads. Name-only groups do not contribute to verified chart values. Overview links to advertiser-filtered Gallery or the full Advertisers view, including separately identified name-only groups. | Find major verified contributors to the observed sample. |
| Overview additional signals | Each platform or CTA count is over all matching ads. A single ad can contribute to several platforms. Copy, headline and landing-page groups count associated ads divided by matching ads. Ad copies and headlines can each belong to more than one group. | Neutral bars. Platform and CTA values can be Unknown. Empty text or unavailable destination is omitted from its group. Repeated-message and landing-page observations can open associated ads. | Find frequently observed messaging, platforms and destinations. |
| Trends launch timeline | Ten daily periods ending at the latest valid matching launch or ten weekly UTC periods, Monday through Sunday, with the latest launch in the terminal week. Include zero periods. Total mode gives counts and share of all matching ads. By format divides a bar into exact per-format counts and each segment tooltip uses its period total. | Lavender totals and fixed format colors for stacks. Area is total-only and connects observed counts with straight lines above zero. In-window, outside and unavailable partition the matching sample. Focus or hover shows exact dates and counts. Date labels select the whole period in stacked mode. | Compare cadence across time and discover which formats drove reported launches. |
| Trends longevity | Uses the same seven exclusive bands and six cumulative thresholds as Overview, over the same matching-record denominator. | Reuses the same colors, unavailable-age disclosure and intersecting Top Ads drill-down. | Read and compare ages consistently across research tabs. |
| Format × launch age | Count valid matching dates jointly by five format categories and seven Overview age bands. Percent mode divides each cell by the number of dated matching ads in that format. | Mint intensity encodes count from zero to the highest cell in Counts mode, and share from 0 to 100% in Percent mode. A zero is a known count of zero. A dash means the format has no dated denominator. The Unavailable column reports missing ages separately. Each cell opens its exact Gallery intersection. | Check whether observed creative formats differ across launch ages. |
| Comparative format mix | Split matching dated ads into 0–6 and 7+ day cohorts. Each segment is the format count divided by that cohort’s dated total. Shares within a cohort sum to 100% before display rounding. | Shared fixed format key, exact counts and percentages in the expandable table. Unavailable dates are disclosed below the bars. Empty cohorts show a message. Select a segment to open its exact Gallery results. | Compare format choices in recent and older collected creatives. |
| Launch calendar | One cell per UTC date in the last 30, 90 or 180 days ending at the latest valid matching launch. Count matches on that date. Week columns run Monday to Sunday. | Shared mint scale from zero to the largest date count in the selected window. A neutral cell marks zero, a dot marks any positive count, and a dashed outline marks positions outside the window. Dates without matching observations are selectable. Missing and outside counts are disclosed. | Identify clusters by date or weekday, then inspect their actual records. |
| Saved research comparison | Apply the current filters and clock to both compatible searches. Shared IDs are the intersection. Newly observed and not observed again are directional set differences. Known status changes require the same ID and two non-null statuses that differ. | Independent numbers, because status changes are a subset of shared IDs. Shows session dates, contexts, sample completeness, limits and matching counts. Expand each defined difference for the IDs. | Understand collected-sample overlap and changes to reported status. |
| Active Budget Calculator | Configured daily and lifetime budgets each sum their classified ABO and CBO amounts. The share is ABO minor-unit amount divided by its own period total, rounded to 0.01 percentage points. CBO is the complement. | Lavender ABO and mint CBO. A zero total has no share. The account currency, partial-result warnings, campaign filter and reporting scope remain available. Campaign search filters the breakdown, while summary amounts describe the calculation scope. | Distinguish budget ownership by period. |

The active chart controls expose their pressed state. New chart marks expose their exact values to assistive technology through native button names. Arrow keys move between marks, Home and End jump to the ends, and Enter or Space activates the focused mark. Heatmap and calendar coordinates remain available via row and weekday labels. Readouts support hover and focus, and charts render without motion.

## Reconciliation invariants

A stated count is the contract for its drill-down within the same population. For every Timeline window, matching ads partition into in-window, outside and unavailable. Date coverage spans zero-count UTC periods, including week boundaries. At each age cutoff a cumulative count may stay equal or decrease, and the exclusive age rows plus unavailable equal the matching total. Heatmap counts aggregate back to the dated cell population. Percentage mode is within a dated format row, with unavailable separate and zero denominators shown as a dash. An empty comparative cohort has no ratio. Selected zero-count calendar dates yield an empty Gallery selection, not a fallback to all ads. Age filters and observed-versus-launched filters continue to apply when an exact ID selection is present.

The older library build used session-wide active and advertiser cards beside filtered charts, an always-orange final launch bucket, and sort-dependent format colors. Those behaviors belong to the historical audit and are not the current contracts. See [verification and screenshot methodology](docs/verification.md).


### Complete destination classification, ranking and verification

URL validation accepts HTTP(S) up to 4,096 characters, rejects embedded credentials and removes `utm_*`, `fbclid`, `gclid`, `msclkid`, `access_token`, `authorization`, `api_key` and `client_secret` case-insensitively. Preserve meaningful query values, path case and fragments. The normalized capture is not necessarily the original link.

| Type | URL evidence |
| --- | --- |
| Product page | A case-sensitive `/products/<item>` or `/collections/<group>/products/<item>` route. |
| Collection or category | A case-sensitive `/collections/<group>`, `/category/<group>`, or `/categories/<group>` route. |
| Dedicated landing page | A case-sensitive `/lp/<page>`, `/landing/<page>`, or `/landing-pages/<page>` route. |
| Homepage | A website root with no remaining query or fragment. A root with meaningful parameters stays unclassified. |
| Article or advertorial | A case-sensitive `/articles/<item>`, `/blogs/<blog>/<item>`, or `/advertorial/<page>` route. |
| Marketplace | A supported listing route on Etsy, eBay or Amazon’s .com host, with or without the www prefix. |
| Other or unknown | A valid destination without one of these narrow path signals. |
| Missing destination | Missing or rejected destination values. |

These types are inferred from URL patterns. The extension does not visit or inspect destinations to classify them. Localized or platform-specific paths can remain unknown. A recognized path does not verify the advertised page content. The workspace uses the availability metrics for coverage instead of a type distribution chart because URL pattern coverage varies by site. The type grouping remains available for inspection.

## Metrics and rankings

- **Unique destination URLs** counts distinct valid normalized captured URLs. **Unique hostnames** counts distinct parsed hostnames. The summary labels homepage-only captures separately.
- **Ads with or without destinations** partition the report’s matching ads. Both shares divide by all matching ads.
- **Associated ads** counts every matching observation within a destination group. **Reported active** requires explicit active status. **Verified advertisers** counts distinct captured Page IDs. Ads from the same advertiser are still separate observations.
- **Active 30+** and **Active 90+** require reported-active status, a valid non-future launch date and an inclusive minimum elapsed UTC age. The oldest and newest dates exclude unavailable and future launch dates.
- **Share** divides the group count by all ads matching the shared research filters. The denominator stays fixed when a destination filter narrows the visible groups. Because the denominator is shared, sorting by share gives the same order as sorting by associated ads.
- **Most promoted destinations** defaults to Treemap and Top 50. Treemap and Ranking use the same count-sorted normalized URL groups after local filters, regardless of the table grouping or sort. Top 10, Top 25, Top 50, Top 100 and All reveal up to 1,000 independent URLs. Shown groups, associated ads and unavailable-destination counts explain coverage. Shares and ranking bars use all ads matching shared filters as their denominator. The chart measures frequency among collected ads.
- Tile area is proportional to associated ad count over the visible tiles, while the percentage label retains the full matching-ad denominator. The deterministic layout adds weighted rectangles in rows along the remaining rectangle’s short side while the worst aspect ratio improves. It recomputes on size changes and keeps the tile elements while resizing and zooming. Thin inset borders separate tiles.
- Display names come from decoded URL slugs and supplement search by hostname, path and full URL. Path case, meaningful queries and fragments remain in each normalized group key and external link. Tile activation opens exact associated Library IDs in Gallery. The separate HTTP/HTTPS link opens the destination explicitly. A floating tooltip appears on hover or focus. **Destination details** opens a searchable popover with full metrics, Open destination, Copy URL and Show ads. Use the toolbar on touch or press I on a focused tile. The searchable picker includes tiny destinations and URLs outside the selected Top N. Expanded mode moves the same visualization into a dialog. Escape restores it and keyboard controls include arrows, Home/End, pan and zoom.
- Competitive group pagination supports 20 or 50 groups. Missing destination is shown separately without a rank and keeps its counts, filters, CSV entry and Show ads action. A hostname can show its exact URLs in batches of 12. The CSV exports all groups in the current sort and filter scope, with the shared formula-cell guard.
- A group’s detail panel reuses the seven UTC launch-age bands and shows unavailable dates separately. The status selector applies only to that breakdown. Percentages divide by all ads in the shown breakdown, including unavailable dates.
- **Show ads** opens Creative Gallery with the exact group’s saved Library IDs and preserves shared filters. Gallery supplies the thumbnail, advertiser, headline, full copy, format, status, age, Library ID, preview and original-ad actions. The selected group is shown on arrival, with **Clear associated ads** available. A session change, reload, or regular report navigation clears the temporary selection.

Open and copy actions use the full normalized URL. The external action opens only on click with `noopener noreferrer`. There are no new browser permissions. The ranking table and summary render metadata only. Media is deferred until the user opens Gallery.

### Destination treemap engineering

- `extension/src/analytics/treemap.js` owns rectangle geometry. `extension/ui/destination-treemap.js` owns the DOM, keyboard, details and viewport controls. `extension/ui/landing-pages.js` supplies filtered groups and the existing exact Gallery navigation callback. The visualization reads metadata only. It initiates no destination requests, creates no media tiles, and adds no dependencies, permissions or storage keys.
- D3 Hierarchy illustrates aspect-ratio scoring along short strips. Nivo's HTML renderer uses label size thresholds and focused details. ECharts illustrates bounded viewport roaming. Recharts demonstrates tooltip placement outside dense plots, and Visx exposes D3 layout primitives. This extension implements the published Bruls, Huizing and van Wijk squarify method locally as a flat one-URL map. It uses native DOM controls, one scoped ResizeObserver and delegated events. Equal-card grids would misstate count proportions. An aggregated “Other” tile would hide exact destinations. Framework and canvas renderers would add dependencies or require a separate keyboard and accessible-name layer. [D3 Hierarchy](https://github.com/d3/d3-hierarchy) · [Nivo](https://github.com/plouc/nivo) · [ECharts](https://github.com/apache/echarts) · [Recharts](https://github.com/recharts/recharts) · [Visx](https://github.com/airbnb/visx)
- `destination-shades.js` calculates a shared fraction `(count − min) / (max − min)` over every filtered valid URL before Top N. Equal counts get the same fraction across color families. A uniform dataset uses the midpoint and discloses the one count. Each channel interpolates deterministically between its light and dark endpoint. The renderer chooses pure black or white from sRGB relative luminance for each actual fill. Tooltips and labels give exact values alongside color. The separate category legend counts only visible URLs. The shade key uses the full filtered range. Desktop charts occupy the full width at 420 CSS pixels and the details popover leaves chart geometry unchanged. Large tiles place names and type above the percentage and count.
- The local palette keeps the approved product green, collection purple, homepage lime, landing-page gold, article blue, marketplace copper and unknown gray. The theme switch leaves chart hues in the same families. [Annotated two-category reference with equal areas at 3, 12 and 24 ads](docs/screenshots/destination-treemap-shade-reference.png)
- `npm test` checks deterministic geometry and exact area, bounds and overlap across 1–1,000 destinations. `node tools/browser-test.mjs --destination-treemap` checks the production screen with 1,000 URL groups, exact drill-down, safe external opening, filtering, keyboard, expanded view, zoom and responsive contrast. Landing Pages parity also verifies table groups, clipboard, CSV and missing rows.

## Regression cases

Exercise known tracking-parameter coalescing, different meaningful queries, path case, variants and fragments, embedded-credential rejection, subdomain and homepage distinction, unknown type and missing destination only. Verify both sort and rank continuity across pages and all grouping modes. Compare missing counts before and after excluding them from positions. Verify detail status scope, URL opening and clipboard payload, the CSV guard, exact Library IDs, and clearing selection after a session change. At narrow widths keep Open and Copy in Details so the ranking can retain its count and action columns. See [verification fixtures](docs/verification.md).


### Chart reference selection and licensing

#### References inspected

| Reference / live gallery | Specific source examined | Selected pattern and compatibility |
| --- | --- | --- |
| [Bklit UI](https://github.com/bklit/bklit-ui) · [gallery](https://bklit.com/) | [Ring demo](https://github.com/bklit/bklit-ui/blob/main/apps/web/components/docs/ring-chart-demo.tsx), [tooltip demo](https://github.com/bklit/bklit-ui/blob/main/apps/web/components/docs/area-tooltip-demo.tsx), [heatmap cells](https://github.com/bklit/bklit-ui/blob/main/packages/native/src/charts/heatmap-cells.tsx) | Keep center labels and stable tooltips. The native app heatmap layout is inspiration only. |
| [Evil Charts](https://github.com/legions-developer/evilcharts) · [gallery](https://evilcharts.com/) | [Stackable area renderer](https://github.com/legions-developer/evilcharts/blob/main/src/registry/charts/recharts-area-chart.tsx), [brush example](https://github.com/legions-developer/evilcharts/blob/main/src/registry/examples/echarts/ex-brush-echarts-area-chart.tsx), [clickable heatmap](https://github.com/legions-developer/evilcharts/blob/main/src/registry/examples/echarts/ex-clickable-echarts-heatmap-chart.tsx) | Clear chart mode switches and mark selection. Use truthful linear areas and native focus. |
| [Tremor](https://github.com/tremorlabs/tremor) · [Category Bar](https://www.tremor.so/docs/visualizations/category-bar) | [CategoryBar](https://github.com/tremorlabs/tremor/blob/main/src/components/CategoryBar/CategoryBar.tsx), [BarList](https://github.com/tremorlabs/tremor/blob/main/src/components/BarList/BarList.tsx) | Full-width proportional category strips and aligned ranking values with a common maximum. |
| [Nivo](https://github.com/plouc/nivo) · [Calendar gallery](https://nivo.rocks/calendar/) | [Calendar computation](https://github.com/plouc/nivo/blob/master/packages/calendar/src/compute/calendar.ts), [CalendarDay](https://github.com/plouc/nivo/blob/master/packages/calendar/src/CalendarDay.tsx), [HeatMap](https://github.com/plouc/nivo/blob/master/packages/heatmap/src/HeatMap.tsx), [stacked bar computation](https://github.com/plouc/nivo/blob/master/packages/bar/src/compute/stacked.ts) | Real weekday alignment, distinguish empty from absent, shared scale for comparable cells. |
| [Apache ECharts](https://github.com/apache/echarts) · [examples](https://echarts.apache.org/examples/en/index.html) | [Calendar](https://github.com/apache/echarts/blob/master/src/coord/calendar/Calendar.ts), [HeatmapView](https://github.com/apache/echarts/blob/master/src/chart/heatmap/HeatmapView.ts), [BarView](https://github.com/apache/echarts/blob/master/src/chart/bar/BarView.ts), [TooltipView](https://github.com/apache/echarts/blob/master/src/component/tooltip/TooltipView.ts), [brush selector](https://github.com/apache/echarts/blob/master/src/component/brush/selector.ts) | Reuse one dataset-derived scale and fixed time cells. Date-range controls are sufficient for the short timelines and 180-day calendar. |
| [shadcn/ui](https://github.com/shadcn-ui/ui) · [Chart gallery](https://ui.shadcn.com/docs/components/chart) | [Chart configuration and tooltip](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/chart.tsx) | Centralized color mapping and label/value pairs. |
| [Recharts](https://github.com/recharts/recharts) · [examples](https://recharts.github.io/en-US/examples/) | [ResponsiveContainer](https://github.com/recharts/recharts/blob/main/src/component/ResponsiveContainer.tsx), [Tooltip](https://github.com/recharts/recharts/blob/main/src/component/Tooltip.tsx), [AccessibilityLayer examples](https://github.com/recharts/recharts/blob/main/storybook/stories/Examples/ComposedChart/AccessibilityLayer.stories.tsx) | Keyboard navigation and responsive plot surfaces. Native buttons, grid and SVG already meet this extension's needs. |
| [visx](https://github.com/airbnb/visx) · [gallery](https://airbnb.io/visx/gallery) | [HeatmapRect](https://github.com/airbnb/visx/blob/master/packages/visx-heatmap/src/heatmaps/HeatmapRect.tsx), [Group](https://github.com/airbnb/visx/blob/master/packages/visx-group/src/Group.tsx), [Brush](https://github.com/airbnb/visx/blob/master/packages/visx-brush/src/Brush.tsx) | Keep SVG geometry separate from selection and exact denominators. |

Sources were reviewed as design references. No third-party code or assets from these repositories are bundled. Repository-level licenses are MIT for Bklit, Evil Charts, Nivo, shadcn/ui, Recharts and visx, and Apache-2.0 for Tremor and ECharts. Any future reuse would require checking the exact files, package licenses and required notices. Native controls and SVG avoid a React, canvas stack or CDN requirement.

Brush selection, treemaps, bump charts and advertiser-week matrices are deferred because the current research questions do not require them. True survival curves, profitability trends, ranking races, funnels and decorative sparklines are outside the available sample data.


### Verification methodology, evidence boundaries and benchmarks

#### Baseline and boundaries

The full v2.7.1 audit used the unmodified extension at main commit `271103654ae8475c24563ca03325e708b979b219`. Its extension tree matched the v2.7.1 release tag. The audit represented all 68 inventoried surface groups in both themes with 355 PNGs. Of those, 321 used synthetic inputs and 12 were headed desktop captures. These categories describe different aspects of a capture and can overlap. Coverage means a group was represented. Individual permutations, native confirmations, account states and live Meta compatibility were outside that total. The audit delivered a surface matrix and an offline gallery with a recorded baseline identity. It did not change production files.

Use fresh persistent Chromium profiles with the actual unpacked extension. Serve repository fixture markup for Meta and storefront pages, intercept external requests, and isolate Graph, update and media dependencies. Exercise production host scripts and their real injected iframe or shadow DOM. Use a headed browser for native Chrome menus and folder-picker evidence. The audit dismissed the native chooser without writing. Authenticated hosted markup, regional and account differences, live tag delivery and real ad operations are outside fixture evidence. Keep credentials, tokens and browser profiles outside artifacts.

#### Captures and comparison

1. Inventory source entry points, dependency, theme, fixture, actions, key states and expected gaps. Cover research, popup platform and tracking states, settings, Ads Manager, Ad Library, dialogs, loading, partial and error states. Source-defined scope distinguishes native carousel placement review, offscreen stitching and gated mutating features. There is no standalone interactive stitcher or Copy as WebP control in the audited surface.
2. Match the baseline and candidate on the same dataset, sample limit, time, filters, theme and viewport. The full audit used a fixed December 7, 2026 UTC reference, synthetic 100/1,000-ad complete sessions, an earlier comparable 100-ad sample, a 36-ad partial and 50-ad interrupted sample. Include all five formats, seven ages, long content, explicit/unknown statuses, unresolved advertisers and missing fields. Browser fixture inputs can include a playable local video.
3. Capture desktop at 1280, 1440 and 1920 CSS px. Capture actual popup content at 380 and 440 CSS px. Use viewport, full document, and numbered internal scroll states where necessary. Full-document capture does not surface hidden table, dialog, iframe or popup content. Use 2× for browser surfaces and record the native desktop scale. Wait for local fonts, assets and real UI readiness.
4. Verify PNG decoding and dimensions, inspect contact sheets and original-width operations, exercise focus and key actions, and check the gallery offline with relative PNG links. List attempts and gaps, including unavailable native permutations. Keep development files, profiles and unrelated assets out of the review ZIP. Limit follow-up captures to changed surfaces.

#### Automated verification

Run `npm run check`, `npm test`, `npm run test:brand` and `npm run test:browser` from the repo root. The Chromium runner in `tools/browser-test.mjs` uses Puppeteer, temporary profiles and mocked services. The v2.8 release passed 32 Chromium checks. Use `tools/analytics-test.mjs` for deterministic analytics and `tools/analytics-browser-test.mjs` for real report, collection and migration fixtures. Playwright review harnesses add explicit screenshot evidence and targeted reconciliation. The optional cloud harness and original screenshots are artifacts, not runtime or repository dependencies.

For charts, compare counts and percentages to expected records for empty, single and 100/500/1,000-ad samples, as applicable. Cover the exact hovered or focused period and dates, positive and zero calendar cells, matching versus unavailable, minimum-age thresholds, and launched versus observed scopes. Confirm mixed status and preexisting filters survive exact Gallery selection. For destinations, verify URL safety and normalization, grouped and missing sets, counts on the rank boundary, no rank consumed by missing URLs, exact group-to-Gallery IDs, sort modes, pagination, CSV guard and clipboard payload. Include both themes and responsive widths. A matching screenshot alone does not demonstrate calculation correctness.

#### Benchmark and upgrade methods

For popup startup, use the actual toolbar action against identical local fixtures and record identity visibility and first evidence. Measure a cold open in each fresh profile separately from warm opens. Report readiness ends once real chart or report content and local fonts are ready. Measure filter and search through the following paint. Keep dataset size and candidate order paired, use alternating order where possible, report sample counts and median, and call out concurrency and shared Cloud variation. Separate Rendering from collection and persistence. The recorded results in [Session history](#chronological-development-history) refer to these bounded fixtures and do not predict live Meta latency.

The production ZIP contains only the committed runtime extension tree. Compare every decompressed path and byte to the tagged tree, check root manifest version and identity, and compare the downloaded asset to the published SHA-256. With the previous stable extension, verify the actual public release lookup, updater acceptance, and version gating. Disposable same-folder profile tests cover settings, presets and locally saved research. The folder-picker target for installer regression is an origin-private directory or a controlled fixture. Native desktop file-picker interaction and live Meta writes are outside this verification.


---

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
- Review carousel placement assets without writing to Meta. Turn off supported creative enhancements on selected active and paused ads after reviewing and confirming each eligible batch.
- Duplicate ads into ad sets as real **PAUSED** API ads, reusing the source creative ID.
- Account-level budget summaries and reporting column presets.
- Download Ads Library media per card (video/image/carousel).
- Analyze and save bounded samples of Ad Library results and optional user-supplied imports. The collector scrolls the selected source tab to let Meta load successive cards.
- Check GitHub releases and update the unpacked extension from Settings.

Core safety invariants remain:

- API duplicates are always created `PAUSED`, regardless of source status.
- Version fallback and automatic retries are limited to eligible reads. Every Graph write is submitted at most once by the client and redirects are rejected.
- The worker blocks carousel replacement. Enhancement replacement and PAUSED duplication share the mutation lock with disabling Creative Operations. An enhancement plan is bound to the reviewing document and Ads Manager tab. A reduced duplicate plan requires a new confirmation before creation.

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

#### Creative enhancement replacement and MAT-005

- The review is read-only and shows ad identity, original creative, configured and effective delivery states, and the precise opt-ins that will change. Meta-supplied HTTPS Facebook previews are available when returned. An expiring plan belongs to the popup session nonce, browser document ID where supplied, Ads Manager tab and exact source URL. Starting a newer review invalidates even a still-loading earlier review. Confirmation consumes the plan once. The worker checks the account, the same URL, and the reviewed opt-out preferences throughout the operation.
- Ads whose reported and configured statuses are active or paused qualify when Meta returns a recognized effective delivery status. Parent pauses are allowed. Missing, unrecognized, archived and deleted statuses block changes. Re-read the ad and original creative against the snapshot. After journaling and immediately before each POST, read the ad again and require exact reviewed status and association. The extension never pauses or resumes the ad on the user's behalf. The Meta update operation has no conditional compare-and-swap, so a concurrent Meta-side change after the final read remains possible and requires readback.
- Pin this workflow to Graph v27.0 so older cached versions cannot omit current preservation fields. Meta's Business SDK v27.0.1 declares `POST /act_{account_id}/adcreatives`, `POST /{ad_id}` with `creative`, the creative creation fields and the readback fields used here. The v25 SDK lacks `source_threads_media_id` and `creative_audience_pairing_persona`. Other extension workflows retain their normal version policy. Account access, runtime acceptance of a particular creative format, and live write behavior were not exercised. [Ad Account API](https://github.com/facebook/facebook-python-business-sdk/blob/1145e73272236f03f495099ee2cb1bdcc08a4828/facebook_business/adobjects/adaccount.py) · [Ad API](https://github.com/facebook/facebook-python-business-sdk/blob/1145e73272236f03f495099ee2cb1bdcc08a4828/facebook_business/adobjects/ad.py) · [Creative API](https://github.com/facebook/facebook-python-business-sdk/blob/1145e73272236f03f495099ee2cb1bdcc08a4828/facebook_business/adobjects/adcreative.py)
- Change only allowlisted, explicitly enabled features or opted-in destination settings the owner enabled for removal. Retain unknown flags, feature metadata, custom calls, asset feed audio and promotional metadata, sourcing, CTA, story and placement configuration. Reuse a valid existing post when the social-proof preference allows it and the creative has no asset feed. For asset feeds, follow the v2.7.1 new-post path using the reviewed story and full feed, while clearing the reused post ID from the create request. The review says which ads will lose their existing likes, comments and shares. Require a usable authored story for a new post. Readback permits regenerated post IDs and rejects unexpected reuse of an original post. A rejected or uncertain create never triggers a fallback create. Verify all reviewed creative fields before attachment. The attachment payload contains only the new creative ID.
- Write a local receipt before each request and retain original, returned, and observed creative IDs plus hashes of reviewed settings. Use the prior receipt to prevent replays across worker restarts. A successful outcome requires exact post-write readback of the association, reviewed ad settings and verified creative. Explicit rejection, a known replacement with incomplete verification, and an unknown write are reported separately. Failure to persist the required phase aborts the next write. If Meta returns an ID but the local receipt cannot be updated, the current result retains the ID and the earlier durable receipt blocks another attempt.
- For recovery, keep the ad paused. Select it and use **Check saved attempts** for read-only reconciliation, and copy the recorded IDs. If the new creative is attached but settings differ, review the exact ad in Ads Manager and manually restore the original creative if appropriate. If Meta never returned a new ID, check the account's creative library and activity for the attempt. A read showing the old creative alone cannot prove an uncertain create did not happen. Unresolved receipts block new automated attempts for that ad in the current profile. There is no automatic rollback, deletion or re-submission.
- MAT-005 is resolved in the local enhancement implementation and mocked verification. The separate in-place carousel conversion restriction remains. Read-only carousel review and the local Ad Library Carousel Stitcher are independent.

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

The brand link opens in a background tab. An explicit Page ID on the clicked link
takes precedence. Otherwise the content script uses an exact profile or
advertiser name match backed by fields in the same parsed JSON record. Both
embedded data and result responses preserve this record boundary. Conflicting
identities fall back to a keyword search for the website linked from the same ad card,
then the full name. `cardDomain()` never reads past an ancestor with a second Library ID,
and shared hosts are rejected. A click waits 500 ms for a late Page ID first. The resolver does not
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
7. The inline control is positioned against its rendered, per-card box, with a local stacking context below native sticky search, filters and navigation. The settings launcher remains a separate fixed control. Reject wrapper boxes that cannot anchor an overlay. A mutation/interval pass reconciles removed hosts and changed Library IDs, and click-time ID validation closes the interval where Meta has already repurposed the card. Unmount restores the inline properties the control owns.

8. Carousel cards expose a Copy control. `ad:copy` reuses the stitcher without a job or history entry. The content script starts the clipboard write during the click, then converts the inline WebP to PNG.
9. Bulk selection lives in the content script, keyed by Library ID with a payload snapshot and rank, so a selected ad survives card removal. Rank is the card's position in the page, which matches Ad Library order. Select all scrolls until the page has been idle at its end for 10 seconds (3 once Meta's reported count is reached). `ad:bulk` plans the files with the quality chosen in the bar, stores them under a one-use `adLibraryJob:` session key and opens `ui/videos.html`, which Ads Manager video downloads also use. Files never go through `chrome.downloads` when the folder picker exists, because Chrome's "Ask where to save each file" setting overrides `saveAs: false`. Single-card downloads still use `chrome.downloads` and the `ad-<LibraryID>` folder. `ad:bulk` also saves every distinct version of a multi-version ad and every carousel video, and the bar counts distinct videos the same way, so selected videos equal planned video files. The selection clears when the URL's search parameters change, except `id`. More parallel downloads did not help: the same 12 HD videos took 7-8 seconds at 3, 6 and 12 at once on the owner's connection, while their SD copies took 2. `Fast (SD)` therefore reduces file size and is the default; `HD` is the alternative. The bar's choice overrides the saved video and image quality, while carousel output still follows Settings.
10. Read a card's Library ID from separate text nodes. `textContent` joins neighbours, so an ended ad's ID followed by "14 Jan" gained two digits and lost its captured media. The card controls sit at top 36px, right 8px, beside the Library ID line.

The downloader keeps its own local-storage keys:

- `adlib.settings.v1`
- `adlib.jobs.v1`
- `adlib.history.v1`
- `adlib.activeJobId.v1`

Download settings are **local**, not sync. Files are saved under
`Downloads/AdLibrary/ad-<LibraryID>/`. The standalone React side panel/history is
not ported; progress and errors are on the card button.

### 2.5 Ad Library Intelligence

Research uses an extension-page dashboard as the collector owner, with a scoped isolated content script reading rendered cards. **Analyze Ads** from the library sidebar creates the owner tab in the background and leaves the selected Library source visible. **New research** confirms a limit and an existing tab or validated Meta Ad Library URL. A matching search tab is reused. An explicit dashboard launch activates the source once. The reader and recovery path never activate a tab. Per-source Web Locks prevent concurrent collection. The launch generates one saved run ID, and the source progress uses it for cancellation and results. The source status card displays saved ads, the target, elapsed time and the actual outcome. **View results** selects the exact session explicitly and reuses its original workspace when possible, preserving its opt-in diagnostics. File and pasted-text imports retain the same storage and reporting pipeline.

The collector reads only rendered cards, advances the original source, checks its search throughout, and deduplicates exact Library IDs. Limits are 100, 500 and 1,000 ads with a six-minute ceiling. If Meta keeps rendering while the tab is hidden, collection continues. A hidden native stall displays **Return to Ad Library to continue** and waits within the existing deadline. Return to that source to continue the same run. Reader heartbeats, numbered requests and replay of the last unacknowledged reply support bounded same-document reconnection. Source replacement, discard or interruption preserves saved batches. Source exhaustion requires explicit native evidence. Reported estimates remain separate from the collected sample. The workflow needs no Graph token or network interceptor. [Analytics guide](docs/analytics.md) · [Permissions](docs/permissions.md)

Research reports share inclusive UTC launch-age boundaries. Top Ads requires a valid non-future reported launch date and defaults to reported active. It ranks the full matching dataset before paginating, and its CSV exports the full sorted selection. Preset counts use candidates before age filtering. The general age filter can show **Unknown launch date**. Read-time CTA normalization also applies to saved sessions. Launch dates, platform names, and creative repetition counts require explicit card evidence, and unavailable labels stay unknown.

The v2.7.0 overview measures collection coverage against the requested limit. Format and longevity panels use the matching collected sample and include unknown formats and missing launch dates. Launch activity groups the most recent dated results into four five-day intervals. Advertiser, format and duration controls open filtered rankings. Creative Gallery remains a dedicated view. The proposed decorative Creative Watchlist was dropped from the overview. [Visual system](DESIGN.md)

Card lookup uses an element-identity rejection cache for each synchronous mutation flush or full reconciliation. It reuses only oversized-text and multiple-distinct-ID rejections. The reader discards the cache before yielding to Meta, so a later scan rechecks reused or replaced containers. Opt-in diagnostics count ancestor text reads and cache hits. Run `node tools/browser-test.mjs --research-boundary-benchmark` for an isolated growing-grid comparison against `f2935d9`.

**Live search scope.** Meta can include cards from an alternate captured sponsor Page or partnership in an advertiser-scoped search. The dashboard binds the reader to the exact source URL and checks it during import. For this trusted rendered source, the source search establishes membership and the row keeps its own captured advertiser identity. For JSON and pasted imports, a selected advertiser still requires an exact matching Page ID. Shared Page ID report filters and distinct-advertiser counts remain strict. Treat any mismatch as separate evidence from Library ID recognition. Opt-in diagnostics separate received, normalized, eligible and saved counts.

**Top Ads state.** The two age bounds are visually and semantically empty by default. All clears both. Quick minimum presets apply only the lower bound, and manually entered zero remains explicit. An invalid draft retains the last applied range. The existing ranking scroll region stays connected across same-session updates. Unrelated research notifications refresh the session chooser without replacing Top Ads. Ranking changes update rows inside the existing region. Explicit pagination starts the new table page at its first row.

### 2.6 Ads Manager account utilities

The Ads Manager sidebar and popup launch `ui/account-tools.html` with a verified source tab. **Active Budget Calculator** pins the account ID, reads account metadata and paginates the campaign and ad set edges with Graph GETs, and totals verified configured budgets in Meta currency units. ABO and CBO, daily and lifetime, and partial or unclassified results remain distinct. Totals cover active, in review, processing and scheduled budgets, with Insights spend and an optional scope of the rows selected in Ads Manager.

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

The earlier `ALL` exports shared 789 IDs and used different document heights and viewports. Phase 2 recovered from two heartbeat gaps in that comparison. The matched PK pair produced the same 824 IDs in the same 28 batches and ended with a source stall in both runs. Both persisted all IDs, used a 695 px viewport and made 280 moves, with zero communication errors. The candidate improved time to last ID by 6.170 s and completion by 7.058 s. It never used a larger step. Platform labels stayed unknown in both CSVs. The candidate added 48 launch dates and collapsed CTA case variants. The PK pair supports retaining Phase 2A and 2B without a rollback. See [controlled live benchmark](#2026-12-03--matched-authenticated-pk-benchmark).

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

Project-specific operating instructions, permanent engineering rules and rolling current state live in [AGENTS.md](AGENTS.md). Preserve those rules and the detailed contracts in this master.

Visual redesigns must preserve verified behavioral contracts. Screenshot comparisons alone are insufficient. Check hit testing at native sticky and content-layer intersections, ownership after remount/recycling, keyboard and pointer actions, viewport and internal scroll, data scope and persistence. Compare immutable published runtime ZIPs with the actual candidate, and distinguish signed-in production, signed-out public, fixture and source-only evidence.

---

## 7. Known limits and follow-ups

- **Deep Research milestone complete.** Published in `v2.3.2` after Node, manifest, 23 Chromium, and controlled DOM benchmark checks passed. The downloaded ZIP matched all 79 committed extension files byte for byte. The owner accepted the existing authenticated coverage and waived further live performance verification. The `ALL` runs saved the same 859 IDs in the same 29 batches with zero duplicates, losses or communication failures. Phase 2 completed faster in the `PK` pair. Phase 3A completed more slowly in `ALL` despite a 90.5% reduction in measured card-boundary lookup time from Phase 2. The post-boundary delay remains unattributed. The adaptive idle budget explained most of the longer final wait and retains its 12–30 s range and delayed-batch protection. Preserve `342ded8`, `f2935d9`, `41316f3` and `aec8a0d` as rollback and evidence checkpoints. Phase 2C remains experimental and outside production. See [release verification](#2026-12-04--published-meta-adops-toolkit-v232).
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
      videos.js                   selected-ad video list and purchase filenames (saved by ui/videos.js)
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

---

# Chronological development history

Newest first. The following is the complete migrated session record. References in historical prose to former filenames are retained as historical facts, and are superseded by AGENTS.md's current policy. The old file is recoverable in Git at `034016bb31981924fcc252489a7a0b86d7671be1`.

## 2027-01-01 (PKT) — v2.11.0 stable publication

- The owner asked for Fast (SD) as the default, HD as the other choice, then publication to main and a stable release. All Node, brand and tracking suites and 45 Chromium checks passed from the extracted ZIP. One popup check first failed with "Failed to open popup" while four shards ran in parallel, and passed alone. Permissions are unchanged. All 113 runtime files matched commit `23edacf3906bd085bf049f04bd8c89daf675b3ac`. The public ZIP and checksum matched the tested files, SHA-256 `da6a4b02ab44f809b482299b18c99534fa530d7bfa8e35efd026b7ac80082458`. [Release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.11.0)
- A v2.10.2 install found v2.11.0 on GitHub and installed it into a browser-private folder; all 113 files matched. Reopened from the same path and profile, it kept the extension ID, sync and local storage values and an IndexedDB fixture. The native folder picker was replaced in this check.

## 2027-01-01 (PKT) — Ad Library bulk selection and download

- Owner request: select ads one by one or all, download them together, and show total and selected videos. The first build queued one `chrome.downloads` job per ad. On the owner's live page it opened a save dialog per ad and counted dismissed dialogs as failures, and it covered only the ads already loaded.
- Second build: Select all loads the whole search with progress, and files go to one chosen folder named by rank (section 2.4, patch 9). The scroll loop follows the owner's standalone AdLibrary-Bulk-Downloader. Published in v2.11.0.
- Live check, signed out, on the public Nutrifactor page: Meta showed "~400 results" and stopped at 341 ads (97 videos). All 341 produced a file entry. A sample of two videos and two images was saved and had valid file signatures. The native folder picker was replaced by a private browser folder, and stitched carousels were not covered live.
- Owner follow-up: buttons covered the "Low impression count" label, and some videos such as partnership ads were missed. Partnership cards were already detected. The losses came from misread IDs on ended ads, one saved version per multi-version ad, and stitched carousels that contained videos (patches 9 and 10).
- Live check after the fix, signed out, partial loads of two keyword searches: 96 selected videos gave 96 video files and 82 gave 82. The controls overlapped no card text. Four age-restricted ads had no media without a login. Meta groups repeated ads under one card. Three of ten grouped ads that had no card of their own held media the visible card did not; these are not collected.
- Verification: static check, all Node suites and 45 Chromium checks.

## 2026-12-29 (PKT) — v2.10.2 stable publication

- The owner authorized publication to main and a stable release. All Node, brand and tracking suites passed from the extracted ZIP. In the full Chromium run 38 of 44 checks passed and six failed with `EPERM` while deleting the temporary profile. That cleanup runs in a `finally` block, so its error could mask a real failure. The harness now retries the deletion, and all six passed on rerun. Permissions are unchanged. All 113 runtime files matched commit `346f579fd094b96824a6d400f0d91d7127498923`. The public ZIP and checksum matched the tested files, SHA-256 `ddc0a31d6d03a7abcbb8197ee92fd445726e2355f543796b861bc278f0f6d46d`. [Release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.10.2)
- A v2.10.1 install found v2.10.2 on GitHub and installed it into a browser-private folder. Reopened from the same path and profile, it kept the extension ID, settings, a saved preset and an IndexedDB fixture. The native folder picker was replaced in this check. No live Meta requests were made.

## 2026-12-29 (PKT) — Page-first brand clicks in Ad Library

- After seeing that a domain search can include other Pages promoting the same site, the owner chose verified Page ID, then ad website, then name for brand clicks inside Ad Library. This supersedes the website-first order from v2.9.0. Find Brand Ads on a brand website stays domain-first. Published in v2.10.2.

## 2026-12-29 (PKT) — v2.10.1 stable publication

- The owner authorized publication to main and a stable release. From the extracted ZIP, all Node, brand and tracking suites and 43 of 44 Chromium checks passed in the full run. The Find Brand Ads popup check hit a browser protocol timeout with four suites running in parallel and passed four of four reruns. Permissions are unchanged. All 113 runtime files matched commit `35b1278bec3e785e88aa2efb66e0f172809cd4c9`. The public ZIP and checksum matched the tested files, SHA-256 `5b4b6c62038ea18acabd3699b37b93709e9b38277214032f45e2c96427dcf305`. [Release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.10.1)
- A v2.10.0 install found v2.10.1 on GitHub and installed it into a browser-private folder. Reopened from the same path and profile, it kept the extension ID, settings, a saved preset and an IndexedDB fixture. The native folder picker was replaced in this check. No live Meta requests were made.

## 2026-12-29 (PKT) — Domain search from brand websites

- The owner asked for Meta Ad Library, opened from Find Brand Ads, to search the bare website domain instead of the brand name. This extends the website-first decision made for Ad Library brand links and also precedes a matched or confirmed Page. Shared hosts still fall back to the Page, then the name. Deep Discovery searches and its per-Page actions are unchanged. Live result quality rests on the owner’s own search screenshot. Published in v2.10.1.

## 2026-12-29 (PKT) — v2.10.0 stable publication

- The owner authorized publication to main and a stable release of the budget calculator changes. The extracted ZIP passed 43 Chromium checks and all Node, brand and tracking suites. Permissions are unchanged. All 113 runtime files matched commit `cf5e64182e0bfeb0120f6622a69be5773c68df1a`. The public ZIP and checksum matched the tested files, SHA-256 `bc90f435cb9b1a4ca26133d5811a15b7ac8d52d83f569358e53b1677d17270c9`. [Release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.10.0)
- A copy of the owner’s v2.9.0 install, which already held the unreleased calculator files, found v2.10.0 on GitHub and installed it into a browser-private folder. Reopened from the same path and profile, it kept the extension ID, settings, a saved preset and an IndexedDB fixture. The native folder picker was replaced in this check. No live Meta requests were made.

## 2026-12-29 (PKT) — Budget statuses, spend and selection

- The owner asked the calculator to include scheduled, in review and processing budgets, show spend out of the total, and calculate only selected campaigns or ad sets. This supersedes the active-only total and the rule that the page shows configured amounts without spend.
- Review exists on ads, not on campaigns or ad sets. Ads in `PENDING_REVIEW` or `IN_PROCESS` are read first, then active ads only for those ad sets, so large accounts avoid a full ad read. Scheduled takes priority over processing, then review, then active.
- Daily budgets compare with `today` and lifetime budgets with `maximum`, filtered to the counted campaign or ad set IDs. A missing row in a complete report is zero; a failed report is unavailable.
- Selection comes from the tab URL and the reporting level. A CBO budget cannot be divided, so a selected ad set counts the whole campaign budget with a note. Fixture-tested only; live status, spend and selection are unverified. Published in v2.10.0.

## 2026-12-29 (PKT) — v2.9.0 stable publication

- The owner authorized publication to main and a stable release. It includes the work since v2.8.4, so the creative enhancement workflow for active and paused ads is now in stable. Its live replacement is still unverified; the release notes say so and advise trying one ad first.
- The extracted ZIP passed 43 Chromium checks and all Node, brand and tracking suites. Permissions are unchanged. All 113 runtime files matched commit `fdcd32b12cf1a9359ebc9501576390a9064f10a3`. The public ZIP and checksum matched the tested files, SHA-256 `a12ed921ca94d2e31a1169eb8f57c62947f87131ef00d00684af632d8e8047fe`. [Release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.9.0)
- A v2.8.4 install in Chromium found v2.9.0 on GitHub, installed it into a browser-private folder and verified all files. Those bytes, reopened from the same path and profile, kept the extension ID, settings, a saved preset and an IndexedDB fixture. The native folder picker was replaced in this check. No live Meta writes were made.

## 2026-12-29 (PKT) — Website brand search, carousel copy and Ads Manager video downloads

- The owner reported that brand-name searches were unreliable and asked for domain search. Website now precedes Page ID and name for every brand-link action. This supersedes the earlier Page-ID-first order.
- Added carousel Copy beside Download and the read-only Download videos action. Purchases use `omni_purchase` with unified attribution. A failed report is named `purchases unavailable`, never zero.
- Purchases use the window already selected in Ads Manager, per the owner. An owner-supplied URL (`date=2023-11-29_2026-12-30,maximum`, viewed 2026-12-29) showed that the end day is exclusive. Named presets are sent as presets and other dates as an inclusive range. A URL without dates uses lifetime. The result title states the window.
- Fixtures cover card isolation, shared hosts, clipboard PNG readback, partial video results and GET-only requests. Live Meta behavior is unverified: domain result quality, clipboard permission on facebook.com, video file access and purchase parity. `--shard=1/3` splits the browser suite across processes.
- An owner screenshot showed Meta’s control labeled only `Columns`. Toolbar placement accepted it but the picker reader required `Columns: <preset>`, so capture stopped before opening the picker. Both now share one matcher. The Column Presets trigger uses the lime primary token at the owner’s request. The fixture covers the bare label; live capture on the reported account is unverified.
- The owner confirmed that live video downloads work, but Chrome’s “Ask where to save each file” setting overrides `saveAs: false` and opened a dialog per file. Videos now stream from `ui/videos.html` into one folder picked once; its handle is kept in IndexedDB. Browsers without the folder picker use Chrome downloads. Filenames start with the purchase count so name sorting ranks ads.
- The owner reported that Just spend failed verification. In-page preset switching (`replaceState` plus `popstate`) was never verified live, while loading a `columns` URL was. An unverified in-page change now reloads once at the same URL and resumes from the session record; Undo of such a view also reloads. The likely cause is that Meta ignores the synthetic event; this is unconfirmed. Unverified results now list the columns Meta shows.

## 2026-12-09 (PKT) — MAT-005 active/paused eligibility and asset-feed compatibility

- The owner verified that the prior compatibility package read live configured and effective delivery. After individually pausing the reported ad, the review blocked post reuse because the creative had an asset feed. The owner approved active and paused eligibility and requested a social-proof warning. This supersedes the paused-only product requirement for enhancement replacement.
- v2.7.1 used the full new-story creative for asset feeds. Restore that branch using the current lossless creative snapshot and confirmation, while retaining the asset feed, authored story and tracking. Reused post IDs are omitted for the new-post request. Ads using that path show a per-ad warning that engagement resets. Pure post reuse remains available for supported creatives with the preservation preference enabled.
- Recent delivery and association must still match the reviewed snapshot. The app never submits a status change. Unknown deliveries, incomplete stories and unsupported creative settings still block the operation. Old receipts keep their read-only recovery behavior, and separate carousel replacement restrictions still apply. Authenticated acceptance of the new creative shape is outstanding. No live mutation was attempted.

- The extracted preview passed 40 Chromium regressions, including the active asset-feed confirmation and restart recovery, and 26 Graph client checks. Static, unit, brand and tracking checks passed. The ZIP has 110 runtime files and SHA-256 `87283d2520b30b60c9270d0061a0f3dc91d3ea0b1739d650d7b3b738f76a6758`.

- Published the [active and paused prerelease](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/preview-creative-enhancements-active-20261209) at 20:11:18 PKT from `e6d004f134b305e7a38c50e55db61411e608ab5f`. All tagged runtime files matched the tested ZIP. The public ZIP and checksum matched the tested files. Archive integrity and manifest v2.8.4 were verified. Latest stable remains v2.8.4 and live asset-feed replacement remains unverified.

## 2026-12-09 (PKT) — MAT-005 restore the v2.7.1 Ad read projection

- The owner's next review returned Graph code 100 for `audience_id`. Removing only `draft_adgroup_id` left other speculative Ad fields in the request. The guarded workflow now uses the v2.7.1 identity, name, status and tracking fields, requests the linked creative ID and adds the required delivery statuses, campaign/ad set IDs and update time. The optional Meta preview link is read separately so its failure cannot block review. The exact creative snapshot, individually paused eligibility, fresh confirmation and single-attempt writes remain in place.
- The write still changes only the creative association. Readback compares the fields actually requested, including tracking, identity, membership and delivery; it cannot verify fields outside that projection. Earlier unresolved receipts retain both IDs and block resubmission. If the replacement from an older receipt is attached, reconciliation reports partial because the larger Ad settings snapshot cannot be revalidated. Carousel replacement remains restricted.
- Graph fixtures enforce a narrow Ad field allowlist and reproduce unavailable optional preview links, tracking drift and legacy receipt recovery. [Compatibility prerelease](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/preview-creative-enhancements-compat-20261209). Authenticated review of this package remains pending.

- Published the compatibility prerelease at 19:54:25 PKT from commit `a8cb054887af73b7958ba28dd39866a64b730e2a`. The extracted package passed all 40 Chromium and 24 Graph client checks, plus static, unit, brand and tracking suites. GitHub’s public ZIP and sidecar matched the tested files and passed checksum and archive validation. SHA-256 `2298798280b29d5f38640e2608cb1e1f25e4a870dfea30f718b3308c968f702f`. Stable v2.8.4 remains current. No live Meta mutation was performed.

## 2026-12-09 (PKT) — MAT-005 Ad read compatibility follow-up

- The owner reported that Graph v27 rejected `draft_adgroup_id` on the creative enhancement review with code 100. SDK declarations alone did not establish that the field was readable on a live Ad. The preview removes only this field from the common Ad query and comparison scope. Delivery status, creative snapshots, write guards and readback remain required. Errors for other fields still stop the review.
- A mock reproduces the exact rejection against the published prerelease and passes against the corrected package. All 23 Graph client tests and the focused Chromium enhancement and recovery scenario passed. Static, unit, brand and tracking checks passed. Authenticated review of the corrected build remains pending.

## 2026-12-09 (PKT) — MAT-005 safety prerelease publication

- Pushed the tested work to main and published the annotated preview tag at 2026-12-09 19:25:03 PKT. The tag points to `1d619a8ce65f95b1e7cbabf7b87d049c76ee720d`. All 110 runtime files in the ZIP matched the tagged tree. The downloaded public ZIP and sidecar match the tested pair and pass SHA-256 and archive verification. [GitHub prerelease](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/preview-creative-enhancements-20261209)
- GitHub's latest stable endpoint still points to v2.8.4. Authenticated Meta verification remains outstanding. No live ad mutation was performed.

## 2026-12-09 (PKT) — MAT-005 final safety verification

- Distinguished individually paused ads from parent-paused, delivering, unknown and unavailable states. Added a last Graph delivery and identity read after journaling before both consequential writes. Rechecks the review scope and current preferences after that read. The confirmation is single-use, tab-bound and tied to the popup nonce, including Chrome surfaces that omit sender document IDs. A new review invalidates earlier plans even if the earlier read finishes later.
- Added exact supported-field preservation fixtures and browser coverage of stale preferences, invalid nonce, cancel, double-click and replay. The restart fixture interrupts the mocked attachment response, closes Chromium, reopens the same profile, retains both creative IDs, refuses a second mutation and reconciles through GET requests only. The separate carousel replacement restriction remains.
- Static, Node, brand and tracking checks and all 40 Chromium regressions passed from the extracted final package, including 22 Graph client checks. The private loadable ZIP has 110 runtime files and is 384,545 bytes. SHA-256 `3f67b9c808685c34ecb91e7ba2f2b1e23cbf618bab6893ca4dc0800705f74868`. The ZIP and checksum passed readback from the private Cloud download service. [Verification report and controlled test plan](docs/creative-enhancements-verification.md)
- The owner reported a signed-in local Chrome session. The Cloud work session had no usable browser bridge to that profile. The Playwright extension connection requires its host browser and a profile-specific token alone does not bridge separate machines. No live ad details or exact live changes were verified, no mutation authorization was requested and no live Meta mutation was attempted. Stable publication remains pending approval.

## 2026-12-09 (PKT) — MAT-005 enhancement restoration

- Compared the blocked implementation with the published v2.6.1 routine. It could rebuild a creative without a current delivery-status check, overwrite parts of asset feeds and destination configuration, and fall back to a fresh post during post reuse. Its readback verified optional enhancement flags after attachment rather than reconciling the complete mutation. [v2.6.1 enhancement code](https://github.com/IamAhmad-R/meta-adops-toolkit/blob/v2.6.1/extension/src/features/enhancements.js)
- Replaced the automatic batch with a read-only preview and a once-only confirmed plan. Confirmed paused delivery, relevant ad fields and original creative identity are checked before both write stages. Changes are limited to explicit opt-ins, and the new creative must match the reviewed configuration before attachment. The final readback includes the association, creative and unrelated ad fields. Durable receipts distinguish success, failure, partial completion and unknown outcomes.
- Compared the configured Graph versions with the current public SDK. v25 does not expose two of the preservation fields this path needs. Enhancement reads and writes therefore use the same v27.0 schema without older-version fallback. Other Graph features keep their prior version handling.
- Static, Node, brand and tracking checks passed, including 20 Graph client checks. All 40 Chromium regressions passed against the final isolated extension copy, including review, cancel, confirmation, replay protection, exact payload and read-only recovery. Fixtures cover delivery changes between stages, lost creation and attachment responses, readback mismatch, missing or invalid confirmation, and local receipt failure. No authenticated Meta requests or live writes were made. Carousel replacement stays blocked. The local changes await release approval.

## 2026-12-08 (PKT) — Collection visibility and Treemap refinement preview

- Reproduced the original sidebar focus change against the published v2.8.4 package. The sidebar created an active dashboard tab and hid the Ad Library source. The preview creates an inactive owner dashboard. Dashboard launches activate an existing matching source or open a validated search URL. The Ad Library shows a compact progress card, a stop control and an explicit **View results** action for the persisted session ID. The reader keeps the existing job, deadlines, replay and no-focus-stealing recovery. Returning to the original workspace preserves opt-in diagnostics.
- Created the annotated mockup before altering the treemap. Matched green and purple tiles use the same area at 3, 12 and 24 synthetic ads. The preview uses full-width geometry with adaptive labels, a shared shade fraction before Top N, only represented categories in the type legend, and a floating tooltip plus searchable details. [Annotated reference](docs/screenshots/destination-treemap-shade-reference.png)
- All 39 packaged Chromium tests passed, together with static, unit, brand and tracking checks. Fixtures exercised sequential native paging, a dropped reader reply in an 880-ad replay, background delivery until the source needed visibility, same-ID recovery, progress and stop, explicit results and 1,000 treemap URLs. The color test sweeps 1,001 points per family and verifies black/white text contrast. The screenshots and rendering benchmark use synthetic destinations.
- Both public Nutrifactor launch flows selected or kept the source and saved all 30 rendered Library IDs with zero duplicates. Both produced partial results when Meta exposed no second batch. The guest response served readable results despite HTTP 403, with about 840 reported results at the 1,000-ad limit. The published baseline returned 30 rendered and saved, with about 800 reported, after manually restoring focus to the source. The owner’s local signed-in browser and extended live pagination remain unverified. The stable release gate remains in effect.
- Three matched local trials at 50, 250 and 1,000 destinations measured opening, search, All, zoom and V8 heap. At 1,000, median stable/preview opening was 411/325 ms, filter 37/46 ms, All 410/376 ms, zoom 188/504 ms and post-interaction heap 13.3/16.1 MiB. The 1,000-tile zoom was slower in both measured passes. Cloud contention and garbage collection affect the timings. These measurements cover rendering rather than live collection.
- The loadable preview contains 110 runtime files, 384,029 bytes, with SHA-256 `2309f71bca122662ea80a880fbf78234092a215b76c5074f8c587f189fce9cf9`. The manifest is byte-identical to v2.8.4. The prerelease tag points to `93cc5b27ee020237e315af09adc85a1a7281c350` and was published December 8, 2026 at 22:24:36 PKT. The downloaded public assets matched the ZIP and checksum byte for byte. GitHub’s latest stable endpoint still reports v2.8.4. [Preview prerelease](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/preview-visibility-treemap-20261208) · [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/preview-visibility-treemap-20261208/meta-adops-toolkit-visibility-treemap-preview.zip) · [Checksum](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/preview-visibility-treemap-20261208/meta-adops-toolkit-visibility-treemap-preview.zip.sha256)

## 2026-12-08 (PKT) — Destination Treemap and v2.8.4 publication

- The owner requested an interactive treemap alongside the existing destination ranking and authorized direct publication. The published v2.8.3 Landing Pages passed baseline parity before implementation. v2.8.4 adds a native count-area map, an exact URL ranking view, display limits, shared destination search, focus details, expanded view and zoom/pan. The table, CSV, missing-destination group, shared research filters and exact Gallery selections remain available. Chart architecture and reference decisions are in the Landing Page Intelligence section.
- The packaged browser suite passed all 39 checks. Static, unit, brand and tracking checks passed. The destination replay checked 100, 500 and 1,000 ads, while focused treemap verification showed all 1,000 distinct URL tiles with correct drill-down, including a query parameter and fragment. Light and dark tile text contrast is at least 4.60:1 for all seven categories. The Landing Pages parity replay covered 1280, 1440 and 1920 CSS pixels in both themes, and the focused treemap check included a narrow viewport.
- Benchmarked 1, 10, 25, 50, 100, 250, 500 and 1,000 unique URLs with three trials per size in disposable Chromium. At 1,000 URLs, v2.8.3 and v2.8.4 median initial opens were 275 and 269 ms. Filter dispatch to paint was 15 ms on v2.8.3 and 48 ms from All on v2.8.4. Expanding to all tiles took 347 ms and zoom took 233 ms. Tab V8 used heap was about 25.1 MiB for the old view, 32.1 MiB for the new initial view, and 30.5 MiB after All and zoom. Garbage collection and cloud contention affect measurements. Old Ranking has five bars and offers neither All nor zoom. Screenshots and performance cases use synthetic data.
- Fast-forwarded `main` and tagged `9d22968365b15f58dc00a8b059b5f5e93db15413` as `v2.8.4`. Published as latest stable at 19:34:47 PKT (14:34:47 UTC). The action attached the verified ZIP and SHA-256 sidecar to the draft, and the temporary uploader branch was removed after public verification. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.4) · [Upload action](https://github.com/IamAhmad-R/meta-adops-toolkit/actions/runs/48083004672)
- The downloaded ZIP passed CRC and all 109 runtime files matched the tagged tree. The manifest differs from v2.8.3 only by version. The ZIP is 378,015 bytes and its SHA-256 is `253c072325b732700965d176b970d741627d2b44fdae92c7ef4c7614f5a962b8`. The v2.8.3 updater fetched the public GitHub release in Chromium, verified and installed the bytes in a disposable target, and cleared the update journal. The same unpacked path reopened with the same extension ID, settings, column preset and IndexedDB research fixture. [Production ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.4/meta-adops-toolkit-2.8.4.zip) · [SHA-256](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.4/meta-adops-toolkit-2.8.4.zip.sha256)
- Destination names and types are URL-derived, and densely packed tiles can omit labels. The details picker and ranking keep those URLs explorable. v2.8.4 introduced no collector change. The treemap tests and measurements used synthetic research records without live Meta writes.

## 2026-12-08 (PKT) — v2.8.3 stable publication

- The owner approved the Nutrifactor hotfix and color refinement for direct release. Fast-forwarded `main` and tagged `867a58a2d27bea391d1d2b53ab728e7618e04733` as `v2.8.3`. [Published v2.8.3](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.3) as latest stable at 16:51:20 PKT (11:51:20 UTC). Removed the temporary branch after both draft assets were verified. [Asset upload](https://github.com/IamAhmad-R/meta-adops-toolkit/actions/runs/48053751683)
- The [public ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.3/meta-adops-toolkit-2.8.3.zip) passed CRC and contains all 107 byte-exact tagged files, with a version-only manifest change. ZIP size is 371,724 bytes. The [SHA-256](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.3/meta-adops-toolkit-2.8.3.zip.sha256) and GitHub asset digest agree on `baa5255d303e3d881f7f8cefa78ca0cf71d14f85fc62158af950a09c51078c5c`. The real v2.8.2 Chromium updater found v2.8.3 and verified installation in disposable storage. Same-folder reload retained the extension ID, preferences, column preset and an IndexedDB research fixture.
- All 38 Chromium regressions passed from the extracted release ZIP. Static, unit, brand, tracking, Chart Intelligence and Landing Pages checks passed. Across both themes at 1280/1440/1920 CSS px, the format marks achieved at least 3.13:1 against cards and in-segment labels at least 4.52:1 against their fill. Heatmap and shared controls passed their matching text contrast checks. Settings and popup were checked in both themes. Layout and chart formulas were unchanged by the color pass.
- The final package matched all 30 native Nutrifactor launch dates and 30 normalized destinations by ID. Age 7+ matched 29 of 30, versus zero on the published comparison. In a separate public headed run, the source was confirmed hidden and advanced to scroll offset 5,786 while saving 30 ads. The dashboard waited for a visible source and kept all 30 when Meta rendered no further results. The 279-ad report and signed-in continuation remain unverified.
- The dynamic 1,000-ad day-first fixture kept 1,000 exact IDs in both older builds and the candidate. The older builds saved zero dates. v2.8.3 saved all 1,000 dates in 19.58 s, compared with 18.83 s on v2.8.2 and 18.93 s on historical `f2935d9`. Each moved 297 times and had zero communication timeouts. The shared-cloud fixture is an accuracy and timing comparison. It does not establish signed-in throughput.

## 2026-12-08 (PKT) — Nutrifactor launch dates and global contrast

- The owner supplied five screenshots. The 279-ad sample showed all 279 launch dates unavailable, an empty launch chart and zero Landing Pages matches with the explicit 7+ day filter. Additional screenshots showed the same date-unavailable presentation in a 100-ad sample and the pale chart colors. The images did not show the 279-ad run’s exact stop reason or native card metadata.
- The exact public Nutrifactor search uses Page ID `102621872842707`, country ALL, active status, all media, descending impressions and `source=nav-header`. Both published v2.8.2 and the historical `f2935d9` checkpoint found and saved 30 ads from the only rendered guest batch. Each saved zero dates and 30 eligible destinations. Current native labels included `Started running on 24 Nov 2026`. The historical checkpoint retained dates in its earlier authenticated runs, but its current guest playback exposes the same month-first limitation. Startup navigation sometimes served visible cards with an HTTP 403 response.
- The reader now accepts day-first and month-first English month names, ISO dates and visible date ranges within the pre-Sponsored metadata. It validates exact UTC calendar days and leaves impossible or unavailable dates empty. A bounded DOM marker recheck handles an adjacent numeric date that flattened text could append to a Library ID. This fallback retains the multi-card boundary guard. Existing rows with null dates remain accurate to their old capture and require a new collection to obtain dates from native cards.
- The live fixed run read, normalized, saved and displayed all 30 ads (18 images, 10 videos, two carousels). All 30 saved dates and normalized destinations matched native per-ID evidence. All 30 were reported active with verified advertiser IDs, headlines, ad copy and a creative preview. There were zero duplicate IDs. With filters cleared Landing Pages showed 30 matching ads, and the 7+ filter showed 29. On v2.8.2 the same filter showed zero despite 30 available destination URLs. A destination retaining a product variant parameter opened a two-ad exact Gallery selection. The empty-state fix now identifies unavailable date data as the reason when all otherwise matching ads are undated and leaves the selected filter intact.
- Date recovery and the Landing Pages message were committed separately from a color-only pass. The palette now uses light/dark gold `#B08D30`/`#C5A13B` for Image, `#9175C4` for Video, `#4F9C82` for Carousel, `#528CB8` for Mixed and `#777B75` for Other or unknown. Light gold is deeper for contrast against white. Primary lime is `#CFEB52`, with stronger mint advertiser fills, more saturated existing longevity roles, better secondary text contrast and clearer selected controls. Shared stylesheet tokens drive the charts and extension UI. The isolated column and downloader shadow styles use equivalent role values. Only colors changed in that commit.
- The fixed foreground guest run took 18.37 seconds versus 18.29 seconds in the v2.8.2 baseline and 18.46 seconds from the historical checkpoint. All runs ended partial after the first rendered batch, so the timing mostly measures the same native stall window. The 279-record owner stop and authenticated background continuation remain unverified. Keep the verified v2.8.2 bounded background recovery and preserve partial results when Meta stops rendering.

## 2026-12-08 (PKT) — v2.8.2 stable publication

- The owner approved direct release. Updated the extension, package metadata and Ads Library content build marker to v2.8.2. Fast-forwarded `main` and created the annotated tag at `48b426075af1f46dfedeb4eb3d88463070172edf`. Published [v2.8.2](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.2) as latest stable at 15:46:19 PKT (10:46:19 UTC). The scoped GitHub Actions upload branch was removed after verifying the assets. [Upload run](https://github.com/IamAhmad-R/meta-adops-toolkit/actions/runs/48043067814)
- Downloaded and verified the [production ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.2/meta-adops-toolkit-2.8.2.zip) and [checksum](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.2/meta-adops-toolkit-2.8.2.zip.sha256). The ZIP is 370,848 bytes. SHA-256 `1541531d4a1593c19a67f52e9c5913bd30f06fc917c074495d8df6e1d26726f0` matches GitHub metadata and all 107 runtime files match the tag byte for byte. The manifest differs from v2.8.1 only in version.
- The extracted package passed all 37 Chromium checks, including the 880-ad slow native-loading fixture with a dropped reply (169.436 seconds, no duplicate saved IDs), plus static, unit, brand, tracking, focused chart and Landing Pages checks. From an actual v2.8.1 install, Chromium detected the public update and verified all 107 installed files in disposable storage. Same-folder reload preserved extension identity, settings, a column preset and IndexedDB research. The native Windows folder picker remains unverified.
- The exact package saved and displayed all 29 rendered ads on the affected signed-out Meta search. A separate headed Chromium guest run saved 30 of 30 and reached scroll offset 5,786 while the source had native `hidden` visibility. The dashboard prompted the user to return and retained the 30 ads. Re-selecting the source did not make Meta render a second batch, so the run correctly ended partial. Authenticated pagination beyond the first batch and the exact 417-ad interruption remain unverified. No live Meta writes.

## 2026-12-08 (PKT) — Background collection, heartbeat recovery and destination links

- The owner reported background collection stopping, slower collection and a 417/1,000 interruption at 184 seconds ending in a heartbeat timeout and failed reconnection. No diagnostic trace for that specific run was supplied, so its renderer state and port history cannot be determined. The published code used two consecutive animation frames after each successful move. Hidden Chromium documents can suspend those callbacks and delay timers. This can block the extension's next movement even when the port is still connected. Native scroll events, IntersectionObserver delivery and Meta pagination have their own visibility requirements. Existing mutation buffering still captures rendered data and never invokes Meta’s API.
- The unpublished preview keeps the visible two-frame path and races it against a one-shot fallback, using paced timers when hidden. Visibility changes cancel and reschedule pending continuation. The collector no longer activates either tab. When the background document stops producing results, the dashboard waits within the existing six-minute ceiling and resumes with the same reader when rendering returns. Only explicit native end signals establish exhaustion. Chrome discarding or replacing the document ends that reader and retains saved batches.
- A missed heartbeat now sends one non-mutating probe on the original port before the existing response deadline. Diagnostics distinguish late heartbeat, live-but-unanswered requests, disconnection, initialization timeout and source wait. Immediate first reconnect and bounded final same-document reconnect retain the original request ID and the unacknowledged batch. If an inactive/frozen renderer cannot reconnect immediately, the final attempt can wait for source activation or thaw within the run deadline. It does not force focus. The two-reconnect cap, 2-second reader heartbeat, 7.5-second watchdog observation, foreground adaptive idle budget and six-minute overall deadline remain.
- The full-URL Landing Pages ranking cell now opens its validated normalized HTTP(S) destination, including meaningful query parameters and fragments. It uses native keyboard activation, `noopener noreferrer` and an external-link indicator. Hostname and inferred-type rows do not invent destinations. The missing group, Details, Show ads, Copy full URL and CSV remain available as before.
- The published v2.8.1 baseline fails the new background waiting and direct-link fixtures. The preview collected from one native hidden-tab fixture, retained 50 IDs through an extended hidden stall, and resumed to exactly 100 after returning to the same source. Additional unit cases cover late heartbeats on the original port and waiting for a frozen tab before the final reconnect. Existing fixture replay coverage drops a completed reply and checks for exact recovery without duplicates. Keep foreground fixtures explicitly foreground for reproducible native-rendering tests.
- Reused the earlier authenticated baseline `342ded8` and matching PK `f2935d9` comparison as historical reference. The published v2.3.2 asset and v2.7.1/v2.8.0/published v2.8.1 were compared with the preview on a fixed 1,000-ad Chromium fixture. Each saved the same IDs, performed 297 actual moves and had no heartbeat timeouts. Initial final times were 18.70/18.57/18.63/19.52 seconds for the four stable releases. Alternating preview/stable repeats produced 18.91–22.16 seconds for the preview versus 19.15–20.11 seconds for v2.8.1. A separate preview run during concurrent jobs took 27.89 seconds with almost 14 seconds in IndexedDB writes. The measurements do not establish a reliable live speed gain or slowdown. Per-run milestone, CPU/heap, scanning, writing and heartbeat evidence is in the audit bundle. No analytical or extraction shortcuts were added for speed.
- On the same signed-out public advertiser search with limit 1,000 and matching viewport, v2.3.2, v2.7.1 and v2.8.0 discovered 29 and saved one, while the preview saved all 29 (16 Image, 11 Video, 2 Carousel). All ended partial after the first rendered batch. Guest access cannot validate the historical authenticated volume or the reported 417-ad failure. The preview is based on published v2.8.1 runtime plus five changed runtime files at `7821176`. The 370,847-byte preview ZIP is SHA-256 `598f3113c1caac6d34e975c4cb1eb61d672c7b185b1ec2ea361a43b692d247d4`. Its manifest is byte-identical to the stable release. Publication approval is pending.

## 2026-12-08 (PKT) — v2.8.1 stable publication

- The owner approved direct publication. Pushed the fast-forward update to `main` and the annotated `v2.8.1` tag together. The tag targets `c5f17e6fa7684cb7645f3b5888027d8d1d2c5879` and contains the exact runtime previously tested at `fcf1375`. Published [v2.8.1](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.1) as latest stable at 2026-12-08 11:18:32 PKT (06:18:32 UTC). v2.8.0 remains available.
- GitHub's direct upload host rejected the Cloud connector credential with HTTP 401. Used the existing scoped upload procedure on a temporary branch with an exact-hash check, then verified both draft assets before publication. Deleted the temporary branch. [Upload run](https://github.com/IamAhmad-R/meta-adops-toolkit/actions/runs/48001099581)
- Downloaded the [production ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.1/meta-adops-toolkit-2.8.1.zip) and [checksum](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.1/meta-adops-toolkit-2.8.1.zip.sha256) as public assets. Confirmed 369,797 bytes, SHA-256 `13cffdda84af7cec307d33a27ee687900c884be504db34cb9065308240a2534d`, matching GitHub digest and 107 byte-identical tag files. The manifest differs from v2.8.0 only in version.
- Actual GitHub requests from v2.7.1 and v2.8.0 Chromium installs both offered v2.8.1 and accepted the public ZIP. The controlled installer verified all 107 files and cleared its journal in disposable storage. Same-folder reload preserved extension identity, sync settings, theme and downloader preferences, an edited column preset and an IndexedDB research fixture. Native Windows folder selection and authenticated Meta pagination after the first guest batch remain unverified. No live Meta writes.

## 2026-12-08 (PKT) — Functional parity and Creative Downloader positioning

- The owner reported download buttons appearing over the sticky Meta Ad Library search while scrolling and asked for a parity audit of all changed runtime surfaces. Compared published v2.7.1 (104 runtime files), v2.8.0 (107) and the current candidate. The ZIPs have 20 changed runtime paths between the two published versions. The parity matrix classifies each and documents the related workflow evidence. The two published research readers are byte-identical. Only eight runtime paths differ between the final candidate and v2.8.0.
- Reproduced the overlay on the exact public advertiser URL in v2.7.1 and v2.8.0 at vertical scroll 435 CSS px. All 29 buttons had the correct offset parent. Three first-row controls still received pointer hits over native search at y=65–95 because the absolute host used `z-index:2147483000` and the card had no isolating stacking context. The original published downloader in v1.8.1 reproduces the same current-markup overlap. Its introduction commit already uses that same z-index. No earlier working downloader baseline on this markup could be established. The v2.8.0 palette change left the positioning code as it was.
- The localized vendor content-script fix contains the overlay layer in a rendered card. It reconciles an absent host or changed Library ID, ignores non-box wrappers, and checks ownership at click time before building a payload. The existing style and job flow remain, including the floating launcher, download settings, partial success and safe navigation. Moving controls to a global fixed layer or adding scroll-time pixel offsets would keep the original stacking/ownership problem and was unnecessary. Regression cases cover native sticky priority in both themes, card recycling before the observer runs, a removed host, layout-less wrappers, cleanup and image/video/carousel jobs. Run `npm run test:browser -- --downloader`.
- The candidate kept all 29 control roots local and had zero native-input overlaps at nine matched vertical positions, including the previously failing scroll, in both browser color-scheme settings. The public guest surface itself stayed light. Chromium downloaded a verified PNG, MP4 and five PNG carousel files in individual mode. Only screenshot and file-type/hash evidence is in the review ZIP. The source profile was disposable and public. The supplied brief referred to an owner screenshot that was not available in the attachment, so the public reproduction supplied the before/after evidence.
- Re-ran research with final extracted runtime `fcf13751a21d49b2c6b4109a61155740dcd93c16`. At limit 100 the advertiser run reconciled 29 rendered/discovered/normalized/eligible/saved/displayed (16 Image, 11 Video, 2 Carousel). The keyword run reconciled all 29 (17 Image, 12 Video). The site estimated about 1,800 and 2,100 respectively and stalled after one rendered batch in roughly 18.5–18.8 seconds. Both sessions stayed partial. No authenticated profile was available, so live continuation and the 500/1,000 live targets are unverified. Those dataset sizes were covered by automated fixtures. The collector diagnostic fingerprint covers its own research build and stays the same after the separate downloader fix.
- The final extracted package passed 35 Chromium checks, including the existing 34 and the new downloader regression. Static, unit, brand/tracking, chart and Landing Pages verification also passed. Matched tests against all three builds verified sorted Ad Copy/Headline counts and exact Gallery IDs, advertiser grouping and Gallery navigation, saved CSV/open, and saved-sample reconciliation. Chart and Landing Pages checks covered both themes at 1280/1440/1920, and table/research fixture checks used 100/500/1,000 records.
- The candidate is packaged separately from the evidence archive. Its 107 files match `fcf1375` byte-for-byte. The 369,797-byte ZIP SHA-256 is `13cffdda84af7cec307d33a27ee687900c884be504db34cb9065308240a2534d`. The controlled v2.8.0 updater installed and verified all 107 with test release metadata. No existing profile was changed, no live Meta writes were made and v2.8.0 is still the latest public release. Keep candidate publication approval pending.

## 2026-12-08 (PKT) — v2.8.1 research and Top Ads hotfix candidate

- The owner reported nine video ads after scrolling past many ads on a live Meta advertiser search. The v2.7.1 and v2.8.0 reader Git objects were identical (`215ef2261afcf000332e19379921f592a2bcd555`). The live investigation used the exact supplied public search in matched headed guest Chrome profiles, with the downloader on, a 1440 × 1000 viewport and a limit of 100. Extension profile storage remained isolated.
- Both published builds saw and discovered the same 29 IDs, then saved and displayed just one video. The reader emitted 28 additional rows whose sponsor links identified another Page ID. A partnership row used the search Page ID and passed. An instrumented run normalized all 29, then rejected 28 at the advertiser scope check. This put the loss between normalization and IndexedDB, rather than in DOM scanning, media classification, deduplication or dashboard filters. Meta did not render a second batch during these guest runs.
- Bound the live input to the verified source URL. The search establishes membership and each observation retains the sponsor Page ID captured on its own card. Keep strict Page-ID checks on file and pasted imports and report filters. Added intake diagnostics. The separate split-label fixture proved both published readers could miss images and carousels there, but the 29 inspected live labels all used single-node prefixes. Bounded split-label recovery addresses this separate gap and retains existing multi-ID/hidden-card guards.
- The age fields already had empty values but CSS-visible placeholder text suggested 0 and an upper default. Removed the placeholders, distinguished explicit zero from All, and exercised shared reset, quick-minimum, unbounded, invalid and cross-report behavior. In Top Ads, sorting and unrelated saved-session notifications replaced the scroll container. The browser reproduction reset its inner vertical and horizontal positions from 250/160 to 0/0. The hotfix retains that container, ignores unrelated row refreshes and preserves the current table page on same-session background updates. Explicit pagination can start the table page at the top. Fixture coverage uses delayed thumbnails and 100, 500 and 1,000 saved ads.
- On the exact live public advertiser search, v2.8.1 saved and displayed all 29 discovered ads: 16 images, 11 videos and 2 carousels. The public keyword run also reconciled all 29 IDs (17 images, 12 videos). Both retained partial status when Meta stopped rendering. These guest sessions did not reproduce the owner's exact nine-video count or exercise their authenticated profile. The package is an isolated candidate and requires publication approval.
- Static, unit, brand and tracking checks passed alongside all 34 Chromium regressions and targeted checks with the ZIP extracted. The prior updater installed and verified all 107 candidate files in disposable storage using intercepted release metadata. The 368,955-byte ZIP matches runtime commit `4717b8d99e85bbe3d5e895c47aefe72607d97fb4`, SHA-256 `31629f3660dc3c1f4968dc9d7ca539c0eb30382eb57cd0e3e381c69d52a3d342`. Its diagnostic build fingerprint `516fc5feea4d3b6faa9db48d7a615649ef3007e31c355ce5a8f9642990da0b0c` matches both final guest runs. Cloud artifacts include the exact search, filter settings, trace summaries and ID reconciliation evidence. Run `npm run test:browser -- --research-hotfix` for the focused regression cases.

## 2026-12-08 (PKT) — Final AGENTS + MASTER consolidation

- Owner revised the earlier continuity arrangement: integrate rolling MEMORY with AGENTS and chronological SESSION with MASTER, retaining only two primary agent-knowledge files named `AGENTS.md` and `MASTER.md`. This supersedes the earlier filenames and mapping recorded immediately below.
- Migrated the current checkpoint, startup sequence, existing Windows working-directory instruction and project-specific engineering rules into AGENTS.md. Migrated the entire authoritative master and all prior history into MASTER.md with an index and a distinct newest-first historical section. Historical references to old filenames describe past events, not current operating instructions.
- Removed the old `MASTER_CLAUDE.md` and `SESSION_HISTORY.md` paths after migration and updated internal documentation links. Kept public/release/specialist references and the original history in Git. No extra MEMORY.md or SESSION.md. Starting main: `034016bb31981924fcc252489a7a0b86d7671be1`.
- This is a documentation-only operation via the GitHub connector; no runtime, version, dependency, permission, release or local browser changes. Check actual Git status/HEAD in future sessions and use AGENTS.md as the first entry point. Preserve the previous v2.8.0 tag and evidence.

---

## 2026-12-08 (PKT) — Cross-agent continuity and two-file knowledge policy

- **Objective and environment:** The owner supplied the Universal AI Agent Master Protocol for future local/cloud, tool-agnostic sessions and asked to update existing Markdown files so a fresh agent understands the complete ongoing project. This documentation-only maintenance used the GitHub repository connector; no local Windows environment, browser profile or live Meta session was accessed. Starting main: `bd9b52aa138b9c6861b693b3e967f322c0a72150`.
- **Decision:** Retain the established filenames `MASTER_CLAUDE.md` and `SESSION_HISTORY.md`. The master doubles as MASTER and rolling MEMORY through an explicit current checkpoint; the history fulfills SESSION. Existing `AGENTS.md` remains the stable instruction entry point. Do not create duplicate MASTER.md, MEMORY.md or SESSION.md, or duplicate the owner's full universal protocol. The master directs future agents to read both primary files and reconcile actual code/Git before continuing.
- **Changes:** Added startup/resume sequence, project-specific protocol mapping, current objective/version/release/last baseline, completed work, next action, user decisions, unresolved evidence boundaries, verification, paths and approval state. Consolidated operative design tokens and current geometry, chart formulas and interactions, destination classification and ranking rules, reference/license decisions, audit and benchmark methodology into master from the existing guides. The existing 67 dated historical headings and their text remain intact; this entry records the new policy. Existing specialist/public guides, references, notices and release records remain available and were not deleted.
- **Release state:** v2.8.0 remains the completed stable runtime; no new release or version bump. Preserve the approved visual system. Recheck actual Git state at every new session; the pre-update baseline above is not a claim about future HEAD. Future work begins only with the user's next authorized objective, not an invented redesign or deferred feature.
- **Verification scope:** Documentation preservation and Git tree/commit scope are checked for this update. Previously recorded browser/regression/updater evidence belongs to the published v2.8.0 runtime; this docs-only update does not represent a fresh Chromium run. No live Meta writes, installs or dependency changes. Native picker and authenticated Meta limitations remain.
- **Handoff rules:** After substantial work and at major milestones refresh the rolling checkpoint rather than accumulating stale status; record meaningful decisions, errors, evidence, measurements and remaining steps in this history. Keep permanent contracts in master. Report actual local/committed/pushed/published state and do not treat cloud workspace files as remotely saved. Use approved direct non-forced main integration; authorization for one release is not blanket permission for future releases. Preserve old evidence, storage compatibility and rollback points.

---

## 2026-12-07 — Published Meta AdOps Toolkit v2.8.0

- Published v2.8.0 at 20:18:13 UTC (December 8 at 01:18:13 PKT). The owner authorized a direct, fast-forward update to main. Tag `v2.8.0` points to `f2ba932c5b3ac493a406566a4db230c8eb21eb33`. The commit consolidated knowledge and preserved the approved runtime tree byte for byte. No pull request was created. [Release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.0) · [Production ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.0/meta-adops-toolkit-2.8.0.zip) · [Checksum](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.8.0/meta-adops-toolkit-2.8.0.zip.sha256)
- The Cloud GitHub CLI could create the draft but the asset host returned HTTP 401. An isolated GitHub Actions run with repository-scoped contents permission attached the hash-checked files to the draft. GitHub’s uploaded sizes and digests matched before promoting the release to latest. Removed the temporary upload branch afterward. The uploader was never part of main or the production ZIP. [Upload run](https://github.com/IamAhmad-R/meta-adops-toolkit/actions/runs/47909709824)
- Verified public ZIP integrity, the sidecar, and GitHub’s digest. The 367,861-byte ZIP SHA-256 is `d7b5730a7f3a0935cae1bccf606ec853ac4dcf048035e6f51f7b2b9d52b47630`. All 107 runtime files matched the tag and approved package. The root manifest differs from v2.7.1 only in version.
- The real published v2.7.1 extension detected v2.8.0 in Settings using public GitHub responses in Chromium. The updater validated and installed all files into a disposable folder fixture and cleared the journal. Reloading the public package from the same installation path and Chromium profile retained theme, downloader and sync preferences, the saved column preset and IndexedDB research. Native desktop folder selection and live Meta behavior remain outside this verification. [Verification method](docs/verification.md#v280-publication-verification)

---

## 2026-12-07 — v2.8.0 release preparation and approval

- The owner froze the approved layout and requested only four Landing Pages refinements. Missing destinations left competitive positions but retained counts, sorting scope, CSV and exact Show ads. The promoted chart became collapsible, its calculations stayed fixed, and detail age meters reached 11 CSS pixels. Direct Open and Copy buttons were considered for each row. Details retained them to keep the 11-column table compact.
- Verified that v2.7.1 was the latest public release and v2.8.0 was unused. Bumped manifest, npm and lockfile versions, and advanced the Ads Library content build marker for the already-approved downloader styles. Staged a root-manifest ZIP with 107 files from candidate `22db958667b07c116289ea9f59f8ed951d4d2369`, checksum `d7b5730a7f3a0935cae1bccf606ec853ac4dcf048035e6f51f7b2b9d52b47630`. The old and candidate manifests differ only in version.
- Static, unit, brand, tracking and all 32 Chromium checks passed. The extracted production ZIP passed focused chart and destination checks. The published v2.7.1 updater accepted the exact candidate via a mocked GitHub response, wrote and verified the 107 files in a disposable folder and cleared the pending journal. Six light/dark comparison pairs show only the changed Landing Pages states.
- The owner then approved direct publication to main and asked to preserve the design, engineering, verification and rollback decisions in the repository before publication.

## 2026-12-07 — Chart Intelligence final layout and Landing Page Intelligence

- The owner accepted the chart types and data contracts, then requested better density and contrast. The continuous gray-leaning expression became a stepped mint scale with separate zero, positive and outside treatments. The Calendar gained adaptive widths for 30, 90 and 180 days, and advertiser meters gained readable depth. Format bars show percent labels when space permits. Trends reuses Overview's seven bands and six thresholds, dropping its separate broad groups.
- The previous Landing Pages layout rendered repeated per-URL ad tables and paginated observations. The new rank list paginates destination groups and reserves media for Gallery. It retains meaningful URL query values, path case and fragments, separates exact hostnames and offers conservative route-type labels. Availability tiles replaced an inferred-type distribution because route coverage varies. Details retain full URL, age/status controls, and formula-safe CSV and exact Gallery actions remain available.
- A Chromium assertion still expected an inline destination URL and a rendered thumbnail. Updated it to open Details, verify the safe link and select Show ads, preserving the actual operational assertion under the new flow. Gallery explicitly focuses the selection summary on arrival. Changing sessions clears exact IDs.
- Verified both themes at 1280/1440/1920 CSS px, five heatmap levels with legend contrast of at least 4.60:1, and exact counts for 100, 500 and 1,000 ads. Those fixtures produced 47, 191 and 351 distinct destination URLs across seven hosts. In five-run fixture medians at 1,000 ads, Landing Pages readiness moved 254.1 → 202.6 ms and Trends 232.8 → 215.6 ms. Shared-cloud contention makes the numbers indicative. The focused offline gallery includes 80 PNGs and 32 comparison pairs. The approved Budget Calculator stayed byte-identical.

## 2026-12-07 — Chart Intelligence preview

- The owner approved the final v2.8 design polish and requested native analytical depth without another redesign. Inventoried the existing charts and reviewed executable examples and licensing from Bklit UI, Evil Charts, Tremor, Nivo, ECharts, shadcn/ui, Recharts and Visx. Adopted focused patterns and retained native HTML/CSS/SVG. No dependency or production permission was added.
- Kept the compact Overview ring and domain-correct metrics. Consolidated Trends daily/weekly charts into a total, stacked or linear area timeline. Added cumulative age thresholds, format × age, comparative format cohorts and UTC calendar. The matched research populations and date exclusions remain visible. Chart marks carry exact associated Library IDs. Ordinary URL filters stay persistent, while chart modes and IDs stay in memory. Saved comparisons gained sample scope and overlapping status-change disclosure. The Budget Calculator separated daily and lifetime shares.
- The budget fixture caught a renderer error when lifetime amounts had crossed the runtime message boundary as decimal strings but the percentage calculation expected BigInt. Converted the serialized values explicitly in the UI and verified the fixture amounts in both themes. The calculation engine stayed intact.
- Matched 1,000-ad medians for Trends moved 258.9 → 279.5 ms and the reported-active filter 45.0 → 46.5 ms. Cold Overview was slower in the concurrent run and the difference reversed in the quieter repeat, so the evidence did not support a broad startup regression or improvement claim. The full Chromium suite and focused exact-ID, missing, zero and filter assertions passed. The offline review included 86 PNGs and 38 comparison cases. Deferred the brush, advertiser-week matrix and optional Overview status strip. Ruled out unsupported survival curves and performance scores.

## 2026-12-07 — V2.8 final visual polish

- Used the approved preview as the comparison baseline. Increased ring weight with exact, invariant arc lengths, and used hover/focus to emphasize the current segment. Improved advertiser readability with mint bars. Standardized the seven duration colors, popup selection underline and secondary-control borders. Replaced uneven thumbnail/text layout with contained gallery media and a stable action footer. Reduced Top Ads filter height, keeping sorting, date, age and search controls. Relabeled configured budget periods and shared the ABO lavender/CBO mint semantics.
- Delivered 38 paired capture cases. In the quiet six-profile fixture repeat, cold popup identity took 205.8 → 184.9 ms and warm identity 178.4 → 182.1 ms. Cold Overview took 203.5 → 188.6 ms and warm Overview 172.7 → 169.1 ms. The changed layout was accepted as the foundation for Chart Intelligence. Version and production permissions stayed at v2.7.1 during preview work.

## 2026-12-07 — V2.8 UI/UX and analytics preview

- The owner requested the visual identity from the supplied reference, while retaining the toolkit's work surfaces and approved protections. Adopted warm white, graphite, lime and pastel with locally bundled Plus Jakarta Sans. Rejected the reference’s illustrative winning-ad and survival claims and removed the decorative Creative Watchlist. Kept the collection ring, operational tables, clear actions, brand Open buttons and green detection treatment. Tracking navigation brings the existing evidence disclosure into view.
- Corrected audit findings at their source. Matching cards separated from session-wide coverage and Meta’s reported estimate. Stable format colors replaced order-dependent hues. The decorative orange final period became a single semantic series. Creative format drill-down moved from implicitly active/dated Top Ads to Gallery, preserving exact eligible observations. Date periods became consecutive with explicit zeros and exclusions. Name-only advertiser observations stayed outside verified rankings.
- Preserved popup storage and existing tracker optimizations, Settings switches, Column Preset synchronization and Graph safeguards. Styled the shadow-root reporting and Creative Downloads surfaces without changing their contracts. The preview review matched 272 comparisons across the 68 audited groups and was verified with an offline gallery. No authenticated Meta checks were claimed during this cloud work.

## 2026-12-07 — Full v2.7.1 visual audit

- The requested baseline was actual GitHub main `271103654ae8475c24563ca03325e708b979b219`, with extension contents matching the published v2.7.1 tag. Inventoried source, set up persistent Playwright Chromium with no production edits and used isolated repository fixtures for Meta and update operations. Native toolbar and menus required headed capture. The inventory contains 355 PNGs and represents all 68 source-defined surface groups in both themes, with open gaps explicitly recorded.
- Found that active and advertiser cards could disagree with nearby filtered charts because their scopes differed. The final launch bucket was always orange by CSS rather than reporting a data event. Format hues could change when sorting counts. A format drill-down could lose otherwise matching ads to the dated and reported-active Top Ads defaults. Confirmed the separate verified Page-ID and name-only paths and the seven inclusive age bands. Identified the need for separate internal scroll captures even when a document screenshot is marked full-page.
- Documented fixture, coverage and operating-system limitations. The visible native folder picker was dismissed. Mutating flows used mock responses. The offline audit packaged original PNGs and inventories and verified links, dimensions and checksums. Large archive delivery was addressed with an authenticated Cloud download and a workspace-file fallback. Public GitHub release assets are distinct from preview review archives.

## 2026-12-07 — Published Settings corrections in v2.7.1

- Aligned the six Feature Management rows, including the dependent pixel-detection switch, and added compact descriptions. The pixel title previously started 28 px farther right because it was rendered in a separate indented row.
- Fixed Ads Manager grid stretching locally. At 1440 px, collapsed Creative enhancements went from 478 px to 153 px. Speed and refresh now stays 478 px when the key list opens. All 82 visible keys and the responsive list columns remain available. Long destination identifiers wrap in narrow settings.
- Verified that pixel detection and all three Personalised destinations opt-outs already default to enabled when preferences are missing. Settings now reads the shared destination fallbacks and reflects changes made in other tabs. Playwright verified persisted false preferences and the Find Brand Ads dependency with isolated profiles.
- The final v2.7.1 package passed all 32 Chromium checks, plus static, unit, brand and tracking checks. Playwright verified both themes at 390, 650, 1120 and 1440 px. The 104-file, 350,133-byte download matched the tested ZIP and tagged commit `31339aca7d1ec22dee1417f4e3a205d3cedd8b44`. The manifest differs from v2.7.0 only in version. [Release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.7.1) · [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.7.1/meta-adops-toolkit-2.7.1.zip) · [SHA-256](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.7.1/meta-adops-toolkit-2.7.1.zip.sha256)
- The live v2.7.0 updater identified v2.7.1 and verified all installed files in isolated Chromium. The upgrade preserved extension identity, saved research and ads, presets, brand mappings, and explicit off values for pixel detection and all three destination opt-outs. The native desktop picker remains outside this verification.

## 2026-12-07 — Published Meta AdOps Toolkit v2.7.0

- Published the approved v2.7.0 package from commit `c4d1d0c935df336007f8385257f86478cec73919`. The 104-file ZIP is 349,765 bytes. The public download, checksum sidecar, GitHub asset digest, tested ZIP and tagged extension contents matched. The manifest differs from v2.6.3 only in version. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.7.0) · [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.7.0/meta-adops-toolkit-2.7.0.zip) · [SHA-256](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.7.0/meta-adops-toolkit-2.7.0.zip.sha256)
- Static, unit, brand, tracking, all 32 Chromium regressions and both-theme popup and desktop assertions passed against the exact release ZIP. All network fixtures avoided live Meta writes.
- The live v2.6.3 updater found v2.7.0 and validated the public package before installing all 104 files into isolated browser storage. Reloading the upgraded extension in the same Chromium profile preserved its identity, saved ads and research, reporting presets, brand mappings and preferences. Settings in v2.7.0 reported it was up to date. Native desktop folder picker interaction and live tracker delivery remain outside this verification.

## 2026-12-07 — V5.4 design and v2.7.0 release preparation

- Integrated the approved Purse-inspired research dashboard, popup and shared workspace styling in production. The system uses local Plus Jakarta Sans variable WOFF2, warm-white and charcoal surfaces, lavender and peach gradients, and purple and orange accents. The popup retains compact platforms, detection, Copy ID, and Deep Discovery. [Design system](DESIGN.md)
- Rebuilt the overview around coverage, format distribution, launch activity, seven longevity bands and advertiser rankings. Charts use collected records, retain unknown formats and missing launch dates, and drill into filtered rankings. The decorative Creative Watchlist was omitted. Creative Gallery and all other dedicated research reports remain available. [Release notes](docs/release-v2.7.0.md)
- Reproduced both column-picker races in the pre-V5.4 build. Discovery now waits for native scroll acknowledgement and populated catalog data. Virtual capture keeps a temporarily empty marked-busy viewport pending within a shared bounded budget. Both fixes passed delayed-render fixtures.
- Preloaded WOFF2, overlapped independent popup startup requests, deferred the 251-option country menu, started the authorized scan while its display module loads, and removed redundant dashboard initialization work. The matched test used 20 cold and 32 warm observations per build and surface. Median cold readiness was 360 → 262 ms desktop and 388 → 256 ms popup. Warm readiness was 182 → 186 ms and 191 → 204 ms. The owner accepted the 56–60 ms warm shell paint delay.
- The approved preview passed three consecutive 32-check Chromium runs, with static, unit, brand, tracking and visual checks. Playwright covered widths 380 and 440 for the popup and 1280, 1440 and 1920 for the desktop in both themes. Eight of ten viewport images matched the prior candidate pixel for pixel. The other differences were within fixture thumbnail bounds. Release preparation changes only the production version and Ads Library content refresh marker. Native desktop updater picking and live tracker delivery remain outside controlled verification.

## 2026-12-05 — Published Meta AdOps Toolkit v2.6.3

- Fast-forwarded main and published `v2.6.3` at `a48677b027cbb89455c2a977a07e16590465534a`. The release includes bounded updater retries, byte-verified incremental installations and recovery, and Shopify Snapchat and Merchant Center configuration detection. Chrome permissions remain unchanged. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.6.3)
- Manifest, unit and brand checks passed. The final Chromium suite passed all 32 checks, including the 880-ID recovery fixture. An earlier Shopify test could query the summary before the popup mounted it. The test now waits for the rendered summary via DOM mutations. Six focused runs passed before the full rerun. Production code and package bytes stayed identical to the verified preview.
- Downloaded the published 102-file, 271,952-byte ZIP and checksum. The ZIP matched GitHub's digest, the checksum sidecar, the preview archive and every production file in the tag. Its SHA-256 is `3f9eb37378ac41f3107f201c7d216fb09180ca7bdc3e8ffecd9cb705307af941`. [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.6.3/meta-adops-toolkit-2.6.3.zip) · [SHA-256 file](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.6.3/meta-adops-toolkit-2.6.3.zip.sha256)
- The installed v2.6.2 updater found the live v2.6.3 release and accepted its metadata, package length, digest and manifest. The downloaded build installed and reloaded in isolated Chromium. The controlled filesystem check matched all installed files, removed a verified obsolete file and preserved an unrelated file. Native desktop picker behavior and live tracker delivery remain outside the verification.

## 2026-12-05 — Shopify-native Snapchat and Merchant Center detection

- Reproduced the gap against v2.6.2 using a fresh public Nutrifactor HTML capture and a sanitized fixture. The old Shopify parser recognized Meta, TikTok and Google's `google_tag_ids`. It had no route for Snapchat app `2556259` and did not read Merchant Center destinations from Google's `gtag_events[].action_label`. A separate ColourPop capture contained the same Snapchat app ID with a different UUID. [Snapchat Shopify integration](https://forbusiness.snapchat.com/resources/shopify) · [Google destination prefixes](https://developers.google.com/tag-platform/devguides/existing)
- The bounded Shopify pass now accepts observed app identities and recognized configuration fields. Snapchat requires the recognized APP record and a valid UUID. Google reads only the allowlisted tag and action-destination fields, strips conversion labels and labels its Merchant Center IDs separately. Valid JSON is parsed without executing storefront code. Malformed app records are isolated. Strings from unrelated apps, custom-pixel records and generic UUIDs cannot establish Snapchat evidence.
- The public HTML replay went from five to seven expected identifiers. Meta `583645616123545`, TikTok `D2VT0J3C77UEPCPINF90`, GA4 `G-G24SGLSPR9`, Google Ads `AW-18553660855` and Google tag `GT-PBN5JVJF` remained present. Snapchat `7224a3ae-d885-4dbb-97f5-49ab04fa992b` and Merchant Center `MC-TPF7K69NGD` were newly recovered. Tracking Details remains collapsed on launch, and the advertising badge counts four platforms. The popup regression also checked navigation clearing and the Merchant Center Copy ID control.
- A separately intercepted inert Snapchat loader loaded in the no-blocker profile and Chromium recorded `ERR_BLOCKED_BY_CLIENT` under uBlock Origin Lite Basic, Optimal and Complete. The source scan confirmed Snapchat configuration in all four modes. Storefront scripts and subresources were suppressed for the public HTML replay. Runtime delivery and the full uBlock Origin extension were outside this verification.
- In 20 alternating Chromium measurements per mode, inspection round-trip medians ranged from 4.33 to 4.72 ms before and 4.66 to 5.23 ms after. The observed ranges overlapped. Positive sampled renderer heap deltas were roughly 0.67 MB on both builds, with garbage collection visible in other samples. No new requests, script injections, permissions or background work were added.
- The combined v2.6.3 preview source was `61bf57de5001e546b0a1c20d6216e5a688256127`. The ZIP contains 102 production files, is 271,952 bytes and has SHA-256 `3f9eb37378ac41f3107f201c7d216fb09180ca7bdc3e8ffecd9cb705307af941`. Archive CRC and byte-for-byte comparison with the committed extension tree passed. The v2.6.2 updater accepted the preview metadata and ZIP. The extracted preview installed and reloaded in isolated Chromium. v2.6.2 was the published release at this checkpoint.

## 2026-12-05 — v2.6.3 updater preview

- The published v2.6.2 updater made one attempt for each ZIP download. Three cold Chrome profiles and three warm follow-ups reached the public API and followed GitHub's HTTP 302 to `release-assets.githubusercontent.com`. Existing grants covered the route and Settings performed the request directly. The reported live first-attempt failure was not reproduced. A controlled Chromium connection reset exercised recovery. The updater now retries transient GitHub GETs twice, respects rate-limit waits, resolves a fresh asset redirect and protects competing Settings tabs with a lock.
- Sequential directory traversal and opening, writing and closing unchanged files dominated the baseline write stage. The real Chromium filesystem pilot measured write medians of 615.4, 530.5, 513.1, 582.3 and 527.5 ms at 1, 2, 4, 8 and 16 cached writers. Four remain the default. Per-operation directory caching, byte comparison and verified skips reduced the 100-file incremental case from 696.2 to 438.6 ms over five matched trials per build. It avoided 92 writable streams and reduced directory lookups from 163 to 30. The 80- and 200-file incremental tests were 36.3% and 43.3% faster. Full-install ranges overlapped. Mocked timings measured JavaScript overhead separately, and sampled heap results do not establish a memory improvement.
- A local IndexedDB recovery record precedes writes. Successful updates verify the data files and managed removals, then write and verify the manifest before reloading. A failed write stops new work and drains open streams before rollback. Automatic cleanup requires a same-folder, same-version verified inventory and unchanged content. Unknown or locally modified files are preserved. The archive and manifest checks run before any disk writes. Extension permissions and production dependencies are unchanged.
- Manifest, unit and brand checks passed, including 18 updater checks. The full combined Chromium run passed 32 checks, including the slow 880-ID fixture and the Shopify popup. An earlier toolbar popup open failure cleared on rerun. The three updater Chromium checks passed again after the final cache-only change. The first ZIP attempt keeps normal caching because forcing a fresh download added warm response-body overhead. Only retries bypass the cache. All three cold and three warm live samples from the final build recovered the published 99-file package without retry.
- The exact combined preview was independently byte-checked after installation in Chromium OPFS. Cleanup removed one verified obsolete file and preserved the unrelated fixture file. The isolated unpacked extension reloaded successfully. The native desktop folder picker and write timings for a user-selected Windows folder remain unverified.

## 2026-12-05 — Published Meta AdOps Toolkit v2.6.2

- Fast-forwarded main over the verified remediation branch and published `v2.6.2` at `954c5489ef316444629555d892b44796309b8b5f`. Graph writes are single-submission, uncertain outcomes require Ads Manager review, and reduced duplicate plans need explicit confirmation. Live creative replacement is temporarily disabled. Read-only carousel placement review, the serial carousel flow, and existing media and collection tools remain available. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.6.2)
- The final release-source checks passed `npm run check`, `npm test`, `npm run test:brand`, all 30 Chromium checks, the original audit harness, nine independent functional probes, and public HTML replay across no blocker and all three uBO Lite modes. The audit fixture measured client submission behavior. Authenticated live verification remains outstanding, and fixture runs performed no live Meta mutations. MAT-007 restore optimization remains deferred based on the measured 80 MiB restore, and MAT-008 carousel serialization remains intentional.
- Rebuilt the 99-file, 265,062-byte ZIP from the tag using the preview entry timestamp. The archive is byte-for-byte identical to the preview. The SHA-256 is `8ecbd4793d287d0bce5983d4b00cd814ffd9cdf359df52a494b42dd3a5e65c2c`. The downloaded GitHub ZIP passed CRC, exact tagged-file verification and integrity checks against the published sidecar and GitHub digest. It contains only the production allowlist. The manifest differs from v2.6.1 only in version. [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.6.2/meta-adops-toolkit-2.6.2.zip) · [SHA-256 file](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.6.2/meta-adops-toolkit-2.6.2.zip.sha256)
- Installed the downloaded package in isolated Chromium. The v2.6.1 updater accepted the real GitHub metadata, ZIP length, digest and package manifest. This follow-up records verification without changing the tagged production tree.

## 2026-12-05 — v2.6.2 audit remediation preview

- Verified the published v2.6.1 extension at `a63ae8e6` and used the matching production tree from `198101f` as the implementation baseline. Kept the existing local files and prepared the changes on `codex/v2.6.2-audit-remediation`.
- MAT-002 now separates safe reads from writes before any retry decision. Graph writes and reads with `retry:false` are single-attempt. Ambiguous transport, upstream and response failures produce an unknown outcome. The original evidence shows client resubmission in a fixture. Actual duplicate Meta assets remain unverified.
- MAT-003 keeps valid source rows and requests confirmation of a reduced duplicate plan. New ads stay PAUSED. MAT-010 scopes progress and confirmation to the active popup operation and checks the extension service-worker sender. MAT-006 retains available preview rows in request order and reports unavailable rows. MAT-001 shares a protected CSV cell encoder while keeping typed numbers and pre-existing CSV structure.
- MAT-005 blocks both in-place replacement entry points. Read-only carousel placement review remains available and MAT-004 validates every card before conversion. The serial converter and its per-item decisions remain intentional under MAT-008. MAT-009 retains prior and new creative IDs on a partial result. Enhancement readback reports verification independently of application, and a failed post-reuse create no longer triggers a fresh-story create.
- The isolated v2.6.1 baseline reproduced the Google Tracking details race at 28 passing and one failing browser check. The candidate assertion waits for the three Google evidence rows. Focused Chromium confirmed legitimate confirmation messages, zero writes before approval, safe CSV copy/download, and eventual evidence rendering. The live Chrome connector reported local browser access unavailable for this chat.
- Final checks passed Node, brand and three complete Chromium runs at 30/30 each. The 500-ad matched streaming check persisted the same ordered IDs in 9.133 s and 9.221 s. The slow dropped-reply fixture saved all 880 in each full candidate run. Cutoffs, final batches, cancellation and clean completion reporting stayed covered. The extracted preview also passed public replay with no blocker and uBO Lite Basic, Optimal and Complete.
- The collector, native pagination, exact ID persistence, tracking code, media tools, manifest grants and updater stayed outside the production change. MAT-007 is deferred. The matched 80 MiB restore preserved all 500 IDs with 27.75 ms candidate median parsing, 504.25 ms to visible success and 169.13 MB peak sampled JS heap. P2-01 and P2-03 remain deferred pending native evidence. The earlier audit's mock recorded three write submissions on the baseline and one on the candidate; no production assets were written.
- Local preview commit `295bbb081d1cb868adce143998f989b28a2e5907` archives 99 files, 265,062 bytes, SHA-256 `8ecbd4793d287d0bce5983d4b00cd814ffd9cdf359df52a494b42dd3a5e65c2c`. The extracted ZIP installed in Chromium and passed exact allowlist, manifest, archive and v2.6.1 updater fixture checks. v2.6.1 was the published release at this checkpoint.

## 2026-12-05 — Published Meta AdOps Toolkit v2.6.1

- Published the verified Unslop refinement and Google Ads detection under tag `v2.6.1` at commit `a63ae8e6dff6fda32ac0a87012c9a94132797caa`. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.6.1)
- The published ZIP has 99 production files and is 264,192 bytes. Published v2.6.0 was 262,691 bytes and the reviewed preview was 263,430 bytes. The ZIP SHA-256 is `b7c4d1a0d973029b06ef2ded5539e6a1d6cbd0ef55a1f14bea9b12d6ab451737`. The downloaded ZIP matched the local archive, GitHub's digest, the published checksum and every file in the tagged extension tree. CRC and artifact exclusion checks passed. [Production ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.6.1/meta-adops-toolkit-2.6.1.zip) · [SHA-256 sidecar](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.6.1/meta-adops-toolkit-2.6.1.zip.sha256)
- Installed the downloaded artifact in an isolated Chromium profile and verified all six bundled logos and the pixel detection preference. The published v2.6.0 updater accepted the live GitHub release metadata, asset size and checksum, archive and manifest. The public Nutrifactor HTML replay also showed a native toolbar badge of 3 after dismissal and displayed the three expected IDs in the real toolbar popup.
- The Deep Research milestone and checkpoints `342ded8`, `f2935d9`, `41316f3`, `aec8a0d` and `v2.3.2` remain in place. Phase 2C remains experimental. The release does not change live collection behavior, and the fixture benchmark cannot establish overall live collection speed.

## 2026-12-05 — Google Ads detection and Unslop v2.6.1 verification

- **Reproduced.** Fresh public homepage HTML from Nutrifactor, Ace Blend and Shopbrumano exposed Google Ads IDs in Shopify's Google & YouTube app. v2.6.0 ignored that app's serialized tag list and did not inspect standard Google `dataLayer` commands in MAIN. Brooklinen exposed two Ads IDs through different mechanisms, and v2.6.0 found only the pre-existing loader reference. A valid runtime-only command independently reproduced the second gap.
- **Detection.** Parse the verified Shopify app's `google_tag_ids`, inspect recognized Google configuration calls and consent-deferred markup, and read up to 64 recent commands per accessible same-origin scope. Only the command, tag ID or `send_to` destination fields are eligible. Keep AW, GA4, GTM and generic Google tags distinct, limit and deduplicate the output, and keep a single Google Ads badge count regardless of how many IDs are present. No new injections, permissions, hosts, requests or tracking events.
- **Public source and Chromium replay.** The live retrieval was limited to public homepage HTML. Replays suppressed storefront code and network resources. With no blocker and with uBlock Origin Lite 2026.1127.1828 in Basic, Optimal and Complete, the matched v2.6.0 and v2.6.1 parsers produced the following Google Ads IDs:

  | Storefront | v2.6.0 | v2.6.1 |
  | --- | --- | --- |
  | Nutrifactor | None | `AW-18553660855` |
  | Ace Blend | None | `AW-775753552` |
  | Shopbrumano | None | `AW-874487163` |
  | ColourPop | None | `AW-727142071` |
  | Brooklinen | `AW-930458877` | `AW-930458877`, `AW-973522331` |
  | Allbirds snapshot | None | None. GTM evidence remained visible. |

- **Blocker control.** A separate synthetic loader was locally fulfilled with no blocker and returned Chromium's `ERR_BLOCKED_BY_CLIENT` in all three Lite modes. The computed Ads IDs in local commands and the consent-deferred ID were still detected. Classic uBlock Origin was unavailable on the Chromium test host. No user profile settings or filtering rules changed. The storefront results establish visible configuration only. Runtime tags, consent, cross-origin frames or blockers can hide all observable evidence. Neither observed markup nor a timing entry verifies conversion delivery. Nutrifactor's Meta `583645616123545` and TikTok `D2VT0J3C77UEPCPINF90` remained visible in all four profiles.
- **Unslop refinement.** Shipped the reviewed compact layout with 16 px green checks, Copy ID next to the ID, aligned Open controls, keyboard-accessible menus, detected-first order, collapsed secondary disclosures and a compact Deep Discovery action. Kept the existing native badge and themes. At 380 px the matched two-platform fixture's identity header shrank from 79 to 66 px, its detected group from 162 to 131 px, and Advertiser Discovery moved from y505 to y461. The six-platform group shrank from 431 to 339 px. The 380 and 440 px renders in both themes retained the Open column and showed no horizontal overflow. [Design verification](DESIGN.md#v261-unslop-refinement)
- **Verification.** `npm run check`, `npm test`, `npm run test:brand` and all 29 Chromium checks passed, including the original 28 and one new popup and badge check. The separate uBO Lite replay, loader fixture and final render audit passed. The Google Ads fixture verifies two IDs in one detected row, a native badge of 1, and no badge count for GA4, GTM and generic Google tags.
- **Matched popup benchmark.** Chromium 158 used 12 measured opens per build, alternating the order and excluding the first open in each profile. Values below are medians with observed ranges in parentheses. The reviewed preview's earlier run measured 134.6 ms identity, 159.7 ms first evidence and 3.77 MB heap at identity. The measurements varied between runs and the matched ranges overlap. Six monitored idle windows showed no worker calls after the bounded follow-up. These benchmarks cover synthetic popup opens.

  | Measurement | Published v2.6.0 | Unslop preview | v2.6.1 |
  | --- | ---: | ---: | ---: |
  | Visible identity, ms | 146.53 (119.97–262.80) | 167.88 (137.17–304.44) | 177.91 (142.26–225.08) |
  | First pixel result, ms | 169.75 (131.55–282.31) | 201.62 (160.20–321.41) | 205.94 (167.53–278.61) |
  | Renderer heap at identity, MB | 3.76 (1.93–4.98) | 3.79 (1.99–5.04) | 3.79 (1.94–5.02) |
  | Renderer heap at first result, MB | 3.82 (1.99–4.44) | 3.84 (2.00–5.10) | 3.85 (2.00–5.09) |

- **Scope and files.** Production detection is in `src/brand/pixels.js`, `pixel-scan.js` and `ui/tracking-details.js`. The retained preview includes the popup CSS, markup and Find Brand Ads controller, shared controls and copy symbol, and targeted polish in Analytics, Column Presets and Settings. Test changes cover runtime and static fixtures, the real popup and native badge, passive storefront replay, rendered UI checks and the matched popup benchmark. The manifest differs from v2.6.0 only in version. The Deep Research reader, Meta API operations, and updater code were outside the change. Phase 2C remains experimental.

## 2026-12-04 — Published Meta AdOps Toolkit v2.6.0

The release tag `v2.6.0` resolves to `9dea92038f6e55c7469c5207a09e4d8869078db9`. The published ZIP contains 99 files and is 262,691 bytes, up 6,928 bytes (2.7%) from v2.5.0. Its SHA-256 is `325365564029bb169f2930abbc07e56899829c270aaa24bd790a76fe5805e821`. The downloaded archive passed CRC, matched the local ZIP and published checksum, and matched every file in the tagged extension tree. The v2.5.0 Toolkit updater accepted GitHub's published release metadata and ZIP. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.6.0) · [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.6.0/meta-adops-toolkit-2.6.0.zip) · [SHA-256 file](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.6.0/meta-adops-toolkit-2.6.0.zip.sha256)

The exact published archive installed in a disposable Chromium profile with all six logos and the default pixel preference. Manifest permissions match v2.5.0. The native reload check passed after switching its assertion to the visible badge through Chrome's Extensions page. Preserved Deep Research checkpoints `342ded8`, `f2935d9`, `aec8a0d` and `v2.3.2`. Phase 2C stays experimental.

## 2026-12-04 — Pixel detection and X Ads Repository verification

The public Nutrifactor homepage exposed both supplied IDs in the same Shopify Web Pixels Manager bootstrap. TikTok uses the app's serialized `pixelCode` field and Meta uses `pixel_id` with `pixel_type: facebook_pixel`. The v2.5.0 detector missed both because neither was present as a direct initializer or selected tracking resource in the replay. A development-only Chromium replay of the fetched Nutrifactor, Ace Blend and Brumano pages verified the installation evidence with no blocker and with official uBO Lite Basic, Optimal and Complete. An installed-extension run opened Chrome's native action on the replayed Nutrifactor origin, outside the persistent host permission list, and displayed both IDs with badge 2. Page scripts and subresources were blocked during replay. This establishes visible installation evidence. It does not measure native tracking delivery. The new scanner uses bounded isolated evidence, a narrow MAIN-world probe and one delayed sample on the same authorized document.

Find Brand Ads opens six independent platform tabs. X uses the official repository and a manual, copyable search term. The public X form accepts handles and exposes All countries and Last 12 months. A stable URL prefill was not verified. Detected rows use filled checks, include Copy ID, and precede the separate Possible and collapsed Not detected groups. Chrome's native tab badge counted two platforms across three distinct IDs in the popup dismissal fixture. It clears on navigation and preserves the downloader's global badge. No manifest permission fields changed. No audit remediation or changes to Deep Research collection logic were included.

The full Node suites and 28 Chromium regression checks passed. The deterministic delayed collector still saved and replayed all 880 fixture IDs. The matched v2.5.0-to-v2.6.0 popup benchmark measured a median 152.8 to 134.5 ms for website identity, 172.9 to 156.3 ms for first pixel evidence, and 3.56 to 3.75 MB of renderer heap at identity. Each build contributed 12 measured fixture openings. No monitored worker calls occurred in the sampled idle windows. The Hallmark finish review raised the row-level copy controls to 11 px and captures cover the updated light and dark popup at 380 and 440 px.

## 2026-12-04 — Published Meta AdOps Toolkit v2.5.0

The `v2.5.0` tag points to `c09d48e5cab5a31fe2497bd63b59e36d835a36f4`. The 255,763-byte ZIP contains 97 production files and has SHA-256 `b391919caa38f8dcfb28e2f0bfda0434b020131e58bd96fefe51278d306ff2d6`. The downloaded ZIP passed CRC, matched the checksum file, matched the local package and every file in the tagged extension tree, installed in temporary Chromium, and was accepted by the Toolkit updater. Both manifest permission lists match v2.4.0. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.5.0) · [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.5.0/meta-adops-toolkit-2.5.0.zip) · [SHA-256 file](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.5.0/meta-adops-toolkit-2.5.0.zip.sha256)

`npm run check`, `npm test`, `npm run test:brand`, all 27 Chromium integration checks, the focused popup screenshots and the matched benchmark passed. Hallmark's independent finish reviewer resolved both the count wording and focus-retention findings. The scoped static audit reported nine pre-existing spacing findings in the shared popup stylesheet. The standard collector recovered 880 synthetic ads after a dropped reply. Preserved `342ded8`, `f2935d9`, `aec8a0d` and the v2.4.0 tag. Phase 2C stays experimental.

The v2.4.0 ZIP was 245,262 bytes. v2.5.0 adds 10,501 bytes (4.3%). In 12 matched warm opens per build, median popup time to identity was 182.0 ms and 228.9 ms respectively. Median initial tag evidence appeared at 263.6 ms from the toolbar action, with a paired median of 28.9 ms after identity. Median JavaScript heap at identity was 3.50 MB and 3.72 MB. The sample ranges overlapped. Default operation uses one identity injection plus one pixel scan and at most one resource-only follow-up. With pixel detection off the popup skips the pixel injections. Neither build made the monitored worker calls during its three-second idle windows. These are synthetic popup measurements and do not quantify live collection speed.

## 2026-12-04 — Snapchat and browser-side tag inspection for v2.5.0

Find Brand Ads now opens five libraries with one combined Meta shortcut. Live Snap Ads Gallery populated its advertiser input when opened with `?advertiser=Spotify`. The gallery describes EU and other covered jurisdictions over the past 12 months. TikTok and Snapchat expose manual search through keyboard-accessible overflow menus. The compact view keeps the existing popup height, places long names within their own column, and leaves Deep Discovery available by scrolling.

The optional, default-on tag preference under Find Brand Ads uses the existing `activeTab` and `scripting` grants. The isolated scanner reads bounded inline configuration, tracking markup and existing Resource Timing entries. It returns validated IDs, evidence types and fixed-vocabulary event names. A single delayed resource-only pass can detect late activity, and a manual rescan stays on the authorized document. Closing the popup or disabling inspection cancels deferred work and drops the results. The focus regression verifies that arriving evidence preserves the same Copy ID control.

Public QA found Meta configuration and Google Ads request activity on Ace Blend and Allbirds. Brumano exposed a Meta loader, Google Ads configuration and GA4. Nike exposed Meta and TikTok configuration and a Snapchat loader. Example.com showed no tag evidence. The NHS page showed a visible consent choice and gated script markup, with no advertising tags visible during the inspection. ChatGPT returned HTTP 403 in the public QA browser. The synthetic conversation regression verifies the domain-derived ChatGPT name. These checks used a public QA profile. The existing authenticated Chrome profile was outside the verification after the connector returned kernel asset initialization error 3.

## 2026-12-04 — Published Meta AdOps Toolkit v2.4.0

The `v2.4.0` tag points to `95d012d8fb21cc8ea509464e837b0f857d48142e`. The production ZIP contains 94 files and is 245,262 bytes, up 9,632 bytes (4.1%) from the 235,630-byte Find Brand Ads preview used for the visual comparison. Its SHA-256 is `1501a7663652a839c94d4d689f33db4cdde69fd6e6c2d327efd3f9175f6ef0a8`. The GitHub download matched the local ZIP and checksum, and every file matched the tagged `extension/` tree. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.4.0) · [ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.4.0/meta-adops-toolkit-2.4.0.zip) · [SHA-256 file](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.4.0/meta-adops-toolkit-2.4.0.zip.sha256)

`npm run check`, `npm test`, `npm run test:brand`, all 26 Chromium integration checks, and the matched visual audit passed. The slow-pagination regression recovered all 880 fixture IDs after a dropped reply. The extracted release ZIP installed in a temporary Chromium profile with the default-on feature setting and four valid platform logos. The existing updater accepted the published release metadata. Historical authenticated collection limitations remain documented. Preserved the `342ded8`, `f2935d9`, `aec8a0d` and `v2.3.2` rollback checkpoints. Phase 2C remains experimental and outside production.

## 2026-12-04 — Find Brand Ads and cross-workspace visual refinement for v2.4.0

Find Brand Ads is now independently configurable in Feature Management and defaults to on for both new and existing installations. Switching it off hides the website and mapping UI, skips automatic site inspection, rejects new launch and discovery requests, and keeps saved mappings. Ad Library Intelligence, Deep Research, and the independently configured brand-link menu retain their behavior. Discovery tab listeners attach only while the worker owns a temporary sample. User-launched tabs remain outside that ownership.

Platform rows use four locally bundled SVG marks and distinguish confirmed identity, ambiguous identity and keyword or domain searches. The TikTok manual fallback remains available. Shared controls and focus styles carry through the Ads Manager and Ad Library popups, research reports, Top Ads, budget tools, Column Presets and Settings. The 380 px popup keeps Deep Discovery visible. Hallmark's finish reviewer verified the loaded preset screens and matched search-field height and contrast after recapture. See [design verification](DESIGN.md#v240-visual-verification).

The prior preview and candidate each ran ten measured Chromium popup opens after one warmup. Median toolbar-to-visible-identity time moved from 124.0 ms to 160.3 ms. Median popup renderer JS heap in use was 4,695,162 and 4,532,242 bytes. These synthetic figures include browser scheduling and test observation, and exclude live library loading. They do not establish the cause of the popup latency difference or a browser-wide memory benefit. No authenticated collection runs were repeated for this release.

## 2026-12-04 — Regular Chrome connector and SVG report

**Chrome connection.** A read-only process-start probe returned Windows error 267 for the absent former working directory `D:\opencode\meta-ads-clone`. The same executable started successfully in `D:\opencode\meta-ads-ops-toolkit`. The current browser tool presents a different failure before tab enumeration, `failed to write kernel assets: The system cannot find the path specified. (os error 3)`. It persisted after a tool reset and also affected the local computer-use runtime. The asset path is unavailable in the returned error. No Chrome access approval appeared.

The last-used Chrome profile is `Default`. It has the official ChatGPT extension with native messaging granted, and the `com.openai.codexextension` registration points to an existing manifest and executable that allow the official extension. The Toolkit is registered as unpacked at `D:\opencode\meta-ads-ops-toolkit\extension`. After the user updated access, their screenshot showed Chrome installed and default browsing allowed. The connector retry still failed at kernel-asset initialization with error 3. That stopped verification before Chrome permissions or extension-page access could be exercised. No browser data or error history was cleared.

**SVG audit.** The preview ZIP passed CRC and all 90 entries matched the working extension. Both SVG files are valid and byte-identical to the previous preview and the `v2.3.2` tag. Toolbar icons use PNG files and the popup uses the SVG sprite as an image. Chrome documents the reported wording as a generic service-worker script-fetch failure. The original error’s extension context, script URL and timestamp remain unavailable. Neither a current SVG executable reference nor a stale-context cause was established. Test tooling now checks packaged script references and verifies the toolbar sprite MIME type and rendering in Chromium. No production changes were made for the report. See [Chrome service-worker debugging](https://developer.chrome.com/docs/extensions/get-started/tutorial/service-worker-events#optional_debugging_the_service_worker).

`npm run check`, `npm test`, `npm run test:brand`, the two focused Chromium checks in light and dark mode, and all 25 full Chromium checks passed. The verified preview ZIP remains byte-identical. The Shopbrumano and authenticated Meta checks remain blocked in regular Chrome.

## 2026-12-04 — Find Brand Ads popup redesign and tab ownership

Moved Find Brand Ads into the existing popup on brand websites and preserved the Meta sidebar preference. The popup has inline brand edits, status rows, a country selector, Meta-only dates, expandable evidence and a TikTok manual search action. Platform tabs stay in the background and outside the discovery ledger. The prior cleanup could remove a Meta sample tab after it was repurposed. The worker now requires a current matching URL and a per-port lease, and releases the lease on activation, navigation away or replacement. The controlled fixture verified that cancellation and dismissal preserved user tabs.

The archived preview maps `library-panel.js:110` to storage-listener removal during `pagehide`. A fixture reproduced an invalidated-context teardown, and the panel now disposes registrations once, ignores stale asynchronous completions and reports unexpected errors. The original exception remains unconfirmed. The supplied Nutrifactor route returned HTTP 403 in the unsigned-in probe and was used as a URL-only browser fixture.

`npm run check`, `npm test`, `npm run test:brand`, the focused Chromium fixtures and all 25 full Chromium regressions passed. Direct public Chromium probes kept the TikTok base and prefilled URLs open and showed the entered advertiser. Repeated popup launches survived dismissal and navigated to the expected URLs. The post-reload live probe was blocked by Chromium, and the regular-profile browser tools could not initialize. The reported regular-profile closure was not reproduced. Preview screenshots came from the archived build and the 440 px redesigned popup, with layout checked at 380 and 440 px. No release was published. See [Find Brand Ads](docs/find-brand-ads.md).

## 2026-12-04 — Find Brand Ads preview

Follow-up combined Facebook and Instagram into one Meta shortcut with all placements available. **Open All Platforms** now opens one tab per library in the background and keeps the workspace focused. The focused Chromium fixture verified the four launches. An unsigned-in Chromium run verified that TikTok opened from the extension, displayed the Nike prefill and stayed open alongside the workspace. The reported closure was not reproduced.

Added on-demand website identity extraction, five ad library launchers, bounded Meta discovery, destination evidence and locally managed advertiser mappings. Existing brand routing, record-bounded advertiser parsing, saved research, card extraction and Deep Research are reused. Added `activeTab` and `scripting` with no new host permissions or production dependencies. The full Node and manifest checks, focused feature tests and all 24 Chromium checks passed. Public HTTP checks reached TikTok and Google with status 200. Meta returned 403 and LinkedIn returned 404 in this environment. Live interactive prefill and filter behavior therefore remain unverified. The local 89-file preview ZIP was verified against the unpacked build. No release was published. See [Find Brand Ads](docs/find-brand-ads.md).

## 2026-12-04 — Published Meta AdOps Toolkit v2.3.2

**Published release.** The Deep Research development milestone is complete. GitHub tag `v2.3.2` resolves to `411b762f0855dd1707f623010f6b675422f9ccda` and includes the independent carousel metadata fix `0a8f2ad`. The release was published as the latest stable version. [GitHub release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.3.2)

**Package verification.** The 214,140-byte published ZIP has SHA-256 `34b31d1ab67644f6979dfaa5cc6007d51f688af180cb62ae0fa9291ff76df935`. Downloaded both assets from GitHub and verified that the ZIP matched the local package byte for byte and that the checksum file and GitHub digest agreed. All 79 members matched the committed `extension/` tree. The root manifest is MV3 version `2.3.2`. The package contains only production extension files. Checks covered archive CRC, allowed paths and common credential signatures. [Extension ZIP](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.3.2/meta-adops-toolkit-2.3.2.zip) · [Checksum file](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.3.2/meta-adops-toolkit-2.3.2.zip.sha256)

**Accepted verification and limitations.** The owner approved publication based on the existing functional verification, including `npm run check`, `npm test`, all 23 Chromium checks, and the growing-DOM and card-boundary benchmarks. The existing authenticated `ALL` comparison found identical coverage and persistence for 859 IDs in 29 batches and slower total completion in Phase 3A, with unresolved attribution. Phase 2 completed faster in the matched `PK` run. Card-boundary lookup improved in controlled fixtures, and consistent end-to-end live speedup remains unverified. The owner waived further authenticated testing. Preserved `342ded8`, `f2935d9` and `aec8a0d` as rollback checkpoints. Phase 2C remains experimental. The publication record is a documentation-only follow-up to the tagged build.

## 2026-12-03 — Deep Research development finalization

**Final implementation.** `0a8f2ad` fixes the reproduced carousel omission. The reader compares destination identity after removing only `fbclid`, retaining the spelling and order of other query parameters and preserving fragments. Identical raw destinations keep the original link and selection behavior. Links that differ only by click ID yield a shared destination and retain only CTA and headline values supported across those links. Separate products and meaningful query variants remain distinct. The Chromium fixture covers identical and tracking-only links, meaningful query parameters, multiple destinations, and conflicting grouped creative metadata. Historical live link equality for `1058158197278812` remains unknown.

**Preserved behavior.** Retained Phase 2A launch-date recovery, Phase 2B incremental DOM collection and Phase 3A’s per-scan rejection cache. Heartbeats, reconnects, request replay, partial persistence, adaptive scroll safeguards, termination policy and diagnostics retain their existing behavior. The 48 recovered launch dates were verified against native evidence. Platform and other unavailable metadata remain blank. `342ded8`, `f2935d9` and `aec8a0d` remain rollback checkpoints.

**Existing live evidence and owner decision.** All `ALL` builds saved the same 859 distinct Library IDs in the same 29 batches with zero duplicates, persistence losses or communication failures. Completion was 138.537 s (A), 149.795 s (B) and 174.783 s (C). C reduced measured card-boundary lookup by 90.5% from B. In the matched `PK` pair, Phase 2 collected the same 824 IDs and completed 7.058 s sooner than the baseline. The slower `ALL` completion remains unexplained. The adaptive idle budget ranges from 12–30 s and accounted for most of the longer final wait. Native request timing, rendering and scheduling were not separately measured. The project owner explicitly waived additional authenticated performance verification. Manual repeats, native network profiling, Phase 2C adoption and further performance tuning are deferred.

**Readiness.** `npm run check`, `npm test` and all 23 Chromium checks passed, covering metadata, DOM replacement, delayed final batches, genuine stalls, connection recovery, duplicate prevention and partial-result persistence. The dropped-reply fixture saved all 880 expected IDs. Functional release preparation is supported by those results and the existing live coverage. Live performance readiness remains unverified. The `ALL` runs retained partial results after `Source stalled` and provide no proof of native exhaustion.

**Controlled Chromium benchmarks.** The growing-DOM candidate saved all 880 expected ordered records in 264 moves, with no timeouts or missing fixture dates or platforms. It reached the last ID at 17.286 s and the explicit fixture end at 17.373 s. The two growing-grid boundary pairs matched all discovered and persisted IDs and the full normalized record hash against `f2935d9`. Each performed 264 moves with no timeout. Mean card-boundary lookup fell from 436.35 to 42.95 ms, and mean scan time fell from 617.50 to 211.85 ms. These measurements apply to the fixtures. The heap deltas moved in opposite directions across the pairs.

**Release scope.** Prepared `v2.3.2` as a patch with the manifest, Ads Library build marker, package version and release notes aligned. Its LF collection SHA-256 is `1f520bd738c68b7086b648d4ba783e452627a21d6d23ed17146d084fa2f20a27`. Publication requires separate explicit approval.

## 2026-12-03 — Native pagination latency and CTA reproduction

**Evidence at the time.** The authenticated ALL exports showed identical ordered discovery and persistence for all 859 IDs and 29 batches. The combined 28 boundary-to-discovery windows were 67.008 s (A), 74.318 s (B) and 95.721 s (C). B and C spent 3,100.6 ms and 679.3 ms in measured reader scans through final discovery, and their dashboard writes totaled 965.2 ms and 1,132.1 ms. Those measurements do not explain the 21.403 s increase across post-boundary windows from B to C. A has no comparable reader or write profile. The owner later waived the proposed reverse-order repeat and profiling runs.

**Passive reference.** The desktop downloader registers a Playwright response handler before navigation and lets the page paginate via scrolling, with bottom nudges, stability checks and an 800-step cap. The observer filters response URLs, buffers at most two bodies concurrently, checks advertised size before reading when available and checks actual size after buffering against a 64 MiB limit. A missing size header therefore leaves the read itself unbounded by that check. Its body parsing and timing are unnecessary for this investigation. The useful pattern is to attach a timing observer before the scroll and leave request creation to the native page. See [desktop capture](https://github.com/IamAhmad-R/AdLibrary-Bulk-Downloader/blob/main/src/main/services/pipeline/capture.ts) and [response reader](https://github.com/IamAhmad-R/AdLibrary-Bulk-Downloader/blob/main/src/main/services/pipeline/capture-responses.ts).

The isolated Phase 2C `tools/research-shadow.mjs` filters successful same-origin fixture fetch/XHR responses with a valid declared length of at most 256 KiB and limits reads to two at a time. Its `receivedAt` is recorded after body buffering and JSON parsing. It marks availability to the experiment and cannot supply request start, first byte or browser response-end timestamps. Its synthetic comparison also combines dashboard wall-clock start with source-reader elapsed time. Align clock origins before comparing live intervals. Keep Phase 2C fixture-only.

**Deferred measurement plan.** A separate undocked DevTools recording could align native Fetch/XHR and render activity to reader discovery using shared scroll anchors and ordered batches. This was documented as a measurement option and is deferred. See [Chrome Network timing](https://developer.chrome.com/docs/devtools/network/reference) and [Chrome Performance tracks](https://developer.chrome.com/docs/devtools/performance/reference/).

| Stage | Observable evidence |
| --- | --- |
| 1. Reach pagination boundary | Collector scroll position and viewport against the document height, aligned to the Performance scroll sequence. The site's actual trigger may precede the bottom. |
| 2. Native request initiation | Request start and initiator in the trace. Track browser queueing before send separately where reported. |
| 3. First response byte | Network timing and TTFB. Server work and transit are bundled in TTFB. |
| 4. Response finishes | End of content download. Rendering can start before this on streamed responses. |
| 5. Native rendering begins | Main-thread scripting, layout and paint around the response. Mark a render start only where attributable to the matching batch. |
| 6. IDs available in DOM | Current exports do not timestamp insertion. A screenshot or first render containing the records provides an upper bound when visible. |
| 7. MutationObserver delivery | Current exports time queued mutation processing. Independent delivery time requires an identifiable callback with a shared clock. |
| 8. Reader discovery | Ordered `discovered` groups, `reader-performance` and card lookup/scan duration where instrumented. The discovery event is emitted with the completed batch. |
| 9. Extraction completes | Completed reader batch bounds extraction. `cardReadMs` and nested `metadataMs` profile work, without separate pre-extraction ID timestamps. |
| 10. Dashboard persists | Compare the saved IDs to the emitted batch. B and C report aggregate IndexedDB write time, without per-batch commit timestamps. |

Use paired frame and timer initiator markers to estimate browser scheduling delay when identifiable. Frame wait, request duration and rendering are different intervals and may overlap.

**Final wait.** Times below are relative to the last discovered ID. Every run logged one height update from the final batch, reached the bottom, retried once and returned to waiting. No later height increase, confirmed native loading during the retry, explicit end or communication failure accounts for the rest of the tail.

| Event | A | B | C |
| --- | ---: | ---: | ---: |
| First bottom wait | 3.113 s | 3.034 s | 2.728 s |
| Recovery starts | 8.077 s | 8.696 s | 8.291 s |
| Back to bottom waiting | 8.246 s | 8.828 s | 8.636 s |
| Time after that final transition | 15.498 s | 22.955 s | 26.380 s |
| Total post-discovery time | 23.744 s | 31.783 s | 35.016 s |

All runs reported `Source stalled`. The shared collection clock gives idle time a 12–30 s range based on a weighted recent batch duration. After the final discovery, the first idle reply also reports progress from the final height increase and forward scroll. The recovery nudge revisits the same maximum offset and no later growth is logged. Subtracting the transport's 8 s grace from the final `request-start` timeout puts the scheduled idle deadline 15.659 s, 22.923 s and 26.326 s after the first idle reply in A, B and C respectively. Completion followed that deadline by 53 ms, 176 ms and 407 ms. The scheduled budget therefore explains most of the longer tail. The final excess includes reader timer and reply delivery plus dashboard dispatch, whose individual timestamps are unavailable. Prior batch timings and the first idle reply may themselves include native loading and scheduling delays. A lacks a probable-end path. In B/C the recent sizes were 30, 30, 30 and 27. The last size fails the strict `2 × last < min(previous three)` condition, so the stable-list recovery test cannot return probable end. There is no independent exhaustion evidence establishing that 27 should count as a short batch. Preserve the existing protection for late final batches.

**CTA reproduction.** The earlier native snapshot had seven `Order Now` links for `1058158197278812`, with one shared path and the baseline headline. Its audit did not capture full link equality. A Chromium fixture that varied only `fbclid` across equivalent links reproduced omission of CTA, destination and headline before normalization. The fixture established the cause for that input shape. The historical links lack the evidence needed to establish the cause for the live omission.

**Verification.** Recomputed the three isolated build fingerprints and confirmed the rollback checkpoints. `npm run check`, `npm test`, `git diff --check` and all 23 local Chromium checks passed. The only changes for this investigation are the project notes and the Chromium fixture. HEAD remains `aec8a0d`.

## 2026-12-03 — Authenticated ALL Run B and three-build comparison

**Identity and conditions.** The supplied diagnostic `meta-adops-collection-diagnostics.json` matches `f2935d9` LF. The expected four-file SHA-256 is `9897c0c06a939723ead7526d8d6dd9c59c5d569195a3367e19c00c6e564f9d8d`. The supplied saved-session CSV matches its trace. All three CSVs identify Nutrifactor `102621872842707`, `country=ALL`, active ads, all media and descending impressions, with the 1,000 limit recorded in each trace. The run order was A, C, B. B began 27m 44.138s after A and 16m 25.128s after C. The reported viewport height was 695 px throughout. All three made 289 forward moves and one recovery nudge, with the same starting and final document heights. The exports do not record viewport width, zoom or display scaling.

**Coverage.** A, B and C each discovered and persisted the same 859 distinct Library IDs in identical order, and all 29 batch lists matched exactly. Each JSON discovery and persistence list matches its CSV. No duplicates, missing records, extras, or communication failures were present. All three ended `Source stalled` and retained partial results. No run verified native exhaustion.

| Metric | A `342ded8` | B `f2935d9` | C `aec8a0d` |
| --- | ---: | ---: | ---: |
| 118 IDs, first batch at or above 100 | 10.506 s | 8.718 s | 10.561 s |
| 263 IDs, at or above 250 | 24.965 s | 25.516 s | 27.292 s |
| 503 IDs, at or above 500 | 50.720 s | 56.566 s | 59.327 s |
| 772 IDs, at or above 750 | 94.424 s | 98.875 s | 110.363 s |
| Last ID | 114.793 s | 118.012 s | 139.767 s |
| Total completion | 138.537 s | 149.795 s | 174.783 s |
| Delay after last ID | 23.744 s | 31.783 s | 35.016 s |
| Discovery to next bottom crossing, 28 intervals | 47.759 s | 43.665 s | 44.023 s |
| Bottom crossing to next discovery, 28 intervals | 67.008 s | 74.318 s | 95.721 s |
| Median bottom crossing to next discovery | 2.2465 s | 2.6065 s | 2.8575 s |
| Card-boundary lookup through last ID | unavailable | 2,627.9 ms | 249.3 ms |
| Reader scan through last ID | unavailable | 3,100.6 ms | 679.3 ms |

**Timing isolation.** B took 3.219 s longer to its last ID than A and 11.258 s longer overall. The post-discovery tail accounts for 8.039 s of that increase. B logged its final transition back to bottom waiting 8.828 s after the last ID, and spent another 22.955 s there before ending. C took 21.755 s longer to its last ID than B. Its cumulative bottom-to-discovery window was 21.403 s longer, including 10.717 s in the 802-to-832 interval alone (3.580 s in B and 14.297 s in C). C was slower after the boundary in 18 of 28 intervals versus B. These windows include native delivery, rendering and reader scheduling. The exports contain no native response clock. B and C put 37.436 and 37.167 s respectively into logged frame waits through final discovery. These are elapsed times, not CPU. B completed 34 of 34 requests and C completed 36 of 36. Both recorded no timeouts or reconnects. The same 859-card workload shows 90.5% less measured card lookup and 78.1% less reader scan time in C, but the run order and single samples per build do not establish what caused the wall-time difference.

**Metadata comparison.** B and C retained the same 859 launch dates, including the 48 absent in A. Platforms and end dates remained blank in all three. Repetition metadata, advertiser, active status and primary text matched throughout. B and C differed on two CTA values, 13 changed destinations plus one added and one lost, 12 changed headlines plus one added and one lost, and one media classification. For `1058158197278812`, the previously audited blank CTA, headline and destination occur in B as well as C. For `1082975968076655`, only C exported the CTA supported by the later native snapshot. B alone reported `Order now` and a headline for `1857922552291993`. A and C left both blank. These observations do not establish which variant each run rendered. Preserve verified launch dates and unknown platforms.

**Assessment at the time.** All three builds had authenticated `ALL` exports. Coverage, retention and communication passed. Comparable release performance remained unverified, and a counterbalanced repeat and passive timing were proposed before the owner waived further authenticated runs.

## 2026-12-03 — ALL pagination and native metadata investigation

**Run B readiness at the time.** The 79 files in the isolated `phase2-f2935d9` folder were verified against the Git archive. Its expected LF SHA-256 is `9897c0c06a939723ead7526d8d6dd9c59c5d569195a3367e19c00c6e564f9d8d`. The isolated A and C folders also matched their archives. Run B was later completed, as recorded above.

**Pagination.** In the 28 corresponding intervals, the median time from the first observed bottom crossing to the next discovered batch was 2.2465 s in A and 2.8575 s in C. C was slower in 23 of the 28 intervals. Its 802-to-832 interval took 14.297 s after the boundary versus 3.074 s in A and accounts for 11.223 s of the 28.713 s total increase after the boundary. The traces contain scroll, reader, and discovery events. No captured height-increase event falls between the paired bottom crossing and next discovery. The height events can arrive after discovery, so they cannot timestamp native rendering here. The connected DOM reader had no resource timing or observer API for passive live capture. The trace's observer timing measures time spent processing queued mutations and does not measure delivery latency. Source-side frame waiting, native response timing, and reader-request duration have different scopes.

**Post-discovery tail.** Relative to the final ID, A/C first logged waiting at the bottom at 3.113/2.728 s, retried at 8.077/8.291 s, and returned to bottom waiting at 8.246/8.636 s. Both traces moved up and back exactly once with no loading flag on the retry moves. A then spent 15.498 s and C 26.380 s after the last logged state transition. That difference of 10.882 s accounts for nearly all of the additional 11.272 s tail. A returned four idle replies after the last cards and C returned five. No later loading or height event was recorded, and the connection stayed healthy. Both revisions use the same idle clock, which weights recent batch times. The longer idle budget is consistent with slower observed batches. C's last four batch sizes were 30, 30, 30 and 27, so it did not qualify for the strict less-than-half probable-end rule. No timeout or completion behavior changed.

**Native metadata audit.** Checked all 17 affected Library IDs in the still-open authenticated `ALL` results without opening their destination links. The 15 changed product paths and 14 changed headlines in C match the currently rendered creative. Each of those 15 cards says `This ad has multiple versions`. The snapshot verifies the current variant and cannot determine which variant A rendered. The new CTA for `1082975968076655` is supported by the current Magnesium Glycinate carousel and its `Order Now` links. The card for `1058158197278812` currently also shows `Order Now`, with Bzolve Chewables carousel links and the baseline headline. C's blank CTA, destination and headline on that ID differ from the current card. The run-time card state and reproducibility of the omission remain unknown. Preserve the 48 verified launch-date improvements and keep unlabeled platforms unknown.

**Passive profiling was considered.** A trace could align existing native requests with matching reader batches. Further profiling was deferred at development finalization.

**Assessment at the time.** The deployment decision was deferred while Run B was unavailable. The working tree changes then were confined to project notes.

## 2026-12-03 — Authenticated ALL runs A and C

**Builds and settings.** Recomputed the four-file collection fingerprints. `baseline.json` matches `342ded8` LF (`b65fa7d4e0c3771f32386231de05785f9266071b6b9d7164ca1c8b09ee4f3798`). `regular.json` matches `aec8a0d` Windows CRLF (`395772582fa7e9ce24d669721b434b518399e9bc9f4e710b89fd97280a67e45a`). This explains the different fingerprint from the isolated LF candidate folder. Both CSVs identify the original Nutrifactor page `102621872842707`, `country=ALL`, active ads, all media, page search and descending impressions. Each trace records the 1,000-ad limit. Starts were 11m 19.010s apart. Both used a 695 px logged viewport height. Viewport width, zoom and display scaling are outside these exports. No live `f2935d9` `ALL` export accompanied the pair.

**Coverage and milestones.** Exact comparison as text IDs found 859 discovered IDs, 859 saved trace IDs and 859 CSV IDs per run, in identical order across both runs. All 29 discovery batches matched in membership and order. There were zero duplicates, lost records or extra records. Both runs preserved a partial result and ended with `Source stalled`. Neither observed explicit native exhaustion.

| Milestone | A `342ded8` | C `aec8a0d` |
| --- | ---: | ---: |
| 118 IDs (first batch at or above 100) | 10.506 s | 10.561 s |
| 263 IDs (at or above 250) | 24.965 s | 27.292 s |
| 503 IDs (at or above 500) | 50.720 s | 59.327 s |
| 772 IDs (at or above 750) | 94.424 s | 110.363 s |
| Last ID, 859 | 114.793 s | 139.767 s |
| Completion | 138.537 s | 174.783 s |
| Delay after last ID | 23.744 s | 35.016 s |

**Viewport and waiting.** Both document scrollers started at 5,626 px and finished at 134,740 px, with 289 forward moves and one recovery nudge each. Median forward distance was 486.4 px in both. In C, loading blocked 233 forward attempts and no recognized semantic card blocked 56, leaving zero larger-step attempts eligible. Across the 28 corresponding pagination intervals, previous discovery to bottom crossing was 47.759 s in A and 44.023 s in C. Bottom crossing to next discovery was 67.008 s in A and 95.721 s in C. C spent 28.713 s longer in that window. The single 802-to-832 interval accounted for 11.223 s of that difference, with a 3.074 s wait in A and 14.297 s in C. Through the last ID, A/C state elapsed time was 45.284/39.723 s advancing, 64.275/93.680 s awaiting and 5.233/6.368 s in capture. These are wall-time measurements. Native response arrival was unavailable, so the post-boundary time cannot be attributed exclusively to Meta. Both builds use the same idle clock, which weights recent batch duration. The longer post-discovery tail is consistent with that policy under slower observed batches.

**Processing and communication.** C recorded 249.3 ms of card-boundary lookup, 360.9 ms of card extraction, 58.4 ms of metadata within extraction, and 679.3 ms of total reader scans through the final discovery. It logged 7,760 boundary text reads, 830 cache hits, and 37.167 s of frame waiting. Dashboard normalization, writes, publication and analytics took 78.2, 1,132.1, 115.7 and 135.1 ms. Publication includes the final preview. A lacks a detailed reader profile. Neither export contains directly measured CPU or heap. Both completed 36 of 36 requests without timeouts, reconnects or replay. Median card request time was 3.275 s in A and 4.006 s in C. All recorded reader-state transitions were visible and focused. C's initial hidden-to-visible handoff ended before the first scroll.

**Metadata.** All 811 populated baseline launch dates matched and 48 became populated. Both runs kept platforms and end dates blank for all 859 records. Repetition and media type matched exactly, as did advertiser, active status and primary text. CTA casing normalized on 75 records, and one CTA appeared while another became blank. The exports also contain 15 changed destination paths on the same host, 14 changed headlines, and one added and one lost value in each of those two fields. Native evidence from these sessions is needed to explain those differences.

**Release assessment at the time.** C was 21.8% slower to the final ID and 26.2% slower overall in this pair. Exact coverage, persistence and communication passed. The pair could neither isolate Phase 3A from Phase 2 nor separate native loading, browser scheduling and reader processing. Run B was later completed. The owner waived further repeats.

## 2026-12-03 — Authenticated ALL release verification setup

**Builds.** Verified all 79 files in each unpacked Manifest V3 build byte for byte against its Git archive. All have source version `2.3.1`. The hashes below are the expected collection fingerprints for these exact LF archive folders. Windows checkouts with CRLF may report different fingerprints for the same revision.

| Run | Checkpoint | Unpacked extension folder | Expected collection SHA-256 |
| --- | --- | --- | --- |
| A | `342ded8` | `D:\opencode\meta-ads-ops-toolkit\analysis\deep-research-controlled\baseline-342ded8` | `b65fa7d4e0c3771f32386231de05785f9266071b6b9d7164ca1c8b09ee4f3798` |
| B | `f2935d9` | `D:\opencode\meta-ads-ops-toolkit\analysis\deep-research-controlled\phase2-f2935d9` | `9897c0c06a939723ead7526d8d6dd9c59c5d569195a3367e19c00c6e564f9d8d` |
| C | `aec8a0d` | `D:\opencode\meta-ads-ops-toolkit\analysis\deep-research-controlled\phase3a-aec8a0d` | `0a10a391bae18b064ff83f580426fa4092066fd20346c30ea38d000cb42e2c3f` |

**Collection setup.** The benchmark used the original [active Nutrifactor ALL search](https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&is_targeted_country=false&media_type=all&search_type=page&sort_data%5Bdirection%5D=desc&sort_data%5Bmode%5D=total_impressions&view_all_page_id=102621872842707) with a 1,000-ad limit and collection diagnostics. Chrome's extension dashboard URL restriction required manual exports.

**Evidence at setup.** The matched `PK` exports were the available paired live evidence at this point, and the 880-ID exports were Chromium fixtures. The authenticated `ALL` comparison was completed later and is recorded above.

**Regression status.** Reran `npm run check` and `npm test` successfully. The prior 22-check Chromium run applies to the same `aec8a0d` production and test sources. No new synthetic benchmark was needed. Verified that `342ded8`, `f2935d9` and `41316f3` remain in the current history.

## 2026-12-03 — Phase 3A per-scan card-boundary rejection cache

**Implementation.** A `WeakSet` of DOM elements now lives inside one synchronous dirty-scope flush or full reconciliation. Card lookup reuses shared-ancestor rejection only for more than 80,000 text characters or multiple distinct Library IDs. The reader still checks current visibility and navigation boundaries. A single different ID, repeated instances of the same ID, and other card-context decisions are evaluated during each lookup. Native insertions, replacements, root changes and later recovery or reconnect passes each get fresh state. The cache holds no DOM references past a scan. Diagnostic profiles count ancestor text reads and cache hits.

**Direct Chromium comparison.** Ran the actual `f2935d9` and current card lookup functions on the same 30-, 250- and 824-card nonsemantic grids. Both selected the same 24 DOM elements per size. Shared-grid text reads fell from 24 to one per lookup block. Median block times moved from 1.40 to 1.00 ms, 6.75 to 1.20 ms, and 23.15 to 1.80 ms. These are lookup measurements on generated HTML.

**Paired growing-grid runs.** `node tools/browser-test.mjs --research-boundary-benchmark` alternated the start order for two pairs against `f2935d9`. In every run, the trace's discovery and persisted lists matched the same 880 fixture IDs in order. Full normalized records had identical hashes. Each run made 264 moves, reported the explicit fixture end, and had zero timeouts. The candidate avoided 850 repeated ancestor reads per run and recorded 1,790 ancestor text reads through final discovery.

| Synthetic metric (two-run mean) | `f2935d9` | Phase 3A |
| --- | ---: | ---: |
| Card-boundary lookup | 429.15 ms | 40.95 ms |
| Boundary lookup per card | 0.488 ms | 0.047 ms |
| Total reader scan | 611.90 ms | 185.20 ms |
| Total reader scan per card | 0.695 ms | 0.210 ms |
| Source-tab CPU (`TaskDuration`) | 2,057.5 ms | 1,690.0 ms |
| Source-tab JS heap at completion | 2.31 MB | 2.20 MB |
| Time to last ID | 17.455 s | 16.878 s |
| Total completion | 17.542 s | 16.970 s |

The completion heap samples moved in opposite directions between pairs, so the mean provides no sustained-memory conclusion. The fixture timings provide no live speed estimate. The previous PK benchmark was the only matched live comparison at that point. The `ALL` results were added later. The Phase 3A Windows checkout fingerprint was `395772582fa7e9ce24d669721b434b518399e9bc9f4e710b89fd97280a67e45a`.

**Regression verification.** `npm run check`, `npm test`, the existing growing-DOM benchmark and all 22 Chromium checks passed. The new replacement test first rejects a shared grid containing two distinct IDs, then accepts the same grid element after its children are replaced with one new card. It verifies the boundary-specific headline, duplicate-ID handling and grouped repetition metadata. The full suite also exercised the native grid, delayed final batch, source stall, full-width and nested/recycled scrollers, cancellation and partial persistence. The slow pagination fixture retained all 880 IDs after a dropped reply in 169.477 seconds.

## 2026-12-03 — Phase 3 native card verification and lookup profiling

**Matched `ALL` status.** Opened the original authenticated Nutrifactor search and verified the `ALL` country, active status, page ID and descending-impressions parameters. Meta displayed about 870 results at a 1,536 × 695 viewport. The prior `ALL` traces remain unmatched, and no fresh paired trace or CSV was available. Chrome's extension-dashboard URL restriction still requires manual collection and export. The verified `PK` pair remains the latest matched performance result. Production behavior was held at `f2935d9`.

**Native metadata.** In the authenticated `PK` tab, compared the native date lines by Library ID against all 48 dates gained in the matched candidate CSV. All agreed, with the native lines rendered as `Started running on Dec 2, 2026 · Total active time 8 hrs` or the corresponding date and duration. The legacy exact-line matcher rejected that suffix. In the `ALL` tab, the inspected platform rows contained 1–5 inline 12 × 12 SVGs under presentation wrappers. Attribute checks found no platform names in inline labels, ARIA descriptions, SVG titles or descriptions, image attributes, or semantic text. The only row text beyond `Platforms` was zero-width content. The native Ad Details overlay for `1071565888999329` also showed the `Platforms` heading without platform names or labeled icons. Hover-only tooltip labels were not verified. Keep platform values unknown for this markup rather than assigning names from icon shape or order.

**Adaptive scrolling.** The first eight `ALL` cards were nonsemantic `div` grids, about 351 px wide in the 1,536 px viewport, with no `article`, `role=article`, or `data-ad-card` on the inspected ancestry. This confirms the semantic guard on the native layout. Widening the predicate alone would still fail the full-width guard. No visible loading signal was present in the idle snapshots, so they cannot classify the transient loading blocker recorded during the benchmark. Keep ordinary overlap and the loading guard until a live run establishes safe loading-time behavior.

**Card-boundary lookup.** The `ALL` grid ancestor contained 14,128 text characters for 29 loaded cards. Several sampled cards in the 824-card `PK` grid reached the same shared ancestor containing 419,961 characters. `cardFor` reads the ancestor's full `textContent` before rejecting it by length or ID count. A synthetic Chromium profile of the existing function, with 24 lookups per block, took medians of 1.25, 7.10 and 21.90 ms at 30, 250 and 824 cards. At 824 cards, a separate instrumented run put about 1.11 of 1.22 ms per lookup in text reads. An isolated prototype remembered intrinsically rejected ancestors within one synchronous block and reduced grid text reads from 24 to one. Block medians were 0.90, 1.00 and 1.65 ms with the same 24 boundary elements at each size. The prototype stayed outside production. A later implementation should verify invalidation across mutations and recycled cards and measure end-to-end live benefit after the matched `ALL` baseline is captured.

**Termination and regression coverage.** The matched `PK` run's final batch had 16 IDs after batches of 29–30, which fails the existing strict less-than-half short-batch check. Both runs lacked an explicit native end, so the current partial `Source stalled` status remains appropriate for the available evidence. Fixture commit `41316f3` adds Chromium scenarios based on the observed grid, suffix, and unlabeled icons. The delayed scenario saved all 18 IDs in 7.378 s and verified the explicit fixture end. The genuine stall retained all 15 IDs and ended partial in 18.069 s. `npm run check`, `npm test`, all 21 Chromium checks, and `git diff --check` passed. The existing real-time fixture also retained all 880 IDs after a dropped reply. No timing thresholds or coverage safeguards changed. The release gate remains open. Keep `342ded8` and `f2935d9` available and Phase 2C opt-in outside production.

## 2026-12-03 — Matched authenticated PK benchmark

**Build and scope.** Recomputed SHA-256 from the four production fingerprint files at each Git checkpoint. Baseline `342ded8` matched `b65fa7d4e0c3771f32386231de05785f9266071b6b9d7164ca1c8b09ee4f3798` (LF). Candidate `f2935d9` matched `5049d2a65b97b46ec8a5e86de58e0907da060c1b26bdf52951bfbf269d9e5e25` (CRLF). Both CSVs recorded Nutrifactor page `102621872842707`, `country=PK`, active ads, all media, page search, and descending impressions. Both traces specified a 1,000-ad limit and started 6m 9.636s apart. This pair covers a different country filter from the earlier `ALL` runs. The exports do not independently establish browser zoom, viewport width, or Meta's estimated result count.

**Coverage and milestones.** The discovery, persistence and CSV lists across the four exports reconcile to the same 824 string IDs in the same order. All 28 discovery batches matched exactly. Each run had zero duplicates, losses, or extras. Both ended partial with `Source stalled`, without a verified native end.

| Milestone | Baseline | Candidate |
| --- | ---: | ---: |
| 120 IDs (first batch at or above 100) | 6.816 s | 7.163 s |
| 269 IDs (at or above 250) | 22.001 s | 21.182 s |
| 509 IDs (at or above 500) | 46.935 s | 44.851 s |
| 778 IDs (at or above 750) | 88.584 s | 81.754 s |
| Last ID (824) | 97.680 s | 91.510 s |
| Completion | 123.743 s | 116.685 s |
| Delay after last ID | 26.063 s | 25.175 s |

**Scroll and loading.** Both document scrollers used a 695 px viewport and grew from 5,668 to 129,392 px. Each made 279 forward moves and one recovery nudge. Median forward distance was 486.4 px in both. The candidate reported 0 of 279 eligible forward attempts. Loading was the first guard for 232 (83.15%) and no recognized semantic card for 47 (16.85%). Geometry guards were never reached. Loading was a visible signal and does not imply an outstanding request on every move. In 26 paired intervals with an observed bottom crossing, previous discovery to boundary took 41.745 / 35.107 s (baseline / candidate). Boundary to next discovery took 52.013 / 51.701 s, with medians of 2.009 / 1.908 s. The candidate saved 6.638 s before the boundary and 0.312 s after it on those intervals. The latter interval combines native loading, rendering, reader scheduling and extraction. The trace has no network arrival clock, and height events often followed ID discovery, so it cannot split those stages reliably. Pre-last-ID state wall time was 41.725 / 35.271 s in advance, 49.357 / 52.387 s in await and 6.601 / 3.858 s in capture. These state clocks measure elapsed time between transitions.

**Processing and communication.** The candidate measured 2.867 s of scan elapsed time through the final discovery, including 2.437 s in `cardFor` and 0.367 s in card extraction. Metadata was 48.6 ms within extraction, including 21.8 ms for 824 platform queries. There were 2,276 scope scans, one root reconciliation at 22.1 ms, one root signal query, 27 scroll-candidate queries and zero revisited seen or pending markers. Mutation queuing took 40.7 ms. Card-boundary lookup rose from 0.80 ms per new card through 120 IDs to 5.68 ms per new card over the last 46 IDs. Extraction was 0.41–0.48 ms per card across the first four windows and 0.75 ms in the final window. `cardFor` reads ancestor text and layout and is shared with the baseline. The detailed timings cannot attribute the rise to a particular ancestor or DOM operation, or show that Phase 2 introduced it. Scheduled frame wait totaled 32.750 s through the final batch. Dashboard normalization, writes, progress publication, and analytics took 47.9, 1,050.2, 120.2 and 149.4 ms respectively. Progress publication includes the final preview. Baseline lacks this detailed profile, and neither trace measures CPU or heap. Each run completed 33 of 33 requests, with no timeouts, reconnects or replays. Median card request duration fell from 3.235 to 3.160 s, and maximum heartbeat gap fell from 5.652 to 4.787 s. All sampled reader state transitions were visible and focused. The candidate recorded a brief hidden-to-visible handoff before the first scroll.

**Saved metadata.** Unknown launch dates fell from 48 to zero, and the 776 dates already populated matched exactly. Reported end dates and platforms were blank for all 824 records in both CSVs. CTA capitalization normalized for 59 IDs; one CTA was added. The candidate reported 762 `Order now`, 34 `Shop now` and 28 blank. Repetition agreed on all IDs, with ten values of 2, two of 3, and 812 unknown. Media filled 21 previously unknown values with 20 images and one carousel. Primary text, advertiser identity and active status matched across the pair. These observations verify CSV completeness and agreement. No native card evidence accompanied the exports to verify the added fields or explain the missing platform labels.

**Release assessment.** The matched PK evidence does not reproduce an application-level regression. Retain Phase 2A date and CTA handling. Investigate platforms only with readable native evidence. Retain Phase 2B signal and scroll-candidate caching and the probable-end safeguard. Keep the adaptive guard but assign it no live speed benefit on this page. Keep the opt-in diagnostics and profile the shared card-boundary lookup before optimizing. Keep Phase 2C out of production. The broader release gate remains open for the original `ALL` search and native metadata verification. Only the two project records changed in this review.

## 2026-12-03 — Controlled live profiling setup and adaptive advancement diagnostics

**Controlled run status:** The newer profiling exports available locally contained synthetic fixture IDs. No authenticated profiling pair or saved research CSV was available for analysis. Chrome’s dashboard URL restriction still requires a manual launch and export. Prepared a separate `342ded8` build using `git archive`, with the same source version and an independent unpacked extension path. Its LF archive fingerprint is `b65fa7d4e0c3771f32386231de05785f9266071b6b9d7164ca1c8b09ee4f3798`. The prior Windows CRLF baseline export has a different byte fingerprint for the same checkpoint. The candidate Windows checkout fingerprint is `5049d2a65b97b46ec8a5e86de58e0907da060c1b26bdf52951bfbf269d9e5e25`.

**Adaptive diagnostics:** Added opt-in counts for the first failed guard on each forward scroll attempt and a summary of eligibility and successful larger moves. Guard order and the original distances are preserved. A direct comparison against `b10a9cc` matched distances in 3,456 combinations of geometry, loading, recovery, and scroller conditions. The existing full-width card fixture exercises the eligible path, and the persistent loading fixture exercises rejection during loading. The new counters are intended to identify the live blocker without expanding the set of eligible moves.

**Automated verification:** `npm run check`, `npm test`, and all 20 Chromium checks passed. The real-time fixture also retained all 880 IDs after a dropped reader reply in 169.486 seconds.

**Remaining verification:** Follow the matched-run procedure in `docs/analytics.md` for the foreground baseline and candidate runs, CSV comparison and milestone analysis. The live card geometry, native loading attribution, metadata audit, and scheduling behavior remain unverified under matched conditions. The release gate remains open and `342ded8` remains the rollback checkpoint.

## 2026-12-03 — Deep Research Phase 2 authenticated timing investigation

**Build and coverage:** The 867-ID export matches `342ded8`. The 858-ID export matches the four production fingerprint files at `172bfe9`, which are identical at `0e6d822` and `a4bc707`. Both hashes match the Windows CRLF checkout bytes. Both runs ended with a source stall and saved the exact discovered set, with zero duplicates or losses. The sets shared 789 IDs, with 69 found only in Phase 2 and 78 found only in the baseline. Meta’s estimates changed from about 880 to about 870 and do not establish exhaustion or an inventory regression.

**Timing evidence:** Last discovery changed from 142.173 s to 252.522 s, and final completion from 175.504 s to 272.199 s. The delay after the last ID improved from 33.331 s to 19.677 s. Reader state wall times changed from 98.238 to 140.562 s waiting, 44.025 to 68.861 s advancing, 8.668 to 29.071 s in capture, and 0.061 to 9.221 s in recovery. These states include time between callbacks and provide no CPU attribution. The latest run was already 65.179 s behind at 742 IDs, before the first timeout.

**Scroll and scheduling:** Scroll movements increased from 294 to 407. The final document grew from 136,355 to 178,655 px. The baseline used a 695 px viewport. Phase 2 used 632 px for 338 logged moves and 688 px for 68. Mean forward distances fell from about 465 to 438 px. The height and effective step explain the movement count. The verified larger step never ran. The trace records viewport dimensions but cannot distinguish zoom, scaling and available window height. Request 33 hit the heartbeat watchdog at 185.138 s after 7.601 s without a reader message, reconnected at 192.038 s and replayed its reply. Request 36 hit the same watchdog at 208.135 s after 7.963 s without a message and reconnected at 209.344 s. The first hidden/unfocused state sample was at 192.453 s and the next visible/focused sample at 213.343 s. A recovery spent 9.186 s in the hidden interval. Scheduling is a plausible contributor, particularly for the second gap. The trace cannot attribute the first gap or quantify the effect of external focus changes.

**Controlled Chromium check:** The growing three-column fixture used variable card heights, complex metadata, delayed batches and an explicit native end. `342ded8`, `f5d8812`, and `172bfe9` each saved the same 880 IDs in 264 moves. Time to last ID / total was 17.247 / 17.364 s, 17.103 / 17.200 s, and 17.058 / 17.151 s. Scan work was 153.5, 164.4 and 161.2 ms. Source `TaskDuration` was 2,414, 2,561 and 1,685 ms. Phase 2B made one root signal query and 30 candidate queries and used zero larger steps. It retained all fixture dates and platform labels. A separate 8.5 s hidden interval increased Phase 2B completion to 25.582 s, retained all IDs and did not reproduce a heartbeat timeout. These single trials establish behavior under the fixture conditions.

**Changes and checks at the time.** Added opt-in reader and dashboard profiling and the growing-DOM Chromium benchmark. The reader deduplicated by Library ID before extracting metadata. The profile counted scanned markers revisited by dirty scopes or recovery separately from extraction. `npm run check`, `npm test`, all 20 Chromium checks, and the growing benchmark passed. The slow pagination fixture saved all 880 IDs after a dropped reply in 169.527 s. This work left the collector algorithm and timeout policy intact. Subsequent entries record the authenticated comparisons.

## 2026-12-03 — Windows checkout relocation and remote Chrome access

**Task and problem:** The checkout moved from `D:\opencode\meta-ads-clone` to `D:\opencode\meta-ads-ops-toolkit`. An existing chat kept the old working directory and helper startup failed with Windows error 267, “The directory name is invalid.”

**Root cause and resolution:** The old chat directory no longer existed. Recreating the empty old directory restored helper startup. Codex’s project registry already points to the new checkout. Use the new checkout as the explicit working directory. The terminal UI supports `/cd` for an idle session, and supported App Server clients can update `cwd` for future turns. The active remote chat did not expose either control.

**Verification at the time.** Bundled PowerShell started, the official ChatGPT extension was present in the last-used Chrome profile, the native messaging registry and manifest resolved to an existing helper, and the desktop `@Chrome` reference was enabled. The remote chat reported “Local browser access is unavailable for this chat” before listing tabs. Subsequent entries record the Phase 2 authenticated results.

**Files modified:** `MASTER_CLAUDE.md`, `AGENTS.md`, and `SESSION_HISTORY.md`. This documentation work did not change the shipped extension or Codex databases.

## 2026-12-03 — Deep Research Phase 2C response shadow experiment (`0e6d822`)

**Task and decision:** Evaluate whether passive observation adds value before making it a collector dependency. Used the desktop downloader’s bounded response processing as a reference and kept the extension’s DOM collector independent.

**Solution:** Added opt-in browser fixtures for paired baseline measurements and shadow observation. The observer reads responses already received by the fixture tab, bounds response processing, and makes no collection decisions. The production extension gained no requests, permissions, or runtime dependency.

**Files modified:** `tools/research-shadow.mjs`, `tools/research-performance.mjs`, `tools/browser-test.mjs`, and `docs/analytics.md`.

**Verification:** Both sources found the same 880 IDs and matched 880 launch dates. The observer saw 30 fixture responses and one explicit end signal. Response IDs were available a median 222 ms earlier with a fixture-imposed render delay. Parsing took approximately 16 ms CPU, with a sampled Node heap increase of 1.44 MB. The paired result established neither a live speedup nor a reduction in DOM work.

**Future notes:** Keep the observer opt-in. Require live evidence for schema stability, metadata accuracy, measurable benefit, and native completion signals before reconsidering production use.

## 2026-12-03 — Deep Research Phase 2 metadata and viewport costs (`f5d8812`, `172bfe9`)

**Date:** 2026-12-03

**Task:** Reduce collector overhead and improve research metadata after verifying reliable live coverage.

**Problem:** The live baseline saved 867 distinct IDs in 142.17 seconds and returned at 175.50 seconds. Viewport moves slowed as the result list grew. Platform labels were absent from the collector output, some launch labels were missed, and capitalization split CTA groups.

**Root Cause:** The reader rediscovered scroll candidates and loading indicators on every viewport step. Capture assumed an exact date line and had no platform parser. CTA grouping used raw display strings.

**Solution:** Phase 2A (`f5d8812`) normalizes stored and new CTA labels, adds the unknown-date filter, and parses explicit dates, platform names, and creative repetition labels. Phase 2B (`172bfe9`) indexes loading indicators, caches scroll candidates between captured windows, and reuses measured layout. Larger steps are allowed only inside a captured full-width card. A short batch followed by a stable, quiet list and a successful retry can establish a probable end. Verified exhaustion still requires a positive native end signal.

**Files Modified:** Research content reader, dashboard and filters, analytics normalization and reporting, research database read path, browser fixtures, and architecture and user documentation.

**Verification:** Two paired Chromium fixture runs saved the same 880 IDs. Average time to the last ID went from 7.94 to 7.84 seconds, completion from 23.02 to 19.90 seconds, and source-tab CPU time from 1,004 to 885 ms. `npm run check`, `npm test`, the 19-check Chromium suite, and the additional targeted long-scroll regression passed. Targeted browser checks also exercised rendered metadata, unknown dates, and recycled cards. No authenticated post-change run was completed.

**Lessons Learned:** Measure time to the last ID separately from time to the final status. A probable end is useful for responsiveness and still falls short of independently verified exhaustion.

**Future Notes:** Compare the new builds on the same authenticated advertiser search. Some cards lack readable platform labels, and older samples cannot recover metadata that Meta did not expose in the captured record. The native response experiment remains separate.

## 2026-12-03 — Deep Research reader timeout, batch replay, and live checkpoint (`342ded8`)

**Date:** 2026-12-03

**Task:** Keep live collection running across slow batches and recoverable message interruptions.

**Problem:** A live run stopped at about 66 seconds with 264 unique ads despite 98 successful scroll movements. The trace showed the last reader state was waiting for another native batch. Every discovered ID had been saved.

**Root Cause:** The dashboard treated an RPC watchdog, a failed send, and a Chrome port disconnect as the same terminal error. It had no independent heartbeat or way to resume a batch. The original trace did not record which individual event ended the live run.

**Solution:** Give each source reader a document-bound session with numbered requests, independent heartbeats, a bounded reconnect budget, and replay of the most recent unacknowledged reply. Keep the six-minute safety deadline and label heartbeat loss, reply timeout, and changed or unavailable sessions separately.

**Files Modified:** Live collection transport, Ad Library content reader, dashboard, analytics regression tests, and research documentation.

**Verification:** Deterministic tests distinguish missed heartbeats from a missing reply and verify that reconnect resends the same request ID. The real-time Chrome fixture recovered a reply deliberately dropped after one minute and saved all 880 distinct ads and their expected metadata in 169.6 seconds with 4–12 second native batch delays.

**Lessons Learned:** Native waiting and reader liveness are independent signals. A reconnect must retain both the source document and the request sequence to avoid missing a batch.

**Live baseline and rollback:** The original active advertiser search (`102621872842707`, country `ALL`) estimated about 880 matches. The live run saved 867 distinct IDs, reached its final ID at 142.173 seconds, and completed at 175.504 seconds. Diagnostics recorded 294/294 scroll movements, 41/41 successful requests, 59 heartbeats, one recovery, and no duplicate discoveries or persistence losses. The terminal state was Source stalled. The estimate leaves the true available count unverified. Checkpoint `342ded8` preserves this implementation for rollback and matched comparisons.

**Future Notes:** Use the schema 2 trace to compare later live runs. The authenticated baseline is the live reference for all Phase 2 gates.

## 2026-12-03 — Deep Research pagination blocked by loading indicators

**Date:** 2026-12-03

**Task:** Restore native pagination and make aborted or stalled runs diagnosable.

**Problem:** A browser fixture reproduced the live symptom of 58 collected ads. The reader made zero scroll moves while a progress indicator persisted. Manual scrolling in the same fixture loaded another batch.

**Root Cause:** The reader used a broad loading signal as an absolute scroll gate, and the dashboard only requested recovery after an idle reply. A persistent indicator could hold both paths closed.

**Solution:** Treat the indicator as advisory, capture each rendered window before advancing, verify movement and height growth, and revalidate possible containers on recovery. Distinguish an untriggered attempt from a source stall. Prepare one captured batch while the previous batch saves and provide an optional local diagnostics export.

**Files Modified:** Rendered-card reader, live collection client, collector, dashboard, browser regression fixtures, and research documentation.

**Verification:** Chromium fixtures exercised the exact 58-card regression, persistent indicators, a delayed batch, a non-moving nested container, stopping during recovery, recycled cards, positive end of results, and the collection cap. The matched benchmark compared all 880 distinct fixture IDs and their metadata with the committed baseline.

**Lessons Learned:** A persistent spinner may be stale. Scroll movement and changes to the rendered result list are better signals for collection progress.

**Future Notes:** The later `342ded8` entry records the live rerun and working rollback checkpoint. See the checkout relocation entry for the separate browser-helper issue.

## 2026-12-03 — Deep Research collection coverage and pacing

**Date:** 2026-12-03

**Task:** Improve native Ad Library collection coverage, speed, and completion reporting.

**Problem:** One research run saved 58 ads and showed Source exhausted. A second saved 412 and stopped at the two-minute deadline while Meta showed about 880 matches.

**Root Cause:** The old collector inferred exhaustion from inactivity and later stopped progressing runs on a fixed deadline. It also repeatedly scanned the results tree. A recycled-card fixture showed that scrolling before the browser rendered the next window could skip IDs. The dominant bottleneck on the live search remains unverified.

**Solution:** Scope a mutation observer to the results, read new and recycled cards, and wait for each viewport to render before advancing. Stream batches through a run-scoped port, extend the run while saved IDs increase, and require a positive native end signal to show Source exhausted.

**Files Modified:** Rendered-card reader, live collection timing and port client, research collector, dashboard and sidebar progress, analytics tests, and research documentation.

**Verification:** Matched Chromium fixtures verified 880 exact IDs and their copy fields in both builds. Across two trials, the revised collector finished in about 7.6 seconds versus 11.6 seconds from the committed baseline. Its intermediate milestones were slightly slower on that append-only fixture. Separate fixtures exercise recycled cards, the 1,000-ad cap, cancellation, and search changes.

**Lessons Learned:** Track timing to saved IDs separately from terminal status. A quiet DOM and Meta’s estimated count cannot prove that native results are exhausted. Confirm recycled windows with exact IDs before tuning scroll speed.

**Future Notes:** Repeat the timing and coverage comparison on the original live search. A temporary Chrome profile received HTTP 403. Revisit the adaptive wait values with live batch timings.

## 2026-12-02 — Ads Library advertiser identity routing (`8a7b9f5`)

**Date:** 2026-12-02

**Task:** Correct brand links for different advertisers with similar names.

**Problem:** A click on one advertiser could open the Ad Library view for a different advertiser.

**Root Cause:** Text matching could pair one JSON record’s Page ID with a neighboring record’s name. The resolver also guessed from name prefixes and Page IDs in surrounding markup.

**Solution:** Match an explicit Page ID or an exact identity from one structured advertiser record. Use the clicked advertiser’s full name when the available IDs conflict or cannot be verified.

**Files Modified:** Ads Library resolver, content script, response reader, build marker, routing tests, and routing documentation.

**Verification:** Chromium fixtures covered adjacent advertiser records, lazy responses, ambiguous identities, and normal, modified, middle, and right-click navigation.

**Lessons Learned:** Preserve record boundaries and treat multiple Page IDs as ambiguity. A matching name prefix does not identify a Facebook Page.

**Future Notes:** Verify the affected advertiser clicks on live Ads Library results. Synthetic fixtures exercise the routing logic independently of Meta’s current response layout.

## 2026-12-02 — Campaigns preset mapping for legacy labels (v2.3.0, `6cfe7a6`)

**Date:** 2026-12-02

**Task:** Investigate nine skipped columns from a saved 39-column preset on Campaigns.

**Problem:** The preview omitted known standard columns along with picker-only metrics and custom columns.

**Root Cause:** Legacy entries lacked identifiers. Meta's Campaigns picker distinguishes `campaign_group_id` (Campaign ID) from `campaign_id` (Ad set ID). Actions uses an identifier that was previously treated only as a system column.

**Solution:** Resolve six verified Campaigns labels. For uniquely matched custom metrics without a verified identifier, allow the user to stage them in Meta’s picker for review and saving.

**Files Modified:** Column catalog, reporting engine, controller, column manager tests, and account utilities documentation.

**Verification:** Native Campaigns picker read-back confirmed Actions, Bid strategy, Campaign ID, Ad set name, Creative diversity, and Cost per 1,000 Meta Accounts reached. The live Toolkit preview offered 36 of 39 columns. A separate live check staged two custom metrics without saving.

**Lessons Learned:** Campaigns can expose settings associated with lower reporting levels. The visible label and verified routing identifier matter more than the metric’s usual level.

**Future Notes:** Last significant edit is selectable in Meta’s picker. Its reporting URL identifier remains unverified.

## 2026-12-02 — Live picker expansion and Reporting Desk wheel input

**Date:** 2026-12-02

**Task:** Verify the available metric catalog and scroll behavior in a live Ads Manager account.

**Problem:** The account catalog contained 159 discovered entries. Wheel gestures over the desk left the scroll position unchanged even when the list overflowed.

**Root Cause:** Discovery skipped Meta’s **Show all metrics** link whenever category tabs existed. On the live page, wheel input did not reach the panel’s native scroller.

**Solution:** Expand the picker before scanning its tabs. Handle vertical wheel input locally when an extension panel can scroll in that direction.

**Files Modified:** Column DOM discovery, toolbar wheel routing, browser fixtures, and account utilities documentation.

**Verification:** A fresh live scan found 214 entries. A live wheel gesture moved the account list by more than 1,200 pixels. The browser regression exercises wheel scrolling with the host document canceling wheel events and verifies discovery through the expansion control alongside category tabs.

**Lessons Learned:** Available picker entries and selected report columns have different counts. Coverage also varies with the picker’s expansion state and whether Meta exposes stable identifiers.

## 2026-12-02 — Reporting Desk scrolling and long column capture

**Date:** 2026-12-02

**Task:** Restore scrolling in Reporting Desk and Saved views and capture long selected-column lists.

**Problem:** Long lists could expand the desk beyond the viewport. Capture required every selected row to be mounted at once and discarded displayed formula metadata.

**Root Cause:** The popover lacked an explicit viewport height, and the selected-list reader treated virtualization as an incomplete read without a way to collect verified row positions.

**Solution:** Bound the desk to the viewport, separate Saved views, group metrics, and compact the builder controls. Read bounded batches of indexed rows and require full coverage. Store explicitly exposed formulas as display text.

**Files Modified:** Reporting Desk and column capture modules, preset storage, settings builder, desk stylesheet, browser tests, and account utilities documentation.

**Verification:** The Chromium fixture checks wheel and keyboard scrolling through Saved views, capture of 163 ordered virtual rows, persistence of the final custom metric and its formula, and zero native Apply actions.

**Lessons Learned:** A virtualized list requires a trusted count and row indexes to establish completeness. A visible formula can be preserved for reference independently of whether the corresponding metric can be transferred.

**Future Notes:** Live checks confirmed capture of the selected columns and their custom metric names. The tested picker did not expose custom formula text.

## 2026-12-02 — Virtual picker discovery and configuration evidence

**Date:** 2026-12-02

**Task:** Broaden account metric discovery and improve live preset review.

**Problem:** Discovery only saw mounted catalog rows. A live application displayed four conversion columns while the Toolkit grouped them under a generic verification warning.

**Root Cause:** Virtual pickers mount rows as the catalog scrolls. Verification requires both column identity and saved configuration, but the previous message combined those failures.

**Solution:** Sample an unambiguous native catalog viewport with a bounded scan and restore its scroll position. Report visible columns with unverified breakdown options separately in the review message.

**Files Modified:** Column DOM reader, controller, verification engine, toolbar, column manager tests, and account utility documentation.

**Verification:** The local regression suite and three isolated Chromium reporting tests passed. The Chromium fixture exposes a custom metric only after scrolling and verifies it reaches the account-scoped cache.

**Lessons Learned:** Virtual pickers may require the reporting tab to be visible. A matching table header cannot establish the saved breakdown configuration.

**Future Notes:** Verify the exact conversion breakdown configuration when Meta exposes it.

## 2026-12-02 — Preset identity and virtual table scrolling

**Date:** 2026-12-02

**Task:** Resolve the fixed-column warning, the saved-preset state error, and intermittent table dragging.

**Problem:** The preview treated the disabled Ad identity checkbox as incompatible. The recovery guard could reject a valid in-page reporting view, and dragging did not work consistently on wide tables.

**Root Cause:** Meta keeps identity columns fixed. The service worker compared the reporting state with the message sender’s document URL, which can lag in-page navigation. Live Ads Manager clips virtual rows instead of exposing a conventional horizontal scroll parent.

**Solution:** Retain the fixed identity exactly once, validate journal operations against the current Chrome tab URL while preserving the account and reporting-level guard, and forward horizontal mouse drag through the virtual table’s wheel path.

**Files Modified:** Column engine, background message routing, reporting scroll helper, account utility documentation, and column manager tests and fixture.

**Verification:** Inspected live identity warnings and the virtual scrollbar structure, then exercised the fixed-column check, saved-preset application after a same-document level switch, and both native and virtual dragging in regression fixtures.

**Lessons Learned:** Fixed picker state and metric availability need separate handling. Use the live tab URL for same-document route changes. Virtualized tables can leave every normal scroll parent at zero horizontal overflow.

## 2026-12-02 — Reporting desk and in-page preset switching

**Date:** 2026-12-02

**Task:** Improve the reporting interaction, capture current views into a draft, and fix the ecommerce preset’s video verification.

**Problem:** A label mismatch sent a successfully rendered video layout down the reload path. The inline dropdown had limited drag scrolling and no compact work area.

**Root Cause:** Four video identifiers render under longer Meta labels than the catalog uses. The application fallback treated every verification failure as a reason to reload and lacked Meta’s standard reporting storage mirror.

**Solution:** Add the observed video labels, preserve in-page apply and Undo with conditional storage restoration, and add a purple-accented Reporting Desk with capture, builder, discovery, and preferences. Scope drag scrolling to the reporting table and menu.

**Files Modified:** Column engine, controller, toolbar, reporting desk, scrolling helper, service-worker routes, manifest, fixture tests, screenshots, and account utility documentation.

**Verification:** The four video labels were observed on live Ads Manager. Chromium fixture coverage verifies capture into a local draft and confirms apply and Undo preserve the same document.

**Lessons Learned:** Match verified display aliases to known identifiers. A missing label match should trigger review independently of the navigation method.

**Future Notes:** Live same-page behavior still needs a check with the updated unpacked build. Complete account catalogs depend on the identifiers and choices Meta exposes in the native picker.

## 2026-12-02 — Inline Column Preset Manager replacement (v2.2.0, `e50bc79`)

**Date:** 2026-12-02

**Task:** Replace the capture-first manager with an inline reporting menu and a settings library.

**Problem:** The old workflow depended on opening the account utility and resolving incomplete captures. Its URL route covered a limited set of names.

**Root Cause:** Stored display labels often lacked stable Meta identifiers. Meta also retains some URL identifiers while omitting them from the table or selected list.

**Solution:** Add an independent catalog with the 16 documented ordered defaults, a versioned settings library and builder, and an inline toolbar. Read account metrics from Meta’s visible picker. Preserve destination URL state and metric variants, verify selected rows before reporting success, and retain a tab-scoped Undo record. Remove the obsolete manager and migrate its user presets with a recoverable backup.

**Files Modified:** Manifest, background, `extension/src/content/column-*`, `extension/src/features/column-*`, `extension/src/features/preset-library.js`, `extension/ui/column-*`, account launcher and budget links, settings navigation, regression fixtures, and project documentation.

**Verification:** Research proof of concept passed 23 checks. The replacement passed extension validation, Node tests, service-worker smoke tests, and 15 Chromium fixture scenarios. Live Ads Manager rendered the baseline view on all three reporting levels. Direct live checks exercised all 16 preset URLs in Campaigns. Eleven matched the requested header count. Native selected counts showed that level-specific columns can remain selected while the table hides them.

**Lessons Learned:** Verify the native selected order when visible headers omit configured columns. Preserve the URL but treat it as requested state. Labels alone do not establish custom metric identity or portability.

**Future Notes:** Test the installed build against live Ads Manager for same-page rendering and full cross-account custom metric and conversion coverage. Keep unidentified custom entries visible for review and show omissions when Meta drops a requested identifier.

## 2026-12-01 — URL-based column preset transfer

**Date:** 2026-12-01

**Task:** Open destination reporting views from captured presets using Meta's `columns` URL parameter.

**Problem:** The native compatibility preview matched just 13 of 39 source columns. Visible standard metrics such as Frequency and CPM had unlabeled destination controls.

**Root Cause:** Meta's catalog uses adjacent labels in some rows and generic labels for conversion controls. The older reporting URL accepts an ordered identifier list, but Meta can omit columns even when their identifiers remain in the URL. Current Meta share links reopen the source view without exposing the ordered identifiers.

**Solution:** Add a URL transfer preview and open the mapped subset in a separate destination tab. Report skipped custom metrics and unmapped standard columns. Verify the actual selected list, order, and exposed conversion configuration.

**Files Modified:** `extension/src/features/column-view-url.js`, `extension/ui/account-tools.js`, `extension/src/content/columns-ui.js`, account utility tests and fixture, and account utility documentation.

**Verification:** Manifest and syntax validation, 95 Node checks, and 16 Chromium checks passed. The live Campaigns URL view reproduced 28 of 39 source columns in relative order. All five exposed breakdown configurations matched. Two custom metrics were skipped, and nine standard identifiers remain unmapped.

**Lessons Learned:** Validate the selected rows after navigation. A `columns` parameter can survive while Ads Manager silently omits a metric.

**Future Notes:** Add identifiers only after pairing them with the native selected list. Save-as-preset behavior belongs to the separate native workflow.

## 2026-12-01 — Live Ads Manager selected-column markup

**Date:** 2026-12-01

**Task:** Investigate column capture with the native Customize Columns dialog already open.

**Problem:** Capture reported that the selected columns panel could not be found even while the selected metrics were visible.

**Root Cause:** The live Campaigns editor wraps every selected row in its own nested list, which creates extra discovery candidates. Its Remove control text ends in U+200B, which the previous exact label match did not recognize. The reported 39-column source preset also contains selected conversion rows with nested breakdown checkboxes. The catalog guard rejected the selected list because it treated every visible checkbox as a catalog control.

**Solution:** Prefer the outer list next to the selected-count heading, normalize the invisible suffix, and infer the leading fixed column only when the complete wrapped list and the other rows' Remove controls verify the pattern. Capture recognized breakdown options as parent metric configuration and require compatible configuration for transfer. Show account names from the visible account picker after validating the tab account ID. Preserve the reported-count, ordering, and account checks.

**Files Modified:** `extension/src/content/columns-ui.js`, `extension/ui/account-tools.js`, `tools/account-utilities-test.mjs`, `tools/account-utilities-browser-test.mjs`, `tools/fixtures/account-columns.html`, and the account utility and architecture documentation.

**Verification:** Playwright inspected live Campaigns editors with 18 and 39 selected columns and confirmed the names in both account pickers. Manifest and syntax validation, 93 Node checks, and 15 Chromium checks passed. Regression fixtures exercise the wrapped list, breakdown configuration matching, named picker entries, and zero native Apply actions during capture.

**Lessons Learned:** A single ordered panel can contain a semantic list per row. Observable text in accessible controls can include invisible characters.

**Future Notes:** The browser connection blocked extension-page access, so end-to-end capture and other live reporting layouts remain to be verified.

## 2026-12-01 — Top Ads ranking and shared ad-age filters (v2.1.0, `cc12bdc`, `c1c00c0`)

**Date:** 2026-12-01

**Task:** Make Top Ads a focused longevity workspace and add upper age boundaries across research reports.

**Problem:** A seven-day local ranking minimum and a separate report minimum made recent ads difficult to isolate. Three auxiliary sections divided attention, and destination links often showed only the hostname.

**Root Cause:** Top Ads calculated its own ranking and truncated it before display. The shared filter accepted only a minimum. Gallery-derived table links used the parsed hostname for their visible text.

**Solution:** Share inclusive launch-age calculations, cache the eligible sample before age filtering, and rank before paginating. Show full destinations and instantiate preview players on demand. Preserve existing observation data and export formats.

**Files Modified:** `extension/src/analytics/reports.js`, `extension/ui/analytics-views.js`, `extension/ui/analytics.*`, `extension/ui/library-panel.js`, research and browser tests in `tools/`, screenshots, and [analytics documentation](docs/analytics.md).

**Verification:** Manifest and syntax checks, 92 Node checks, service-worker smoke checks, and 14 Chromium checks passed before release. Coverage includes UTC boundaries, invalid ranges, stable sorting, shared filter state, media, clipboard and CSV actions, and narrow layouts. The synthetic ranking rendered 25 rows for each 100-, 500-, and 1,000-ad sample.

**Lessons Learned:** Preset counts need a stable non-age-filtered dataset. Elapsed launch age excludes unknown dates and does not establish commercial performance.

**Future Notes:** Track ranking initialization with repeated runs before tuning performance. The [initial benchmark](docs/analytics.md#top-ads-before-and-after) combines navigation, IndexedDB reads, and the first rendered frame.

## 2026-12-01 — Meta AdOps Toolkit 2.0 (`e41bf88`)

**Date:** 2026-12-01

**Task:** Redesign and rebrand the extension, remove experimental native drafts, and migrate the GitHub updater.

**Problem:** Account tools sat below a long action stack, themes varied across pages, and the native draft workflow had no demonstrated live path to preserving unpublished state and post identity together.

**Root Cause:** The popup grew as a list of feature cards, each page owned its theme, and the previous updater was bound to the original repository and exact manifest name. Public copy endpoints offered status options for API-created entities, while the native draft workflow depended on synthetic accessibility fixtures.

**Solution:** Introduce shared graphite-and-teal tokens, compact context navigation, account and research workspaces, sectional settings, and an original icon. Retire draft-only functionality and state while retaining the creative API mutation lock. Move the updater to the renamed repository and validate the asset path, size, SHA-256 digest, and manifest. Preserve the extension directory and storage namespaces for in-place migration.

**Files Modified:** Extension manifest, icons, account/research/settings/popup surfaces, worker and updater, downloader presentation, package metadata, tests, screenshots, and project documentation.

**Verification:** Node and real Chromium fixtures cover the design workflows, updater validation, and Chrome profile migration. [Scope and evidence for the draft retirement](docs/decisions/ad-set-drafts.md).

**Lessons Learned:** The installed updater validates its existing identity by design. A name and repository change needs a documented manual bridge. Keeping an unpacked installation at the same absolute path preserves the Chrome origin used by its data.

**Future Notes:** Verify remaining live Ads Manager column-capture gaps with the sanitized export when an authenticated tab is available. Complete trademark and Chrome Web Store publication review before distribution through a store.

## 2026-12-01 — Account utility progress and column capture reliability (v1.10.1, `0f38bab`)

**Date:** 2026-12-01

**Task:** Add operation-specific loading feedback and make native selected-column capture more reliable.

**Problem:** Users saw limited feedback from account utility actions. Capture could fail with Customize Columns already open.

**Root Cause:** The reader required a narrow set of selected-list labels or a list under the heading's immediate parent. It read the selected rows immediately after detecting the dialog. The original fixtures exposed the exact expected selector and rendered the list synchronously. The user's live DOM was unavailable to confirm the particular layout that triggered the failure.

**Solution:** Discover the dialog and selected panel semantically, verify row order and coverage, wait with bounded observers, and collect indexed virtual rows without changing reporting preferences. Add an opt-in sanitized structure export and CSS-only progress with duplicate-action protection.

**Files Modified:** `extension/src/content/columns-ui.js`, `extension/src/background.js`, `extension/src/features/budget-summary.js`, `extension/ui/account-tools.*`, account utility tests and fixture, and the account utility documentation.

**Verification:** Automated fixtures cover delayed, nested, indexed virtual, ambiguous, and incomplete selections, cancellation, account change, timeout, sanitized exports, existing transfer operations, and budget/progress behavior.

**Lessons Learned:** A visible modal does not establish that its selected panel has rendered. An indexed virtual window requires verified coverage across all positions before saving.

**Future Notes:** Capture an opt-in diagnostic export from affected live English Meta accounts to validate or extend the DOM profile.

## 2026-12-01 — Ads Manager Account Utilities (v1.10.0, `92df6c2`)

**Task:** Add a configured budget calculator and a cross-account reporting column workflow alongside Creative Operations and Ad Library Intelligence.

**Problem:** Operators had to sum active campaign and ad set budgets manually, and recreate reporting columns when working across accounts.

**Solution:** The budget reader pins the account from the Ads Manager tab, paginates supported Graph edges, and classifies verified ABO and CBO ownership. Daily and lifetime budgets use the published Meta currency offsets. The column tool captures the ordered native selection, keeps local editable presets, previews compatibility against the target account, and verifies the native layout after applying.

**Files Modified:** `extension/src/features/budget-summary.js`, `extension/src/features/column-presets.js`, `extension/src/content/columns-ui.js`, `extension/ui/account-tools.*`, popup and settings integration, account utilities fixtures and tests, and usage documentation.

**Verification:** 103 Node checks plus the worker smoke test and 12 Chromium checks passed. Fixtures cover paging, partial results, destination safety, cancellation, order, read-back and duplicate native preset names. Chromium integration uses mocked Graph responses and synthetic Meta controls.

**Lessons Learned:** Meta's currency offsets can differ from the default ISO currency fraction digits. Native Apply is gated on a verified staged order, and cross-account custom metrics need visible dependency evidence.

**Future Notes:** Validate English native UI selectors on live accounts, including the complete native preset list and save controls. Use Meta's own controls when verification is unavailable, and map unsupported custom metrics manually.

## 2026-12-01 — Load successive results and show previews in reports (v1.9.2, `db150d1`)

**Date:** 2026-12-01

**Task:** Extend Ad Library research to load successive results and show previews across reports.

**Problem:** A search that Meta estimated at 290 matches yielded only 30 collected ads. Carousel creatives could be grouped as images or mixed media, and previews and landing-page ads required additional clicks.

**Root Cause:** The first reader took a single rendered-card snapshot. Meta loads further cards as the results view scrolls, and Chrome can defer scroll and intersection callbacks for a background tab. Media classification used asset types without recognizing the carousel container.

**Solution:** Scroll the selected source tab so Meta loads its own results, reading batches until the limit or a bounded stop condition. Deduplicate by Library ID and show Meta's visible estimate separately. Use carousel labels or horizontal media layout for classification, render available previews automatically, and show ads grouped by destination in Landing Pages.

**Files Modified:** `extension/src/content/research-snapshot.js`, `extension/src/analytics/collector.js`, `extension/src/analytics/database.js`, `extension/ui/analytics.js`, `extension/ui/analytics-views.js`, `extension/ui/analytics.css`, `extension/ui/library-panel.js`, `tools/analytics-browser-test.mjs`, version metadata, and research documentation.

**Verification:** Manifest and syntax checks, 90 Node checks plus the worker smoke test, and 11 Chromium checks. The browser fixture collected all 290 ads from an initial batch of 30 and exercised carousel classification, Gallery and table previews, and inline Landing Pages ads.

**Lessons Learned:** Treat the page's result estimate and deduplicated sample as separate facts. Keeping the source tab in the foreground while loading lets the page handle scroll-driven updates.

**Future Notes:** Validate against additional live Ad Library layouts and localized labels. Current coverage depends on the fields and cards Meta exposes in the rendered page.

## 2026-11-30 — One-click rendered-card analysis (v1.9.1)

**Analyze Ads** now analyzes loaded Ad Library cards and opens the saved overview automatically. It captures associated advertiser names and Page IDs, landing links, and visible preview headlines. Top Advertisers also groups and labels name-only records. Previously saved observations are unchanged, and optional supplied-file analysis remains available.

The snapshot is limited to the cards already rendered in the selected tab. It requires no new permissions or network access. See the [research guide](docs/analytics.md).

## 2026-11-30 — Local Ad Library Intelligence (v1.9.0)

Added a context-specific popup and sidebar launcher and a separate research dashboard. Imports are limited to 100, 500 or 1,000 unique ads from authorized user-provided JSON. IndexedDB preserves session observations, with comparison, deletion, CSV and JSON backup support. Research does not use the existing token observer, private requests or a new network interceptor.

Feature Management controls Creative Operations, Native Draft Automation, brand navigation and research. The mutation lease blocks local changes that would disable a feature while an operation or draft review is open. See [research documentation](docs/analytics.md), [architecture](docs/architecture.md) and [permissions review](docs/permissions.md).

Local build only.

## 2026-11-30 — Partial Ads Library downloads shown as warnings (`daa0114`)

**Date:** 2026-11-30  
**Task:** Explain and fix the red error icon shown after an Ads Library video/card had already downloaded.  
**Problem:** The card download button showed a red error/warning icon even though media files were saved. Users could not tell a partial success from a complete failure.

**Root Cause:**
- The vendored downloader maps the job status `completed-with-errors` to its red error button state.
- `completed-with-errors` means at least one output succeeded while another card or the stitched WebP failed. With carousels set to **Both** or **Stitched WebP**, the video/image cards can save before a later card or stitch fails.
- The same red state was also used for `failed`/`cancelled` jobs even when the job records contained completed files.
- The detail was only in the button title, so the visible icon looked like a total failure.

**Solution:**
- Added an amber `partial` button state.
- `completed-with-errors` now shows **Partial** / **“Ad saved partially”**, with the job error in the tooltip.
- `failed`/`cancelled` jobs that have at least one complete download or stitch also show the partial state.
- Saved files remain untouched.
- Added a browser regression with a two-card carousel where one card downloads, one fails, and the button must show `partial`.

**Files Modified:**
- `extension/vendor/adlibrary/content.js` — partial CSS/icon/label/status handling.
- `extension/src/background.js` — Ads Library build marker `1.8.2`.
- `extension/manifest.json`, `package.json`, `package-lock.json` — version `1.8.2`.
- `tools/browser-test.mjs` — partial-carousel regression and partial download mock.
- `tools/check.mjs` — vendor partial-state integrity check.
- `README.md`, `docs/screenshots/settings.png`.

**Verification:**
- `npm test` — 81 Node checks + background smoke pass.
- `npm run check` — 44 files (32 JS), 333.9 KiB, 82 active enhancement keys; OK.
- `npm run test:browser` — 8/8 checks, including the partial-carousel case.
- Published `v1.8.2`; verified the release asset has 44 entries and manifest version `1.8.2`.

**Lessons Learned:**
- Job status names must distinguish partial success from total failure. Do not map `completed-with-errors` to a hard error.
- Preserve successful files and surface the specific failed card/stitch reason.
- A red state should mean no file was verified saved.
- `Compress-Archive`-built release ZIPs use backslashes in entry names; the ZIP reader normalizes them.

**Future Notes:**
- If a red state still appears after a file is saved, inspect `adlib.jobs.v1` for the download/stitch records and worker-recovery path.
- A future download-history panel could list successful and failed files explicitly.

---

## 2026-11-30 — GitHub release updater in Settings (v1.8.1, `3dd22d0`)

**Date:** 2026-11-30  
**Task:** Add a Settings update feature that installs the latest GitHub release.  
**Problem:** The extension is loaded unpacked; Chrome gives it no API to replace its own files. Users otherwise had to manually download and replace the extension folder.

**Root Cause:**
- `chrome.runtime.requestUpdateCheck()` is only useful for store-managed extensions.
- Extensions cannot write to their installation directory through a normal extension API.
- A real in-settings update needs a user-selected folder and a ZIP writer path.

**Solution:**
- Added **Settings → Updates** with current/latest versions, release notes, check, update, download, open-release and reload actions.
- `Check for updates` reads the hardcoded repository’s `/releases/latest` and validates the release page, ZIP asset and version.
- `Update now` uses the File System Access API to ask for the extension folder, verifies its `manifest.json`, downloads the release ZIP, verifies the ZIP manifest name/version, writes files with `manifest.json` last, then calls `chrome.runtime.reload()`.
- Added a dependency-free ZIP reader in `src/lib/zip.js`; it supports stored and deflated entries and normalizes `\` to `/`.
- Fixed a parser bug found against the real v1.7.9 asset: `Compress-Archive` writes backslashes, which the first parser skipped.
- Added a **Download ZIP** fallback and explicit instructions when the folder picker is unavailable.
- Added GitHub API/release host permissions and documented that this is not a silent auto-updater.

**Files Modified:**
- `extension/ui/update.js`, `extension/src/lib/updates.js`, `extension/src/lib/zip.js`.
- `extension/ui/options.html`, `options.css`, `options.js`.
- `extension/manifest.json`, `package.json`, `package-lock.json`, `src/background.js`.
- `tools/update-test.mjs`, `tools/browser-test.mjs`, `tools/check.mjs`, `README.md`.

**Verification:**
- `npm test` — 81 Node checks + background smoke, including version comparison, ZIP parsing and unsafe-path rejection.
- `npm run check` — 44 files (32 JS), 332.0 KiB at v1.8.1; OK.
- `npm run test:browser` — 7/7 at v1.8.1, including a mocked GitHub check and a direct ZIP write into OPFS via a mocked folder picker.
- Live GitHub API query succeeded (v1.7.9 was latest before release; current v1.8.1 correctly reported up to date).
- Parsed the real published v1.7.9 ZIP: 30 entries and a valid manifest.
- Published `v1.8.1` with a 44-entry ZIP asset; verified the tag, asset and manifest.

**Lessons Learned:**
- Unpacked Chrome extensions cannot update silently; use the folder picker or a manual ZIP replacement.
- Test ZIP parsing against a real `Compress-Archive` asset, not only a synthetic `/`-path ZIP.
- Validate both the selected folder manifest and the ZIP manifest before writing.
- Write `manifest.json` last so a failed write does not advertise a half-written update.
- The updater has no separate signature; it trusts GitHub TLS. Document that clearly.
- Versions before 1.8.1 need one manual install; the updater only helps from 1.8.1 onward.

**Future Notes:**
- Manually verify the native folder picker and a real extension-folder write in a disposable checkout.
- Consider a separate signature/checksum for stronger supply-chain guarantees.
- The updater overwrites files but does not remove stale vendor assets from older releases.

---

## 2026-11-30 — Ads Library media downloader integrated (v1.8.1, `dd0db32`)

**Date:** 2026-11-30  
**Task:** Add the attached AdLibrary Bulk Downloader extension’s per-card media download function to the helper without breaking existing workflows.  
**Problem:** The attached project was a standalone TypeScript/React/Vite extension with its own background, side panel, offscreen stitcher and toolbar action. The helper is a plain-JS MV3 extension with an established popup/sidebar action and Ads Library brand routing.

**Root Cause:**
- The downloader function depended on a separate message namespace, downloads/offscreen permissions, CDN host permissions and an inline content script.
- Mounting controls inside Ads Library cards could conflict with the helper’s brand-link capture, especially when a card is wrapped in an anchor.
- The helper’s action behavior must remain its own popup/sidebar.

**Solution:**
- Vendored the built downloader `content.js`, `bridge.js`, `background.js`, `offscreen.html` and required assets under `extension/vendor/adlibrary/`.
- Imported the vendor background into the helper’s service worker; both message listeners coexist (`type` vs `action` messages).
- Patched the offscreen path, settings URL, removed standalone side-panel action behavior, and added the `adLibraryDownloader` sync gate.
- Added `downloads`, `offscreen` and Meta CDN/Instagram host permissions.
- Added the downloader settings panel and the `adLibraryDownloader` toggle to the existing options page.
- Added a guard so `[data-adlib-inline]` controls never count as brand links.
- Kept the existing popup/sidebar action; the standalone React side panel/history was not duplicated.

**Files Modified:**
- `extension/manifest.json`, `src/background.js`, `src/config.js`.
- `extension/ui/options.html`, `options.js`, `options.css`.
- `extension/src/content/ads-library.js`.
- `extension/vendor/adlibrary/**` (built vendor, license/notices).
- `tools/browser-test.mjs`, `tools/check.mjs`, `tools/smoke.mjs`, README/docs/screenshot.

**Verification:**
- `npm test` and `npm run check` pass with the vendor graph loaded.
- `npm run test:browser` — card control, settings, mocked downloads and offscreen document ping.
- Live public Ads Library check: 30 download controls and the settings gear; one real HD video downloaded (1.48 MB) to `Downloads/AdLibrary/ad-546329785085856/1.mp4`; test file removed.
- Offscreen stitcher loaded and answered a ping; a live multi-image carousel stitched successfully (test file removed).

**Lessons Learned:**
- Vendoring a built subsystem is safer than rewriting a large parser/job manager, but paths, action ownership and message namespaces must be patched and documented.
- Download controls inside anchor cards can be mistaken for brand links; guard by the control marker, not link text.
- The vendor’s `completed-with-errors` status is a partial-success state, not a total failure. This later required the amber partial fix.
- Keep the vendor MIT license/notices next to the built files.

**Future Notes:**
- The standalone side panel/history is still not integrated; settings and button state cover the current UX.
- Live mixed video/image carousel stitching still needs verification on more accounts.

---

## 2026-11-29 — Paused ad-set filter race and popup hardening (v1.7.9, `936a808`)

**Date:** 2026-11-29  
**Task:** Fix the duplication dialog’s status filter race and add a deterministic regression test.  
**Problem:** Choosing **Paused** while **All statuses** was still loading could leave Active ad sets selectable. Rapid switches and a filter change during **Load more** could also apply stale results; an old selection could remain submittable.

**Root Cause:**
- `loadAdsets()` began with `if (adsetState.loading) return;`.
- A filter change therefore dropped its reset request while the All-statuses request was in flight.
- When the old All response arrived, it populated the list even though the filter showed Paused.
- There was no request generation to reject stale responses or stale Load-more pages.
- The reset path cleared selection only when it actually ran; the skipped reset left an old selection usable.

**Solution:**
- Added an `adsetRequest` generation counter.
- Resets always start a new generation, even while loading; Load-more is still refused while loading.
- Each request snapshots statuses/after and applies its response only if its generation is current.
- Stale responses and stale errors are ignored; the latest generation owns `loading` and rendering.
- Reset clears selection immediately and disables **Create PAUSED ads** while the new page loads.
- `runDuplication()` also refuses while loading.
- Added tests for held All response, Paused-first/stale-All-second, old selection, rapid Active/Paused, filter change during Load-more, pagination/search and the 3×2 confirmation wording.
- Also hardened popup accessibility/wording, made partial draft rows easier to identify, removed unused `scripting`, and fixed `tools/serve.mjs` to resolve relative to itself.

**Files Modified:**
- `extension/ui/popup.js`, `popup.html`, `popup.css`.
- `extension/manifest.json`, `src/background.js`, `src/enhancements.js`, `tools/serve.mjs`.
- `tools/popup-test.mjs`, `tools/browser-test.mjs`, `docs/native-drafts.md`, README.

**Verification:**
- `npm test` — 76 Node checks + smoke at v1.7.9, including 6 popup checks.
- `npm run check` — 30 files (22 JS), 231.7 KiB; OK.
- `npm run test:browser` — 4/4 including the real popup race and draft worker restart.
- `tools/serve.mjs` loaded `/ui/popup.html` with HTTP 200 from a different working directory and a relocated checkout.
- Published `v1.7.9`.

**Lessons Learned:**
- A “loading” guard must not swallow reset/filter actions. Use generation tokens rather than a single boolean.
- Stale responses must be ignored before mutating rows, counts, cursors or errors.
- Clear selection synchronously at reset so an old ID set cannot be submitted.
- Test held responses and out-of-order release, not just final rendered state.

**Future Notes:**
- Verify the Paused filter against a large live Ads Manager account with real pagination.
- Native draft selectors still need live Ads Manager validation; automated tests use synthetic fixtures.

---

## 2026-11-28 — Native draft experiments and advertiser routing (`aa24bf3`)

**Implementation:** Kept paused API duplication alongside experimental UI workflows for unpublished drafts and attaching existing posts. Added exact-brand Ad Library background links, toggles, and fixture coverage. Live reliability of the draft automation remained unverified. The v2.0 entry records its subsequent removal.

## 2026-11-15 — Initial release and sidebar clipboard fallback (`9155fae`, `25d2251`, `85fa6ac`)

**Implementation and failed approach:** The v1.5.0 release established the original Chrome extension. A clipboard policy error in the embedded sidebar prompted an offscreen clipboard implementation. The offscreen script fetch failed, so clipboard copying moved back into the sidebar frame with a legacy fallback. The two commits preserve the sequence and the reason the first approach was replaced.
