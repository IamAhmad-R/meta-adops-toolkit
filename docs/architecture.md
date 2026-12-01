# Extension architecture

The unpacked Manifest V3 extension uses one repository and one manifest. Chrome loads the JavaScript modules directly. There is no production build. The Ads Manager helper exposes separate creative and draft operations and account utilities. Ad Library Intelligence opens in its own research dashboard.

```mermaid
flowchart LR
  Action[Toolbar action] --> Router[Popup context router]
  Sidebar[Per-tab sidebar] --> Router
  Router -->|Validated Manager URL| Creative[Creative Operations and Native Draft Automation]
  Router -->|Validated Library URL| Panel[Research launcher and brand control]
  Router -->|Other site| Navigation[Navigation and Settings]
  Creative --> Worker[MV3 worker and mutation lease]
  Worker --> Graph[Existing Ads Manager Graph workflows]
  Creative --> Draft[Native draft content controller]
  Draft --> Worker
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
| Creative Operations | Existing `src/features`, `src/lib/api.js` and `ui/popup.js`. The worker controls Graph operations and serializes API mutations against native draft runs. |
| Native Draft Automation | Existing Ads Manager content scripts and draft state. The controller registers its operation listener when enabled. An active runner retains its checkpoint, stop and status channel until it finishes. |
| Account Utilities | `ui/account-tools.html` hosts read-only budget summaries and the local column preset library. Budget requests pin the account to an open Ads Manager tab and use Graph GETs. `src/content/columns-ui.js` scopes reporting preference changes to the native Customize Columns dialog and verifies the result. |
| Ad Library Intelligence | `src/analytics` owns import, normalization, IndexedDB, reporting and export. `ui/analytics.html` requests a rendered-card snapshot from `research-snapshot.js` on explicit user action. There is no worker message route, Graph dependency or network interceptor for research. |
| Brand Navigation | Existing Ad Library isolated script, MAIN-world mapping bridge and right-click menu. The isolated script unregisters its navigation handlers when disabled and signals the mapping bridge to detach. |
| Per-card download | Independent legacy vendor content, service-worker and offscreen modules. The existing setting remains available. |

The popup imports Ads Manager controls only in the Manager context. In sidebar mode the worker resolves the iframe's owning tab, and visibility writes to a tab-keyed session value. The old shared visibility key is consumed for compatibility with older clients. The popup's selection and draft refresh use tab and storage events. Existing editor frame discovery remains in the native draft module. Ads Manager scripts are scoped to traced Manager paths and inherited about:blank frames.

The research dashboard is the import owner. It checks the originating tab before batches and uses Web Locks to avoid concurrent imports from the same source tab. A second lock identifies the dashboard that owns an individual session. It can recover an unowned import as interrupted when saved research is next opened. The research service can be extracted for a future Library-only distribution, while the existing Creative Operations entry points can be extracted for a Manager-only distribution.


## Change inventory

- New runtime modules are in `extension/src/core/` and `extension/src/analytics/`. Dashboard files are `analytics.html`, `analytics.css`, `analytics.js` and `analytics-views.js` under `extension/ui/`, with `popup-entry.js`, `research-panel.js` and `library-panel.js` for context-specific launch.
- Integration changes cover the manifest, background, settings defaults, sidebar, existing popup and options UI, both brand navigation scripts, and native draft controller and session guards.
- Tests include `tools/analytics-test.mjs` and `tools/analytics-browser-test.mjs`, invoked from the existing npm and Puppeteer suites. Versions match across the manifest and npm package files. Build markers were updated for brand routing and native drafts.
- Documentation includes the README, master notes, session history, this architecture guide, the research guide, the permissions audit, and light and dark screenshots.
