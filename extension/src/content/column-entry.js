if (window.top === window) {
  import(chrome.runtime.getURL('src/content/column-toolbar.js')).then(({ startColumnToolbar }) => startColumnToolbar())
    .catch((error) => console.warn('Column Preset Manager could not initialize.', error.message));
}
