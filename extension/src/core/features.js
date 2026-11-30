export const FEATURE_DEFAULTS = Object.freeze({
  creativeOperations: true,
  nativeDraftAutomation: true,
  adsLibraryBrandTab: true,
  adLibraryIntelligence: true,
});

export const FEATURES = Object.freeze([
  { key: 'creativeOperations', label: 'Creative Operations' },
  { key: 'nativeDraftAutomation', label: 'Native Draft Automation' },
  { key: 'adsLibraryBrandTab', label: 'Ad Library Brand Navigation' },
  { key: 'adLibraryIntelligence', label: 'Ad Library Intelligence' },
]);

export async function featureSettings() {
  return { ...FEATURE_DEFAULTS, ...await chrome.storage.sync.get(FEATURE_DEFAULTS) };
}
