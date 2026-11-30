import { MAX_FILE_BYTES, calendarDate } from './normalize.js';

const LIBRARY_ID = /^Library ID\s*:\s*(\d{1,30})$/i;
const STATUS = /^(?:Active|Inactive|Not active)$/i;
const SPONSORED = /^Sponsored(?:\s*[·•].*)?$/i;
const FOOTER = /^(?:See (?:summary|ad) details|Learn more|Shop now|Order now|Sign up|Get offer|Contact us|More ads|Privacy|Terms)$/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function launchDate(value) {
  const short = value?.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (!short) return calendarDate(value);
  const month = MONTHS.indexOf(short[1].slice(0, 3).toLowerCase()) + 1;
  return calendarDate(`${short[3]}-${String(month).padStart(2, '0')}-${short[2].padStart(2, '0')}`);
}

function field(lines, pattern) {
  for (const line of lines) {
    const value = line.match(pattern);
    if (value) return value[1];
  }
  return null;
}

function card(id, status, lines) {
  const sponsoredAt = lines.findIndex((line) => SPONSORED.test(line));
  const metadata = sponsoredAt < 0 ? lines : lines.slice(0, sponsoredAt);
  const advertiser = sponsoredAt > 0 ? metadata.findLast(Boolean) : null;
  const repetition = field(metadata, /^(\d+) ads use this creative and text$/i);
  const copy = [];
  if (sponsoredAt >= 0) {
    for (const line of lines.slice(sponsoredAt + 1)) {
      if (FOOTER.test(line) || STATUS.test(line) || (!line && copy.length)) break;
      if (line) copy.push(line);
    }
  }
  return { id, active: status ? /^active$/i.test(status) : null,
    advertiser: advertiser && !/^(?:Image:|Platforms$|Library ID:|\d+ ads use )/i.test(advertiser) ? advertiser : null,
    pageId: field(metadata, /^Page ID\s*:\s*(\d{1,30})$/i),
    start: launchDate(field(metadata, /^Started running on\s+(.+)$/i)),
    repetition: repetition ? Number(repetition) : null,
    primaryText: copy.join('\n') || null };
}

export function parsePastedAds(text) {
  if (new TextEncoder().encode(text).byteLength > MAX_FILE_BYTES) throw new Error('Paste a smaller selection of ads.');
  const lines = text.split(/\r\n?|\n/).map((line) => line.trim().replace(/^[\u200b\u2060\ufeff]+$/, ''));
  const cards = [];
  let previousText = -1;
  for (const [index, line] of lines.entries()) {
    const match = line.match(LIBRARY_ID);
    if (match) {
      const status = STATUS.test(lines[previousText] || '') ? lines[previousText] : null;
      cards.push({ id: match[1], status, start: index + 1, boundary: status ? previousText : index });
    }
    if (line) previousText = index;
  }
  if (!cards.length) throw new Error('No Library IDs found. Copy the ad cards with their “Library ID” lines, then paste them here.');
  return { records: cards.map((entry, index) => card(entry.id, entry.status,
    lines.slice(entry.start, cards[index + 1]?.boundary))),
  context: null, reportedCount: null, provenance: 'pasted-text' };
}
