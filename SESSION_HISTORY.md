# SESSION_HISTORY.md

Dated engineering history for work that has lasting value. Newest first. Routine
edits, formatting and debugging chatter do not belong here; current architecture and
rules live in `MASTER_CLAUDE.md`.

---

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

The completion heap samples moved in opposite directions between pairs, so the mean provides no sustained-memory conclusion. The fixture timings provide no live speed estimate. The latest authenticated paired result is still the previous PK benchmark. Chrome's extension-dashboard URL restriction and the absence of fresh `ALL` exports leave matched live verification pending. The Phase 3A Windows checkout fingerprint is `395772582fa7e9ce24d669721b434b518399e9bc9f4e710b89fd97280a67e45a`. Preserve the `342ded8` and `f2935d9` checkpoints and the release gate.

**Regression verification.** `npm run check`, `npm test`, the existing growing-DOM benchmark and all 22 Chromium checks passed. The new replacement test first rejects a shared grid containing two distinct IDs, then accepts the same grid element after its children are replaced with one new card. It verifies the boundary-specific headline, duplicate-ID handling and grouped repetition metadata. The full suite also exercised the native grid, delayed final batch, source stall, full-width and nested/recycled scrollers, cancellation and partial persistence. The slow pagination fixture retained all 880 IDs after a dropped reply in 169.477 seconds.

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

**Changes and remaining checks:** Added opt-in reader and dashboard profiling and the growing-DOM Chromium benchmark. The reader already deduplicates by Library ID before extracting metadata. Dirty scopes or recovery can revisit previously scanned markers, and the new profile counts those separately from extraction. `npm run check`, `npm test`, all 20 Chromium checks, and the growing benchmark passed. The slow pagination fixture saved all 880 IDs after a dropped reply in 169.527 s. No collector algorithm or timeout change was justified by the available evidence. The saved-session CSVs and the focused authenticated retest remain pending. The release gate stays open and `342ded8` remains the rollback checkpoint.

## 2026-12-03 — Windows checkout relocation and remote Chrome access

**Task and problem:** The checkout moved from `D:\opencode\meta-ads-clone` to `D:\opencode\meta-ads-ops-toolkit`. An existing chat kept the old working directory and helper startup failed with Windows error 267, “The directory name is invalid.”

**Root cause and resolution:** The old chat directory no longer existed. Recreating the empty old directory restored helper startup. Codex’s project registry already points to the new checkout. Use the new checkout as the explicit working directory. The terminal UI supports `/cd` for an idle session, and supported App Server clients can update `cwd` for future turns. The active remote chat did not expose either control.

**Verification and remaining issue:** Bundled PowerShell starts, the official ChatGPT extension is present in the last-used Chrome profile, the native messaging registry and manifest resolve to an existing helper, and the desktop `@Chrome` reference is enabled. The remote chat still reports “Local browser access is unavailable for this chat” before listing tabs. The host-side bridge and remote session capability must be checked separately. Compare a Windows **This computer** chat with the same chat over paired Remote Control. Authenticated Phase 2 verification is pending.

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
