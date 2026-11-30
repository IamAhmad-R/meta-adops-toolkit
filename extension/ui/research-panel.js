import { LIBRARY_URL, MANAGER_URL } from '../src/core/context.js';

export async function owningTab() {
  if (new URLSearchParams(location.search).get('mode') === 'sidebar') {
    const answer = await chrome.runtime.sendMessage({ action: 'uiTab' }).catch(() => null);
    return answer?.result || null;
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

export function element(tag, text, attrs = {}) {
  const node = document.createElement(tag);
  if (text !== null && text !== undefined) node.textContent = text;
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

export function panel(title, description) {
  const main = document.querySelector('main');
  document.querySelector('.brand-name').textContent = title;
  document.querySelector('.brand-sub').textContent = description;
  document.querySelector('#sessionState').hidden = true;
  document.querySelector('.footer-sep').hidden = true;
  document.querySelector('#versionLabel').textContent = `v${chrome.runtime.getManifest().version}`;
  for (const id of ['openOptions', 'footerOptions']) document.getElementById(id).onclick = (event) => {
    event.preventDefault();
    chrome.runtime.openOptionsPage();
  };
  main.replaceChildren();
  return main;
}

export function showNavigation(message) {
  const main = panel('Meta advertising tools', 'Open a workspace');
  if (message) main.append(element('p', message, { class: 'notice' }));
  main.append(element('a', 'Open Ads Manager', { href: MANAGER_URL, target: '_blank', rel: 'noopener' }),
    element('a', 'Open Meta Ad Library', { href: LIBRARY_URL, target: '_blank', rel: 'noopener' }));
}
