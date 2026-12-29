# Ads Manager account utilities

Open an Ads Manager account and click **Meta AdOps Toolkit**. **Account Tools** opens either utility without requiring an ad selection. Each utility has its own switch in Feature Management.

## Active Budget Calculator

Choose **Active Budget Calculator** from **Account Tools**. The selected tab's `act` parameter pins the account, and the page runs a read-only calculation using the existing Graph session. Select another open account tab and refresh to calculate it separately.

The helper reads account name, currency and time zone, then follows opaque cursors for the account's campaigns and ad sets. The first-party references document the fields used. Optional budget-sharing and spend-limit fields are retried without the optional fields if Graph rejects them for the active API version. The requests use the existing API version and error handling. [Ad account](https://developers.facebook.com/docs/graph-api/reference/ad-account/) · [Campaign](https://developers.facebook.com/docs/marketing-api/reference/adcampaigngroup/) · [Ad set](https://developers.facebook.com/docs/graph-api/reference/ad-campaign/) · [Meta currency offsets](https://developers.facebook.com/documentation/ads-commerce/marketing-api/currencies)

The calculator counts active, in review, processing and scheduled budgets and lists each status separately. A future start is scheduled and `IN_PROCESS` is processing. Meta reports review on ads, so an ad set is in review when it has ads pending review and no active ad. A campaign budget takes the status of its most live ad set. It considers configured and parent status when available. A CBO campaign contributes its verified daily or lifetime budget once when it has an eligible child. ABO contributes verified budgets from active child ad sets. Ad set budget sharing is identified separately where exposed. Child spending limits are excluded from sums. Daily and lifetime are displayed separately. Meta's currency offset table is used even when it differs from the ISO minor-unit convention. Unknown currencies are displayed in API units.

Search the breakdown by campaign name or ID, filter by budget type, or sort by daily budget, lifetime budget, or campaign name. Expand a campaign to see its ad sets. **Copy budget summary** copies the totals, and **Export CSV** downloads the filtered rows as `adops-budget-<account-id>.csv`. **Partial results** means a requested API page could not be read. Missing, inconsistent, and excluded records appear in the exclusions panel. The totals describe configured budgets. Actual delivery and spend can differ.

**Spend** comes from Insights: today in the account time zone for daily budgets, and all recorded spend for lifetime budgets. Spend covers only the counted budgets. A failed report shows **Unavailable**, never zero. Meta can spend above a daily budget on some days.

**Calculate → Selected in Ads Manager** reads the ticked rows from the tab URL. On the Campaigns tab it uses campaigns. On other tabs it uses ticked ad sets, then the chosen campaigns. A selected ad set under a campaign budget counts that whole budget once, with a note. Meta hides the IDs of very large selections; use fewer rows or the whole account.

The initial and refreshed calculations show the current phase while they read account details, campaigns, and ad sets and calculate the totals. The refresh control is unavailable while the calculation runs.

## Column Preset Manager

**Column Presets** sits between the native Columns and Breakdown controls. The dropdown starts with **Capture current column view** and lists saved views above the built-in presets. The **Reporting Desk** separates default presets, saved views, the builder, account metric discovery, and preferences. Click outside the desk to dismiss it. Use **Show floating Reporting Desk button** in Column Preset Manager to control the round launcher. The full settings page and both in-page surfaces share the same local library of 15 editable default views.

**Capture current column view** loads the selected columns in order as a draft. For virtualized lists, capture requires a verifiable total and row positions before saving. When Meta exposes a formula, the Toolkit stores it as display text. Hover over the **Custom** badge or expand it to read the expression. Some Meta views expose neither the full order nor formula text.

Choose **Create Preset** to select metrics by name, identifier, or alias. The builder supports drag and keyboard ordering, undo and redo, preset metadata, and reporting-level restrictions. In the library, drag rows to reorder or change categories, or use their category and Move controls. Use **Manage categories** to edit category order and names. Disabled presets stay saved and are hidden from the reporting toolbar.

**Discover Account Metrics** reads Meta’s visible picker for the selected account and level. When the Toolkit opens the picker, it uses **Show all metrics** when available, scans the category tabs, and samples a single identifiable catalog scrollbar per category. It restores the scrollbar position. Run discovery from Reporting Desk for virtual lists that render only in the foreground. Results are cached locally and include the discovery time. Discovery reports partial coverage, and entries without stable identifiers remain visible for review. The feature uses Chrome storage and the native picker without making requests to the Meta API or an external catalog service. Account-specific metrics and conversions require exact destination identifier evidence.

Click a toolbar preset to preview compatibility and apply. Campaigns resolves legacy labels to identifiers verified in the native picker. Ad set name uses `campaign_name`, Creative diversity uses `creative_diversity_label`, and Cost per 1,000 Meta Accounts reached uses `cpp`. Standard columns with an unresolved identifier remain in the saved preset. The manager checks the destination picker and explains why an entry cannot be applied. It asks before opening a compatible subset. A metric associated with ads or ad sets can still be selected at Campaigns when Meta accepts its reporting identifier. Meta may leave its cells blank at that level.

If the preview shows **Select in Meta’s picker**, the Toolkit found a unique destination custom metric by name without a verified reporting URL identifier. Apply the compatible columns first if needed, then reopen the preview and select the custom metrics in Meta. Review the destination selections and use Meta’s **Save** control to finish.

The application engine preserves the open account, reporting level, filters, date, attribution, sort, breakdowns, repeated query parameters, and selections. It validates the current tab URL after in-page navigation and retains Meta’s fixed Campaign, Ad set, or Ad identity column. It updates the URL in place and mirrors standard columns in Meta’s reporting storage. If Meta does not show the requested columns, it reloads the page once at that URL and checks again. It checks the rendered table or native selected list, including configuration where available. An unverifiable result remains open for review. **Undo** restores the previous URL in the same tab and restores the previous storage value if it still matches the extension’s last write. To apply in a different account, open that account in Ads Manager and choose the saved preset there.

Horizontal mouse dragging supports native scroll containers and Meta’s virtual table. Start on a plain cell or header away from links, buttons, and inputs.

Use **Import** to review a versioned JSON file before merging or replacing the library. **Export** writes the selected presets or the whole library when no rows are selected. Existing saved layouts migrate automatically when settings opens. The original data is retained and incompatible rows appear in **Migration review**.

### Storage and compatibility

- Library version 2 lives in Chrome local storage under `adopsColumnLibraryV2`. It stores categories, preset ordering, identifiers, labels, configuration, enabled status, provenance, timestamps, and a write revision.
- `adopsColumnLegacyBackupV1` retains the pre-migration store. `adopsColumnCatalogV1` stores discovery results per account and reporting level. Recovery data is held in Chrome session storage for the active tab.
- The bundled catalog is normalized from the local research appendix. The 15 default presets preserve their documented identifier sequences and render their actual configured count. Availability can vary across accounts, languages, and reporting levels.
- [Toolbar dropdown](screenshots/column-toolbar.png), [settings](screenshots/column-presets.png), [Reporting Desk](screenshots/reporting-desk.png), and [Saved views](screenshots/reporting-desk-saved.png) use synthetic Ads Manager data.

### Verification

The Chromium fixtures test the extension toolbar, settings, storage synchronization, read-back, and undo. Live Ads Manager checks verified native anchors and the two-column Campaigns, Ad sets, and Ads views. All 16 default URLs were checked in the Campaigns table. Eleven displayed the requested number of headers, while five displayed fewer. The native picker showed 16 selected rows for the 16-column Audience + Ad setup view despite just one Campaigns table header. It showed 66 selected rows for the 67-column Kitchen Sink view. A live saved-preset check applied a compatible subset in the same tab, observed four rendered conversion headers flagged for review, and restored the exact original URL with Undo. Verifying those columns’ saved configuration and discovering custom metrics in the updated build still need live checks.

The extension installs no new dependencies or permissions. Its reporting toolbar has no polling loop. Discovery and verification use temporary observers and run on demand. No new runtime memory benchmark was taken.

### Install or reload

In Chrome, open the Extensions page and reload the existing unpacked installation. For a first install, enable Developer mode and use **Load unpacked** with this repository’s `extension/` directory. Refresh Ads Manager, then find **Column Presets** between Meta’s Columns and Breakdown controls. Existing unpacked installations should keep the original path to retain their extension ID and storage.
