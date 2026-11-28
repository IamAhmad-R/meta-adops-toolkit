# Native drafts: adapter contract and verification

## What has actually been tested

- Node checks use fake Graph responses and interaction adapters. They cover
  pagination, source validation, mapping, cancellation, run locking, partial
  outcomes, guarded controls, and absence of API creation fallbacks.
- `tools/fixtures/draft-ui.html` is a **synthetic English accessibility contract**.
  Browser checks exercise the real DOM adapter against it: two identically named
  ads in reversed order; one needing an existing-post change and one already
  correct; save/reopen verification; Stop after the first ad; and a Page mismatch.
- `tools/browser-test.mjs` loads the real unpacked extension in Chromium. It drives
  the actual popup's Paused-filter race with mocked Graph responses, exercises the
  existing iframe sidebar, and terminates only the background service worker after
  one accepted Duplicate click. The reopened helper restores the session checkpoint
  as **Needs inspection**, reads it from Chrome's real `storage.session`, and the
  fixture's outside-the-worker Duplicate counter stays at **1**. No live Meta
  account or request is used.
- The fixture is not a recording of Meta's DOM. No live account was used to
  validate the selectors or save semantics. No test creates or publishes live ads.

## UI evidence required by the current profile

All selectors/helpers are in `extension/src/content/ads-manager-ui.js`.
The module runs in the existing content-script isolated world. It does not inspect
React internals or issue network requests.

| Step | Required evidence |
| --- | --- |
| Source | The captured URL must identify exactly one ad-set ID and account. Row selection (`aria-selected` or a checked box) is corroboration when present; Ads Manager does not always expose it. If a selected row is found, it must be the source ad set and (when exposed) the same campaign. |
| Open duplication | One checkpointed click on the resolved `Duplicate` control. It accepts either a `Duplicate ad set` dialog or a directly-created draft ad set; if neither appears, the run reports Needs inspection. |
| Configure | When a dialog appears: `Original campaign` selected, `Number of copies` set to `1`, one scoped `Duplicate` button. A direct duplication keeps Ads Manager's defaults. |
| Discover | One new ad-set ID not present before duplication, same account/campaign, explicit `In draft` or `Unpublished` status. All child rows must be visible/identifiable and unpublished. |
| Map children | Open each new child by ID; read exactly one Facebook post link containing numeric Page + post identity. Match this to the source snapshot; never infer from names/order. |
| Open editor | `Ad editor` region with a link identifying the current draft ad, plus a distinct unpublished status. URL, Page identity and entity evidence must agree. |
| Attach | `Ad setup` combobox → `Use existing post`; `Enter post ID` button/dialog; `Post ID` input; scoped `Submit`. No generic “Continue” or “Save” fallback. |
| Verify | Original Facebook post link and an independently verified numeric Page link in the `Identity` region; existing-post setup selected. |
| Save | Changed ads must first expose `Saving`, then `All edits saved` or `All changes saved` in the editor, with no saving/error status, correct post and unpublished status. Reopen each ad and verify again before completion. |

These are conservative **candidate selectors**, not a claim that every current
Ads Manager layout exposes these roles/names. Selection may be exposed as
`aria-selected` or as a checked row checkbox; both are accepted. Campaign IDs may
sit on the ad-set row link or on the surrounding campaign-group header. Missing IDs
or statuses cannot be fixed by falling back to ad names. Live adaptation must
preserve identity evidence.

Condition waits are bounded (12 seconds for transitions, 30 seconds for saving).
Input changes use native DOM value setters and bubbling `input`/`change` events.
Every interaction checks Stop and context. The interaction allowlist rejects
Publish, Review and publish, Publish all, activation, deletion and discard controls.

Selection checks tolerate Ads Manager rewriting the URL: a missing `act`/ad-set
parameter is not treated as a change, because source reads use the IDs captured at
start. A *different* numeric ad set or account stops the run. Before duplication,
the adapter separately requires exactly one selected row whose link exposes the
source ad-set ID, and that link must carry the campaign ID so the new draft ad set
can be verified. IDs exposed by the URL or rows are reported in stop messages.

## Run boundaries

The background stores a single session lease shared across tabs. Native runs and
the extension's API mutation actions cannot overlap. Source reads are GET-only;
pagination uses cursors rather than following credential-bearing `paging.next`.

The pending-duplication checkpoint is saved **before** the toolbar Duplicate click,
whether that click opens a dialog or duplicates directly. An uncertain outcome,
disconnected tab, extension reload or save failure is reported for inspection;
there is no automatic re-duplication, rollback or deletion.
Reopening the helper restores the last checkpoint. Closing the browser clears
session progress; it does not remove drafts in Ads Manager.

A run that stopped before duplication created nothing, so **Duplicate ad set as
draft** can start a fresh run over it without a review step. Once duplication was
attempted, the same button stays locked until the run is reviewed and dismissed.

Stop cannot undo a native click that already happened. The per-ad result separates
attachment from saving verification. A stopped ad may still be saving in Meta's UI;
review it there. Automatic hard reload stays disabled for native-run results.

## Manual duplicate + attach

`Capture source posts` stores the selected source ad set's rows in session storage.
After the user duplicates the ad set natively, `Attach captured posts to selected ads`
runs `AttachRunner`:

- Requires `selected_ad_ids` for every copied ad and a `selected_adset_ids` different
  from the source.
- Maps by normalized unique ad name (trailing “- Copy”/“(Copy)” ignored). Repeated
  source names, unmatched copies, or a missing/extra copied ad stop before any edit.
- Finds each copied row by that name, opens it, then reads the copied ad ID from the
  URL before editing. It does not depend on ad IDs being rendered in the table.
- Uses the same Use existing post / Post ID / save verification as the automatic
  runner. Ads already on the correct post are verified and skipped.
- No Duplicate click, no API POST, no publishing controls.

The attach fixture (`tools/fixtures/attach-ui.html`) covers a correct completion with
one skip and one attachment, plus Stop after the first saved ad. It also checks that
no duplicate or publish control is clicked. The worker-restart fixture
(`tools/fixtures/draft-worker.html`) is used only by `npm run test:browser`; it keeps
the Duplicate counter in the page, outside the worker.

**Current-ad mode:** `Attach post to current ad` sends one captured source row with
`current: true`. `attachSelection` then requires exactly one open `selected_ad_ids`,
an ad set different from the source, and an open ad ID that is not one of the source
ads. The real layout uses a **Setup** dropdown (“Create ad and message” → “Use
existing post”) and **Creative → Enter post ID** with a checkmark button, not an
“Ad editor” region, an “Ad setup” label, a Post ID dialog or a Submit button. This
mode uses those labels, does not require a visible draft badge, and notes when no
save badge is visible. No table lookup or name matching is used. The
`tools/fixtures/attach-current.html` fixture covers this layout.

## Live validation still needed

Use a deliberately chosen test source and review its native draft UI without
publishing. Verify the actual English accessible roles/labels, entity links,
Page/post evidence, row virtualization, native duplication behavior, controlled
inputs, and save indicators. Check repeated names, source selection changes,
stopping during a save, and reopening the saved drafts.

If the account's UI does not expose a trustworthy draft-to-source mapping, keep the
adapter stopped and report that limitation. Do not add a name/order heuristic,
API PAUSED fallback, undocumented Graph mutation, or publishing click.

## Reproducing browser fixtures

With a Playwright browser available, intercept **all** network requests:

- Serve `tools/fixtures/draft-ui.html` for the test Ads Manager document URL.
- Serve `extension/src/content/draft-core.js` and `ads-manager-ui.js` for the
  fixture's two script requests; abort everything else.
- Load the document with `?scenario=success`, `?scenario=grouped`,
  `?scenario=no-selection`, `?scenario=two-buttons`, `?scenario=direct`,
  `?scenario=stop`, or `?scenario=wrong-page`.
- Await `window.fixtureDone`. Expected statuses: `completed` (five times),
  `stopped`, and `needs-inspection`. Each has exactly one duplicate click and zero
  publish clicks. Completed scenarios make one post submission, skipping the
  already-correct second ad. `grouped` exercises campaign ID discovery from a group
  header; `no-selection` omits row-selection semantics; `two-buttons` adds a decoy
  row-menu Duplicate; `direct` duplicates without any dialog or `aria-haspopup`.

Never serve the fixture by modifying a real Ads Manager page. Use an isolated test
tab/context and request interception so no live Meta document or API is fetched.
