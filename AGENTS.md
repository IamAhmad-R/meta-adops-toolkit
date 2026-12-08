# AGENTS.md — Meta AdOps Toolkit

## Operating instructions and current project memory

**Read this file first in every local or cloud session.** The owner may supply the UNIVERSAL AI AGENT MASTER PROTOCOL separately; apply it without duplicating it here. This repository has exactly two primary continuity documents, compatible with any AI coding agent:

| Protocol role | Repository location |
| --- | --- |
| AGENTS / operating instructions | This file |
| MEMORY / current state | The rolling checkpoint in this file |
| MASTER / permanent project knowledge | [MASTER.md](MASTER.md) |
| SESSION / development history | [MASTER.md — chronological development history](MASTER.md#chronological-development-history) |

The previous `MASTER_CLAUDE.md` and `SESSION_HISTORY.md` were consolidated here and into MASTER.md. Do not recreate them or separate MEMORY.md / SESSION.md. Existing README, CHANGELOG, release notes, licenses and focused technical guides may remain as supporting/public references; they are not separate agent-memory files. Current instructions override older historical decisions.

## Session initialization

1. Identify the actual execution environment and Git root. The known Windows checkout is `D:\opencode\meta-ads-ops-toolkit`; set it as the explicit working directory for shell commands on that host after verifying it exists. For other checkouts use their own Git root. Never assume local paths, logged-in browser tabs or credentials are available in cloud environments.
2. Check relevant tooling, permissions, Git status, branch/HEAD, remote main and latest release. Preserve user changes. Check credentials by presence only. Verify current code and remote state rather than treating a historical checkpoint as current HEAD.
3. Read MASTER.md's current contracts, file map and latest history entries relevant to the task. Search the full chronological history for affected features, previous errors, failed attempts and decisions. Use the section index and targeted reads rather than loading the entire growing history indiscriminately. The implementation and verified Git state prevail over stale documentation.
4. Identify the requested objective, pending work (if any), acceptance criteria, affected functionality and rollback point. Perform safe authorized work independently. No unfinished task should be invented when the previous release is complete. Communicate simply to the non-technical owner; follow the supplied universal protocol for progress and evidence.
5. Verify each meaningful phase with appropriate tests. Distinguish static, fixture/mock, local runtime, public release and authenticated live evidence. State limitations; never infer a real-world test from simulated behavior.
6. Update the rolling checkpoint below after major milestones, before handoff or stopping with a blocker, and before completing substantial work. In MASTER.md update permanent knowledge when rules change and append/prepend a dated history entry for meaningful work, including decisions, attempts, root causes, fixes, tests, measurements, commits, evidence and remaining work. Preserve earlier history.
7. In cloud sessions identify what persists. Report actual workspace, committed, pushed, release and deployment state separately. Sync only as authorized; do not assume a local commit was pushed. Record reproducible commands and evidence locations. No new permanent agent-memory file without owner approval.

## Current checkpoint (rolling MEMORY equivalent)

This is a snapshot for resumption, not a substitute for checking actual Git state. Replace outdated fields; keep historical records in MASTER.md.

| Field | Current state |
| --- | --- |
| Project objective | Lightweight, reliable Chrome Manifest V3 toolkit for Meta Ads Manager operations, competitor research, creative downloads, account utilities and cross-platform advertiser discovery. |
| Repository / environment | [IamAhmad-R/meta-adops-toolkit](https://github.com/IamAhmad-R/meta-adops-toolkit); known local Windows checkout above. Cloud agents must discover their own path and capabilities. |
| Current version | v2.8.0 remains the published stable release. The isolated local v2.8.1 candidate advances the manifest and Ads Library build marker. |
| Tagged release | `f2ba932c5b3ac493a406566a4db230c8eb21eb33` ([release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.0)); immutable rollback point. |
| Verified main baseline | `d0455df`, after the two-file documentation consolidation. No hotfix commits pushed. |
| Current task / status | Audited behavioral parity across the published runtimes and corrected Creative Downloader stacking and card recycling in the same candidate as the research, age and Top Ads fixes. Candidate is local and unpublished. |
| Completed work | Approved v2.8 visual system, Chart Intelligence, Landing Page Intelligence, budget visualization, published runtime, public updater upgrade and historical knowledge consolidation. |
| Next action | Recheck Git and act on the next authorized user request. Keep v2.8.0 public until the owner authorizes candidate publication. The v2.8.1 ZIP and SHA-256 are in Cloud downloads. Runtime commit `fcf1375`. SHA-256 `13cffdda84af7cec307d33a27ee687900c884be504db34cb9065308240a2534d`. The verification ZIP contains the 20-file redesign inventory, functional parity matrix and live evidence. |
| User decisions | Non-technical user; simple English. Preserve features, compact approved design and lightweight architecture. No more charts/redesign without new scope. Two continuity files only. Direct non-forced main integration after authorization; no unnecessary PR. |
| Verification | Hotfix public advertiser comparison saved 1 of 29 with both published builds and 29 of 29 with the candidate. The extracted final candidate revalidated 29 of 29 on both the affected advertiser and the keyword search. The original v1.8.1 downloader and both recent releases overlapped native search; final candidate recorded zero overlaps across matched scroll positions in both browser theme settings, and saved an image, a video and five carousel files in public guest Chrome. The final extracted package passed all 35 Chromium regressions, static/unit/brand/tracking, focused Chart Intelligence and Landing Pages checks, and the controlled updater install. Prior release: 107 tagged runtime files match the 367,861-byte public ZIP; SHA-256 `d7b5730a7f3a0935cae1bccf606ec853ac4dcf048035e6f51f7b2b9d52b47630`. 32 Chromium checks plus static/unit/brand/tracking/reconciliation passed. Actual v2.7.1 updater found v2.8.0 via GitHub, controlled install and same-folder restart retained ID, settings, preset and IndexedDB. Documentation migration is not a new browser run. |
| Outstanding issues / deferred work | Guest Meta returned a first batch only in the affected advertiser and keyword runs. Authenticated continuation to the collection limit and native Windows folder selection remain unverified. See MASTER.md section 7 for earlier collector, metadata, tracking and other limits; do not treat them as automatic work orders. |
| Important commands / paths | Repo root: `extension/` is loadable unpacked, no production build. Use `npm ci` only when dev dependencies needed; `npm run check`, `npm test`, `npm run test:brand`, `npm run test:browser` as relevant. MASTER.md contains exact module map, fixtures and packaging rules. |
| Pending approvals | None for the published v2.8.0. New releases, deployments and live Meta mutations require applicable explicit authorization; current blocked creative replacement remains blocked. |
| Environment limitations | Hotfix live evidence comes from the public Ad Library using disposable guest Chromium profiles. The owner’s signed-in profile and saved research were untouched. |

## Non-negotiable safety and release boundaries

- No live Meta writes as a test. Graph writes are single-attempt, unknown outcomes must be reconciled rather than retried, and duplicates are created PAUSED only. Preserve blocked in-place creative replacement and fresh confirmation for a reduced duplicate plan.
- Preserve storage compatibility, permissions, exact analytic scope, verified advertiser identity, privacy-safe tracking and URL/CSV safeguards. No fabricated performance or competitor conversion metrics.
- No destructive reset, force push, unauthorized release/deploy, secret exposure or unnecessary external data transfers. Use a rollback point and preserve unrelated changes. Approved direct-to-main updates need no PR; verify remote state and use only non-forced updates. Release policy and immutable tagged ZIP/checksum requirements are detailed in MASTER.md section 5.
- Keep fixture and actual live results distinct. Do not claim native picker or real Meta verification without evidence.

## Project-specific engineering rules

- Keep the extension loadable from `extension/` via **Load unpacked**.
- Preserve existing Ads Manager workflows when adding Ads Library features.
- Keep new browser/test dependencies development-only; never put `node_modules` in
  the extension.
- Do not use `var`, `==`/`!=`, `eval`, `document.write`, or unsanitized `innerHTML`
  for new code.
- Prefer textContent for release notes, ad names and error text.
- Visual redesigns must preserve verified behavioral contracts. Screenshot comparisons alone are insufficient. Check actual control ownership, hit testing, keyboard actions, scroll, data scope and storage at the normal entry points.
- Ads Library downloader controls must never route through brand-link handling. The inline button belongs to a rendered ad card and stays below native sticky controls. Validate the card’s current Library ID at activation because Meta may recycle it before reconciliation.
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


## Where to find details in MASTER.md

- Approved design, chart and landing-page contracts: current sections near the top.
- Sections 1–3: product state, runtime architecture, permissions and data.
- Section 4: tests, fixture/visual/benchmark methods.
- Section 5: release process and rollback.
- Sections 6–8: permanent rules, known limitations/deferred work, file map.
- Chronological development history: newest entries first; search dated entries for previous decisions, audit evidence, issues, releases and attempted approaches.
