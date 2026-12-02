import { DEFAULT_CATEGORIES, DEFAULT_PRESETS } from './column-catalog.js';
import { LEVELS, columnBase, metricType, migrationMetric, normalized } from './column-engine.js';

export const LIBRARY_KEY = 'adopsColumnLibraryV2';
export const DISCOVERY_KEY = 'adopsColumnCatalogV1';
export const DESK_PREFS = 'adopsReportingDesk';
export const DESK_DEFAULTS = { launcher: true, dragTable: true };
const LEGACY_KEY = 'accountColumnPresetsV1';
const BACKUP_KEY = 'adopsColumnLegacyBackupV1';
const VERSION = 2;
const currentDefaults = (preset) => preset?.id !== 'default-15' || preset.origin !== 'default';
export const ICONS = ['chart', 'layout', 'target', 'trend', 'video', 'activity', 'clock', 'budget'];

const cleanText = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
const named = (value, limit, message) => {
  const output = cleanText(value, limit);
  if (!output) throw new Error(message);
  return output;
};

function cleanColumn(entry) {
  const item = typeof entry === 'string' ? { id: entry } : entry;
  const id = typeof item?.id === 'string' ? item.id.trim() : '';
  if (id && !columnBase(id)) throw new Error('A metric identifier is malformed.');
  const label = cleanText(item?.label, 240);
  if (!id && !label) throw new Error('Every column needs an identifier or a label.');
  return { id, ...(label ? { label } : {}), ...(item?.type === 'custom' ? { type: 'custom' } : {}),
    ...(item?.formula ? { formula: cleanText(item.formula, 2048) } : {}),
    ...(item?.configuration ? { configuration: cleanText(item.configuration, 8192) } : {}) };
}

export function cleanPreset(input, categories) {
  if (!validId(input?.id) || !categories.some(({ id }) => id === input.category)) throw new Error('Invalid preset or category identifier.');
  if (!Array.isArray(input.columns) || !input.columns.length) throw new Error('Add at least one column before saving.');
  if (input.levels && (!Array.isArray(input.levels) || input.levels.some((level) => !LEVELS.includes(level)))) {
    throw new Error('Invalid reporting level.');
  }
  const columns = input.columns.map(cleanColumn);
  const keys = columns.map(({ id, label }) => id || normalized(label));
  if (new Set(keys).size !== keys.length) throw new Error('Remove duplicate columns before saving.');
  return {
    id: input.id, name: named(input.name, 120, 'Enter a preset name.'), description: cleanText(input.description, 600),
    category: input.category, icon: ICONS.includes(input.icon) ? input.icon : 'chart', columns,
    enabled: input.enabled !== false, origin: DEFAULT_PRESETS.some(({ id }) => id === input.id) && input.origin === 'default' ? 'default' : 'custom',
    levels: [...new Set(input.levels || [])], createdAt: Number.isFinite(input.createdAt) ? input.createdAt : Date.now(),
    updatedAt: Number.isFinite(input.updatedAt) ? input.updatedAt : Date.now(),
  };
}

export function defaults() {
  const categories = structuredClone(DEFAULT_CATEGORIES);
  return { version: VERSION, revision: 0, categories, presets: DEFAULT_PRESETS.map((preset) => cleanPreset(preset, categories)), migration: [] };
}

export function migrateLegacy(source) {
  const library = defaults();
  if (source === undefined) return library;
  if (!Array.isArray(source)) {
    library.migration.push('The legacy preset store could not be read. A backup was retained.');
    return library;
  }
  if (!source.length) return library;
  library.categories.push({ id: 'migrated', name: 'My presets' });
  for (const [index, item] of source.entries()) {
    try {
      const id = validId(item.id) ? `legacy-${item.id.slice(0, 85)}` : `legacy-${index + 1}`;
      if (library.presets.some((preset) => preset.id === id)) throw new Error('Duplicate legacy preset ID.');
      const columns = item.metrics.map(migrationMetric);
      const preset = cleanPreset({ id, name: item.name, columns, category: 'migrated',
        levels: LEVELS.includes(item.level) ? [item.level] : [], enabled: true }, library.categories);
      library.presets.push(preset);
      const unresolved = preset.columns.filter((metric) => !metric.id).length;
      if (unresolved) library.migration.push(`${preset.name} has ${unresolved} columns to review.`);
    } catch (error) {
      library.migration.push(`${cleanText(item?.name, 120) || `Legacy preset ${index + 1}`} needs manual migration. ${error.message}`);
    }
  }
  return library;
}

export async function readLibrary({ persist = false } = {}) {
  const read = async () => {
    const store = await chrome.storage.local.get([LIBRARY_KEY, LEGACY_KEY, BACKUP_KEY]);
    if (store[LIBRARY_KEY]) {
      if (store[LIBRARY_KEY].version !== VERSION) throw new Error('Update the extension to open this preset library.');
      const library = store[LIBRARY_KEY];
      if (library.presets.every(currentDefaults)) return library;
      return { ...library, presets: library.presets.filter(currentDefaults) };
    }
    const library = migrateLegacy(store[LEGACY_KEY]);
    if (persist) {
      const data = { [LIBRARY_KEY]: library };
      if (store[LEGACY_KEY] !== undefined && store[BACKUP_KEY] === undefined) data[BACKUP_KEY] = store[LEGACY_KEY];
      await chrome.storage.local.set(data);
    }
    return library;
  };
  return persist ? navigator.locks.request(LIBRARY_KEY, read) : read();
}

export async function editLibrary(change, revision) {
  await readLibrary({ persist: true });
  return navigator.locks.request(LIBRARY_KEY, async () => {
    const library = await readLibrary();
    if (revision !== undefined && revision !== library.revision) throw new Error('Presets changed in another tab. Reopen the editor and try again.');
    change(library);
    library.revision++;
    await chrome.storage.local.set({ [LIBRARY_KEY]: library });
    return library;
  });
}

export function restoreDefaults(library) {
  const base = defaults();
  for (const category of base.categories) if (!library.categories.some(({ id }) => id === category.id)) library.categories.push(category);
  for (const preset of base.presets) if (!library.presets.some(({ id }) => id === preset.id)) library.presets.push(preset);
}

export function exportLibrary(library, ids) {
  return { format: 'adops-column-library', version: VERSION, categories: library.categories,
    presets: ids ? library.presets.filter(({ id }) => ids.has(id)) : library.presets };
}

export function importLibrary(input) {
  if (input?.format === 'amh-column-preset' && input.version === 1) {
    const migrated = migrateLegacy([{ ...input.preset, id: crypto.randomUUID() }]);
    return { categories: migrated.categories.filter(({ id }) => id === 'migrated'),
      presets: migrated.presets.filter(({ origin }) => origin === 'custom'), warnings: migrated.migration };
  }
  if (input?.format !== 'adops-column-library' || input.version !== VERSION ||
      !Array.isArray(input.categories) || !Array.isArray(input.presets)) throw new Error('Choose a supported versioned preset backup.');
  const categories = input.categories.map(({ id, name }) => {
    if (!validId(id)) throw new Error('Invalid category identifier.');
    return { id, name: named(name, 100, 'Category needs a name.') };
  });
  if (new Set(categories.map(({ id }) => id)).size !== categories.length) throw new Error('Duplicate category identifier.');
  const ids = new Set();
  const warnings = [];
  const presets = input.presets.filter(currentDefaults).map((entry) => {
    const preset = cleanPreset(entry, categories);
    if (ids.has(preset.id)) throw new Error('Duplicate preset identifier.');
    ids.add(preset.id);
    for (const metric of preset.columns) if (metricType(metric.id) === 'unsupported') warnings.push(`${preset.name}: ${metric.label || metric.id} needs review.`);
    return preset;
  });
  return { categories, presets, warnings };
}

export async function saveDiscovery(accountId, level, result) {
  return navigator.locks.request(DISCOVERY_KEY, async () => {
    const { [DISCOVERY_KEY]: records = {} } = await chrome.storage.local.get(DISCOVERY_KEY);
    const key = `${accountId}:${level}`;
    const current = records[key]?.metrics || [];
    const metrics = new Map((result.partial ? current : []).map((metric) => [`${metric.id}/${metric.label}`, { ...metric, previous: true }]));
    for (const metric of result.metrics) metrics.set(`${metric.id}/${metric.label}`, metric);
    records[key] = { at: Date.now(), partial: result.partial, metrics: [...metrics.values()] };
    await chrome.storage.local.set({ [DISCOVERY_KEY]: records });
    return records[key];
  });
}
