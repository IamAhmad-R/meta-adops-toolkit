# Ads Manager account utilities

Open an Ads Manager account and click the extension. **Account utilities** is available separately from creative and draft operations, and both tools have independent settings.

## Calculate Active Budgets

Choose **Calculate Active Budgets** from the Ads Manager helper. The selected tab's `act` parameter pins the account, and the page runs a read-only calculation using the existing Graph session. Select another open account tab and refresh to calculate it separately. You do not need selected ads, ad sets, or campaigns.

The helper reads account name, currency and time zone, then follows opaque cursors for the account's campaigns and ad sets. The first-party references document the fields used. Optional budget-sharing and spend-limit fields are retried without the optional fields if Graph rejects them for the active API version. The requests use the existing API version and error handling. [Ad account](https://developers.facebook.com/docs/graph-api/reference/ad-account/) · [Campaign](https://developers.facebook.com/docs/marketing-api/reference/adcampaigngroup/) · [Ad set](https://developers.facebook.com/docs/graph-api/reference/ad-campaign/) · [Meta currency offsets](https://developers.facebook.com/documentation/ads-commerce/marketing-api/currencies)

The calculator requires an active effective status and eligible schedule. It considers configured and parent status when available. A CBO campaign contributes its verified daily or lifetime budget once when it has an eligible child. ABO contributes verified budgets from active child ad sets. Ad set budget sharing is identified separately where exposed. Child spending limits are excluded from sums. Daily and lifetime are displayed separately. Meta's currency offset table is used even when it differs from the ISO minor-unit convention. Unknown currencies are displayed in API units.

Use the campaign filter and sort to inspect the breakdown, expand a campaign to see its ad sets, or copy/export the calculated totals or campaign rows. **Partial results** means a requested API page could not be read. Missing, inconsistent, and excluded records appear in the exclusions panel. The totals describe configured budgets. Actual delivery and spend can differ.

The initial and refreshed calculations show the current phase while they read account details, campaigns, and ad sets and calculate the totals. The refresh control is unavailable while the calculation runs.

## Transfer Column Presets

1. Open the source Ads Manager table and select any native preset you want to capture.
2. Open **Transfer Column Presets**, choose the source tab, and click **Capture Current Columns**. It opens or reads **Customize Columns**, with a failure message if it cannot identify the ordered selected list. Save the captured configuration locally or export it as JSON.
3. Open the matching reporting level in a destination account you can access. Choose the destination tab and click **Preview Transfer**. Review the account ID, proposed name, compatible and missing metrics, manual custom-metric mappings, and destination mandatory columns.
4. Confirm **Apply Preset**. The extension uses only verifiable controls in the native configuration dialog, establishes the requested order, applies the reporting preferences, and reopens the dialog to read back the result.
5. After a verified transfer, choose **Save New Native Preset** and confirm a new name. The extension checks the visible native preset list for collisions and verifies the new name after saving. If the complete list or save controls are unavailable, use Meta's own **Save as preset** control or export the local preset as JSON.

Meta documents the native Columns and Customize Columns workflow. The extension uses it directly. The profile recognizes English controls and stable metric IDs where exposed. Exact, unique display names are a fallback. It treats ambiguous names and unavailable metrics as missing, and preserves mandatory destination columns. If it cannot establish a safe order, the dialog remains staged for review. [Meta Ads Manager guide](https://en-gb.facebook.com/business/m/ads-manager-guide/getting-around) · [Meta's column customization walkthrough](https://eventsmanager.facebook.com/business/resources/advertising-strategies)

Capture recognizes selected lists through dialog titles, accessible labels, section headings, and metric-row controls. It waits briefly for delayed rendering. A normal scrollable list can be read from its rendered rows. If Meta exposes a virtualized list with a verified total and row positions, capture reads successive windows and restores the original scroll position. Incomplete or ambiguous selections leave the editor unchanged. Capturing a preset never applies or saves Meta reporting preferences.

Custom formulas, formats, and dependency references are captured only when the selected native rows expose them. A custom metric can be retained if an equivalent selected definition is verified in the destination and its cross-account dependencies are visible. Missing or unverifiable custom metrics require manual mapping in Meta. Account-specific events and conversions are never created by the extension.

Preset data is stored in Chrome local extension storage. It includes the source account identifier, reporting level, ordered metric identifiers and names, and any exposed configuration metadata. It excludes report values and authentication credentials. Presets can be renamed, duplicated, edited, reordered, deleted, imported and exported. Account changes and cancelled operations stop further native actions. Inspect the open Customize Columns dialog after a stopped operation.

### Export capture diagnostics

If capture fails while the selected metrics are visible, leave **Customize Columns** open on the source tab. In Column Preset Manager, select that tab and choose **Export capture diagnostics**. Share `column-capture-diagnostics.json` to report the issue. The export contains a bounded dialog structure, known accessibility roles, selector match flags, and the verification failure code. It omits raw labels, metric names and IDs, field values, page URLs, cookies, and credentials.

## Verification

The budget API uses mocked responses in tests. Column fixtures exercise closed and open dialogs, delayed rendering, nested and virtualized lists, long mixed presets, ambiguous or incomplete selections, account changes, cancellation, timeouts, and transfer read-back. The exact native selectors and custom metric metadata remain dependent on the live account's Meta UI.

- [Budget screenshot](screenshots/active-budgets.png)
- [Column transfer screenshot](screenshots/column-presets.png)
