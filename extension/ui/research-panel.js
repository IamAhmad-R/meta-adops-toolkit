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

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const graphic = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  graphic.setAttribute('class', 'icon');
  graphic.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `../icons/popup-symbols.svg#${name}`);
  graphic.append(use);
  return graphic;
}

export function actionRow(symbol, title, description) {
  const button = element('button', null, { class: 'action', type: 'button' });
  const copy = element('span', null, { class: 'action-copy' });
  copy.append(element('span', title, { class: 'action-title' }), element('span', description, { class: 'action-sub' }));
  const arrow = icon('arrow');
  arrow.classList.add('action-arrow');
  button.append(icon(symbol), copy, arrow);
  return button;
}

export function connectSegments(entries, initial = 0) {
  function select(index) {
    for (const [position, [button, content]] of entries.entries()) {
      button.setAttribute('aria-pressed', String(position === index));
      content.hidden = position !== index;
    }
  }
  for (const [index, [button]] of entries.entries()) button.onclick = () => select(index);
  select(initial);
}

export function panel() {
  const main = document.querySelector('main');
  main.replaceChildren();
  return main;
}

export function showNavigation() {
  const main = panel();
  const heading = element('h1', 'Choose a workspace');
  const actions = element('div', null, { class: 'actions' });
  for (const [url, label, description, symbol] of [
    [MANAGER_URL, 'Ads Manager', 'Creative operations and account utilities', 'presets'],
    [LIBRARY_URL, 'Ad Library', 'Ad intelligence and creative downloads', 'library'],
  ]) {
    const link = element('a', null, { class: 'action', href: url, target: '_blank', rel: 'noopener' });
    link.append(...actionRow(symbol, label, description).childNodes);
    actions.append(link);
  }
  main.append(heading, actions);
}
