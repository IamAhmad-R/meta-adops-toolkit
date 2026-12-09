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
| Current version | v2.8.4 is the latest stable GitHub release, published December 8, 2026. |
| Tagged release | `9d22968365b15f58dc00a8b059b5f5e93db15413` ([v2.8.4 release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.8.4)). v2.8.3 remains available. |
| Verified main baseline | `main` includes the Collection Visibility and Destination Treemap preview. The public v2.8.4 tag remains the stable production baseline. Recheck Git before resuming. |
| Current task / status | MAT-005 enhancement safety preview is on main and published as a prerelease. Carousel replacement remains blocked. v2.8.4 is the latest stable build. [GitHub prerelease](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/preview-creative-enhancements-20261209) · [Verification report](docs/creative-enhancements-verification.md) The compatibility follow-up restores the small v2.7.1 Ad field projection and adds only the delivery, membership and freshness fields required by the safeguards. [Compatibility prerelease](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/preview-creative-enhancements-compat-20261209). Authenticated review of that build remains outstanding. |
| Completed work | Enhancement review and confirmation, paused-delivery checks, one-use plans, durable creative receipts, association readback and read-only recovery. Earlier collection and treemap work remains on main. |
| Next action | Obtain authenticated read-only evidence for one individually paused, non-delivering test ad and preview its exact change before requesting separate mutation authorization. Publication requires explicit approval. The previous collection preview retains its independent live-pagination requirement. |
| User decisions | Non-technical user; simple English. Preserve features, compact approved design and lightweight architecture. No more charts/redesign without new scope. Two continuity files only. Direct non-forced main integration after authorization; no unnecessary PR. |
| Verification | Final preview SHA-256 `3f67b9c808685c34ecb91e7ba2f2b1e23cbf618bab6893ca4dc0800705f74868`. Static, Node, brand and tracking checks, and all 40 Chromium checks passed from the extracted archive. The restart contract exercised an interrupted mocked attachment and read-only recovery. |
| Outstanding issues / deferred work | Authenticated Meta Graph compatibility for enhancement replacement and extended live Ad Library pagination remain unverified. Stable publication awaits live verification. Dense treemap labels use the tooltip and inspector. |
| Important commands / paths | Repo root: `extension/` is loadable unpacked, no production build. Use `npm ci` only when dev dependencies needed; `npm run check`, `npm test`, `npm run test:brand`, `npm run test:browser` as relevant. MASTER.md contains exact module map, fixtures and packaging rules. |
| Pending approvals | Stable publication and any live Meta test mutation require separate authorization. The authenticated review and earlier stable collection requirements still apply. |
| Environment limitations | MAT-005 verification uses a pinned public SDK schema, synthetic Chromium fixtures and mocked Meta responses. No authenticated Meta API calls or live writes were made. |

## Non-negotiable safety and release boundaries

- No live Meta writes as a test. Graph writes are single-attempt, unknown outcomes must be reconciled rather than retried, and duplicates are created PAUSED only. Keep carousel replacement blocked and require fresh confirmation for a reduced duplicate plan. Enhancement replacement requires an explicit review, an ad confirmed paused by Meta, a durable receipt before each write, and verification before and after attachment.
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
