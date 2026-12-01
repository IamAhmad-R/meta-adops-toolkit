// A synchronous cache applies the previous theme before CSS. Chrome storage
// remains authoritative, including for the old Ad Library preference.
(() => {
  const key = 'adLibraryTheme';
  const root = document.documentElement;
  const normalize = (value) => ['light', 'dark'].includes(value) ? value : 'system';
  const selects = new Set();
  const storage = globalThis.chrome?.storage;
  let cached;
  try { cached = localStorage.getItem(key); } catch { /* A partitioned iframe can deny access. */ }
  if (!cached && storage) root.setAttribute('data-theme-pending', '');
  function apply(raw) {
    const theme = normalize(raw);
    root.dataset.theme = theme;
    root.removeAttribute('data-theme-pending');
    for (const select of selects) select.value = theme;
    try { localStorage.setItem(key, theme); } catch { /* Chrome storage still applies. */ }
  }
  if (cached || !storage) apply(cached);
  let revision = 0;
  storage?.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[key]) {
      revision++;
      apply(changes[key].newValue);
    }
  });
  const ready = storage?.local.get({ [key]: 'system' }).then((values) => {
    if (!revision) apply(values[key]);
  }, () => apply(cached)) ?? Promise.resolve();
  globalThis.AdOpsAppearance = {
    bind(select, onError = () => {}) {
      if (!select) return;
      selects.add(select);
      select.value = normalize(root.dataset.theme);
      select.addEventListener('change', async () => {
        const next = normalize(select.value);
        await ready;
        try {
          if (storage) await storage.local.set({ [key]: next });
          else apply(next);
        } catch (error) {
          select.value = normalize(root.dataset.theme);
          onError(error);
        }
      });
    },
  };
})();
