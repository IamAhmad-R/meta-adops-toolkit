# Move an existing installation to Meta AdOps Toolkit

Versions 1.x require a one-time manual update. Their built-in updater checks the original repository URL and exact manifest name. The repository rename and the new product name intentionally fail those checks.

1. Open the [official v2.0.0 release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.0.0) and download `meta-adops-toolkit-2.0.0.zip`. Compare its SHA-256 with the release asset digest.
2. In `chrome://extensions`, find your existing unpacked extension. Note its **ID** and its current source directory. Make a backup copy of that directory for rollback. Keep the installed extension registered in Chrome.
3. Extract the ZIP into a temporary directory. Copy its contents over the **same folder path** that Chrome already loads, with `manifest.json` at that folder’s root. Replacing that directory’s contents in place preserves the unpacked identity. Loading the extracted files as a second extension from a different folder can assign a different ID.
4. In `chrome://extensions`, click **Reload** on the existing entry. Check that the extension now shows **Meta AdOps Toolkit** and the same ID. Refresh open Ads Manager and Ad Library tabs.
5. Open saved research and presets to confirm they are present. Check **Settings → Appearance** for the existing theme choice.

The migration preserves enabled features, Chrome local and sync settings, IndexedDB research sessions, column presets, enhancement logs, and downloader configuration. Chrome reload clears session-scoped values, including the Ads Manager connection. Reload Ads Manager to reconnect. The extension removes only storage for the retired experimental draft features and makes no changes to unpublished drafts in Meta.

## Future updates

Use **Settings → Updates**. v2 accepts the exact release asset for the configured repository and version, verifies the GitHub-reported size and SHA-256, then checks the archive manifest name and package identity. GitHub release metadata is fetched over HTTPS. The project does not have a separate artifact signing key.

If you maintain a Git checkout, update `origin` to `https://github.com/IamAhmad-R/meta-adops-toolkit.git` and pull in that same checkout. Keeping the extension folder at its existing absolute path matters for unpacked identity. [Chrome extension identity](https://developer.chrome.com/docs/extensions/reference/manifest/key) · [GitHub repository renames](https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository)
