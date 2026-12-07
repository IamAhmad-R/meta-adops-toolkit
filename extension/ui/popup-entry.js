import { libraryContext, siteContext } from '../src/core/context.js';
import { featureSettings } from '../src/core/features.js';
import { connectSegments, showNavigation, owningTab } from './research-panel.js';
import { addAccountActions } from './account-launcher.js';

const params = new URLSearchParams(location.search);
const [tab, settings] = await Promise.all([
  params.has('navigation') ? null : owningTab(),
  featureSettings(),
]);
const context = siteContext(tab?.url);
const $ = (id) => document.getElementById(id);
const isSidebar = params.get('mode') === 'sidebar';
$('workspaceContext').textContent = { manager: 'Ads Manager', library: 'Ad Library', other: 'Workspace' }[context];
$('openOptions').onclick = () => chrome.runtime.openOptionsPage();
$('versionLabel').textContent = `v${chrome.runtime.getManifest().version}`;
if (isSidebar) {
  document.body.classList.add('sidebar');
  $('closeSidebar').hidden = false;
  $('closeSidebar').onclick = () => {
    if (tab?.id) chrome.tabs.sendMessage(tab.id, { action: 'closeSidebar' }).catch(() => {});
  };
}

if (context === 'manager') {
  addAccountActions(tab, settings);
  connectSegments([
    [$('creativeTab'), $('creativeWorkspace')],
    [$('accountTab'), $('accountWorkspace')],
  ], settings.creativeOperations ? 0 : 1);
  $('workspaceBar').hidden = false;
  await import('./popup.js');
} else if (context === 'library') {
  const { showResearchPanel } = await import('./library-panel.js');
  showResearchPanel(tab, libraryContext(tab.url), settings);
} else if (settings.findBrandAds && !isSidebar && /^https?:\/\//.test(tab?.url || '')) {
  const { attachFindBrand } = await import('./find-brand.js');
  attachFindBrand(tab, settings.findBrandPixels);
} else {
  showNavigation();
}
