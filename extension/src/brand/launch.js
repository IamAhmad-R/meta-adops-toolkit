import { inspectWebsite } from './website.js';
import { websiteIdentity } from './identity.js';

export async function readFindBrand(tab) {
  const [{ result, documentId }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: inspectWebsite });
  if (new URL(tab.url).origin !== result?.origin) throw new Error('The website changed. Reopen the toolbar popup.');
  const identity = websiteIdentity(result, tab.url);
  if (!identity.website) throw new Error('Find Brand Ads needs a website with a public domain.');
  return { identity, documentId };
}
