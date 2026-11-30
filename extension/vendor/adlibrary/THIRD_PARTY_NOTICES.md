# Third-party notices

This extension is independent of the desktop AdLibrary Bulk Downloader, but its parsing, ordering,
date and naming approach was adapted from that MIT-licensed project:

- Repository: https://github.com/IamAhmad-R/AdLibrary-Bulk-Downloader
- License: MIT
- Copyright (c) 2026 Ahmad

The desktop project is itself built on Desktop App Starter
(https://github.com/hassancs91/desktop-app-starter, MIT). No desktop starter code is shipped here.

## Adapted work

The following ideas and functions were reimplemented for the browser, with Node-specific APIs
removed and the output model changed for Chrome downloads:

- `asset-utils.ts`: HD/SD pair extraction, efg asset metadata, image original/resized pairing,
  ad date parsing, DOM ordering and duplicate handling.
- `capture.ts` / `capture-responses.ts`: combining visible cards with structured GraphQL/SSR data,
  matching media to Library IDs, and pairing HD/SD URLs from response text.
- `stitch.ts`: preserving carousel order and aspect ratios, first-frame extraction and the 5 MB WebP
  limit (implemented with Canvas in an offscreen document instead of FFmpeg).
- `verify.ts`: the reported checks and the discipline of not claiming more than was verified.
- `run-store.ts`: safe brand folder names and days-based longevity filenames.
- `ad-library-url.ts` / `media-url.ts`: allowlisted Meta hosts and URL mode detection.

The desktop MP3 extraction and 50-frame contact sheet features are not part of this extension.

## Runtime libraries

- React and React DOM — MIT — https://github.com/facebook/react
- Chrome Extensions APIs — provided by Google Chrome

## Development tooling

- Vite, TypeScript, Vitest, ESLint, Playwright, jsdom, selfsigned — see `package.json` and each
  package's license. None of these are shipped in the extension bundle except compiled React.
