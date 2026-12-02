# Move an existing installation to Meta AdOps Toolkit

If v1.x shows **“The release page is not from the configured repository,”** install the current ZIP once using the steps below. GitHub redirects the old repository to the renamed project, and the v1.x updater rejects release URLs outside its original repository. You can move directly from v1.x to the latest release.

1. Open the [latest official release](https://github.com/IamAhmad-R/meta-adops-toolkit/releases/latest) and download the versioned `meta-adops-toolkit-X.Y.Z.zip` under **Assets**. Compare its SHA-256 with the release asset digest.
2. In `chrome://extensions`, find your existing unpacked extension. Note its **ID** and its current source directory. Make a backup copy of that directory for rollback. Keep the installed extension registered in Chrome.
3. Extract the ZIP into a temporary directory. Copy its contents over the **same folder path** that Chrome already loads, with `manifest.json` at that folder’s root. Replacing that directory’s contents in place preserves the unpacked identity. Loading the extracted files as a second extension from a different folder can assign a different ID.
4. In `chrome://extensions`, click **Reload** on the existing entry. Check that the extension now shows **Meta AdOps Toolkit**, the version you downloaded, and the same ID. Refresh open Ads Manager and Ad Library tabs.
5. Open saved research and presets to confirm they are present. Check **Settings → Appearance** for the existing theme choice.

The migration preserves enabled features, Chrome local and sync settings, IndexedDB research sessions, column presets, enhancement logs, and downloader configuration. Chrome reload clears session-scoped values, including the Ads Manager connection. Reload Ads Manager to reconnect. The extension removes only storage for the retired experimental draft features and makes no changes to unpublished drafts in Meta.

## Future updates

Use **Settings → Updates**. v2 accepts the exact release asset for the configured repository and version, verifies the GitHub-reported size and SHA-256, then checks the archive manifest name and package identity. GitHub release metadata is fetched over HTTPS. The project does not have a separate artifact signing key.

If you maintain a Git checkout, update `origin` to `https://github.com/IamAhmad-R/meta-adops-toolkit.git` and pull in that same checkout. Keeping the extension folder at its existing absolute path matters for unpacked identity. [Chrome extension identity](https://developer.chrome.com/docs/extensions/reference/manifest/key) · [GitHub repository renames](https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository)
