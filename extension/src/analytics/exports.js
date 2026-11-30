const csvCell = (value) => {
  const text = String(value ?? '');
  const safe = /^[\s\u200b\ufeff]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
};

export function researchCsv({ session, rows }) {
  const columns = ['Library ID', 'Page ID', 'Advertiser', 'Primary text', 'Headline', 'Description', 'CTA',
    'Media type', 'Reported active', 'Reported start', 'Reported end', 'Platforms', 'Destination',
    'Reported repetition', 'First observed (UTC)', 'Last observed in session (UTC)', 'Source search', 'Provenance',
    'Copy variants', 'Headline variants', 'Description variants', 'Preview references'];
  return [columns, ...rows.map(({ ad, observedAt, firstObserved }) => [ad.id, ad.pageId, ad.advertiser, ad.primaryText,
    ad.headline, ad.description, ad.cta, ad.mediaType, ad.active, ad.start, ad.end, ad.platforms.join(', '),
    ad.destination, ad.repetition, new Date(firstObserved || observedAt).toISOString(), new Date(observedAt).toISOString(),
    session.context.url, ad.provenance, JSON.stringify(ad.copies), JSON.stringify(ad.headlines),
    JSON.stringify(ad.descriptions), JSON.stringify(ad.assets)])].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function saveFile(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
