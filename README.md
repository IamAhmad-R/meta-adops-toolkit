# Meta Ads Manager Clone Helper

A Chrome extension that adds bulk workflows to **Meta Ads Manager**:
turn off creative enhancements, export previews and post IDs, convert carousels to
placement assets, duplicate paused ads across ad sets, automate native draft
duplication, and download media from **Meta Ads Library** cards. Ad Library Intelligence analyzes loaded Ad Library cards in one click.

Runs in your browser. Ads Manager tools use your existing Meta session. Research imports, reports and backups are processed locally.

![Meta Ads Manager Clone Helper](docs/screenshots/main.png)

`Manifest V3` · `Chrome 116+` · `MIT`

---

## What it does

| Action | What it does |
| --- | --- |
| **Turn off creative enhancements** | Rebuilds each selected ad's creative with **82 enhancement keys opted out**, removes asset-feed audio and promo metadata, drops auto-generated thumbnails, disables multi-share end cards, clears sourcing (site links, catalog items, promo codes). Shows a confirmation first, then reads every new creative back and reports anything Meta did not keep. |
| **Get previews, post IDs and export** | Fetches the shareable preview link, post ID, Instagram permalink, ad set and campaign name for every selected ad. Copy CSV, download CSV, open in Sheets, or **Copy post IDs** as short numeric IDs (one per line). |
| **Convert carousel to placement assets** | Rebuilds a 4/6/8/10-card carousel so the first half feeds default placements and the second half becomes a vertical carousel for Stories/Reels. Uses `optimization_type: PLACEMENT` and one customization rule per placement. |
| **Duplicate ads into ad sets** | Creates new ads in one or more target ad sets using the **same creative ID**, so the post and its social proof are reused. Only conversion tracking specs are carried over. Search, filter and group ad sets by campaign. |
| **Duplicate ad set as an unpublished draft — existing posts** | Experimental native UI automation: one ad set, one copy in its original campaign, using its original Facebook posts. Leaves saved, unpublished drafts when every step can be verified. English UI profile; live validation is still required. |
| **Capture source posts / attach to copied ads** | Two-step manual-duplicate path: capture the source ad set’s ad IDs and post IDs, duplicate the ad set yourself in Ads Manager, select the copied ads, and attach each original post. Maps copies by unique ad name; no API creation and no publishing. |
| **Attach post to current ad** | Open one copied ad, pick the matching source post, and the helper sets **Use existing post** and saves. No table scanning; the open ad and its editor are the only evidence. |
| **Ads Library brand → brand ads** | In Meta Ads Library search results, clicking a brand name — or opening it in a new tab via middle-click, Ctrl/Cmd-click, or right-click — goes to that brand’s Ads Library instead of its Facebook Page, without switching away from the results. Recovers the exact page ID from Ads Library’s embedded data. Toggle in Settings. |
| **Ads Library media downloads** | Adds a compact Download control to every image, video and carousel card in Meta Ads Library. Saves original/displayed images, HD/SD videos and stitched WebP carousels under `Downloads/AdLibrary/ad-&lt;LibraryID&gt;/`. Quality and carousel output are configured in Settings. |
| **Ad Library Intelligence** | Analyze 100, 500 or 1,000 unique ads per saved sample. Explore creatives, advertiser activity, ad copy, headlines, landing pages and launch trends. |
| **Update from GitHub** | Settings → Updates checks the latest GitHub release. **Update now** downloads the release ZIP, asks you to select the extension folder, verifies the folder and ZIP `manifest.json`, writes the new files and reloads. A manual **Download ZIP** path remains when the folder picker is unavailable. |

**API duplication creates real PAUSED ads**, regardless of the source's status.
**UI draft duplication leaves unpublished drafts**; it never uses API creation as a substitute.
Creative-editing features modify existing ads without changing their status.

---

## Install

1. Download this repository (Code → Download ZIP) and unzip it, or clone it.
2. Open `chrome://extensions` in Chrome, Edge or Brave.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the **`extension`** folder — the one containing `manifest.json`.
5. Pin the extension from the puzzle-piece menu.

No build step for the extension; the test suite uses development-only npm tools.

> Use Chrome **116 or newer**. Creative Operations require a signed-in Ads Manager tab.

---

## Quick start

1. Open `adsmanager.facebook.com` and **select ads** in the table.
2. Click the extension icon.
   - Default mode is an in-page **sidebar**. Turn it off in Settings if you prefer a popup.
3. Pick an action. The first time, the confirmation and results dialogs explain exactly what will happen.
4. For API changes, closing results can **hard-reload** Ads Manager (controlled in Settings).
   Native draft runs suppress reload throughout saving and review.

If the footer says **“Session: open Ads Manager”**, reload the Ads Manager tab once,
wait for the table, then reopen the helper. It reads the session from the page's own
Graph requests — there is no login.

---

## Ad Library Intelligence

1. Open a keyword search or an advertiser page in Meta Ad Library.
2. Open the extension, choose **100**, **500**, or **1,000 ads**, and click **Analyze Ads**.
3. Keep the source search open. The extension scrolls the results to let Meta load more cards until it reaches your limit or the page stops returning new ads. The overview shows the collected sample separately from Meta's reported total.

## Ads Manager account utilities

- **Calculate Active Budgets** reads the current account's configured budgets without an ad selection. Compare ABO and CBO daily budgets, review lifetime budgets and exclusions, and export the campaign breakdown.
- **Transfer Column Presets** captures selected columns from Meta's Customize Columns dialog. Save and edit presets locally, preview destination compatibility, then apply and verify supported reporting columns. Save a new native preset after confirmation when the native list and save controls can be verified.

[Account utilities guide](docs/account-utilities.md)
4. Use the sample filters and reports, then open **Saved Research** to revisit, rename, export or delete the session.

Use automated collection only where authorized. Ad Library Intelligence reads rendered ad cards on explicit request and keeps historical reports in IndexedDB. [Meta collection policy](https://about.fb.com/news/2021/04/how-we-combat-scraping/)

[File format and research guide](docs/analytics.md) · [Architecture](docs/architecture.md) · [Permissions review](docs/permissions.md) · [Light dashboard](docs/screenshots/research-light.png) · [Dark dashboard](docs/screenshots/research-dark.png)

## Feature guide

### Turn off creative enhancements

![Confirmation dialog](docs/screenshots/confirm.png)

- A confirmation lists how many ads are selected before anything runs.
- Each ad gets a **new creative** with every known Advantage+ creative feature set to
  `OPT_OUT`, plus the extra cleanups listed above.
- **Likes and comments:** by default the new creative points at the ad's existing post
  (`object_story_id`), so engagement stays on the same post. If Meta refuses the reuse,
  a new post is created and the row is flagged. This can be turned off in Settings.
- **Read-back:** the extension checks every key it sent. Missing or still-enrolled keys
  appear under **Not off after the rebuild**. **Copy details** copies the raw JSON.

The confirmation warns that creative changes may reset the learning phase and social
proof. That is true of any creative replacement, including Ads Manager's own editor.

### Get previews, post IDs and export

![Preview table](docs/screenshots/previews.png)

- Table columns: ad ID, ad name, ad set, campaign, preview link, post ID, Instagram link.
- **Copy CSV** / **Download CSV** for Sheets or reporting.
- **Copy post IDs** copies just the numeric ID (`1538833348267056`), one per line,
  stripping the `pageid_` prefix. Every row also has its own **Copy** button.
- **Open in Sheets** copies the CSV and opens a new Google Sheet.

### Convert carousel to placement assets

- Requires a **4, 6, 8 or 10-card** carousel with a call to action.
- Tick the placements you want: default, Instagram Stories/Reels/profile Reels,
  Facebook Stories/Reels, Audience Network.
- The first half of the cards becomes the default carousel; the second half becomes the
  vertical carousel for the selected placements.
- Non-carousel ads are skipped with a prompt instead of failing the batch.

### Duplicate ads into ad sets

- Choose one or more target ad sets (search, status filter, campaign grouping,
  select-all, load more). The confirmation reads **“Create N PAUSED ads in M ad sets.”**
- New ads reuse the source **creative ID**, so the post and engagement are shared.
- Only `offsite_conversion` and `offline_conversion` tracking specs are copied;
  engagement/link-click specs are stripped.
- Duplicated ads are created **PAUSED**, even when the source is ACTIVE.
  The source ad and target ad set statuses are not changed.
  These are real API-created ads, not Ads Manager drafts.

### Duplicate ad set as an unpublished draft — existing posts (experimental)

![Native draft action with synthetic ad-set selection](docs/screenshots/native-drafts.png)

**Validation status:** the runner, source validation, safeguards, and English UI
adapter are implemented. Automated checks use synthetic data and a sanitized
accessibility fixture, **not a live Meta account**. Meta's actual labels and exposed
entity IDs vary. This version stops if its strict UI profile cannot verify a step;
it is not yet a live-validated one-click workflow.

> If the native **Duplicate** control cannot be driven reliably, use the
> [capture-and-attach path](#attach-posts-after-duplicating-manually) instead. It
> never clicks Duplicate.

1. Reload the extension at `chrome://extensions`, then reload Ads Manager once to
   install the updated content script.
2. In the **Ad sets** table, select exactly **one existing ad set**. Clear any
   selected ads, close native dialogs, and keep the source ad set visible.
3. Choose **Duplicate ad set as an unpublished draft - existing posts** in the helper.
4. Keep the Ads Manager tab open and leave its selection unchanged while it runs.
   It reads every page of source ads, then clicks the native **Duplicate** once.
   If a dialog appears, it selects **Original campaign** and **one** copy; if
   Ads Manager duplicates directly, it keeps the native defaults. It then inspects
   the new child ads.
5. Each uniquely matched draft is opened individually. If it already uses the
   correct existing post, it is verified without editing. Otherwise the helper
   selects **Use existing post**, enters the original numeric post ID, and verifies
   the attached post, Page identity, and saved unpublished state.
6. Review **Completed**, **Stopped**, or **Needs inspection**. **Copy details**
   includes each source ad ID, intended Facebook post, draft ID (when identified),
   and separate attachment/saving verification flags.
7. **I reviewed this run** releases the run lock. It does not delete, publish, or
   recreate anything. Closing results alone does not release it; use **Review draft
   run results** to reopen the report.

**Stop** takes effect between interactions, including during condition waits and
between source-read pages. Any completed edits and created drafts are left in place.
If duplication's outcome is uncertain, the helper reports a partial run and never
clicks Duplicate again automatically. Inspect Ads Manager before starting a new run.
Do not restart a stopped run to “resume” it: a new run requests a new copy.

**If it stops before duplication, nothing was created.** Ads Manager rewrites its URL
while it loads; that alone no longer aborts a run. The dialog names the actual reason
(for example a different selected ad set, a missing selected row, or a missing campaign
ID). Fix that condition and click the action again — a run that never reached the
Duplicate click is replaced automatically. Once the click was made, the run keeps its
lock: if neither a dialog nor a new draft appeared, it reports **Needs inspection**
rather than clicking again.

**Supported scope and limitations**

- One source ad set, one copy, original campaign only. No cross-campaign or
  multi-ad-set draft duplication.
- Requires a usable `effective_object_story_id` and consistent Page identity.
  The creative must report a supported static-post type; missing/unknown types stop.
  IDs remain strings. Repeated names are supported: mapping uses Page + post
  identity, never names or row order.
- Multiple source ads sharing the same post are rejected before duplication:
  their mapping would be ambiguous in this initial UI profile.
- The mode validates the **post**, not the source creative's optional specs.
  Placement/platform customizations, creative sourcing, enhancements, dynamic
  voice and asset-feed text variants are not carried: the draft's creative is the
  original post. A source with several media assets is allowed and flagged in the
  results; the draft uses only the post. Rejected before duplication:
  dynamic-creative ad sets (or unknown state), catalog/template/product-set/
  destination creatives, carousels, and carousel/collection/multi-asset formats.
  Missing or mismatched post/Page IDs also stop. There is no replacement-post
  fallback and no guarantee that Instagram engagement is preserved.
- A Facebook post ID does **not** guarantee preservation of Instagram engagement.
- The captured URL identifies the source ad set; row selection is corroboration
  when Ads Manager exposes it, not a requirement. The UI must expose entity links
  with account/campaign/ad-set/ad IDs, distinct unpublished statuses, an identified
  ad editor, original Facebook post links, Page identity links, and saved-state
  indicators. The campaign ID may come from the row link or its campaign-group
  header. Virtualized/hidden child rows, unsupported language/layout, or missing
  evidence cause a stop. See the
  [UI adapter contract and live-validation notes](docs/native-drafts.md).
- After creation, a failed identity or save check means **Needs inspection**, not
  success. No Graph queries are used to inspect unpublished drafts.
- No new permissions, dependencies, external services, or native publishing
  clicks are used. Other helper mutation actions are blocked until run review.

### Attach posts after duplicating manually

This path does the native duplicate yourself and only automates the post attachment.
It works when the Duplicate control's dialog or menu cannot be verified.

1. In the **Ad sets** table, select the source ad set and click **Capture source
   posts**. This stores each ad's ID, name, Page and post ID. Nothing is changed.
2. Duplicate the ad set in Ads Manager as you normally would, and leave the copied
   ads as drafts.
3. In the **Ads** table for the duplicated ad set, select **all copied ads**, then
   click **Attach captured posts to selected ads**.
4. The helper finds each copied row by **unique ad name** (a trailing
   “- Copy” / “(Copy)” is ignored), opens it, reads the copied ad ID from the URL,
   then selects **Use existing post**, enters the captured post ID, verifies the
   Page/post/save state, and moves on.

**Requirements and limits**

- Select **every** copied ad and keep the source snapshot current. A missing or
  extra copied ad stops the run.
- Source ad names must be unique within the ad set. If two source ads share a name,
  the run stops rather than guessing by order.
- Copied ads must show an unpublished/draft status and expose a visible ad link and
  row; the editor must expose the Ad setup control, Post ID dialog, Page link and
  saved indicator. Missing evidence stops the run.
- A copied ad that already uses the correct post is verified and skipped without an
  edit.
- No API POST requests, no replacement posts, no publishing or activation clicks.
- The snapshot and run progress live in extension session storage; capture again
  after the browser session ends.

### Attach one ad at a time (recommended if the table cannot be read)

This is the most reliable mode: it never reads the ad table. The open ad and its
editor are the only page surfaces.

1. Capture the source posts first (above).
2. In Ads Manager, open **one** copied ad so its editor is visible and the URL
   contains a single `selected_ad_ids`. If several Ads Manager tabs are open, the
   helper targets the tab with exactly one open ad.
3. Click **Attach post to current ad**.
4. Pick the matching source ad from the captured list and confirm.
5. The helper switches **Setup** from “Create ad and message” to **Use existing
   post**, enters the ID under **Creative → Enter post ID**, clicks the ✓ confirm,
   and verifies the post preview. If no save badge is visible, it adds a note to
   confirm the draft save in Ads Manager.
6. Repeat for each copied ad. Review/dismiss each run before starting the next.

This mode requires exactly one open ad (`selected_ad_ids` must not be a multi-ad
selection). It does not navigate, reload, duplicate, or publish. The helper runs in
all frames and starts in the frame that actually shows the Setup control, so an
editor rendered inside an iframe is supported.

### Meta Ads Library brand links

Settings → **Meta Ads Library** → **Open brand names in their Ads Library** (on by
default).

In Meta Ads Library search results, a brand name normally links to the brand's
Facebook Page. With this on:

- **Click**, **middle-click**, or **Ctrl/Cmd-click** a brand name opens its Ads
  Library in a background tab; the search results tab stays in front.
- **Right-click → Open brand Ads Library in new tab** is added to the context menu.
  The native **Open link in new tab** is also pointed at the brand library while
  the menu is open.

The helper uses an explicit `view_all_page_id` / `page_id` when Ads Library exposes
one, and also reads the page’s embedded `page_id` → `page_name` pairs (for example
`hoop → 103150215814496`, `TATA 1mg Wellness → 650993244762601`). A numeric
**profile** URL such as `facebook.com/61575209741577/` is not trusted — that profile
ID can be different from the ID Ads Library filters on. If no exact ID is found, it
falls back to an exact brand-name Ads Library search instead of the Page. It also
decodes `l.facebook.com/l.php` redirects first and keeps the current search country.
The feature runs only on `facebook.com/ads/library`.

### Meta Ads Library media downloads

Settings → **Meta Ads Library downloads** (on by default).

Every image, video and carousel card in Meta Ads Library gets a small **Download**
control. One click saves the media through Chrome:

- **Video:** HD + SD fallback, or SD only.
- **Image:** original or displayed rendition.
- **Carousel:** one stitched horizontal WebP (default), separate card files, or both.
- **Output:** `Downloads/AdLibrary/ad-<LibraryID>/` with numbered files. Chrome adds
  ` (1)`, ` (2)` if a file already exists; nothing is overwritten.
- The button becomes a spinner, then a green check or a retry state. If some files
  saved but a card or the stitched WebP failed, the button becomes an amber
  **Partial** warning and its tooltip names the failure; successfully saved files
  are kept. There is no separate download history panel in this integration; files
  and the button state are the record.

The downloader only accepts HTTPS media URLs on Meta’s own CDN hosts, requires
digit-only Library IDs, and keeps generated paths inside the Chrome Downloads
folder. Nothing is uploaded. It is adapted from the MIT-licensed
**AdLibrary Downloader** project; see `extension/vendor/adlibrary/NOTICE.md`.

> Reload the Ads Library tab after changing the downloader toggle. The toggle only
> controls whether the controls mount; settings changes apply to new clicks.

---

## Settings

![Settings](docs/screenshots/settings.png)

**Personalised destinations** (all on by default)
- Turn off “Optimise website destination”
- Turn off “Product browsing”
- Turn off “Browser add-ons” (the auto-added Call button)

**Interface**
- Open as an in-page sidebar instead of a popup.

**Speed and refresh**
- **Parallel requests** — 1 to 4, default 2. Higher is faster but hits Meta's
  ad-account mutation limit sooner.
- **Keep likes and comments** — reuse the ad's existing post when possible.
- **Verify every creative** — read each new creative back (one extra call per ad).
- **Hard-reload Ads Manager after a batch** — on by default for API changes;
  suppressed for native draft saving and review.

**Recent enhancement runs**
- Last 500 runs, stored locally: ad ID, old creative ID, old post ID, new creative ID.
- **Copy post ID** recovers a post that was replaced, so it can be re-attached with
  “Use existing post”.

**Updates**
- **Check for updates** reads the latest release from
  `github.com/IamAhmad-R/meta-ads-manager-clone-helper`.
- Chrome does not let an unpacked extension replace its own files silently. **Update
  now** downloads the release ZIP, asks you to select this extension’s folder, verifies
  the folder and ZIP `manifest.json`, writes the new files and reloads the extension.
- If the folder picker is unavailable, **Download ZIP** opens a normal download; unzip
  it over the extension folder and click **Reload extension**.
- The updater only accepts releases from the configured repository and only installs a
  release that includes a `.zip` asset. It verifies the ZIP manifest name and version,
  but trusts GitHub’s TLS response; there is no separate signature. GitHub may
  rate-limit unauthenticated checks.

**Session**
- Forget the current token. Tokens live in `chrome.storage.session` only.

---

## How the session works

Ads Manager authenticates its own Graph requests with a token in the URL. The extension
observes those requests with `webRequest`, keeps the token in **session storage** (memory,
cleared when the browser closes) and sends it as an `Authorization: Bearer` header — only
to `graph.facebook.com`.

| Permission | Why |
| --- | --- |
| `storage` | settings, session token, local run log |
| `tabs` | read the current tab URL (ad selection) and reload the page |
| `webRequest` | observe the Ads Manager Graph request that carries the token |
| `webNavigation` | enumerate the editor frame used by the native draft attach workflow |
| `clipboardWrite` | copy previews and post IDs from the sidebar iframe with the legacy command, because the host page’s Permissions-Policy blocks the async Clipboard API there |
| `contextMenus` | adds the **Open brand Ads Library in new tab** item on Meta Ads Library links |
| `downloads` | saves Ads Library videos, images and stitched carousels through Chrome’s Downloads folder |
| `offscreen` | composes stitched carousel WebPs and creates local blob URLs without a visible page |
| `host_permissions` | `*.facebook.com` (page + token), `graph.facebook.com` (API), Meta CDN/Instagram media hosts for downloads, and GitHub API/release hosts for the updater |

There is no `<all_urls>`, no `scripting`, no extension backend and no third-party
analytics. Update checks go directly to GitHub; media downloads go directly from Meta’s
CDN to Chrome’s Downloads folder.

---

## Limits and good to know

- **The public Marketing API has no genuine Ads Manager draft state.**
  API duplicates are real PAUSED ads. An extension can separately automate the
  native interface to create/edit unpublished drafts; this is the experimental UI mode.
- **Batch size:** 25–50 ads per run is a practical start. Meta's ad-account mutation rate
  limit is the real ceiling; rate-limited calls are retried with 2s/4s backoff. One
  failing ad never stops the others.
- **Large selections:** Meta collapses big selections into a URL hash. Use **Enter IDs
  manually** and paste IDs separated by commas, spaces or newlines.
- **Creative replacements** can restart learning and, when a new post is unavoidable,
  reset likes/comments. The extension warns and reports which ads kept the post.
- **Carousel conversion** requires a call to action; placement-customised ads may be
  rejected by Meta.
- **Previews** are fetched 50 ads per call.
- **Calls per ad:** enhancements 3 (+1 read-back), duplicate 1 read per source + 1 POST
  per source × ad set, previews 1 per 50 ads.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| “No Ads Manager session found” | Reload `adsmanager.facebook.com`, wait for the table, reopen the helper. |
| “The background worker did not answer” | Reload the extension on `chrome://extensions`, then reload the tab. |
| Ads Manager still shows the old creative | The table caches in memory. Close and reopen the ad editor, or use **Hard reload** (on by default). |
| “Not off after the rebuild” | Click **Copy details** and check `notOff` / `specPresent`. Meta may have dropped the spec or returned an existing creative for that post. |
| Rate-limit errors | Settings → Parallel requests = 1, smaller batch, retry later. |
| Ad names empty or internal keys appear | Older versions showed `__fb_trace_id__`; v1.4+ filters them. Update and reload. |

---

## Privacy

- No backend, no account, no telemetry.
- The token never leaves your browser except as the auth header to `graph.facebook.com`.
- The updater contacts `api.github.com` only when you click **Check for updates**;
  it sends no Ads Manager token, cookies or account data. A release ZIP is fetched
  only when you click **Update now** or **Download ZIP**.
- Ads Library media downloads go directly from Meta’s CDN to Chrome’s Downloads
  folder. The extension does not upload or proxy them through a server.
- Most settings sync through Chrome; the token, run log, download jobs and Ads
  Library download quality stay local.
- Native draft progress and the run lock are stored in extension session storage,
  including source/draft IDs, names, intended posts, and verification flags.
  Closing/reopening the helper retains them; ending the browser session clears
  them. Inspect any interrupted drafts manually before starting again.
- No Kitchn.io code, assets or branding are included.

---

## Development

```bash
npm install            # development-only test tools (jsdom, puppeteer-core)
npm test               # domain, API request, ad-set filter, draft safety and worker checks
npm run check          # manifest paths, JS syntax, imports, element ids, key list
npm run test:browser   # real Chromium: popup/sidebar, Paused filter, worker restart, downloads, updater
```

`npm run test:browser` uses an installed Chrome/Chromium. Set `CHROME_PATH` if
auto-detection does not find one. It always uses a fresh temporary profile and
loads `extension/` as an unpacked extension. Set `AMH_KEEP_PROFILE=1` to keep the
profile for inspection.

Structure:

```
extension/          loadable Manifest V3 extension
  manifest.json
  src/
    background.js   service worker: token capture, message router
    sidebar.js      in-page sidebar overlay
    content/        native draft runner, UI adapter and message controller
    features/       enhancements, carousel, duplicate, read-only draft source/session
    lib/            Graph client, errors, CSV, IDs, concurrency pool
  ui/               popup, options, styles
  vendor/adlibrary/ Ads Library downloader (MIT; see NOTICE.md)
  icons/
tools/              checks, self-tests, icon generator, dev server
docs/screenshots/   README images
```

Rebuild icons with `node tools/make-icons.mjs`. Serve the UI for development with
`node tools/serve.mjs 8787` and open `http://127.0.0.1:8787/ui/popup.html`
(the popup needs a Chrome API stub when opened outside Chrome).

---

## FAQ

**Is it free?** Yes, MIT licensed. Use it, fork it, change it.

**Does it publish or spend?** API duplication creates PAUSED ads. Native draft mode
never clicks publishing or activation controls. Existing-ad creative edits do not
pause an already-active source ad.

**Does it work in Edge/Brave?** Any Chromium browser with Manifest V3 and Chrome 116+.

**Why does my ad lose likes/comments?** Likes live on the post, not the creative. Any
creative replacement can create a new post. This extension tries to reuse the existing
post first and records what it replaced.

**Can it create true drafts?** The public API cannot. The separate experimental
UI mode operates Ads Manager's native draft flow, reporting completion only after
UI verification. PAUSED API copies are not drafts.

**Is this the Kitchn.io extension?** No. This repository is a separate extension.

---

## Disclaimer

Not affiliated with Meta or Kitchn.io. Use it only on ad accounts you own or are authorised
to manage. Meta's Platform Terms and advertising policies apply to every Graph call made by
the extension. Read the code and test on paused ads before running large batches.

## License

MIT — see [LICENSE](LICENSE).
