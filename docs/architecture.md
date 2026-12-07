# Extension architecture

The unpacked Manifest V3 extension uses one repository and one manifest. Chrome loads the JavaScript modules directly. There is no production build. The Ads Manager helper exposes creative tools and account utilities. Ad Library Intelligence opens in its own research dashboard.

The research dashboard uses `filterBaseRows`, `adAge`, and `matchesAge` from `src/analytics/reports.js`. It caches candidates and UTC launch ages by saved sample, other filters, associated-ad selection, and UTC day. Changing age bounds reuses that base for counts and matching rows. Top Ads sorts all matching dated rows, exports the full sorted set, and renders only the chosen page. Existing IndexedDB observations and backup formats supply the data without a rescan.

```mermaid
flowchart LR
  Action[Toolbar action] --> Router[Popup context router]
  Sidebar[Per-tab sidebar] --> Router
  Router -->|Validated Manager URL| Creative[Creative Tools and Account Tools]
  Router -->|Validated Library URL| Panel[Research launcher and brand control]
  Router -->|Other site| Navigation[Navigation and Settings]
  Creative --> Worker[MV3 worker and mutation lease]
  Worker --> Graph[Existing Ads Manager Graph workflows]
  Panel --> Dashboard[Full-screen research dashboard]
  File[Optional user-supplied sample] --> Collector[Bounded local importer]
  Rendered[Loaded Ad Library cards] --> Collector
  Collector --> Database[(Extension-origin IndexedDB)]
  Database --> Dashboard
  Dashboard --> Exports[Local CSV and JSON]
  Brand[Legacy Ad Library brand navigation] --> Worker
  Downloader[Legacy per-card downloader] --> Vendor[Vendor messages and offscreen stitching]
  Settings[Feature Management] --> Router
  Settings --> Worker
  Settings --> Dashboard
```

| Boundary | Entry points and ownership |
| --- | --- |
| Shared core | `src/core/context.js` validates HTTPS host and path and extracts allowlisted search parameters. `src/core/features.js` defines feature settings. `src/config.js` retains existing defaults. |
| Creative Operations | Existing `src/features`, `src/lib/api.js` and `ui/popup.js`. The worker controls Graph operations and holds the exclusive creative mutation lease. |
| Account Utilities | `ui/account-tools.html` hosts the read-only budget summary. Budget requests pin the account to an open Ads Manager tab and use Graph GETs. |
| Column Presets | `ui/options.html#column-presets` and the content-side toolbar share `src/features/preset-library.js`. `column-engine.js` validates reporting state and ordered identifiers. The content controller applies and verifies results. |
| Ad Library Intelligence | `src/analytics` owns import, normalization, IndexedDB, reporting and export. `ui/analytics.html` opens a run-scoped port to the isolated `research-snapshot.js` reader after explicit user action. The reader watches rendered results, batches new IDs, and advances in overlapping windows. It measures movement and page growth, checks alternate scrollers during bounded recovery, and treats loading indicators as advisory. During a collection run, the reader indexes loading indicators as the DOM changes and reuses a validated scroller between rendered windows. It only takes a larger step within one already captured, full-width result. The dashboard can prepare one batch while the previous batch saves. The port goes straight to the source content script. Requests carry a sequence number, and the document reader keeps its active request or last reply across a short port interruption. Heartbeats track liveness independently of page progress. There is no worker message route, Graph dependency or network interceptor for research. |
| Brand Navigation | Existing Ad Library isolated script, MAIN-world mapping bridge and right-click menu. The isolated script unregisters its navigation handlers when disabled and signals the mapping bridge to detach. |
| Per-card download | Independent legacy vendor content, service-worker and offscreen modules. The existing setting remains available. |

The popup imports Ads Manager controls only in the Manager context. In sidebar mode the worker resolves the iframe's owning tab, and visibility writes to a tab-keyed session value. The old shared visibility key is consumed for compatibility with older clients. The popup tracks the selection through tab events. Column verification runs within the top Ads Manager frame.

The research dashboard is the import owner. It checks the originating tab before batches and uses Web Locks to avoid concurrent imports from the same source tab. A second lock identifies the dashboard that owns an individual session. It can recover an unowned import as interrupted when saved research is next opened. The research service can be extracted for a future Library-only distribution, while the existing Creative Operations entry points can be extracted for a Manager-only distribution.


## Report module boundaries

The dashboard controller retains native chart, sort and drill state for the open document. The report cache stores rows and normalized ages while the session and base predicates stay equal. New chart modes can reuse these candidates without changing storage. `reports.js` provides UTC windows, age records and counts. `analytics-views.js` composes the Overview and Trends panels. `analytics-charts.js` implements native HTML/SVG charts with stable semantic colors and keyboard targets. `destinations.js` builds groups and counts from existing normalized data. `landing-pages.js` paginates group metadata and uses the shared exact Gallery drill for creatives. These modules add no external runtime script, production build step, permission or persistent schema. See [chart contracts](CHART-ANALYTICS.md) and [destination rules](LANDING-PAGE-INTELLIGENCE.md).

Popup tracking can begin the authorized document request before its presentation module finishes importing. The long country list is built on demand. The reporting desk shares the versioned preset library with Settings and verifies applied columns against the actual top-frame report. Discovery and virtual capture remain scoped to the current account and reporting level.

## Change inventory

- New runtime modules are in `extension/src/core/` and `extension/src/analytics/`. Dashboard files are `analytics.html`, `analytics.css`, `analytics.js` and `analytics-views.js` under `extension/ui/`, with `popup-entry.js`, `research-panel.js` and `library-panel.js` for context-specific launch.
- Integration changes cover the manifest, background, settings defaults, sidebar, existing popup and options UI, both brand navigation scripts, and column verification.
- Tests include `tools/analytics-test.mjs` and `tools/analytics-browser-test.mjs`, invoked from the existing npm and Puppeteer suites. Versions match across the manifest and npm package files. Brand routing uses a document build marker to refresh stale page scripts.
- Documentation includes the README, master notes, session history, this architecture guide, the research guide, the permissions audit, and light and dark screenshots.
