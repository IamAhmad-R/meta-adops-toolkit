import { ENHANCEMENT_HISTORY_PREFIX, ENHANCEMENT_RECEIPT_PREFIX } from '../src/features/enhancements.js';
import { FEATURES, featureSettings } from '../src/core/features.js';
import { getSyncSettings, SYNC_DEFAULTS } from '../src/config.js';
import { ENHANCEMENTS, ENHANCEMENT_COUNT } from '../src/enhancements.js';
import { shortPostId } from '../src/lib/adIds.js';
import { initUpdatePanel } from './update.js';

const LOG_KEY = 'enhancementLog';

const DESTINATION_KEYS = [
  'pdOptimizeWebsiteDestination',
  'pdProductBrowsing',
];
const KEYS = [
  'sidebarMode',
  ...DESTINATION_KEYS,
  'preserveSocialProof',
  'autoRefresh',
  'adsLibraryBrandTab',
  'adLibraryDownloader',
];
const FEATURE_DESCRIPTIONS = {
  creativeOperations: 'Manage supported ad creative operations and enhancement settings.',
  activeBudgetCalculator: 'Calculate the total budget of active ABO and CBO campaigns.',
  columnPresetManager: 'Save, manage and apply reporting column presets across ad accounts.',
  adLibraryIntelligence: 'Collect and analyze competitor ads, launch activity and ad longevity.',
  findBrandAds: "Discover a website's advertisers across supported advertising libraries.",
};

const status = document.getElementById('status');
const navLinks = [...document.querySelectorAll('.settings-nav a')];
const panels = [...document.querySelectorAll('[data-section]')];
const mappingLink = document.querySelector('.settings-nav [href="#brand-mappings"]');
function showSection() {
  const section = navLinks.some((link) => !link.hidden && link.hash === location.hash) ? location.hash.slice(1) : 'general';
  if (section === 'column-presets') import('./column-settings.js').catch((error) => setStatus(error.message));
  if (section === 'brand-mappings') import('./brand-settings.js').catch((error) => setStatus(error.message));
  for (const link of navLinks) {
    if (link.hash === '#' + section) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const panel of panels) panel.hidden = panel.dataset.section !== section;
}
window.addEventListener('hashchange', showSection);
const initialFeatures = await featureSettings();
mappingLink.hidden = !initialFeatures.findBrandAds;
showSection();
globalThis.AdOpsAppearance.bind(document.getElementById('appTheme'), (error) => setStatus(error.message));
document.getElementById('aboutVersion').textContent = `v${chrome.runtime.getManifest().version}`;

function setStatus(text) {
  status.textContent = text;
  if (!text) return;
  setTimeout(() => {
    if (status.textContent === text) status.textContent = '';
  }, 1800);
}

async function restore() {
  const stored = await getSyncSettings();
  for (const key of KEYS) {
    document.getElementById(key).checked = Boolean(stored[key]);
  }
  document.getElementById('concurrency').value = String(stored.concurrency);
}

document.getElementById('enhancementCount').textContent = String(ENHANCEMENT_COUNT);
const list = document.getElementById('enhancementList');
for (const { key, when } of ENHANCEMENTS) {
  if (when === 'never') continue;
  const li = document.createElement('li');
  li.textContent = when === 'always' ? key : `${key} (catalog only)`;
  list.appendChild(li);
}

for (const key of KEYS) {
  document.getElementById(key).addEventListener('change', async (event) => {
    await chrome.storage.sync.set({ [key]: event.target.checked });
    setStatus('Saved.');
  });
}

document.getElementById('concurrency').addEventListener('change', async (event) => {
  await chrome.storage.sync.set({ concurrency: Number(event.target.value) });
  setStatus('Saved.');
});

const ADLIB_SETTINGS_KEY = 'adlib.settings.v1';
const ADLIB_DEFAULTS = { videoQuality: 'hd', imageQuality: 'hd', carouselOutput: 'stitched' };
const ADLIB_QUALITIES = new Set(['hd', 'sd']);
const ADLIB_CAROUSELS = new Set(['individual', 'stitched', 'both']);

async function restoreAdlib() {
  const bag = await chrome.storage.local.get(ADLIB_SETTINGS_KEY);
  const stored = bag[ADLIB_SETTINGS_KEY]?.defaults ?? {};
  const defaults = { ...ADLIB_DEFAULTS, ...stored };
  document.getElementById('adlibVideoQuality').value =
    ADLIB_QUALITIES.has(defaults.videoQuality) ? defaults.videoQuality : ADLIB_DEFAULTS.videoQuality;
  document.getElementById('adlibImageQuality').value =
    ADLIB_QUALITIES.has(defaults.imageQuality) ? defaults.imageQuality : ADLIB_DEFAULTS.imageQuality;
  document.getElementById('adlibCarouselOutput').value =
    ADLIB_CAROUSELS.has(defaults.carouselOutput) ? defaults.carouselOutput : ADLIB_DEFAULTS.carouselOutput;
}

async function saveAdlib() {
  const settings = {
    defaults: {
      videoQuality: document.getElementById('adlibVideoQuality').value,
      imageQuality: document.getElementById('adlibImageQuality').value,
      carouselOutput: document.getElementById('adlibCarouselOutput').value,
    },
  };
  await chrome.storage.local.set({ [ADLIB_SETTINGS_KEY]: settings });
  try {
    await chrome.runtime.sendMessage({ type: 'settings:update', settings });
  } catch {
    // The downloader worker may be asleep; the local settings still apply on reload.
  }
  setStatus('Saved.');
}

for (const id of ['adlibVideoQuality', 'adlibImageQuality', 'adlibCarouselOutput']) {
  document.getElementById(id).addEventListener('change', saveAdlib);
}

document.getElementById('clearToken').addEventListener('click', async () => {
  await chrome.storage.session.remove('fbAccessToken');
  await chrome.storage.local.remove('graphApiVersion');
  setStatus('Session cleared. Reload Ads Manager to connect again.');
});

async function renderLog() {
  const box = document.getElementById('enhancementLog');
  const bag = await chrome.storage.local.get(null);
  const saved = Object.entries(bag).filter(([key]) =>
    key.startsWith(ENHANCEMENT_RECEIPT_PREFIX) || key.startsWith(ENHANCEMENT_HISTORY_PREFIX)).map(([, row]) => row);
  const rows = [...saved, ...(Array.isArray(bag[LOG_KEY]) ? bag[LOG_KEY] : [])]
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  box.replaceChildren();

  if (!rows.length) {
    const empty = document.createElement('p');
    empty.className = 'sub';
    empty.textContent = 'No enhancement runs recorded yet.';
    box.appendChild(empty);
    return;
  }

  for (const row of rows.slice(0, 100)) {
    const card = document.createElement('div');
    card.className = 'log-row';

    const info = document.createElement('div');
    const when = new Date(row.at).toLocaleString();
    const line1 = document.createElement('div');
    line1.textContent = `${when} · ad ${row.adId}`;
    const line2 = document.createElement('div');
    line2.className = 'meta';

    const post = shortPostId(row.sourcePostId);
    if (post) {
      line2.append('old post ');
      const code = document.createElement('code');
      code.textContent = post;
      line2.append(code, ' → ');
    } else {
      line2.append('no post recorded → ');
    }
    line2.append(`original creative ${row.sourceCreativeId || '?'} → new creative ${row.newCreativeId || '?'} · ${row.outcome || 'unknown'}`);

    info.append(line1, line2);
    card.appendChild(info);

    if (post) {
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'secondary';
      copy.textContent = 'Copy post ID';
      copy.addEventListener('click', async () => {
        await navigator.clipboard.writeText(post).catch(() => {});
        copy.textContent = 'Copied';
        setTimeout(() => {
          copy.textContent = 'Copy post ID';
        }, 1200);
      });
      card.appendChild(copy);
    }

    box.appendChild(card);
  }
}

renderLog();

restore();
restoreAdlib();
initUpdatePanel();

function restoreFeatures() {
  const pixels = document.getElementById('findBrandPixels');
  pixels.checked = initialFeatures.findBrandPixels;
  pixels.disabled = !initialFeatures.findBrandAds;
  bindFeature(pixels);
  const rows = document.createDocumentFragment();
  for (const { key, label } of FEATURES) {
    if (key === 'adsLibraryBrandTab') continue;
    const row = document.createElement('label');
    row.className = 'switch-row';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = key;
    input.checked = initialFeatures[key];
    const copy = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = label;
    const description = document.createElement('small');
    description.textContent = FEATURE_DESCRIPTIONS[key];
    copy.append(title, description);
    row.append(input, copy);
    rows.append(row);
    bindFeature(input);
  }
  document.getElementById('findBrandPixelSetting').before(rows);
}
function bindFeature(input) {
  input.addEventListener('change', async () => {
    const enabled = input.checked;
    input.disabled = true;
    try {
      const response = await chrome.runtime.sendMessage({ action: 'setFeature', key: input.id, enabled });
      if (!response?.ok) throw new Error(response?.error || 'Settings could not be saved.');
      setStatus('Saved.');
    } catch (error) {
      input.checked = !enabled;
      setStatus(error.message);
    } finally {
      input.disabled = input.id === 'findBrandPixels' && mappingLink.hidden;
    }
  });
}
restoreFeatures();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  for (const key of DESTINATION_KEYS) {
    if (changes[key]) {
      const { newValue = SYNC_DEFAULTS[key] } = changes[key];
      document.getElementById(key).checked = Boolean(newValue);
    }
  }
  for (const { key } of FEATURES) {
    if (key !== 'adsLibraryBrandTab' && changes[key]) {
      document.getElementById(key).checked = changes[key].newValue !== false;
    }
  }
  if (changes.findBrandAds) {
    mappingLink.hidden = changes.findBrandAds.newValue === false;
    document.getElementById('findBrandPixels').disabled = mappingLink.hidden;
    if (location.hash === mappingLink.hash) showSection();
  }
  if (changes.findBrandPixels) document.getElementById('findBrandPixels').checked = changes.findBrandPixels.newValue !== false;
});
