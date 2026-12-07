# Meta AdOps Toolkit v2.7.0

## Redesigned workspace

- The Purse-inspired design brings warm-white and charcoal surfaces, lavender and peach gradients, and purple and orange accents to the research dashboard, popup, and settings.
- Plus Jakarta Sans is bundled locally as WOFF2. The dashboard and popup preload the font.
- Research navigation and filters are easier to scan. The compact popup keeps detected tracking IDs, Copy ID, platform links and Deep Discovery within reach.

## Research analytics

- A radial indicator shows how many ads were collected against the requested limit, with partial and interrupted results identified.
- The creative format donut shows counts and percentages, including unknown formats.
- Launch activity groups reported launch dates into five-day intervals. Ad longevity uses seven elapsed-time bands and lists missing dates separately. These metrics describe the collected ads.
- Format, duration and advertiser controls open filtered rankings. The dedicated Creative Gallery, Top Ads and saved research remain available.

## Reliability and upgrades

- Metric discovery waits for the native picker to acknowledge scrolling and render its entries. Column capture waits for a populated viewport when Meta temporarily clears a virtual list.
- The extension retains the same Chrome identity, permissions and storage. Update the existing folder through Settings → Updates to keep research, presets and preferences.
- Duplicate Ads still requires confirmation and creates paused ads. Single-attempt Graph writes, unknown-outcome handling and read-only creative safeguards remain in place.

## Startup measurements

Matched Chromium fixture runs used 20 cold and 32 warm samples per build and surface.

| Startup | Baseline median | v2.7.0 median |
| --- | ---: | ---: |
| Cold desktop | 360 ms | 262 ms |
| Cold popup | 388 ms | 256 ms |
| Warm desktop | 182 ms | 186 ms |
| Warm popup | 191 ms | 204 ms |

The popup starts its tracking request while the display module loads and populates the full country menu on demand. The first visible shell still paints 56–60 ms later on warm opens in this fixture. Warm meaningful paint was also later by 33 ms on desktop and 16 ms in the popup. Timings depend on the browser, hardware and page.

Tracking results depend on evidence the browser can access. Consent, blockers and inaccessible frames can limit detection. Ad longevity measures time since the reported launch date.
