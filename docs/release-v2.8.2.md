# Meta AdOps Toolkit v2.8.2

## Ad Library Research keeps its place when you switch tabs

You can use other tabs while the collector reads the ads Meta renders. If Meta stops loading the next batch while the source is hidden, the dashboard keeps the ads it has saved and lets you return to the source to resume within the six-minute limit. The extension leaves the selected tab in place.

A delayed heartbeat now triggers a check on the existing connection before a reconnect. Same-document recovery retains the current request and avoids duplicate ads. If Chrome discards or replaces the source page, the run ends and keeps the ads already saved.

## Open destinations directly from Landing Pages

Select the hostname and path in the full-URL ranking to open the captured destination in a new tab. Meaningful URL parameters and fragments are preserved. The Details and Copy full URL actions remain available. Hostname and inferred-type groups still represent multiple possible destinations.

## Verification

Chromium fixtures covered hidden-tab continuation, resuming the same collection after a rendering stall, dropped batch replies, and exact collection of 1,000 fixture ads. The public Ad Library tests preserved every rendered ad in their first batch. Authenticated pagination beyond that batch and the cause of the reported 417-ad interruption remain unverified. Fixture timings showed no consistent change in collection speed.

Existing unpacked installations can check for the release under **Settings → Updates**.
