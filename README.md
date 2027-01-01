# Meta AdOps Toolkit

**Creative Operations, Account Utilities & Ad Intelligence**

A Chrome extension for bulk creative work, reporting utilities, and local Ad Library research.

Runs in your browser. Ads Manager tools use your existing Meta session. Research imports, reports and backups are processed locally.

![Meta AdOps Toolkit](docs/screenshots/main.png)

`Manifest V3` · `Chrome 116+` · `MIT`

---

## What it does

| Action | What it does |
| --- | --- |
| **Turn off creative enhancements** | Review and confirm supported opt-outs on paused ads, with verified creative replacement. |
| **Get previews, post IDs and export** | Fetches the shareable preview link, post ID, Instagram permalink, ad set and campaign name for every selected ad. Copy CSV, download CSV, open in Sheets, or **Copy post IDs** as short numeric IDs (one per line). |
| **Download videos** | Saves every video of the selected ads into one folder you choose once, as `12 purchases - Ad name.mp4`, so sorting by name sorts by purchases. No save dialog per file. Purchases use the date window already selected in Ads Manager. |
| **Review carousel placements** | Checks a 4/6/8/10-card carousel and reports eligible placement assets. Applying a replacement is temporarily unavailable. |
| **Duplicate ads into ad sets** | Creates new ads in one or more target ad sets using the **same creative ID**, so the post and its social proof are reused. Only conversion tracking specs are carried over. Search, filter and group ad sets by campaign. |
| **Ads Library brand → brand ads** | In Meta Ads Library search results, clicking a brand name — or opening it in a new tab via middle-click, Ctrl/Cmd-click, or right-click — goes to that brand’s Ads Library instead of its Facebook Page, without switching away from the results. Opens the advertiser by Page ID when it can be verified. Otherwise it searches for the website the ad links to, then the advertiser’s full name. Toggle in Settings. |
| **Ads Library media downloads** | Adds a compact Download control to every image, video and carousel card in Meta Ads Library. Saves original/displayed images, HD/SD videos and stitched WebP carousels under `Downloads/AdLibrary/ad-&lt;LibraryID&gt;/`. Quality and carousel output are configured in Settings. |
| **Ad Library Intelligence** | Analyze 100, 500 or 1,000 unique ads per saved sample. Review collection coverage, creative formats, reported launches, ad longevity and advertiser rankings. Use chart controls to open filtered results or browse the dedicated Creative Gallery. |
| **Find Brand Ads** | From a brand website, open Meta (Facebook and Instagram), TikTok, LinkedIn, Google, Snapchat or X. Confirmed tags appear first, with Copy ID beside the identifier and one badge count per platform. Tracking Details includes recognized Shopify configuration for Meta, TikTok, Snapchat and Google, including Merchant Center destinations. Run bounded Meta discovery and save confirmed Page mappings locally. See [Find Brand Ads](docs/find-brand-ads.md). |
| **Column Preset Manager** | Capture reporting columns into a draft, keep saved views at the top of the dropdown, discover metrics for the open account, and preview what can be transferred before applying. |
| **Active Budget Calculator** | Review configured campaign and ad set budgets by day, lifetime, and budget type, then export the breakdown. |
| **Update from GitHub** | Settings → Updates checks the latest GitHub release. **Update now** verifies the ZIP, writes changed files in the selected extension folder and verifies the installation before reloading. **Recover previous update** restores an interrupted installation. **Download ZIP** remains available when the folder picker is unavailable. |

**API duplication creates real PAUSED ads**, regardless of the source's status.
Carousel replacement remains unavailable. Enhancement replacement requires confirmed paused delivery and an explicit review.

---

## Install

1. Download and unzip the extension ZIP from [GitHub Releases](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/latest), or clone this repository.
2. Open `chrome://extensions` in Chrome, Edge or Brave.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder containing `manifest.json`. In a checkout, this is the **`extension`** folder.
5. Pin the extension from the puzzle-piece menu.

No build step is required. For an existing v1.x installation, use the [one-time in-place update](docs/update-migration.md) to install the current release and keep the same Chrome extension ID.

> Use Chrome **116 or newer**. Creative Operations require a signed-in Ads Manager tab.

---

## Quick start

1. Open `adsmanager.facebook.com` and **select ads** in the table.
2. Click the extension icon.
   - Default mode is an in-page **sidebar**. Turn it off in Settings if you prefer a popup.
3. Pick an action. The first time, the confirmation and results dialogs explain exactly what will happen.
4. For API changes, closing results can **hard-reload** Ads Manager (controlled in Settings).

If the footer says **“Session: open Ads Manager”**, reload the Ads Manager tab once,
wait for the table, then reopen the helper. It reads the session from the page's own
Graph requests — there is no login.

---

## Ad Library Intelligence

1. Open a keyword search or an advertiser page in Meta Ad Library.
2. Open the extension, choose **100**, **500**, or **1,000 ads**, and click **Analyze Ads**.
3. Keep the source search open. The extension scrolls the results to let Meta load more cards until it reaches your limit or the page stops returning new ads. The overview shows the collected sample separately from Meta's reported total.
4. Use **Saved Research** to revisit, rename, export, or delete a session.

The overview shows collected ads against the requested limit. Creative format counts and percentages describe the matching sample, including unknown formats. Longevity is elapsed time since the reported launch date. Advertiser, format and duration controls open filtered rankings. The dedicated **Creative Gallery** remains available from research navigation.

Open **Top Ads** to rank reported-active creatives by elapsed days since their Meta-reported launch. Use the quick minimums for evergreen research or an inclusive age window for recent launches. The table shows full available destination URLs, preview and copy actions, and 25, 50, or 100 ads per page. **Export matching CSV** includes the full filtered ranking.

[Top Ads screenshot](docs/screenshots/top-ads-light.png) · [Research filters and exports](docs/analytics.md) · [v2.7.0 release notes](docs/release-v2.7.0.md) · [Changelog](CHANGELOG.md)

## Ads Manager account utilities

- **Calculate Active Budgets** reads the whole account, or just the campaigns or ad sets ticked in Ads Manager. It shows the total budget, spend and amount left, split by ABO/CBO and by active, in review, processing and scheduled. Review exclusions and export the campaign breakdown.
- **Column Preset Manager** puts **Capture current column view** and saved views above the built-in presets beside Meta’s Columns control. Use the Reporting Desk to build presets, search the account’s metric catalog, or review captured columns. Apply compatible columns in the same tab and use **Undo** to restore the previous view.
- **Custom metrics** show a **Custom** badge with a formula when Meta exposes one. If a matching destination metric lacks a verified URL identifier, use **Select in Meta’s picker**, review the selection, and save it in Meta.
- **Reporting Desk** scrolls independently of the report and closes when you click outside. You can hide its floating button in Column Preset Manager and still open the desk from the toolbar.

| Reporting toolbar | Saved views |
| --- | --- |
| [![Column Presets dropdown with quick capture](docs/screenshots/column-toolbar.png)](docs/screenshots/column-toolbar.png) | [![Reporting Desk scrolled through saved views](docs/screenshots/reporting-desk-saved.png)](docs/screenshots/reporting-desk-saved.png) |

The screenshots use synthetic Ads Manager data. [Reporting Desk builder](docs/screenshots/reporting-desk.png) · [Column Preset Manager settings](docs/screenshots/column-presets.png) · [Account utilities guide](docs/account-utilities.md)

Use automated collection only where authorized. Ad Library Intelligence reads rendered ad cards on explicit request and keeps historical reports in IndexedDB. [Meta collection policy](https://about.fb.com/news/2021/04/how-we-combat-scraping/)

[File format and research guide](docs/analytics.md) · [Architecture](docs/architecture.md) · [Permissions review](docs/permissions.md) · [Light dashboard](docs/screenshots/research-light.png) · [Dark dashboard](docs/screenshots/research-dark.png)

## Feature guide

### Turn off creative enhancements

Select ads in Ads Manager and choose **Turn off creative enhancements**. The review lists each ad, its delivery status, and the exact enabled settings it can turn off. Only ads that Meta confirms as paused are eligible. The confirmation applies to the eligible rows shown.

The tool verifies the new creative before attaching it and checks the ad and creative again after attachment. It preserves available original and replacement creative IDs in Settings. Custom calls, audio, promo metadata, sourcing and other unrelated creative settings are kept. Reusing the original post requires the replacement to preserve the reviewed configuration. Ads that cannot satisfy those checks are skipped or left on the original creative.

For partial or unknown results, keep the ad paused and use **Check saved attempts** on the selected ad. That action reads Meta without submitting a write. Compare the current creative with the two IDs in the receipt. If only an original ID is known, inspect the account creative library and Ads Manager activity before taking any manual action. If a verified correction is needed, restore the original creative in Ads Manager and confirm the association and settings before resuming delivery. The toolkit never automatically resubmits or rolls back an uncertain change.

### Get previews, post IDs and export

![Preview table](docs/screenshots/previews.png)

- Table columns: ad ID, ad name, ad set, campaign, preview link, post ID, Instagram link.
- **Copy CSV** / **Download CSV** for Sheets or reporting. Both protect formula-like text cells and include the available rows if a preview lookup partially fails.
- **Copy post IDs** copies just the numeric ID (`1538833348267056`), one per line,
  stripping the `pageid_` prefix. Every row also has its own **Copy** button.
- **Open in Sheets** copies the CSV and opens a new Google Sheet.

### Review carousel placements

- Requires a **4, 6, 8 or 10-card** carousel with a call to action.
- Tick the placements you want: default, Instagram Stories/Reels/profile Reels,
  Facebook Stories/Reels, Audience Network.
- The first half of the cards becomes the default carousel; the second half becomes the
  vertical carousel for the selected placements.
- The review reports available assets or validation errors per ad. It performs no Meta writes. Ad Library's separate Carousel Stitcher remains available.

### Duplicate ads into ad sets

- Choose one or more target ad sets (search, status filter, campaign grouping,
  select-all, load more). The confirmation reads **“Create N PAUSED ads in M ad sets.”**
- New ads reuse the source **creative ID**, so the post and engagement are shared.
- Only `offsite_conversion` and `offline_conversion` tracking specs are copied;
  engagement/link-click specs are stripped.
- Duplicated ads are created **PAUSED**, even when the source is ACTIVE.
  The source ad and target ad set statuses are not changed.
  These are real API-created ads, not Ads Manager drafts.
- Review and confirm a reduced batch if a source cannot be retrieved. Unconfirmed write outcomes appear separately. Check Ads Manager before submitting the same item again.

### Meta Ads Library brand links

Settings → **Meta Ads Library** → **Open brand names in their Ads Library** (on by
default).

In Meta Ads Library search results, a brand name normally links to the brand's
Facebook Page. With this on:

- **Click**, **middle-click**, or **Ctrl/Cmd-click** a brand name opens that
  Page’s ads in Ads Library, in a background tab; the search results tab stays in front.
- **Right-click → Open brand Ads Library in new tab** is added to the context menu.
  The native **Open link in new tab** is also pointed at the brand library while
  the menu is open.

If the Page cannot be verified, the helper searches for the website linked from the same ad
card. `www.` is removed and other subdomains are kept. Ads without a website, and links to
shared hosts such as WhatsApp, app stores, marketplaces or link shorteners, use the name.

To verify the Page, the helper uses an explicit `view_all_page_id` / `page_id` when Ads Library exposes
one, and also reads the page’s embedded `page_id` → `page_name` pairs (for example
`hoop → 103150215814496`, `TATA 1mg Wellness → 650993244762601`). A numeric
**profile** URL such as `facebook.com/61575209741577/` is not trusted — that profile
ID can be different from the ID Ads Library filters on. If no exact ID is found, it
falls back to the website, then an exact brand-name Ads Library search. It also
decodes `l.facebook.com/l.php` redirects first and keeps the current search country.
The feature runs only on `facebook.com/ads/library`.

### Meta Ads Library media downloads

Settings → **Meta Ads Library downloads** (on by default).

Every image, video and carousel card in Meta Ads Library gets a small **Download**
control. One click saves the media through Chrome:

- **Video:** HD + SD fallback, or SD only.
- **Image:** original or displayed rendition.
- **Carousel:** one stitched horizontal WebP (default), separate card files, or both.
- **Copy carousel:** the second button on carousel cards copies all cards as one PNG.
  Video cards use their first frame. Keep the tab in front until it finishes.
- **Bulk download:** tick the checkbox on each card, or **Select all** in the bar at the
  bottom right. Select all scrolls to the end of the search and shows its progress.
  Meta's "~400 results" is a rounded estimate, so the final count can be lower.
  **Download** opens a Save page: choose a folder once, and every file goes into a
  subfolder for the brand or keyword, named by rank (`1 Brand name.mp4`). Later
  downloads reuse the folder. Failed files can be retried there. Ads with multiple
  versions save each version, and carousels always save their videos as files.
  **Fast (SD)** is the default and saves SD videos and smaller images. Choose **HD** in
  the bar for full quality. The quality in Settings applies to the button on each card.
  **Clear** unticks everything. A new search or filter also clears the selection.
- **Output:** `Downloads/AdLibrary/ad-<LibraryID>/` with numbered files. Chrome adds
  ` (1)`, ` (2)` if a file already exists; nothing is overwritten.
- The button shows loading dots, then a success or retry state. If some files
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

**Personalised destinations** (both opt-out preferences are on by default)
- Turn off “Optimise website destination”
- Turn off “Product browsing”
- Existing browser add-ons and call configuration are preserved.

**General and appearance**
- Open as an in-page sidebar instead of a popup.
- Use Light, Dark, or System across the popup, sidebar, and workspaces.

**Speed and refresh**
- **Parallel requests** — 1 to 4, default 2. Higher is faster but hits Meta's
  ad-account mutation limit sooner.
- **Keep likes and comments** — reuse the ad's existing post when possible.
- **Verify every creative** is required. The tool checks the new creative and the final ad association.
- **Hard-reload Ads Manager after a batch** is on by default for API changes.

**Recent enhancement runs**
- Stored locally with ad ID, original creative and post IDs, replacement creative ID, and recorded outcome.
- **Copy post ID** recovers a post that was replaced, so it can be re-attached with
  “Use existing post”.

**Updates**
- **Check for updates** reads the latest release from
  `github.com/IamAhmad-R/meta-adops-toolkit`.
- If v1.x reports **“The release page is not from the configured repository,”** follow the [one-time in-place update](docs/update-migration.md).
- **Update now** asks you to select this extension’s folder, verifies the GitHub
  release package, writes changed files and verifies the installed bytes before
  reloading. Settings shows download and installation progress.
- If the extension detects an interrupted installation, **Recover previous update**
  restores the recorded files in the same folder before another update or reload.
- If the folder picker is unavailable, **Download ZIP** opens a normal download; unzip
  it over the extension folder and click **Reload extension**.
- The updater only accepts releases from the configured repository and only installs a
  release that includes a `.zip` asset. It verifies the ZIP manifest name and version,
  and compares the ZIP’s length and SHA-256 checksum with GitHub release metadata. Separate artifact signatures are not configured.

**Feature Management**

Use **Settings → Feature Management** to enable or disable Creative Operations, Active Budget Calculator, Column Preset Manager, Ad Library Intelligence, and Find Brand Ads independently. Find Brand Ads defaults to on and saves its toggle with your other Chrome sync settings. Turning it off hides its popup tools and mappings editor, stops an open discovery, and keeps saved mappings for re-enabling. Ad Library Intelligence and Deep Research retain their own setting. See [Find Brand Ads](docs/find-brand-ads.md).

**Enable pixel detection** is a default-on preference under Find Brand Ads. Turn it off to hide tag evidence and skip tag inspection while keeping the library shortcuts and advertiser discovery available.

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
| `activeTab`, `scripting` | read public website identity fields and optional bounded tag evidence in the authorized tab when Find Brand Ads opens |
| `tabs` | read the current tab URL (ad selection) and reload the page |
| `webRequest` | observe the Ads Manager Graph request that carries the token |
| `clipboardWrite` | copy a stitched Ad Library carousel image; copy previews and post IDs from the sidebar iframe with the legacy command, because the host page’s Permissions-Policy blocks the async Clipboard API there |
| `contextMenus` | adds the **Open brand Ads Library in new tab** item on Meta Ads Library links |
| `downloads` | saves Ads Library media and the videos of selected Ads Manager ads through Chrome’s Downloads folder |
| `offscreen` | composes stitched carousel WebPs and creates local blob URLs without a visible page |
| `host_permissions` | `*.facebook.com` (page + token), `graph.facebook.com` (API), Meta CDN/Instagram media hosts for downloads, and GitHub API/release hosts for the updater |

There is no `<all_urls>` permission, no extension backend and no third-party
analytics. Update checks go directly to GitHub; media downloads go directly from Meta’s
CDN to Chrome’s Downloads folder.

---

## Limits and good to know

- **Video downloads** need Meta to share the video file. Videos owned by a Page you cannot manage may fail; the result list names each one. If purchases cannot be read, the filename says `purchases unavailable`.

- **Ad copies are created as PAUSED API entities.** See the [draft capability review](docs/decisions/ad-set-drafts.md).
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
- Enhancements use several verification reads and at most one create and one attachment submission per eligible ad. Duplication uses one read per source and one submission per source and ad set. Previews are batched in groups of 50.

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
- Pixel inspection keeps validated tag IDs and evidence in popup and short-lived worker memory. It sends no events and skips inaccessible frames. [Permissions review](docs/permissions.md#website-tag-inspection)
- The token never leaves your browser except as the auth header to `graph.facebook.com`.
- The updater contacts `api.github.com` only when you click **Check for updates**;
  it sends no Ads Manager token, cookies or account data. A release ZIP is fetched
  only when you click **Update now** or **Download ZIP**.
- Ads Library media downloads go directly from Meta’s CDN to Chrome’s Downloads
  folder or the folder you choose. The extension does not upload or proxy them through a server.
- Most settings sync through Chrome; the token, run log, download jobs and Ads
  Library download quality stay local.

---

## Development

```bash
npm install            # development-only test tools (jsdom, puppeteer-core)
npm test               # domain, API request, ad-set filter, worker and data-preservation checks
npm run check          # manifest paths, JS syntax, imports, element ids, key list
npm run test:brand     # website identity, launcher adapters and tag detection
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
    brand/          website identity, six launchers, advertiser discovery and tag detection
    content/        context-scoped content scripts and column verification
    features/       creative operations, budget summaries and column presets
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

**Does it publish or spend?** API duplication creates PAUSED ads. Creative operations modify existing ads without changing their status.

**Does it work in Edge/Brave?** Any Chromium browser with Manifest V3 and Chrome 116+.

**Why does my ad lose likes/comments?** Likes live on the post, not the creative. Any
creative replacement can create a new post. This extension tries to reuse the existing
post first and records what it replaced.

**Can it create true drafts?** The supported copy APIs create advertising entities. This release retires the experimental unpublished-draft workflow. [Decision record](docs/decisions/ad-set-drafts.md)


---

## Disclaimer

Meta AdOps Toolkit is an independent productivity extension for Meta advertising workflows. It is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc.

[Meta trademark guidelines](https://www.meta.com/brand/resources/meta/our-trademarks/)
to manage. Meta's Platform Terms and advertising policies apply to every Graph call made by
the extension. Read the code and test on paused ads before running large batches.

## License

MIT — see [LICENSE](LICENSE).
