import { inspectPixels } from '../src/brand/pixels.js';
import { element, icon } from './research-panel.js';

const platformLabels = { meta: 'Meta Pixel', tiktok: 'TikTok Pixel', linkedin: 'LinkedIn Insight Tag',
  google: 'Google Ads tag', snapchat: 'Snapchat Pixel', ga4: 'Google Analytics 4', gtm: 'Google Tag Manager' };
const sources = { initialization: 'Inline initialization', configuration: 'Tag configuration', loader: 'Loader',
  request: 'Resource timing', reference: 'Tracking markup', deferred: 'Consent-gated markup', initializer: 'Initializer without a confirmed ID' };
const states = {
  loading: ['Detecting', '', ''], unavailable: ['Unable to inspect', 'warning', ''], absent: ['Not detected', 'neutral', ''],
  possible: ['Possible tag', 'warning', 'warning'], observed: ['Activity observed', 'check', 'success'],
  detected: ['Tag detected', 'check', 'success'],
};

function detection(record) {
  const evidence = record?.evidence || [];
  if (evidence.includes('request')) return 'observed';
  if (evidence.some((key) => key === 'initialization' || key === 'configuration')) return 'detected';
  return evidence.length ? 'possible' : 'absent';
}

function merge(first, second) {
  if (!first || first.unavailable) return second;
  if (!second || second.unavailable) return first;
  const platforms = Object.fromEntries(Object.entries(second.platforms).map(([key, record]) => [key,
    Object.fromEntries(Object.entries(record).map(([field, values]) => [field,
      [...new Set([...first.platforms[key][field], ...values])].slice(0, field === 'events' ? 12 : 16)]))]));
  return { platforms, inaccessibleFrames: first.inaccessibleFrames || second.inaccessibleFrames,
    incomplete: first.incomplete || second.incomplete };
}

export function mountTracking({ tab, documentId, restricted, indicators, details }) {
  const summary = details.querySelector('#trackingSummary');
  const evidence = details.querySelector('#trackingEvidence');
  const notice = details.querySelector('#trackingNotice');
  const rescan = details.querySelector('#trackingRescan');
  let generation = 0;
  let timer;
  let latest;
  let renderedEvidence;
  let busy = false;
  details.hidden = false;

  function render(result) {
    let detected = 0;
    for (const [platform, indicator] of indicators) {
      const state = !result ? 'loading' : result.unavailable ? 'unavailable' : detection(result.platforms[platform]);
      const [label, symbol, tone] = states[state];
      if (state === 'detected' || state === 'observed') detected += 1;
      indicator.dataset.detection = state;
      indicator.dataset.tone = tone;
      const text = element('span', state === 'detected' && !['linkedin', 'google'].includes(platform) ? 'Pixel detected' : label);
      if (state === 'loading') text.classList.add('adops-dots');
      indicator.replaceChildren(...(symbol ? [icon(symbol)] : []), text);
    }
    summary.textContent = !result ? 'Detecting…' : result.unavailable ? 'Unable to inspect' : `${detected} of ${indicators.size} ad platforms detected`;
    notice.textContent = !result ? '' : result.unavailable ? 'Chrome could not inspect this document. Reopen the popup on the website to try again.' :
      [result.inaccessibleFrames && 'Some frames were inaccessible.', result.incomplete && 'Inspection reached its scan limit.']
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
    for (const platform of [...indicators.keys(), 'ga4', 'gtm']) {
      const record = latest.platforms[platform];
      if (!indicators.has(platform) && !record.evidence.length) continue;
      const row = element('div', null, { class: 'tracking-evidence-row' });
      row.append(element('strong', platformLabels[platform]),
        element('p', record.evidence.length ? record.evidence.map((key) => sources[key]).join(', ') : 'No evidence found', { class: 'tracking-note' }));
      for (const id of record.ids) {
        const line = element('div', null, { class: 'tracking-id' });
        const copy = element('button', 'Copy ID', { type: 'button', class: 'link', 'aria-label': 'Copy ' + platformLabels[platform] + ' ID ' + id });
        copy.onclick = async () => {
          try { await navigator.clipboard.writeText(id); copy.textContent = 'Copied'; }
          catch { copy.textContent = 'Select ID to copy'; }
        };
        line.append(element('code', id), copy);
        row.append(line);
      }
      if (record.events.length) row.append(element('p', 'Observed events ' + record.events.join(', '), { class: 'tracking-note' }));
      evidence.append(row);
    }
    if (focus) {
      const control = [...evidence.querySelectorAll('button')].find((button) => button.getAttribute('aria-label') === focus);
      (control || details.querySelector('summary')).focus({ preventScroll: true });
    }
  }

  async function scan(resourcesOnly, followUp = false) {
    const run = ++generation;
    busy = true;
    rescan.setAttribute('aria-disabled', 'true');
    if (!resourcesOnly) render(null);
    try {
      const [entry] = await chrome.scripting.executeScript({ target: { tabId: tab.id,
        ...(documentId ? { documentIds: [documentId] } : {}) }, func: inspectPixels,
        args: [new URL(tab.url).origin, resourcesOnly] });
      if (run !== generation) return;
      latest = resourcesOnly ? merge(latest, entry?.result) : entry?.result;
      latest ||= { unavailable: true };
      render(latest);
      if (followUp && !latest.unavailable) timer = setTimeout(() => { void scan(true); }, 1800);
    } catch {
      if (run !== generation) return;
      if (!resourcesOnly || !latest) latest = { unavailable: true };
      render(latest);
    } finally {
      if (run === generation) {
        busy = false;
        rescan.removeAttribute('aria-disabled');
      }
    }
  }
  rescan.onclick = () => {
    if (busy) return;
    clearTimeout(timer);
    void scan(false);
  };
  details.ontoggle = () => { if (details.open) renderEvidence(); };
  if (restricted) {
    rescan.hidden = true;
    render({ unavailable: true });
  } else void scan(false, true);
  return () => {
    generation += 1;
    clearTimeout(timer);
    details.ontoggle = null;
    rescan.onclick = null;
    details.hidden = true;
    details.open = false;
    evidence.replaceChildren();
    latest = undefined;
  };
}
