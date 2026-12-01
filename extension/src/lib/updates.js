// Version and release helpers for the settings-page updater. Kept pure so the
// Node checks can exercise them without Chrome.

export const UPDATE_REPO = 'IamAhmad-R/meta-adops-toolkit';
export const UPDATE_PRODUCT = 'Meta AdOps Toolkit';
export const UPDATE_API = `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`;
export const UPDATE_RELEASE_PREFIX = `https://github.com/${UPDATE_REPO}/releases/`;
export const MAX_ZIP_BYTES = 20 * 1024 * 1024;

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

export function validatePackageManifest(manifest, version, key) {
  if (manifest?.name !== UPDATE_PRODUCT || manifest?.manifest_version !== 3 || manifest.key !== key) {
    throw new Error('The manifest belongs to a different extension.');
  }
  if (manifest.version !== version) throw new Error('The manifest version does not match the expected version.');
}

export async function verifyReleaseBytes(buffer, asset) {
  if (buffer.byteLength !== asset.size || buffer.byteLength > MAX_ZIP_BYTES) {
    throw new Error('The update ZIP size does not match the release metadata.');
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  const hex = [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  if (`sha256:${hex}` !== asset.digest) throw new Error('The update ZIP checksum does not match GitHub.');
}

/**
 * Normalizes a GitHub /releases/latest response. The updater only accepts this
 * repository's HTTPS release and asset URLs; the release body is displayed as
 * text, never HTML.
 */
export function validateRelease(data) {
  if (!data || typeof data !== 'object') throw new Error('GitHub returned an invalid release.');
  const tag = String(data.tag_name || '').trim();
  if (!/^v\d+\.\d+\.\d+$/.test(tag) || data.draft === true || data.prerelease === true) {
    throw new Error('The latest release has no usable version tag.');
  }
  const version = tag.slice(1);
  const htmlUrl = String(data.html_url || '');
  if (htmlUrl !== `${UPDATE_RELEASE_PREFIX}tag/${tag}`) {
    throw new Error('The release page is not from the configured repository.');
  }
  const name = `meta-adops-toolkit-${version}.zip`;
  const candidates = Array.isArray(data.assets) ? data.assets.filter((asset) => asset?.name === name) : [];
  const asset = candidates.length === 1 ? candidates[0] : null;
  if (!asset) {
    throw new Error('The latest release has no ZIP asset. Open the release page to install it manually.');
  }
  if (asset.browser_download_url !== `${UPDATE_RELEASE_PREFIX}download/${tag}/${name}`) {
    throw new Error('The release ZIP is not hosted by the configured repository.');
  }
  if (!Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > MAX_ZIP_BYTES ||
      !/^sha256:[a-f\d]{64}$/.test(asset.digest || '')) {
    throw new Error('GitHub did not report a valid size and SHA-256 checksum for the update ZIP.');
  }
  return {
    tag,
    version,
    name: String(data.name || tag).slice(0, 200),
    htmlUrl,
    body: String(data.body || '').slice(0, 4000),
    publishedAt: String(data.published_at || ''),
    asset: {
      name,
      url: asset.browser_download_url,
      size: asset.size,
      digest: asset.digest,
    },
  };
}
