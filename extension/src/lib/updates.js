// Version and release helpers for the settings-page updater. Kept pure so the
// Node checks can exercise them without Chrome.

export const UPDATE_REPO = 'IamAhmad-R/meta-ads-manager-clone-helper';
export const UPDATE_API = `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`;
export const UPDATE_RELEASE_PREFIX = `https://github.com/${UPDATE_REPO}/releases/`;

export function versionParts(value) {
  return String(value || '')
    .replace(/^v/i, '')
    .split(/[.+-]/)
    .slice(0, 3)
    .map((part) => {
      const number = Number.parseInt(part, 10);
      return Number.isFinite(number) && number >= 0 ? number : 0;
    });
}

export function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let index = 0; index < 3; index += 1) {
    const difference = (a[index] || 0) - (b[index] || 0);
    if (difference !== 0) return difference > 0 ? 1 : -1;
  }
  return 0;
}

export function isNewer(candidate, current) {
  return compareVersions(candidate, current) > 0;
}

export function releaseAsset(release) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  return assets.find((asset) => (
    typeof asset?.name === 'string' &&
    /\.zip$/i.test(asset.name) &&
    typeof asset.browser_download_url === 'string' &&
    Number.isFinite(asset.size) &&
    asset.size > 0 &&
    asset.size <= 20 * 1024 * 1024
  )) || null;
}

/**
 * Normalizes a GitHub /releases/latest response. The updater only accepts this
 * repository's HTTPS release and asset URLs; the release body is displayed as
 * text, never HTML.
 */
export function validateRelease(data) {
  if (!data || typeof data !== 'object') throw new Error('GitHub returned an invalid release.');
  const tag = String(data.tag_name || '').trim();
  if (!/^v?\d+\.\d+\.\d+(?:[-+].*)?$/i.test(tag)) {
    throw new Error('The latest release has no usable version tag.');
  }
  const version = tag.replace(/^v/i, '');
  const htmlUrl = String(data.html_url || '');
  if (!htmlUrl.startsWith(UPDATE_RELEASE_PREFIX)) {
    throw new Error('The release page is not from the configured repository.');
  }
  const asset = releaseAsset(data);
  if (!asset) {
    throw new Error('The latest release has no ZIP asset. Open the release page to install it manually.');
  }
  if (!asset.browser_download_url.startsWith(`https://github.com/${UPDATE_REPO}/releases/download/`)) {
    throw new Error('The release ZIP is not hosted by the configured repository.');
  }
  return {
    tag,
    version,
    name: String(data.name || tag).slice(0, 200),
    htmlUrl,
    body: String(data.body || '').slice(0, 4000),
    publishedAt: String(data.published_at || ''),
    asset: {
      name: asset.name.slice(0, 200),
      url: asset.browser_download_url,
      size: asset.size,
    },
  };
}
