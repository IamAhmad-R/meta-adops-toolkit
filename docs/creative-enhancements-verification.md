# Creative enhancements final verification

**Candidate:** Loadable Meta AdOps Toolkit v2.8.4 preview, Graph v27.0 for the enhancement workflow. The package is for private verification. Stable publication requires explicit approval. The owner approved the v2.9.0 stable release on December 29, 2026; live replacement remains unverified.

## Active, paused and asset-feed candidate

The owner confirmed that Meta returned real ad statuses in the earlier compatibility preview. After the ad was paused individually, the review blocked post reuse because its creative had an asset feed. In v2.7.1, an asset feed used the new-post path. The candidate restores that path and accepts selected ads with active or paused configured and reported statuses and recognized effective delivery. The user still confirms the exact batch. The dialog warns about renewed review and delivery interruption, and flags each new-post ad whose likes, comments and shares will reset.

Creation preserves the complete reviewed asset feed, authored story and tracking. The candidate excludes the old post ID on new-post creates and verifies that Meta did not retain it. A missing authored story prevents creating a replacement. The ad attachment still sends only the creative ID. The last status and association check before each write must match the reviewed state. Read-only recovery remains single-attempt and carousel replacement remains restricted.

The 110-file candidate ZIP has SHA-256 `87283d2520b30b60c9270d0061a0f3dc91d3ea0b1739d650d7b3b738f76a6758`. All 40 Chromium and 26 API checks passed from the extracted ZIP, alongside static, unit, brand and tracking tests. The account-specific creative shape and any live write remain unverified.

## Ad read compatibility follow-up

The initial preview requested Ad fields that Meta rejected in the owner's account, first `draft_adgroup_id` and then `audience_id`. The follow-up uses the v2.7.1 identity, name, status and tracking fields with the linked creative ID and the additional delivery, campaign, ad-set and update fields needed for the safety checks. Optional preview links are read separately. The change verifies the narrowed Ad snapshot and continues to verify the supported creative configuration. If only an older receipt is available and its replacement is attached, reconciliation reports partial and keeps the saved IDs and write block.

The [compatibility prerelease](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/preview-creative-enhancements-compat-20261209) contains 110 runtime files. Its SHA-256 is `2298798280b29d5f38640e2608cb1e1f25e4a870dfea30f718b3308c968f702f`. The compatibility suite has 24 API checks and covers the field allowlist, optional preview errors, tracking drift and legacy receipt recovery. Authenticated review of the new build remains pending.

## Original safety preview deliverable integrity

- Runtime files: 110, with the manifest at the ZIP root.
- ZIP size: 384,545 bytes.
- SHA-256: `3f67b9c808685c34ecb91e7ba2f2b1e23cbf618bab6893ca4dc0800705f74868`.
- ZIP CRC and byte comparison with the workspace passed. The test runner loads the extracted archive. Manifest version, keys and permissions are unchanged.

## Functional contracts

| Contract | Machine-verifiable coverage |
| --- | --- |
| Individually paused delivery only | The ad's reported, configured and effective statuses must all be `PAUSED`. `ACTIVE`, `CAMPAIGN_PAUSED`, `ADSET_PAUSED`, unrecognized, null and missing delivery states yield no writes. An active configured or reported status blocks changes. |
| Fresh review and single submission | Chromium exercises cancel, a stale settings confirmation, incorrect popup nonce, immediate duplicate clicks and replay. Only the current reviewed plan may be consumed. Plans expire and bind to the Ads Manager source and popup session. |
| Final delivery read | The last Graph call before each POST is an ad read. Delivery changes after either durable receipt stop that POST. The attachment body contains the creative ID alone. |
| Creative preservation | The Graph fixture checks primary text, headline, description, URL and query/fragment, URL tags, media, ordered carousel cards, CTA, and placement and portrait customizations. It compares the whole declared creative and rejects a mismatched readback, unsupported post/feed combinations and unknown top-level configuration. |
| Unrelated ad settings | The attachment request contains no status or metadata changes. Readback checks the ad configuration and current creative association. A changed bid is reported as partial. |
| Partial and unknown outcomes | Fixtures cover definite create rejection, a changed replacement, rejected attachment, failed readback, lost create and attachment responses and local receipt failures. Existing creative IDs survive partial and unknown outcomes when available. |
| Restart and interrupted communication | Chromium interrupts the mocked response after attachment, closes Chromium, then launches with the same profile. The unknown receipt and both IDs survive, the old confirmation is invalid and a new mutation is blocked. Check saved attempts reconciles using GET requests only. |
| Other MAT-005 restrictions | Direct in-place carousel conversion remains blocked. Its read-only review and unrelated workflows run through the existing suite. |

**Results:** Static validation, unit and Graph client checks, brand and tracking checks, and all **40 Chromium regression checks** passed from the extracted final ZIP. The Graph client suite passed **22 checks**. The paused review, restart and recovery scenario passed in the full packaged run.

Run `npm run check`, `npm test`, `npm run test:brand` and `npm run test:browser`. For the focused browser contract, run `node tools/browser-test.mjs --creative-enhancements`. The Graph client tests run through `node tools/api-test.mjs`.

## Authenticated verification and approval gate

The connected local Chrome profile was reported by the owner. The Cloud work session could not access its tabs. The Playwright extension's profile-specific connection is local to its browser host. No live ad, delivery status, creative IDs or actual opt-outs were independently verified. No live Graph mutation was authorized or attempted.

Use one explicitly designated, non-delivering test ad. The read-only evidence required before requesting authorization is:

- Account and ad ID, current creative ID, campaign and ad-set membership, and configured, reported and effective statuses. All three ad statuses must say `PAUSED`. A pause inherited from the campaign or ad set is ineligible.
- Every exact proposed `OPT_IN → OPT_OUT` path and value. Confirm the remaining creative fields are preserved. Disclose whether the original post will be retained. If the fields or behavior cannot be verified, stop before proposing a mutation.
- Proposed requests for approval. Create one replacement creative with only the listed semantic changes. Read it back and compare it to the reviewed creative. Recheck the same paused ad. Attach only the returned creative ID to that ad. Read back the ad and creative and leave the ad paused.
- Recovery procedure. Keep the ad paused and save the receipt with both IDs. **Check saved attempts** only reads Meta. If the replacement is attached but differs, verify the result in Ads Manager before deciding whether to restore the original creative manually. If the original remains linked or the response is lost, do not submit another write until the account state is reconciled. A missing creative ID requires checking the account’s creative library and activity.

The specific mutation remains pending the read-only evidence above and explicit approval for that ad and those exact settings. Publication needs separate approval. The Business SDK documents the API schema. Real account access, accepted creative shapes and final Meta write behavior remain unverified. Meta exposes no atomic status check with the attachment request, so a change after the final read remains possible.
