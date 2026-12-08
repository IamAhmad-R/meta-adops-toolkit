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
- **Most promoted destinations** defaults to Treemap and Top 50. Treemap and Ranking use the same count-sorted normalized URL groups after local filters, regardless of the table grouping or sort. Top 10, Top 25, Top 50, Top 100 and All reveal up to 1,000 independent URLs. Shown groups, associated ads and unavailable-destination counts explain coverage. Shares and ranking bars use all ads matching shared filters as their denominator. The chart measures frequency among collected ads.
- Tile area is proportional to associated ad count over the visible tiles, while the percentage label retains the full matching-ad denominator. The deterministic layout adds weighted rectangles in rows along the remaining rectangle’s short side while the worst aspect ratio improves. It recomputes on size changes and keeps the tile elements while resizing and zooming. Thin inset borders separate tiles.
- Display names come from decoded URL slugs and supplement search by hostname, path and full URL. Path case, meaningful queries and fragments remain in each normalized group key and external link. Tile activation opens exact associated Library IDs in Gallery. The separate HTTP/HTTPS link opens the destination explicitly. A floating tooltip appears on hover or focus. **Destination details** opens a searchable popover with full metrics, Open destination, Copy URL and Show ads. Use the toolbar on touch or press I on a focused tile. The searchable picker includes tiny destinations and URLs outside the selected Top N. Expanded mode moves the same visualization into a dialog. Escape restores it and keyboard controls include arrows, Home/End, pan and zoom.
- Competitive group pagination supports 20 or 50 groups. Missing destination is shown separately without a rank and keeps its counts, filters, CSV entry and Show ads action. A hostname can show its exact URLs in batches of 12. The CSV exports all groups in the current sort and filter scope, with the shared formula-cell guard.
- A group’s detail panel reuses the seven UTC launch-age bands and shows unavailable dates separately. The status selector applies only to that breakdown. Percentages divide by all ads in the shown breakdown, including unavailable dates.
- **Show ads** opens Creative Gallery with the exact group’s saved Library IDs and preserves shared filters. Gallery supplies the thumbnail, advertiser, headline, full copy, format, status, age, Library ID, preview and original-ad actions. The selected group is shown on arrival, with **Clear associated ads** available. A session change, reload, or regular report navigation clears the temporary selection.

Open and copy actions use the full normalized URL. The external action opens only on click with `noopener noreferrer`. There are no new browser permissions. The ranking table and summary render metadata only. Media is deferred until the user opens Gallery.

The inferred page type uses fixed hue families in both themes. Product uses green, Collection purple, Homepage lime, Landing page gold, Article blue, Marketplace copper and Other or unknown gray. Shade intensity reinforces ad count. The scale interpolates linearly between endpoints using the minimum and maximum counts of the complete filtered URL set. It stays stable across Top N changes. A uniform count uses the midpoint. The page-type legend counts visible URL groups only, and the separate shade key shows the shared count range. Labels use black or white based on the actual fill. The annotated sample contains synthetic 3-, 12- and 24-ad pairs with equal areas across the two categories. [Annotated reference](screenshots/destination-treemap-shade-reference.png)

## Regression cases

Exercise known tracking-parameter coalescing, different meaningful queries, path case, variants and fragments, embedded-credential rejection, subdomain and homepage distinction, unknown type and missing destination only. Verify both sort and rank continuity across pages and all grouping modes. Compare missing counts before and after excluding them from positions. Verify detail status scope, URL opening and clipboard payload, the CSV guard, exact Library IDs, and clearing selection after a session change. At narrow widths keep Open and Copy in Details so the ranking can retain its count and action columns. See [verification fixtures](verification.md).

## Implementation

- [Destination validation](../extension/src/analytics/normalize.js)
- [Grouping, sorting and classification](../extension/src/analytics/destinations.js)
- [Native squarified layout](../extension/src/analytics/treemap.js)
- [Shared count shade scale](../extension/src/analytics/destination-shades.js)
- [Treemap, ranking controls and expanded view](../extension/ui/destination-treemap.js)
- [Ranking and detail views](../extension/ui/landing-pages.js)
- [Shared report filters and exact drill-down](../extension/ui/analytics.js)
- [CSV protection](../extension/src/lib/csv.js)
