const KEY = 'accountColumnPresetsV1';
const LIMIT = 300;
const LEVELS = new Set(['campaigns', 'adsets', 'ads']);
const clean = (value, length) => typeof value === 'string' ? value.trim().slice(0, length) : '';

export function cleanPreset(input) {
  if (!input || !LEVELS.has(input.level) || !Array.isArray(input.metrics) || !input.metrics.length ||
      input.metrics.length > LIMIT) throw new Error('A preset needs a reporting level and an ordered list of 1–300 metrics.');
  const name = clean(input.name, 100);
  if (!name) throw new Error('Enter a preset name.');
  const metrics = input.metrics.map((metric) => {
    const name = clean(metric?.name, 240);
    if (!name) throw new Error('Every metric needs a display name.');
    return { name, id: clean(metric.id, 180), mandatory: metric.mandatory === true, custom: metric.custom === true,
      formula: typeof metric.formula === 'string' && metric.formula.length <= 4000 ? metric.formula.trim() : '',
      format: clean(metric.format, 100),
      configuration: clean(metric.configuration, 1000), dependencies: Array.isArray(metric.dependencies) ?
        metric.dependencies.slice(0, 100).map((item) => clean(item, 180)).filter(Boolean) : [] };
  });
  return { name, level: input.level, metrics, source: /^\d{1,30}$/.test(input.source || '') ? String(input.source) : '' };
}

export async function listPresets() {
  return (await chrome.storage.local.get({ [KEY]: [] }))[KEY];
}

export function changePresets(edit) {
  return navigator.locks.request(KEY, async () => {
    const library = await listPresets();
    const result = edit(library);
    await chrome.storage.local.set({ [KEY]: library });
    return result;
  });
}

export function savePreset(input, id = null) {
  const clean = cleanPreset(input);
  return changePresets((library) => {
    if (library.some((preset) => preset.id !== id && preset.name.toLowerCase() === clean.name.toLowerCase())) {
      throw new Error('That local preset name is already in use.');
    }
    const index = id ? library.findIndex((preset) => preset.id === id) : -1;
    if (id && index < 0) throw new Error('This preset was removed. Refresh the library.');
    const preset = { ...clean, id: id || crypto.randomUUID() };
    if (index >= 0) library[index] = preset;
    else library.push(preset);
    return preset;
  });
}

export function removePreset(id) {
  return changePresets((library) => {
    const index = library.findIndex((preset) => preset.id === id);
    if (index >= 0) library.splice(index, 1);
  });
}
