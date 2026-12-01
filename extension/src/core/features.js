export const FEATURE_DEFAULTS = Object.freeze({
  creativeOperations: true,
  nativeDraftAutomation: true,
  activeBudgetCalculator: true,
  columnPresetManager: true,
  adsLibraryBrandTab: true,
  adLibraryIntelligence: true,
});

export const FEATURES = Object.freeze([
  { key: 'creativeOperations', label: 'Creative Operations' },
  { key: 'nativeDraftAutomation', label: 'Native Draft Automation' },
  { key: 'activeBudgetCalculator', label: 'Active Budget Calculator' },
  { key: 'columnPresetManager', label: 'Column Preset Manager' },
  { key: 'adsLibraryBrandTab', label: 'Ad Library Brand Navigation' },
  { key: 'adLibraryIntelligence', label: 'Ad Library Intelligence' },
]);

export async function featureSettings() {
  return { ...FEATURE_DEFAULTS, ...await chrome.storage.sync.get(FEATURE_DEFAULTS) };
}
