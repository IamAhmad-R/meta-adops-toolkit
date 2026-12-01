# Ads Manager account utilities

Open an Ads Manager account and click **Meta AdOps Toolkit**. **Account Tools** opens either utility without requiring an ad selection. Each utility has its own switch in Feature Management.

## Active Budget Calculator

Choose **Active Budget Calculator** from **Account Tools**. The selected tab's `act` parameter pins the account, and the page runs a read-only calculation using the existing Graph session. Select another open account tab and refresh to calculate it separately.

The helper reads account name, currency and time zone, then follows opaque cursors for the account's campaigns and ad sets. The first-party references document the fields used. Optional budget-sharing and spend-limit fields are retried without the optional fields if Graph rejects them for the active API version. The requests use the existing API version and error handling. [Ad account](https://developers.facebook.com/docs/graph-api/reference/ad-account/) · [Campaign](https://developers.facebook.com/docs/marketing-api/reference/adcampaigngroup/) · [Ad set](https://developers.facebook.com/docs/graph-api/reference/ad-campaign/) · [Meta currency offsets](https://developers.facebook.com/documentation/ads-commerce/marketing-api/currencies)

The calculator requires an active effective status and eligible schedule. It considers configured and parent status when available. A CBO campaign contributes its verified daily or lifetime budget once when it has an eligible child. ABO contributes verified budgets from active child ad sets. Ad set budget sharing is identified separately where exposed. Child spending limits are excluded from sums. Daily and lifetime are displayed separately. Meta's currency offset table is used even when it differs from the ISO minor-unit convention. Unknown currencies are displayed in API units.

Search the breakdown by campaign name or ID, filter by budget type, or sort by daily budget, lifetime budget, or campaign name. Expand a campaign to see its ad sets. **Copy budget summary** copies the totals, and **Export CSV** downloads the filtered rows as `adops-budget-<account-id>.csv`. **Partial results** means a requested API page could not be read. Missing, inconsistent, and excluded records appear in the exclusions panel. The totals describe configured budgets. Actual delivery and spend can differ.

The initial and refreshed calculations show the current phase while they read account details, campaigns, and ad sets and calculate the totals. The refresh control is unavailable while the calculation runs.

## Column Preset Manager

Choose **Column Preset Manager** from **Account Tools** and pick how to load the source preset.

- **Transfer from Account** reads the current columns from an Ads Manager tab. Select the native preset in the source table, choose its tab, then click **Capture Current Columns** to open or read **Customize Columns**.
- **Use Saved Preset** loads a local preset from **Saved presets** or imports a preset JSON file.

Both sources use the same destination and compatibility review.

1. Open the matching reporting level in a destination account you can access, select its tab, and click **Preview Transfer**. Review the account ID, proposed name, compatible and missing metrics, manual custom-metric mappings, and destination mandatory columns.
2. Confirm **Apply Preset**. The extension uses only verifiable controls in the native configuration dialog, establishes the requested order, applies the reporting preferences, and reopens the dialog to read back the result.
3. After a verified transfer, choose **Save New Native Preset** and confirm a new name. The extension checks the visible native preset list for collisions and verifies the new name after saving. If the complete list or save controls are unavailable, use Meta's own **Save as preset** control or export the local preset as JSON.

Use the **Preset editor** to rename, edit, reorder, duplicate, or save a local preset. **Export JSON** writes `adops-column-preset.json` and retains the existing preset format.

Meta documents the native Columns and Customize Columns workflow. The extension uses it directly. The profile recognizes English controls and stable metric IDs where exposed. Exact, unique display names are a fallback. It treats ambiguous names and unavailable metrics as missing, and preserves mandatory destination columns. If it cannot establish a safe order, the dialog remains staged for review. [Meta Ads Manager guide](https://en-gb.facebook.com/business/m/ads-manager-guide/getting-around) · [Meta's column customization walkthrough](https://eventsmanager.facebook.com/business/resources/advertising-strategies)

Capture recognizes selected lists through dialog titles, accessible labels, section headings, and metric-row controls. It waits briefly for delayed rendering. A normal scrollable list can be read from its rendered rows. If Meta exposes a virtualized list with a verified total and row positions, capture reads successive windows and restores the original scroll position. Incomplete or ambiguous selections leave the editor unchanged. Capturing a preset never applies or saves Meta reporting preferences.

Custom formulas, formats, and dependency references are captured only when the selected native rows expose them. A custom metric can be retained if an equivalent selected definition is verified in the destination and its cross-account dependencies are visible. Missing or unverifiable custom metrics require manual mapping in Meta. Account-specific events and conversions are never created by the extension.

Preset data is stored in Chrome local extension storage. It includes the source account identifier, reporting level, ordered metric identifiers and names, and any exposed configuration metadata. It excludes report values and authentication credentials. Presets can be renamed, duplicated, edited, reordered, deleted, imported and exported. Account changes and cancelled operations stop further native actions. Inspect the open Customize Columns dialog after a stopped operation.

### Export capture diagnostics

If capture fails while the selected metrics are visible, leave **Customize Columns** open on the source tab. In Column Preset Manager, open **Transfer from Account**, select that tab, and choose **Export capture diagnostics**. Share `adops-column-capture-diagnostics.json` to report the issue. The export contains a bounded dialog structure, known accessibility roles, selector match flags, and the verification failure code. It omits raw labels, metric names and IDs, field values, page URLs, cookies, and credentials.

## Verification

The budget API uses mocked responses in tests. Column fixtures exercise closed and open dialogs, delayed rendering, nested and virtualized lists, long mixed presets, ambiguous or incomplete selections, account changes, cancellation, timeouts, and transfer read-back. The exact native selectors and custom metric metadata remain dependent on the live account's Meta UI.

- [Budget screenshot](screenshots/active-budgets.png)
- [Column transfer screenshot](screenshots/column-presets.png)
