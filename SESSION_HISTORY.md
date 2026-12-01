# SESSION_HISTORY.md

Dated engineering history for work that has lasting value. Newest first. Routine
edits, formatting and debugging chatter do not belong here; current architecture and
rules live in `MASTER_CLAUDE.md`.

---

## 2026-12-01 — Top Ads ranking and shared ad-age filters (v2.1.0)

**Date:** 2026-12-01

**Task:** Make Top Ads a focused longevity workspace and add upper age boundaries across research reports.

**Problem:** A seven-day local ranking minimum and a separate report minimum made recent ads difficult to isolate. Three auxiliary sections divided attention, and destination links often showed only the hostname.

**Root Cause:** Top Ads calculated its own ranking and truncated it before display. The shared filter accepted only a minimum. Gallery-derived table links used the parsed hostname for their visible text.

**Solution:** Share inclusive launch-age calculations, cache the eligible sample before age filtering, and rank before paginating. Show full destinations and instantiate preview players on demand. Preserve existing observation data and export formats.

**Files Modified:** `extension/src/analytics/reports.js`, `extension/ui/analytics-views.js`, `extension/ui/analytics.*`, `extension/ui/library-panel.js`, research and browser tests in `tools/`, screenshots, and [analytics documentation](docs/analytics.md).

**Verification:** Manifest and syntax checks, 92 Node checks, service-worker smoke checks, and 14 Chromium checks passed before release. Coverage includes UTC boundaries, invalid ranges, stable sorting, shared filter state, media, clipboard and CSV actions, and narrow layouts. The synthetic ranking rendered 25 rows for each 100-, 500-, and 1,000-ad sample.

**Lessons Learned:** Preset counts need a stable non-age-filtered dataset. Elapsed launch age excludes unknown dates and does not establish commercial performance.

**Future Notes:** Track ranking initialization with repeated runs before tuning performance. The [initial benchmark](docs/analytics.md#top-ads-before-and-after) combines navigation, IndexedDB reads, and the first rendered frame.

## 2026-12-01 — Meta AdOps Toolkit 2.0

**Date:** 2026-12-01

**Task:** Redesign and rebrand the extension, remove experimental native drafts, and migrate the GitHub updater.

**Problem:** Account tools sat below a long action stack, themes varied across pages, and the native draft workflow had no demonstrated live path to preserving unpublished state and post identity together.

**Root Cause:** The popup grew as a list of feature cards, each page owned its theme, and the previous updater was bound to the original repository and exact manifest name. Public copy endpoints offered status options for API-created entities, while the native draft workflow depended on synthetic accessibility fixtures.

**Solution:** Introduce shared graphite-and-teal tokens, compact context navigation, account and research workspaces, sectional settings, and an original icon. Retire draft-only functionality and state while retaining the creative API mutation lock. Move the updater to the renamed repository and validate the asset path, size, SHA-256 digest, and manifest. Preserve the extension directory and storage namespaces for in-place migration.

**Files Modified:** Extension manifest, icons, account/research/settings/popup surfaces, worker and updater, downloader presentation, package metadata, tests, screenshots, and project documentation.

**Verification:** Node and real Chromium fixtures cover the design workflows, updater validation, and Chrome profile migration. [Scope and evidence for the draft retirement](docs/decisions/ad-set-drafts.md).

**Lessons Learned:** The installed updater validates its existing identity by design. A name and repository change needs a documented manual bridge. Keeping an unpacked installation at the same absolute path preserves the Chrome origin used by its data.

**Future Notes:** Verify remaining live Ads Manager column-capture gaps with the sanitized export when an authenticated tab is available. Complete trademark and Chrome Web Store publication review before distribution through a store.

## 2026-12-01 — Account utility progress and column capture reliability (v1.10.1)

**Date:** 2026-12-01

**Task:** Add operation-specific loading feedback and make native selected-column capture more reliable.

**Problem:** Users saw limited feedback from account utility actions. Capture could fail with Customize Columns already open.

**Root Cause:** The reader required a narrow set of selected-list labels or a list under the heading's immediate parent. It read the selected rows immediately after detecting the dialog. The original fixtures exposed the exact expected selector and rendered the list synchronously. The user's live DOM was unavailable to confirm the particular layout that triggered the failure.

**Solution:** Discover the dialog and selected panel semantically, verify row order and coverage, wait with bounded observers, and collect indexed virtual rows without changing reporting preferences. Add an opt-in sanitized structure export and CSS-only progress with duplicate-action protection.

**Files Modified:** `extension/src/content/columns-ui.js`, `extension/src/background.js`, `extension/src/features/budget-summary.js`, `extension/ui/account-tools.*`, account utility tests and fixture, and the account utility documentation.

**Verification:** Automated fixtures cover delayed, nested, indexed virtual, ambiguous, and incomplete selections, cancellation, account change, timeout, sanitized exports, existing transfer operations, and budget/progress behavior.

**Lessons Learned:** A visible modal does not establish that its selected panel has rendered. An indexed virtual window requires verified coverage across all positions before saving.

**Future Notes:** Capture an opt-in diagnostic export from affected live English Meta accounts to validate or extend the DOM profile.

## 2026-12-01 — Ads Manager Account Utilities (v1.10.0)

**Task:** Add a configured budget calculator and a cross-account reporting column workflow alongside Creative Operations and Ad Library Intelligence.

**Problem:** Operators had to sum active campaign and ad set budgets manually, and recreate reporting columns when working across accounts.

**Solution:** The budget reader pins the account from the Ads Manager tab, paginates supported Graph edges, and classifies verified ABO and CBO ownership. Daily and lifetime budgets use the published Meta currency offsets. The column tool captures the ordered native selection, keeps local editable presets, previews compatibility against the target account, and verifies the native layout after applying.

**Files Modified:** `extension/src/features/budget-summary.js`, `extension/src/features/column-presets.js`, `extension/src/content/columns-ui.js`, `extension/ui/account-tools.*`, popup and settings integration, account utilities fixtures and tests, and usage documentation.

**Verification:** 103 Node checks plus the worker smoke test and 12 Chromium checks passed. Fixtures cover paging, partial results, destination safety, cancellation, order, read-back and duplicate native preset names. Chromium integration uses mocked Graph responses and synthetic Meta controls.

**Lessons Learned:** Meta's currency offsets can differ from the default ISO currency fraction digits. Native Apply is gated on a verified staged order, and cross-account custom metrics need visible dependency evidence.

**Future Notes:** Validate English native UI selectors on live accounts, including the complete native preset list and save controls. Use Meta's own controls when verification is unavailable, and map unsupported custom metrics manually.

## 2026-12-01 — Load successive results and show previews in reports (v1.9.2)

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

## 2026-11-30 — Partial Ads Library downloads shown as warnings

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

## 2026-11-30 — GitHub release updater in Settings (v1.8.1)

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

## 2026-11-30 — Ads Library media downloader integrated (v1.8.1)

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

## 2026-11-29 — Paused ad-set filter race and popup hardening (v1.7.9)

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
