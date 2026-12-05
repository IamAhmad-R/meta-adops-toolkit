import { pixelState, detectedPixel } from '../src/brand/platforms.js';
import { element, icon } from './research-panel.js';

const platformLabels = { meta: 'Meta Pixel', tiktok: 'TikTok Pixel', linkedin: 'LinkedIn Insight Tag',
  google: 'Google Ads tag', snapchat: 'Snapchat Pixel', x: 'X Pixel', ga4: 'Google Analytics 4', gtm: 'Google Tag Manager',
  googleTag: 'Google tag', merchantCenter: 'Google Merchant Center' };
const sources = { initialization: 'Inline initialization', configuration: 'Tag configuration', loader: 'Loader',
  request: 'Resource timing', reference: 'Tracking markup', deferred: 'Consent-gated markup', initializer: 'Initializer without a confirmed ID',
  shopify: 'Shopify Web Pixels configuration', runtime: 'Page initialization data' };
const states = {
  loading: ['Detecting', ''], unavailable: ['Unable to inspect', ''], absent: ['Not detected', ''],
  possible: ['Possible pixel', 'warning'], observed: ['Activity observed', 'check'], detected: ['Pixel detected', 'check'],
};

function copyId(platform, id, row = false) {
  const copy = element('button', row ? null : 'Copy ID', { type: 'button', class: row ? 'icon-btn brand-copy-id' : 'link',
    'aria-label': 'Copy ' + platformLabels[platform] + ' ID ' + id + (row ? ' from launcher' : ''), title: 'Copy ID' });
  if (row) copy.append(icon('copy'));
  copy.onclick = async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(id);
      copied = true;
    } catch { /* Report the clipboard error in the control. */ }
    const text = copied ? 'Copied' : 'Copy failed';
    copy.title = text;
    if (row) {
      copy.replaceChildren(icon(copied ? 'check' : 'warning'));
      copy.dataset.copyState = copied ? 'done' : 'failed';
      const status = document.getElementById('brandCopyStatus');
      if (status && copy.isConnected) status.textContent = copied ? 'Pixel ID copied' : 'Could not copy pixel ID';
    } else copy.textContent = text;
  };
  return copy;
}

export function mountTracking({ tab, documentId, restricted, rows, details }) {
  const $ = (id) => document.getElementById(id);
  const summary = details.querySelector('#trackingSummary');
  const scope = details.querySelector('#trackingScope');
  const evidence = details.querySelector('#trackingEvidence');
  const notice = details.querySelector('#trackingNotice');
  const rescan = details.querySelector('#trackingRescan');
  const quickRescan = $('brandQuickRescan');
  const status = $('brandPixelStatus');
  const detected = $('brandDetected');
  const possible = $('brandPossible');
  const undetected = $('brandUndetected');
  const groups = {
    detected: $('brandDetectedRows'), possible: $('brandPossibleRows'), absent: $('brandUndetectedRows'), all: $('brandAllRows'),
  };
  let generation = 0;
  let latest;
  let renderedEvidence;
  let busy = false;
  details.hidden = false;

  function render(result) {
    const active = document.activeElement;
    const counts = { detected: 0, possible: 0, absent: 0 };
    for (const [platform, { row, pixel, pixelId }] of rows) {
      const record = result?.platforms?.[platform];
      const state = !result ? 'loading' : result.unavailable ? 'unavailable' : pixelState(record);
      const [label, symbol] = states[state];
      const found = detectedPixel(state);
      const group = found ? 'detected' : state === 'possible' || state === 'absent' ? state : 'all';
      if (group !== 'all') counts[group] += 1;
      if (row.parentElement !== groups[group]) {
        if (group === 'absent' && row.contains(active)) undetected.open = true;
        groups[group].append(row);
      }
      pixel.hidden = state === 'loading';
      if (pixel.dataset.detection !== state) {
        pixel.dataset.detection = state;
        const glyph = symbol ? element('span', null, { class: 'brand-pixel-glyph', 'aria-hidden': 'true' }) : null;
        if (glyph) glyph.append(icon(symbol));
        pixel.replaceChildren(...(glyph ? [glyph] : []), element('span', label, { class: 'brand-sr-only' }));
      }
      pixel.title = state === 'detected' ? 'Pixel detected. No activity observed' : label;
      const ids = found ? record.ids : [];
      const key = ids.join(',') || (found ? 'no-id' : '');
      row.dataset.showPixelIdentity = String(found);
      pixelId.hidden = !found;
      if (pixelId.dataset.ids !== key) {
        pixelId.dataset.ids = key;
        if (!ids.length) pixelId.replaceChildren(...(found ? [element('span', 'ID unavailable', { class: 'brand-id-empty' })] : []));
        else pixelId.replaceChildren(element('code', ids[0], { title: ids[0] }), copyId(platform, ids[0], true));
        if (ids.length > 1) {
          const more = element('button', `+${ids.length - 1}`, { type: 'button', class: 'link',
            'aria-label': `Show all ${ids.length} ${platformLabels[platform]} IDs` });
          more.onclick = () => {
            details.open = true;
            renderEvidence();
            evidence.querySelector('[data-platform="' + platform + '"] button')?.focus();
          };
          pixelId.append(more);
        }
      }
    }
    detected.hidden = !counts.detected;
    possible.hidden = !counts.possible;
    undetected.hidden = !counts.absent;
    $('brandDetectedLabel').textContent = `Detected (${counts.detected})`;
    $('brandPossibleLabel').textContent = `Possible (${counts.possible})`;
    undetected.querySelector('summary').textContent = `Not detected (${counts.absent})`;
    status.textContent = !result ? 'Detecting pixels' : result.unavailable ? 'Unable to inspect pixels on this page' :
      counts.detected ? '' : 'No confirmed pixels in the inspected content';
    status.classList.toggle('adops-dots', !result);
    status.hidden = !status.textContent;
    quickRescan.hidden = !result || restricted || counts.detected > 0;
    if (active?.isConnected && active !== document.body && document.activeElement !== active) active.focus({ preventScroll: true });
    summary.textContent = !result ? 'Detecting…' : result.unavailable ? 'Unable to inspect' : `${counts.detected} of ${rows.size} ad platforms detected`;
    scope.hidden = !result || result.unavailable || ![result.inaccessibleFrames, result.incomplete, result.runtimeIncomplete].some(Boolean);
    notice.textContent = !result ? '' : result.unavailable ? 'Chrome could not inspect this document. Reopen the popup on the website to try again.' :
      [result.inaccessibleFrames && 'Some frames were inaccessible.', result.incomplete && 'Some content was beyond the scan limit.',
        result.runtimeIncomplete && 'Page initialization data was unavailable.']
        .filter(Boolean).join(' ');
    if (details.open) renderEvidence();
  }

  function renderEvidence() {
    const fingerprint = JSON.stringify(latest?.platforms || null);
    if (fingerprint === renderedEvidence) return;
    renderedEvidence = fingerprint;
    const focus = evidence.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : '';
    evidence.replaceChildren();
    if (!latest || latest.unavailable) {
      if (focus) details.querySelector('summary').focus({ preventScroll: true });
      return;
    }
    for (const platform of [...rows.keys(), 'ga4', 'gtm', 'googleTag', 'merchantCenter']) {
      const record = latest.platforms[platform];
      if (!record?.evidence.length) continue;
      const row = element('div', null, { class: 'tracking-evidence-row', 'data-platform': platform });
      row.append(element('strong', platformLabels[platform]),
        element('p', record.evidence.length ? record.evidence.map((key) => sources[key]).join(', ') : 'No evidence found', { class: 'tracking-note' }));
      for (const id of record.ids) {
        const line = element('div', null, { class: 'tracking-id' });
        line.append(element('code', id), copyId(platform, id));
        row.append(line);
      }
      if (record.events.length) row.append(element('p', 'Observed events ' + record.events.join(', '), { class: 'tracking-note' }));
      else if (pixelState(record) === 'detected' && rows.has(platform)) row.append(element('p', 'No activity observed', { class: 'tracking-note' }));
      evidence.append(row);
    }
    if (focus) {
      const control = [...evidence.querySelectorAll('button')].find((button) => button.getAttribute('aria-label') === focus);
      (control || details.querySelector('summary')).focus({ preventScroll: true });
    }
  }

  async function scan(force = false) {
    const run = ++generation;
    busy = true;
    const refreshing = Boolean(latest?.platforms);
    latest = undefined;
    rescan.setAttribute('aria-disabled', 'true');
    quickRescan.disabled = true;
    if (refreshing) summary.textContent = 'Detecting…';
    else render(null);
    try {
      const request = { action: 'findBrandPixelScan', tabId: tab.id, documentId, origin: new URL(tab.url).origin };
      const initial = await chrome.runtime.sendMessage({ ...request, force });
      if (run !== generation) return;
      latest = initial?.platforms ? initial : { unavailable: true };
      render(latest);
      if (!latest.unavailable) {
        const completed = await chrome.runtime.sendMessage({ ...request, settled: true });
        if (run === generation && completed?.platforms) {
          latest = completed;
          render(completed);
        }
      }
    } catch {
      if (run !== generation) return;
      latest ||= { unavailable: true };
      render(latest);
    } finally {
      if (run === generation) {
        busy = false;
        quickRescan.disabled = false;
        rescan.removeAttribute('aria-disabled');
      }
    }
  }
  quickRescan.onclick = rescan.onclick = () => {
    if (busy) return;
    void scan(true);
  };
  details.ontoggle = () => { if (details.open) renderEvidence(); };
  if (restricted) {
    rescan.hidden = true;
    render({ unavailable: true });
  } else void scan();
  return () => {
    generation += 1;
    details.ontoggle = null;
    quickRescan.onclick = null;
    rescan.onclick = null;
    quickRescan.hidden = true;
    details.hidden = true;
    details.open = false;
    evidence.replaceChildren();
    for (const { row, pixel, pixelId } of rows.values()) {
      groups.all.append(row);
      delete row.dataset.showPixelIdentity;
      pixel.hidden = pixelId.hidden = true;
    }
    detected.hidden = possible.hidden = undetected.hidden = true;
    undetected.open = false;
  };
}
