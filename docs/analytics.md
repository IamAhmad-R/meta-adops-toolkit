# Ad Library Intelligence

## Access and installation

In Chrome 116 or newer, open Extensions, enable Developer mode, and load the repository's `extension` directory using **Load unpacked**. For an already loaded checkout, use **Reload** on its card. Open a Meta Ad Library keyword or advertiser search. Use the extension's toolbar button, select a limit, and choose **Analyze Ads**. The Ad Library tab stays selected and displays progress. **New research** in the dashboard lets you confirm an open source or enter an Ad Library search URL and choose the collection limit. A matching tab is reused. Collection begins with that source visible.

## Analyze loaded cards

**Analyze Ads** reads cards rendered in the source tab and scrolls that tab to let Meta load more. The progress card shows the saved count, collection limit, elapsed time and **Stop collection**. On completion or interruption, **View results** opens the exact saved session when selected. The extension reads new and updated cards as they render and saves distinct Library IDs in batches. Collection continues while new ads arrive, up to the selected limit or a six-minute safety deadline. A stall saves a **Partial collection** and records the stop reason. **Source exhausted** requires an explicit end signal in the native results. The overview shows the collected count and Meta's visible result estimate separately. The reader recognizes English Library ID labels and captures any associated advertiser links, preview headlines, and external destinations it can identify. When only an advertiser name is available, Top Advertisers shows a **Name only** group. Run a new analysis to capture fields missing in older sessions. A live advertiser search keeps eligible rendered cards from the exact selected Ad Library search, including Meta's partner ads and cards with a different sponsor Page ID. It preserves the Page ID shown on each card. JSON and pasted imports still need a matching Page ID when the selected search is advertiser-scoped.

Use automated collection only where authorized. The isolated reader scrolls the selected page after an explicit click and relies on Meta's own result loading. It uses no Meta API, new permissions, or background fetches. [Meta collection policy](https://about.fb.com/news/2021/04/how-we-combat-scraping/)

Media Mix includes **Carousel**, classified from the card's carousel label or horizontal media layout. Gallery cards show the available previews automatically. Landing Pages ranks destination groups by normalized URL, exact hostname or inferred type. It paginates groups and opens the selected group's ads in Creative Gallery. See [Landing Page Intelligence](LANDING-PAGE-INTELLIGENCE.md). Ad tables show a thumbnail below the Library ID. Images load lazily, and videos use browser controls with playback off by default.

### Research metadata

Use **Unknown launch date** in the age window to inspect undated ads outside the longevity ranking. CTA filtering and summaries merge capitalization variants in new and saved research. The card reader uses explicit dates, platform labels and reported creative group counts. Labels that Meta leaves unavailable remain unknown. Rerun the original search to collect evidence that was absent from an older saved sample.

### Background collection

During a run, the reader leaves tab selection to the user. It can keep collecting as long as Chrome and Meta continue rendering ads. If hidden pagination stalls, progress displays **Return to Ad Library to continue**. Returning to the source resumes the same run within its six-minute limit. Chrome may freeze or discard inactive pages. A discard or document replacement ends the old run and keeps its saved ads.

### Collection diagnostics

To make a diagnostic report, enable **Record collection diagnostics** in either the Ad Library sidebar or **New research**, choose the source and limit, and select **Analyze Ads**. When the run ends, open **Research Details** and select **Export collection diagnostics** before closing or reloading the dashboard.

The optional local JSON contains a build fingerprint, normalization and advertiser-eligibility counts, scroller choices, scroll and height measurements, loading signals, collection state timings, discovered and saved Library IDs, recovery actions, and the final stop reason. The communication timeline records request times, reader heartbeats, timeouts, and reconnection outcomes. The reader also records visibility changes and cumulative timing for scans, cards, platform queries, and mutation processing at each discovered batch. The dashboard records normalization, persistence, progress updates and report rendering. Progress-update time includes the final report preview. The export omits credentials, URLs, page text, and network payloads and stays available in the dashboard tab for the most recent diagnostic run.

The live reader can reconnect twice to the same tab and replay its last unacknowledged reply. Saved ads are retained. Reloading the source page replaces the reader session and ends the current run.

A progress indicator is advisory. The reader captures each window before advancing, verifies actual movement, and checks another results container during bounded recovery when needed. If the reader cannot trigger pagination, the report identifies that failure separately from a source stall. **Probable end** means a short batch was followed by a stable result list, absent loading indicators, and a completed retry that produced no new cards. It remains a partial result until Meta exposes an explicit end signal.

#### Adaptive advancement

The larger step is limited to the latest captured card in the document scroller. The card must be a semantic result and the last direct element child of the results root. It must cover both viewport edges within a one-pixel tolerance and begin at or above the viewport top. Both the card and root require static or relative positioning. Loading and recovery use the normal step of 70% of viewport height, rounded down. The larger step is capped by the remaining captured distance and 140% of viewport height, and must still exceed the normal step after rounding.

`outcome.adaptiveAdvancement` reports the percentage of forward attempts eligible for a larger step, the count of larger moves that succeeded, and the first blocking guard for each ineligible attempt. The denominator includes standard forward attempts during loading and recovery. It excludes rewinds and dedicated pagination nudges. The final totals use the latest completed reader reply. `reader-performance` events show cumulative guard counts at each discovered batch.

#### Matched authenticated runs

1. Use the same authenticated Chrome profile and window for both runs and open the [original active Nutrifactor search](https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&is_targeted_country=false&media_type=all&search_type=page&sort_data%5Bdirection%5D=desc&sort_data%5Bmode%5D=total_impressions&view_all_page_id=102621872842707). Record the window size, source viewport width and height, Chrome zoom, and display scaling. Keep those settings fixed.
2. For **Run A**, disable the regular unpacked toolkit in Chrome Extensions without removing it. Load the `342ded8` extension from a separate directory, with `manifest.json` at that directory’s root. For **Run B**, disable the isolated copy, re-enable the regular toolkit, and reload it from the current checkout. Enable only the selected build during each run and match the toolkit settings that affect the source page, including the Creative Downloader. This keeps each build’s saved research separate.
3. Refresh the original source tab after switching builds. Open **New research**, select that source and **1,000 Ads**, enable **Record collection diagnostics**, and choose **Analyze Ads**. Select the source tab and leave it visible and focused until the run finishes. Keep other tabs and DevTools closed or idle during the timed run.
4. After each run, use **Research Details → Export collection diagnostics** and **Saved research → Export CSV** for that session. Label both files with the run letter. Record the build fingerprint, reported estimate, and final state. Export before reloading or changing builds. Run the pair close together and check the Library ID sets against each other.
5. In Run B, use the first batch at or above 100, 250, 500, and 750 discovered IDs, plus the final batch. Take differences between successive cumulative reader profiles. Match `reader-performance.request` to the communication timeline. ID discovery, DOM height changes, and loading states are observable in the trace. Use a separate matched DevTools Network or Performance recording for native response arrivals, browser CPU, DOM node counts, or memory. Observe existing traffic and record timing and counts without exporting request headers or payloads. Reader scan elapsed time and state durations have different scopes. The baseline export has scroll, state, ID and communication events but predates the detailed reader and dashboard profile.
6. After both runs, compare CSV metadata with the real cards by Library ID. Sample both populated and missing platform, launch-date, CTA and creative-group values. Keep unlabeled platforms and unavailable values unknown.

### Development benchmarks

Run `node tools/browser-test.mjs --research-phase2-benchmark` for two matched 880-ID browser trials against checkpoint `342ded8`. The benchmark reports discovery and completion times separately and compares exact IDs and ad copy.

Run `node tools/browser-test.mjs --research-growing-benchmark` to compare `342ded8`, `f5d8812`, and `172bfe9` with a growing grid, variable card heights, complex metadata, and delayed native batches. A separate Phase 2B trial briefly hides the source tab to measure scheduling effects.

Run `node tools/browser-test.mjs --research-shadow` for the independent response experiment. Only this command enables the observer. It attaches to the test tab and reads fixture responses already fetched by the page. It compares IDs, timing, fields, explicit end signals, source-tab work and parser resource use. Production collection uses the same DOM path in both trial runs.

The fixture showed the same 880 IDs from each source and one explicit response end signal. Its fixture-controlled render delay made response IDs available about 222 ms earlier at the median. The comparison measured parser CPU and heap, and it did not remove any DOM work. An authenticated comparison is still needed to validate the live response schema, coverage and benefit. Chrome's [DevTools network API](https://developer.chrome.com/docs/extensions/reference/api/devtools/network) supports inspecting responses on a selected DevTools tab.

## Analyze copied ad cards

The optional **Import a sample instead** section supports copied cards and JSON. Include the **Library ID** lines if you use copied text. Pasting starts analysis of the copied sample automatically.

Copied text may include an advertiser name, a reported launch date, a repetition count, and copy displayed beneath the Sponsored label. This parser recognizes English card labels. It leaves unavailable fields unknown, including previews and exact destination URLs. An advertiser-specific session still needs an explicit matching **Page ID** on each record. The dashboard analyzes the cards you supply and keeps the existing JSON option under **Import a JSON file instead**.

## File format

Accepted files include a JSON array and an authorized Ad Library API export with a `data` array. A file can include a `sourceUrl` matching the selected tab's recognized context and an optional numeric `reportedCount`. The importer reads records in order and verifies the Page ID for advertiser sessions. A keyword that happens to be a brand name remains a keyword session.

An example manually prepared file for a keyword search:

```json
{
  "sourceUrl": "https://www.facebook.com/ads/library/?q=outdoor+lighting&country=US",
  "reportedCount": 54282,
  "data": [{
    "id": "70000001",
    "pageId": "890001",
    "advertiser": "Example Lighting",
    "primaryText": "Light for the hours you spend outside.",
    "headline": "Outdoor lighting",
    "description": "Browse outdoor lighting options.",
    "cta": "Shop now",
    "mediaType": "Image",
    "destination": "https://example.com/lighting?range=outdoor",
    "start": "2026-10-01",
    "active": true,
    "platforms": ["Instagram", "Facebook"],
    "repetition": 3
  }]
}
```

Use unique Library IDs and Page IDs as JSON strings. Only the Library ID is required for browse or keyword analysis. Advertiser analysis also requires the matching Page ID on each row. API-shaped fields include `id`, `page_id`, `page_name`, `ad_creative_bodies`, `ad_creative_link_titles`, `ad_creative_link_descriptions`, delivery dates and publisher platforms. Manually supplied `copies`, `headlines` and `descriptions` preserve explicit text variants. Optional `assets` accepts ordered objects with `type` (Image or Video), a Meta CDN `url`, and a Meta CDN `poster` for videos. Additional fields include `end` and `active` as a JSON boolean or null. Missing fields stay unknown. The importer ignores repeated IDs within the same file after the first usable row. If you have multiple variants for a single ad, supply them together in that row. Imported files may be up to 20 MiB.

## Chart and destination contracts

Use the [chart analytics guide](CHART-ANALYTICS.md) for session versus matching scope, date denominators, exact Gallery drill-downs and compatible-sample comparison. [Landing Page Intelligence](LANDING-PAGE-INTELLIGENCE.md) covers normalized URL and hostname grouping, route inference, competitive ranking and export. The synthetic regression and full screenshot audit method is recorded in [verification](verification.md).

## Interpreting reports

- Choose 100, 500 or 1,000 unique ads. A file can report a much larger total. The dashboard displays the saved sample and the optional Meta-reported count separately. The source label describes the selected search, and the supplied file is the observation.
- **Completed** means the requested limit was reached. **Exhausted** means the file ended below the requested limit. **Access limited** means there were no eligible records. **Stopped**, **Interrupted** and **Error** retain committed batches. There is no live feed to wait for. Open the saved report after stopping or finishing an import.
- Active status and launch dates are reported fields. Launch age is elapsed calendar days using the current UTC date. A 90-day-old ad with a reported active flag may have spent time inactive. The observed date records this extension's import time.
- Media mix counts unique ads. Carousel asset lists stay with their ad. Platforms can overlap. Advertiser views require verified Page IDs. Text grouping uses NFC, collapsed whitespace and a small set of invisible character removals while retaining original text. Landing pages strip known tracking parameters and keep destination-specific parameters.
- Top Ads opens with reported-active ads sorted by longest since launch. The ranking uses valid reported launch dates. The Gallery and exports still show supplied repetition data where available.
- Compare observations that use the same recognized search and filters. The comparison labels missing IDs as **Not observed**. A reported status change requires a status in both samples. The saved reports describe their samples and cannot reconstruct complete historical market activity.
- Top Ads loads still thumbnails lazily and creates video players only when you open a creative preview. An expired CDN link shows a fallback. Original-ad links remain separate from media references.

## Top Ads and age filtering

Top Ads puts rank, creative, advertiser, headline and copy, age, launch date, reported status, full destination, and Library ID in one table. Sort by longest since launch, recently launched, advertiser name, or media type. Ranking numbers follow the sort order across 25-, 50-, or 100-ad pages. When sort values tie, the older launch comes first where applicable, followed by Library ID.

**Minimum ad age** and **Maximum ad age** are available directly above Top Ads and under **More filters** in Overview, Creative Gallery, Advertisers, Ad Copies, Headlines, Landing Pages, and Trends. Both boundaries include the entered day. An empty maximum means unlimited. An invalid number or a maximum below the minimum leaves the last valid range applied and displays an inline message. Choose **Clear age** to reset both boundaries while keeping other filters. Existing bookmarks with a minimum still work and default to an unlimited maximum.

Top Ads quick minimums cover All ages, 7+, 14+, 30+, 60+, 90+, and 180+ days. The count on each control comes from the full local set matching the other filters, before the active age selection and pagination. Choosing a quick minimum clears the maximum. The age-window picker counts each window against that same set.

| Age window | Inclusive days |
| --- | --- |
| Fresh Launches | 0–6 |
| Emerging Winners | 7–13 |
| Early Winners | 14–20 |
| Sustained Winners | 21–29 |
| Established Winners | 30–59 |
| Long-term Winners | 60–89 |
| Evergreen Winners | 90 and older |

The window names are research labels. Days since launch do not establish continuous delivery, spend, sales, or profitability. Ads with missing, invalid, or future launch dates stay out of the longevity ranking and constrained age filters. Other reports can include those ads when both boundaries are cleared.

Destination links and the copy action use the complete stored, normalized URL. Known tracking and credential parameters are stripped. If only the site root is available, the interface labels it accordingly. No lookup is performed to reconstruct a path.

**Export matching CSV** in Top Ads covers every matching ranked ad in the selected sort order. Saved Research CSVs still export the entire selected sample, and JSON backups retain all saved research.

[Before](screenshots/top-ads-before.png) · [Desktop](screenshots/top-ads-light.png) · [Filtered dark mode](screenshots/top-ads-dark-filtered.png) · [Creative preview](screenshots/top-ads-preview.png) · [Narrow layout](screenshots/top-ads-narrow.png) · [Empty state](screenshots/top-ads-empty.png)

## Database schema

The extension uses its own origin-scoped IndexedDB database, `ad-library-research`. Schema version 2 adds an updated-session index and a historical advertiser index to version 1.

| Store | Key | Indexes and purpose |
| --- | --- | --- |
| `ads` | Library ID | `byAdvertiser`. Canonical ad identity and first/latest local observation times. |
| `advertisers` | Page ID | Canonical verified Page identity. |
| `sessions` | UUID | `byUpdated`. Pinned search, sample limit, count, status, timestamp and optional reported count. |
| `memberships` | Session UUID + Library ID | `bySession`, `byAd`. Unique membership and orphan cleanup. |
| `observations` | Session UUID + Library ID | `bySession`, `byAdvertiser`. Historical advertising fields, provenance, observation timestamp and source position. |

Each transaction commits up to 50 normalized records and updates the session count atomically. Saved observations retain the metadata seen in each session. Delete a session in **Saved Research** to remove its memberships and observations and collect orphaned identities. Research Settings can estimate backup size, download a versioned JSON backup, restore new session IDs, or clear research data. JSON backups preserve string IDs. For CSV, set ID columns to text when importing into spreadsheet applications. Spreadsheet formula prefixes in untrusted text are escaped.

## Verification

Run `npm run check`, `npm test`, and `npm run test:browser`. The browser suite measures Top Ads with synthetic 100-, 500-, and 1,000-ad samples. Add `-- --top-ads-screenshots` to regenerate the Top Ads fixture screenshots. The optional historical idle comparison needs the original v1.8.2 baseline.

### Top Ads before and after

A back-to-back Chromium fixture run measured navigation, the local data read, and the first frame after the ranking table appeared. The heap column is a renderer JavaScript snapshot at that point.

| Collected ads | Previous ready | Redesigned ready | Previous JS heap | Redesigned JS heap |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 255 ms | 306 ms | 3.35 MB | 3.70 MB |
| 500 | 671 ms | 478 ms | 4.14 MB | 3.93 MB |
| 1,000 | 599 ms | 794 ms | 3.96 MB | 2.47 MB |

The redesigned default rendered 25 rows for every sample size. Initial readiness and heap snapshots varied across runs. The benchmark covers local fixture navigation only. It does not measure peak memory, network media playback, or live Meta collection.

### Measured results

On November 30, 2026, the local Chromium harness passed all 12 checks, including the optional idle comparison. The Node suite passed 89 checks and the background module smoke test. The manifest and syntax check retained all 82 active enhancement keys. The starting v1.8.2 checkout passed 81 Node checks, the smoke test, and all 8 original browser checks.

| Unique ads | First saved batch | Import total | Normalize | IndexedDB writes | Read saved rows | Aggregate | Dashboard ready | Peak sampled import JS heap | Import main-thread time |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 98.5 ms | 148.0 ms | 5.3 ms | 136.3 ms | 8.6 ms | 12.6 ms | 252 ms | 1.77 MB | 82.8 ms |
| 500 | 57.6 ms | 506.9 ms | 11.3 ms | 492.8 ms | 24.7 ms | 8.4 ms | 148 ms | 3.16 MB | 234.6 ms |
| 1,000 | 37.7 ms | 701.7 ms | 6.9 ms | 691.9 ms | 49.5 ms | 8.4 ms | 181 ms | 4.14 MB | 270.1 ms |

The before-and-after idle check used the same mocked Ad Library page for three seconds after warm-up. v1.8.2 recorded 1,555,396 bytes peak sampled renderer JS heap and 12.75 ms main-thread task time. v1.9.0 recorded 1,552,120 bytes and 9.51 ms. A loaded v1.9.0 dashboard with 1,000 ads recorded 4.37 MB renderer JS heap and 14.50 ms main-thread task time over a separate one-second interval. Extension package size was 333.9 KiB before and 437.4 KiB after.

These are single-run synthetic measurements. Dashboard readiness includes navigation, database reads, and the first animation frame after the stats are available. Main-thread task duration is a renderer CPU proxy. Live Meta page throughput, OS-wide CPU use, and whole-browser peak memory remain unmeasured.
