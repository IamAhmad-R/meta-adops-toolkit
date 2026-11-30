# Ad Library Intelligence

## Access and installation

In Chrome 116 or newer, open Extensions, enable Developer mode, and load the repository's `extension` directory using **Load unpacked**. For an already loaded checkout, use **Reload** on its card. Open a Meta Ad Library keyword or advertiser search. Use the extension's toolbar button, select a limit, and choose **Analyze Ads**. The dashboard opens in a separate tab. Keep the original search open while analysis runs. You can also start from **New research** in the dashboard.

## Analyze loaded cards

**Analyze Ads** reads cards rendered in the source tab and scrolls that tab to let Meta load more. Chrome may bring the source tab forward while loading and return to the dashboard when analysis finishes. The extension saves unique ads in batches until the selected limit, two consecutive attempts without new cards, or a two-minute loading budget. The overview shows the collected count and Meta's visible result estimate separately. The reader recognizes English Library ID labels and captures any associated advertiser links, preview headlines, and external destinations it can identify. When only an advertiser name is available, Top Advertisers shows a **Name only** group. Run a new analysis to capture fields missing in older sessions.

Use automated collection only where authorized. The isolated reader scrolls the selected page after an explicit click and relies on Meta's own result loading. It uses no Meta API, new permissions, or background fetches. [Meta collection policy](https://about.fb.com/news/2021/04/how-we-combat-scraping/)

Media Mix includes **Carousel**, classified from the card's carousel label or horizontal media layout. Gallery cards show the available previews automatically. Landing Pages shows the ads grouped by destination, with pagination for larger samples. Ad tables show a thumbnail below the Library ID. Images load lazily, and videos use browser controls with playback off by default.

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

## Interpreting reports

- Choose 100, 500 or 1,000 unique ads. A file can report a much larger total. The dashboard displays the saved sample and the optional Meta-reported count separately. The source label describes the selected search, and the supplied file is the observation.
- **Completed** means the requested limit was reached. **Exhausted** means the file ended below the requested limit. **Access limited** means there were no eligible records. **Stopped**, **Interrupted** and **Error** retain committed batches. There is no live feed to wait for. Open the saved report after stopping or finishing an import.
- Active status and launch dates are reported fields. Launch age is elapsed calendar days using the current UTC date. A 90-day-old ad with a reported active flag may have spent time inactive. The observed date records this extension's import time.
- Media mix counts unique ads. Carousel asset lists stay with their ad. Platforms can overlap. Advertiser views require verified Page IDs. Text grouping uses NFC, collapsed whitespace and a small set of invisible character removals while retaining original text. Landing pages strip known tracking parameters and keep destination-specific parameters.
- The ranking shows active ads by launch age, exact matches of supplied creative metadata, Meta-reported repetitions when present, and recent ads with repetition evidence. File order is shown as source file order. Verified impression sorting and a composite winner score are unavailable for imports.
- Compare observations that use the same recognized search and filters. The comparison labels missing IDs as **Not observed**. A reported status change requires a status in both samples. The saved reports describe their samples and cannot reconstruct complete historical market activity.
- Previews are opt-in from gallery cards. An expired CDN link shows a fallback. Update a saved report by importing a fresh sample. Original-ad links remain separate from media references.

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

Run `npm run check`, `npm test`, and `npm run test:browser`. To reproduce the synthetic benchmarks and capture the dashboard, use `npm run test:browser -- --screenshots --compare-idle` from the original v1.8.2 checkout with the current changes applied. Benchmark samples are generated in the browser test and screenshots may display the synthetic fixtures.


### Measured results

On November 30, 2026, the local Chromium harness passed all 12 checks, including the optional idle comparison. The Node suite passed 89 checks and the background module smoke test. The manifest and syntax check retained all 82 active enhancement keys. The starting v1.8.2 checkout passed 81 Node checks, the smoke test, and all 8 original browser checks.

| Unique ads | First saved batch | Import total | Normalize | IndexedDB writes | Read saved rows | Aggregate | Dashboard ready | Peak sampled import JS heap | Import main-thread time |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 98.5 ms | 148.0 ms | 5.3 ms | 136.3 ms | 8.6 ms | 12.6 ms | 252 ms | 1.77 MB | 82.8 ms |
| 500 | 57.6 ms | 506.9 ms | 11.3 ms | 492.8 ms | 24.7 ms | 8.4 ms | 148 ms | 3.16 MB | 234.6 ms |
| 1,000 | 37.7 ms | 701.7 ms | 6.9 ms | 691.9 ms | 49.5 ms | 8.4 ms | 181 ms | 4.14 MB | 270.1 ms |

The before-and-after idle check used the same mocked Ad Library page for three seconds after warm-up. v1.8.2 recorded 1,555,396 bytes peak sampled renderer JS heap and 12.75 ms main-thread task time. v1.9.0 recorded 1,552,120 bytes and 9.51 ms. A loaded v1.9.0 dashboard with 1,000 ads recorded 4.37 MB renderer JS heap and 14.50 ms main-thread task time over a separate one-second interval. Extension package size was 333.9 KiB before and 437.4 KiB after.

These are single-run synthetic measurements. Dashboard readiness includes navigation, database reads, and the first animation frame after the stats are available. Main-thread task duration is a renderer CPU proxy. Live Meta page throughput, OS-wide CPU use, and whole-browser peak memory remain unmeasured.
