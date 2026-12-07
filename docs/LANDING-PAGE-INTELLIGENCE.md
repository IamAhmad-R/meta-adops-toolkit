# Landing Page Intelligence

Landing Pages analyzes the currently matching saved Ad Library observations. Session, advertiser Page ID, media format, reported status, search text, platform, date basis and range, and age filters apply before destination analysis. Destination search, destination availability and inferred type then narrow the chart and rankings. The four summary cards continue to describe the full matching population.

## Destination identity and classification

The report reuses the existing destination validator and normalizer. It accepts HTTP and HTTPS, rejects malformed or overlong URLs and embedded credentials, and removes query keys matching `utm_*`, `fbclid`, `gclid`, `msclkid`, `access_token`, `authorization`, `api_key` and `client_secret` case-insensitively. It keeps meaningful query keys and values, fragments, URL path case, and the resulting normalized URL. The normalized value can differ from the original capture. Hostname groups use the parsed hostname without dropping subdomains or merging different domains.

| Type | URL evidence |
| --- | --- |
| Product page | A case-sensitive `/products/<item>` or `/collections/<group>/products/<item>` route. |
| Collection or category | A case-sensitive `/collections/<group>`, `/category/<group>`, or `/categories/<group>` route. |
| Dedicated landing page | A case-sensitive `/lp/<page>`, `/landing/<page>`, or `/landing-pages/<page>` route. |
| Homepage | A website root with no remaining query or fragment. A root with meaningful parameters stays unclassified. |
| Article or advertorial | A case-sensitive `/articles/<item>`, `/blogs/<blog>/<item>`, or `/advertorial/<page>` route. |
| Marketplace | A supported listing route on Etsy, eBay or Amazon’s .com host, with or without the www prefix. |
| Other or unknown | A valid destination without one of these narrow path signals. |
| Missing destination | Missing or rejected destination values. |

These types are inferred from URL patterns. The extension does not visit or inspect destinations to classify them. Localized or platform-specific paths can remain unknown. A recognized path does not verify the advertised page content. The workspace uses the availability metrics for coverage instead of a type distribution chart because URL pattern coverage varies by site. The type grouping remains available for inspection.

## Metrics and rankings

- **Unique destination URLs** counts distinct valid normalized captured URLs. **Unique hostnames** counts distinct parsed hostnames. The summary labels homepage-only captures separately.
- **Ads with or without destinations** partition the report’s matching ads. Both shares divide by all matching ads.
- **Associated ads** counts every matching observation within a destination group. **Reported active** requires explicit active status. **Verified advertisers** counts distinct captured Page IDs. Ads from the same advertiser are still separate observations.
- **Active 30+** and **Active 90+** require reported-active status, a valid non-future launch date and an inclusive minimum elapsed UTC age. The oldest and newest dates exclude unavailable and future launch dates.
- **Share** divides the group count by all ads matching the shared research filters. The denominator stays fixed when a destination filter narrows the visible groups. Because the denominator is shared, sorting by share gives the same order as sorting by associated ads.
- The collapsible **Most promoted destinations** chart uses the five highest-count URL groups after local destination filters. Bars scale to the full matching dataset. The chart measures frequency among collected ads. Traffic, conversion volume and advertising effectiveness are unmeasured.
- Competitive group pagination supports 20 or 50 groups. Missing destination is shown separately without a rank and keeps its counts, filters, CSV entry and Show ads action. A hostname can show its exact URLs in batches of 12. The CSV exports all groups in the current sort and filter scope, with the shared formula-cell guard.
- A group’s detail panel reuses the seven UTC launch-age bands and shows unavailable dates separately. The status selector applies only to that breakdown. Percentages divide by all ads in the shown breakdown, including unavailable dates.
- **Show ads** opens Creative Gallery with the exact group’s saved Library IDs and preserves shared filters. Gallery supplies the thumbnail, advertiser, headline, full copy, format, status, age, Library ID, preview and original-ad actions. The selected group is shown on arrival, with **Clear associated ads** available. A session change, reload, or regular report navigation clears the temporary selection.

Open and copy actions use the full normalized URL. The external action opens only on click with `noopener noreferrer`. There are no new browser permissions. The ranking table and summary render metadata only. Media is deferred until the user opens Gallery.

## Regression cases

Exercise known tracking-parameter coalescing, different meaningful queries, path case, variants and fragments, embedded-credential rejection, subdomain and homepage distinction, unknown type and missing destination only. Verify both sort and rank continuity across pages and all grouping modes. Compare missing counts before and after excluding them from positions. Verify detail status scope, URL opening and clipboard payload, the CSV guard, exact Library IDs, and clearing selection after a session change. At narrow widths keep Open and Copy in Details so the ranking can retain its count and action columns. See [verification fixtures](verification.md).

## Implementation

- [Destination validation](../extension/src/analytics/normalize.js)
- [Grouping, sorting and classification](../extension/src/analytics/destinations.js)
- [Ranking and detail views](../extension/ui/landing-pages.js)
- [Shared report filters and exact drill-down](../extension/ui/analytics.js)
- [CSV protection](../extension/src/lib/csv.js)
