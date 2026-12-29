import { managerAccount } from '../src/core/context.js';
import { actionRow, element as el } from './research-panel.js';

export function addAccountActions(tab, settings) {
  const tools = [
    ['budget', 'activeBudgetCalculator', 'Active Budget Calculator', 'Budget and spend for the account or your selected campaigns and ad sets'],
    ['presets', 'columnPresetManager', 'Column Preset Manager', 'Build and organize Ads Manager reporting presets'],
  ];
  const section = document.getElementById('accountWorkspace');
  const context = document.getElementById('accountContext');
  const actions = el('div', null, { class: 'actions' });
  const message = el('p', '', { class: 'status', role: 'status', hidden: '' });
  const controls = new Map();
  section.append(actions, message);
  for (const [view, key, label, detail] of tools) {
    const button = actionRow(view, label, detail);
    button.onclick = async () => {
      if (button.disabled) return;
      message.hidden = true;
      button.disabled = true;
      const latest = await chrome.tabs.get(tab.id).catch(() => null);
      const account = managerAccount(latest?.url);
      const url = new URL(chrome.runtime.getURL(view === 'presets' ? 'ui/options.html' : 'ui/account-tools.html'));
      if (view === 'presets') url.hash = 'column-presets';
      if (account) {
        url.searchParams.set('tab', String(tab.id));
        url.searchParams.set('act', account.accountId);
      }
      try { await chrome.tabs.create({ url: url.href }); }
      catch {
        message.textContent = 'The account utility could not open. Try again.';
        message.hidden = false;
      } finally { render(); }
    };
    controls.set(key, { button, detail });
    actions.append(button);
  }
  function render() {
    for (const [key, { button, detail }] of controls) {
      button.disabled = settings[key] === false;
      button.querySelector('.action-sub').textContent = button.disabled ? 'Off in Feature Management' : detail;
    }
  }
  function renderAccount(url) {
    const account = managerAccount(url);
    context.textContent = account ? `Account ${account.accountId}` : 'No account selected';
  }
  renderAccount(tab.url);
  render();
  const onStorage = (changes, area) => {
    if (area !== 'sync') return;
    for (const key of controls.keys()) {
      if (changes[key]) settings[key] = changes[key].newValue !== false;
    }
    render();
  };
  const onUpdated = (tabId, change) => {
    if (tabId === tab.id && change.url) renderAccount(change.url);
  };
  chrome.storage.onChanged.addListener(onStorage);
  chrome.tabs.onUpdated.addListener(onUpdated);
  window.addEventListener('pagehide', () => {
    chrome.storage.onChanged.removeListener(onStorage);
    chrome.tabs.onUpdated.removeListener(onUpdated);
  }, { once: true });
}
