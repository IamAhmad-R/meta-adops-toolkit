# Find Brand Ads

Open the extension toolbar on a brand website. **Find Brand Ads** opens inside the existing popup. Use **Workspaces** to switch to the standard launcher. The sidebar preference continues to apply on Ads Manager and Meta Ad Library pages.

## Feature Management

**Settings → Feature Management → Find Brand Ads** is on by default, including when updating an installation that predates this setting. Turn it off to remove the website popup tools and advertiser mappings editor, skip website identity inspection, and block new discovery and launch requests. The Toolkit keeps saved mappings on the device and restores access when the switch is enabled. A popup already open when the setting changes stops discovery and returns to Workspaces. Reopen the popup after enabling the feature.

Ad Library Intelligence controls Meta sampling separately. Existing Research sessions, the Deep Research collector, and the Ad Library brand-link context menu retain their own controls.

**Enable pixel detection** is nested under Find Brand Ads and defaults to on. Switching it off hides pixel statuses and Tracking Details and skips scanning while leaving links and Deep Discovery available. Disabling Find Brand Ads stops both identity and tag inspection.

**Quick Search** reads public identity fields from the active website and looks up local mappings. The pencil edits the brand name inline. Expand **Identity signals** for source details and **Meta filters** for country and ad-start-date choices. Meta covers both Facebook and Instagram. A single confirmed or independently corroborated profile can route to its Page. Conflicts prompt review and use the full keyword. Google receives the website domain. Set country and dates in the other libraries themselves. Individual launches and **Open all** open background tabs, with one tab per library. TikTok and Snapchat offer **Open manual search** and **Copy search term** in their row menus.

**Snapchat** uses the official commercial Ads Gallery. The gallery populated its advertiser field from `?advertiser=Spotify` in live Chromium. The extension sends the brand through that parameter and leaves country and date controls in the gallery. Snap describes ad coverage for the European Union and other supported jurisdictions over the past 12 months. Search coverage varies by market. [Snap Ads Gallery](https://adsgallery.snap.com/) · [Snap DSA guidance](https://help.snapchat.com/hc/en-gb/articles/18416565314964-Frequently-Asked-Questions-About-the-European-Digital-Services-Act)

**Deep Discovery** only runs after an explicit click. It combines up to 1,200 saved research observations with up to seven distinct public Meta searches and up to four Page samples, one at a time. Candidate IDs come from rendered cards, record-bounded embedded JSON, the existing passive brand-navigation observer when enabled, saved research, or user mappings. The sample reuses the existing reader, reads at most 12 rendered cards per search, and saves no research session. A restriction stops discovery immediately, while two unavailable results stop the remainder of the run. **Cancel** keeps the results already found in the popup. Closing the popup or switching to **Workspaces** ends discovery. Revalidate bypasses the 15-minute cache.

Use **Deep Research** on a result to open the existing research workspace on the selected Page. The 100, 500 and 1,000 limits and explicit **Analyze Ads** confirmation remain available. The action opens a research source but does not start collection.

## Evidence and mapping

- A saved brand correction takes precedence. Site-level organization metadata, a corroborated structured profile or site/app identity, and a domain-derived name take priority over page-specific titles. Legal aliases and product names remain available as discovery evidence. Snapchat profile links use the same bounded website parser as the other social profiles.
- Website metadata carries canonical and current domains, site names and titles, structured names and legal aliases, logo alt text, product names, and deduplicated social profiles. Canonical domains are shown as hints. Cross-domain affiliation requires an explicit alternative domain in Settings.
- Identity matching uses exact Page IDs, exact aliases, usernames and names within separate advertiser records. A name match alone never selects a Page. Multiple Pages can remain associated with one domain. Competing IDs for the same alias or contradictory IDs are flagged.
- Destination matching compares the normalized hostname against the website or a user-confirmed alternative with an exact or dot-delimited subdomain match. Known Meta redirect wrappers are decoded locally, with no navigation to those destinations. The sample counts distinct matching Library IDs and shows evidence. Ads without a destination are marked unavailable. Ads with no positive match never establish that a Page is unrelated.
- The score uses explainable weights for user confirmation, destination matches, Page website, exact Facebook or Instagram identity, website Page links, exact names and conflicts. Repeated links from the footer and structured data count once. These weights are heuristics. A destination match identifies promotion. Only the user can label an association as official, regional, or a potential affiliate.
- Settings supports editing brand names, alternative domains, confirmed advertiser IDs and relationship labels, individual deletion, clearing mappings and undoing rejections. Confirmed mappings are stored in Chrome local storage with fixed caps and remain until changed. The website snapshot stays in the popup. The latest discovery cache is session-only.

## References and supported surface

- [Ad Library Quick Search](https://chromewebstore.google.com/detail/ad-library-quick-search/ioiohpiapcfglpplhnkacjgiphpcpgnf) demonstrates the lightweight five-launcher workflow and date controls. The store listing does not establish its source license.
- [Meta Ad Library Viewer](https://github.com/Erol444/meta-ad-viewer) inspects Facebook and Instagram links and uses a typeahead-backed Page lookup. The review covered its content script, background, scraper and manifest. This implementation keeps multiple website profiles, avoids first-result selection and does not adopt its scraper, broad injection or private request parameters. No license was visible in the reviewed repository root.
- [SpringBrand](https://springbrand.ai/solutions/ads-library) shows a structured, cross-library comparison experience. This feature retains evidence and advertiser choice locally.
- [Ad Library MCP](https://github.com/at-dan/ad-library-mcp) is MIT-licensed and uses staged name, domain, site and ad verification strategies. Its service dependencies are outside this extension. Reference code was not copied.
- [Wappalyzer](https://www.wappalyzer.com/apps/) and the [Similarweb extension](https://www.similarweb.com/corp/extension/) informed the compact inspection layout. The project uses its own design tokens and marks.
- The five adapters construct public navigation URLs. Meta starts with all placements available. TikTok, LinkedIn and Snapchat send an advertiser prefill, while Google sends a domain prefill. Unauthenticated Chromium checks verified TikTok and Snapchat prefill. [LinkedIn Help](https://www.linkedin.com/help/learning/answer/a1517918) and [Google Ads policy help](https://support.google.com/adspolicy/answer/13733850) describe their UI filters.

## Tracking details

The five ad library rows have independent tag and advertiser status. Expand **Tracking details** for platform IDs, copy actions, evidence and recognized event names. GA4 `G-` measurement IDs and `GTM-` container IDs are listed here and do not count toward advertising platforms. Google Ads requires an `AW-` destination or a recognized conversion request.

| Status | Evidence |
| --- | --- |
| Pixel or tag detected | A recognized initializer with a valid ID or a tag configuration. |
| Activity observed | The browser recorded a recognized tracking resource request. The platform's processing result is unknown. |
| Possible tag | A loader, partial initializer, tracking markup, or consent-gated evidence. |
| Not detected | No relevant evidence was visible within the scan. |
| Detecting / Unable to inspect | Inspection is pending or the browser denied access to the document. |

The popup scans supported script elements, tracking markup, and recent Resource Timing entries in the authorized document and accessible frames. One delayed resource-only pass can pick up late requests. **Rescan** reruns the bounded inspection without a page reload. Browser blockers, consent choices, resource limits, cross-origin frames, and Shopify's isolated pixels can hide evidence. Pixel IDs and safe event names remain in the popup. A tag cannot establish ad delivery, account ownership, server-side tracking, or the identity of the advertiser in the row. [Permissions and limits](permissions.md#website-tag-inspection) · [Shopify pixel sandboxes](https://shopify.dev/docs/api/web-pixels-api)

## Security and limitations

Find Brand Ads uses the existing **activeTab** and **scripting** permissions. The toolbar action authorizes one top-level identity scan and optional, bounded tag inspection in the isolated world. Search terms and filters are sent only through navigation to a selected library or explicitly requested Meta discovery. Inspection renders website-derived data as text and limits profile images to HTTPS Meta CDN hosts. Existing Meta navigation can be unavailable, rate-limited or subject to platform changes.

There is no guaranteed reverse-domain index or independently queried Meta suggestions service. Names available only from restricted interfaces or ads beyond the rendered samples can be missed. There is no general web search provider, ownership inference, or automatic revalidation. No authenticated benchmark or large collection is needed for Quick Search. Phase 2C remains separate.

## Tab ownership and Research panel lifecycle

Platform launches, full research source tabs, and dashboards are user tabs. Only **Deep Discovery** has a temporary-tab lease. One extension port owns one tab on a uniquely marked Meta search. The worker releases ownership if the user activates or repurposes the tab, or Chrome replaces it. Cleanup on port disconnect checks the current or pending URL and the lease again before calling `tabs.remove`. A worker restart discards old leases. An untracked tab is left open.

- **TikTok closure.** The previous preview had one explicit `chrome.tabs.remove` call. It closed the tab ID allocated to a Meta sample even if that tab had since been repurposed. The new lease guard covers that hazard. No shortcut close call was found. In disposable Chromium the direct base and prefilled URL stayed open, and the advertiser field accepted `adv_name` with `query_type=1`. TikTok can append its own default range and filters. Repeated popup launches survived dismissal. Chromium blocked the post-reload live check. The regular Chrome profile was inaccessible, so the reported closure remains unconfirmed.
- **Research panel error.** In the previous preview, `library-panel.js:110` was the direct storage listener removal during `pagehide`. A fixture reproduced a synchronous teardown exception with an invalidated context. The panel now owns its captured registrations, disposes idempotently across remount and dismissal, and ignores stale completions. Expected context invalidation is handled, while unexpected errors are reported. The original exception text and the authenticated reproduction remain unavailable.
- **Development trace.** The browser fixture journals created, updated, activated, replaced and removed events and the local cleanup call, including tab ID, URL, ownership and timestamp. The trace helper and output stay outside the production ZIP. Use `npm run test:browser -- --brand-discovery --brand-screenshots` to produce artifacts in `analysis/find-brand-redesign/`.

## Files and verification

- Website inspection and launcher: `extension/src/brand/website.js`, `launch.js`.
- URL adapters, evidence and coordination: `extension/src/brand/platforms.js`, `identity.js`, `discovery.js`, `store.js`, `tabs.js`.
- Popup and Settings: `extension/ui/popup.html`, `popup-entry.js`, `find-brand.css`, `find-brand.js`, `brand-settings.js`. This replaces the previous standalone Find Brand Ads page. Research panel lifecycle is in `library-panel.js` and `panel-lifetime.js`.
- Shared integration: the existing Ads Library resolver, content reader, brand navigation observer, research database, source context, appearance and dashboard.
- Tests use `npm run test:brand`, `npm run test:browser -- --brand-discovery` and the existing full suites. Nutrifactor, Careers, Sri Lanka and Congo names in the unit fixture use synthetic Page IDs. Passing fixture results do not establish live platform behavior.
- The optional `npm run test:brand -- --benchmark` timed 100 warmed synthetic runs. Median website extraction and identity processing took 1.50 ms (p95 3.08 ms). Ranking 1,200 saved observations took a median 36.76 ms (p95 69.26 ms). These measurements exclude tab creation, remote loading and native library rendering.

The platform launcher marks are stored under `extension/icons/platforms/` and loaded as local SVG images. Meta, TikTok, LinkedIn and Google come from the CC0 [SVG Logos collection at revision `875d71c`](https://github.com/gilbarbara/logos/tree/875d71c5a8e4aa90a33f8b3ea15b8945de9cc183/logos). The black-and-white Ghost comes from [Snapchat’s official download](https://help.snapchat.com/hc/en-us/articles/7012349890452-Snapchat-Ghost-Logo-Usage-Guidelines). The yellow launcher tile leaves the Ghost artwork unchanged. The marks identify their respective external library links.

Load the repository’s `extension/` directory or extract the versioned release ZIP and select the extracted folder in Chrome. The manifest is at the ZIP root.

## Replaying public observations during development

`node tools/brand-live-replay.mjs analysis/brumano-live-observations.json` mounts the existing Find Brand Ads UI in JSDOM. Its input is limited to public storefront metadata and social links, a same-record Meta advertiser ID and alias, and a public ad destination with tracking parameters removed. The harness calls the production extractor and discovery logic, replaces Chrome actions with local assertions, and makes no network requests. It is outside the extension package.

This covers identity detection, the five shortcut routes, discovery scoring, and missing or incorrect Facebook profile evidence. Chromium integration tests exercise the native toolbar grant, tab ownership, popup dismissal and Research panel teardown with fixtures. The existing authenticated Chrome profile and its error history are separate from those checks.
