# Meta AdOps Toolkit v2.8.1

## Ad Library Research

Research keeps eligible ads from the active Meta search when a displayed ad uses a different advertiser Page ID. The saved ad still retains its own captured Page ID. The reader also recognizes Library ID labels split across page elements, including on image and carousel cards.

On the affected public advertiser search, v2.8.0 saved one video out of 29 rendered ads. v2.8.1 saved and displayed all 29, including 16 images, 11 videos and two carousels. A separate public keyword search saved and displayed all 29 rendered ads. Both runs reported partial results when Meta stopped loading more cards.

## Creative Downloader

Download buttons scroll with their own ad cards and stay behind Meta’s sticky search and navigation. When Meta reuses a card, the button checks the current Library ID before starting a download. Live verification saved an image, a video and all five files from a carousel.

## Top Ads and age filters

Top Ads preserves vertical and horizontal scroll during background updates, thumbnail loading and sorting. Minimum and maximum age start blank and can be set independently. The quick minimum-age presets remain available, and All clears both bounds.

## Compatibility and verification

The ZIP retains the same Chrome extension identity, permissions and storage formats as v2.8.0. Update the existing unpacked installation through **Settings → Updates** to keep your saved research and preferences.

The extracted package passed all 35 Chromium regression checks, plus static, unit, brand and tracking tests, and focused Chart Intelligence and Landing Pages checks. Public Ad Library checks used signed-out Chrome. Signed-in pagination beyond the first batch remains unverified.
