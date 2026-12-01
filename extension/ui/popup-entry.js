import { libraryContext, siteContext } from '../src/core/context.js';
import { featureSettings } from '../src/core/features.js';
import { showNavigation, owningTab } from './research-panel.js';
import { addAccountActions } from './account-launcher.js';

const params = new URLSearchParams(location.search);
const tab = params.has('navigation') ? null : await owningTab();
const context = siteContext(tab?.url);
const settings = await featureSettings();
if (params.get('mode') === 'sidebar') document.body.classList.add('sidebar');

if (context === 'manager' && (settings.creativeOperations || settings.nativeDraftAutomation)) {
  await import('./popup.js');
} else if (context === 'library') {
  const { showResearchPanel } = await import('./library-panel.js');
  showResearchPanel(tab, libraryContext(tab.url), settings);
} else {
  showNavigation(context === 'manager' && !settings.activeBudgetCalculator && !settings.columnPresetManager ?
    'Ads Manager tools are turned off in Settings.' : '');
}

if (context === 'manager') addAccountActions(tab, settings);
