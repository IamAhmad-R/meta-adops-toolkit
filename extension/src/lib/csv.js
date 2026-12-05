import { shortPostId } from './adIds.js';

export function csvCell(value, quote = false) {
  let text = String(value ?? '');
  // Only typed finite numbers may bypass text-cell protection.
  if (!(typeof value === 'number' && Number.isFinite(value)) &&
      (/^[\p{White_Space}\p{Cc}\p{Default_Ignorable_Code_Point}]*[=+\-@＝＋－＠−]/u.test(text) ||
       /^[\p{Zs}\p{Default_Ignorable_Code_Point}]*[\t\r\n]/u.test(text))) {
    text = "'" + text;
  }
  return quote || /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows, columns) {
  const header = columns.map((column) => csvCell(column.label)).join(',');
  const body = rows.map((row) => columns.map((column) => csvCell(column.get(row))).join(','));
  return [header, ...body].join('\r\n');
}

export const PREVIEW_COLUMNS = [
  { label: 'Ad ID', get: (row) => row.adId },
  { label: 'Ad name', get: (row) => row.name },
  { label: 'Ad set', get: (row) => row.adset?.name },
  { label: 'Campaign', get: (row) => row.campaign?.name },
  { label: 'Preview link', get: (row) => row.preview_shareable_link },
  { label: 'Post ID', get: (row) => shortPostId(row.creative?.effective_object_story_id ?? row.creative?.object_story_id) },
  { label: 'Instagram permalink', get: (row) => row.creative?.instagram_permalink_url },
];

export function downloadCsv(filename, csv) {
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
  // A modal <dialog> makes the rest of the document inert, so a textarea on
  // <body> cannot be selected while the results dialog is open.
  const host = document.querySelector('dialog[open]') || document.body;
  host.appendChild(area);
  area.focus();
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

export async function copyText(text) {
  // In the sidebar the helper runs in an iframe inside adsmanager.facebook.com.
  // That page's Permissions-Policy blocks the async Clipboard API for
  // cross-origin frames, so use the legacy command, which is not covered by it.
  if (window.top !== window) return legacyCopy(text);

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy(text);
  }
}
