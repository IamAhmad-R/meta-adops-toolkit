# Meta AdOps Toolkit v2.8.0

## A clearer workspace for ad research

The black, lime and pastel design system uses warm-neutral light surfaces, graphite dark surfaces, and locally bundled Plus Jakarta Sans. Charts consistently use text, exact values and stable semantic colors. The compact popup, navigation and Settings layouts remain familiar.

## More precise research metrics

Collection coverage shows unique collected ads against the requested scan limit. It remains separate from Meta’s reported result estimate and metrics for the current matching records. Reports distinguish verified Page IDs, unresolved advertiser identities and unknown reported status. Launch ages use inclusive UTC boundaries and disclose unavailable dates. Chart selections open the exact recorded ads while preserving applicable filters.

## Chart Intelligence

- **Interactive launch timeline.** Switch between daily or Monday-aligned weekly periods, bars or a zero-based linear area, and total or format-stacked bars. Consecutive periods retain their zero counts. Select a period or format slice to inspect its ads.
- **Ad longevity.** Overview and Trends share seven exclusive age bands and six overlapping cumulative thresholds. Both show unavailable launch dates and use the same denominator and filter behavior.
- **Creative mix.** A format-by-age heatmap offers exact counts and within-format shares. The two 100% format bars compare ads aged 0–6 days and 7+ days. Both retain the fixed creative-format colors.
- **Launch calendar.** View reported UTC launches across 30, 90 or 180 days ending at the latest valid matching launch. Zero, positive and outside-window dates have distinct treatments. The layout adapts to the selected range.
- **Saved research.** Compare compatible samples using shared and newly observed IDs, IDs absent from the newer sample, and changes between two known reported statuses. Sample limits and partial collection are visible.

## Landing Page Intelligence

Rank captured destinations by normalized URL, hostname or inferred page type. Search, sort and filter paginated groups while keeping the underlying research population in view. Missing destinations appear as an unranked group with their existing counts and Show ads action. Collapse the Most promoted destinations chart when you need more space. Destination Details retain the full URL, safe Open and Copy actions, and the seven-band longevity breakdown.

## Configured budgets

The budget calculator shows separate daily and lifetime totals, each split into lavender ABO and mint CBO shares. Currency, partial-result disclosures, filters and campaign breakdown remain available. The amounts describe configured budgets.

## Verified rendering

In the approved layout comparison on a local fixture with 1,000 saved ads, median Landing Pages navigation through reports and font readiness moved from 254.1 ms to 202.6 ms. Trends moved from 232.8 ms to 215.6 ms in the same five-run-per-build fixture test. These numbers describe the controlled rendering comparison, which ran on a shared Cloud machine. The release-preparation pass reused that evidence and verified the final package separately.

## Compatibility and interpretation

The Chrome extension identity, permissions and storage formats remain compatible with v2.7.1. The update is intended for the existing unpacked installation. The release ZIP contains a root manifest. The updater continues to verify the asset size, checksum, manifest and installed files.

Page types are inferences from captured URL patterns. Chart values describe collected observations and reported launch dates. They do not measure market coverage, continuous delivery, traffic, conversions or ad performance. Verification used isolated fixtures for Meta workflows.
