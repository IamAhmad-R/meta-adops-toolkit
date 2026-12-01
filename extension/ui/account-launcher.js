import { managerAccount } from '../src/core/context.js';
import { element as el } from './research-panel.js';

export function addAccountActions(tab, settings) {
  const tools = [
    ['budget', 'activeBudgetCalculator', 'Calculate Active Budgets', 'Compare configured campaign and ad set budgets'],
    ['presets', 'columnPresetManager', 'Transfer Column Presets', 'Capture, compare, and reproduce reporting columns'],
  ];
  const section = el('section', null, { class: 'card', 'aria-label': 'Ads Manager account utilities' });
  const actions = el('div', null, { class: 'actions' });
  const controls = new Map();
  section.append(el('div', 'Account utilities', { class: 'card-title' }), actions);
  for (const [view, key, label, detail] of tools) {
    const button = el('button', null, { class: 'action', type: 'button' });
    button.append(el('span', label, { class: 'action-title' }), el('span', detail, { class: 'action-sub' }));
    button.onclick = async () => {
      const latest = await chrome.tabs.get(tab.id).catch(() => null);
      const account = managerAccount(latest?.url);
      const url = new URL(chrome.runtime.getURL('ui/account-tools.html'));
      url.searchParams.set('view', view);
      if (account) {
        url.searchParams.set('tab', String(tab.id));
        url.searchParams.set('act', account.accountId);
      }
      await chrome.tabs.create({ url: url.href });
    };
    controls.set(key, button);
    actions.append(button);
  }
  function render() {
    for (const [key, button] of controls) button.hidden = settings[key] === false;
    section.hidden = [...controls.values()].every((button) => button.hidden);
  }
  render();
  document.querySelector('main').append(section);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const key of controls.keys()) {
      if (changes[key]) settings[key] = changes[key].newValue !== false;
    }
    render();
  });
}
