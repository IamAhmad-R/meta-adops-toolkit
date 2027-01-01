# Vendored AdLibrary downloader

The files in this folder are the built **AdLibrary Downloader 1.0.0** content,
background, offscreen and bridge code from the attached
`AdLibrary-Bulk-Downloader-Extension` project (MIT, authored by Ahmad).

Source project: `AdLibrary-Bulk-Downloader-Extension`  
Built folder: `dist/`  
Vendored with only these changes:

1. The offscreen document URL is `vendor/adlibrary/offscreen.html` so it can live
   inside this extension.
2. The download settings link opens this extension's
   `ui/options.html#adlibrary-downloads` instead of the standalone side panel.
3. The standalone side-panel action behavior is disabled; this extension keeps
   its existing popup/sidebar action.
4. The content script checks the `adLibraryDownloader` sync setting before
   mounting. It defaults to on; reload the Ads Library tab after changing it.
5. The inline download and settings controls use the toolkit’s graphite and teal
   palette and a reduced-motion-aware loading indicator.
6. Carousel cards have a Copy control. The `ad:copy` message stitches the cards
   without a download job, returns the WebP inline, and the content script writes
   it to the clipboard as PNG.
7. Cards have a selection checkbox, and a bar beside the settings control loads and
   selects every ad and counts ads and videos. `ad:bulk` lists the files for the
   toolkit's Save page, which writes them to one folder. `ad:stitch` prepares a
   carousel image for that page.

The downloader keeps its own `adlib.*` local-storage keys and does not share
state with the Ads Manager workflows. All Graph API code remains in this
extension's own modules.
