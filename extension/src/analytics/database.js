import { libraryContext } from '../core/context.js';
import { ctaLabel, normalizeAd, validLimit } from './normalize.js';

const NAME = 'ad-library-research';
const VERSION = 2;
const STORES = ['sessions', 'ads', 'advertisers', 'memberships', 'observations'];
export const ACTIVE = new Set(['collecting', 'waiting']);
export const STATUSES = new Set([...ACTIVE, 'completed', 'stopped', 'exhausted', 'partial', 'access limited', 'interrupted', 'error']);
export const runLock = (id) => `research-import:${id}`;
let connection;

export function openDatabase() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(NAME, VERSION);
      request.onupgradeneeded = ({ oldVersion }) => {
        const db = request.result;
        if (oldVersion < 1) {
          db.createObjectStore('sessions', { keyPath: 'id' });
          db.createObjectStore('ads', { keyPath: 'id' }).createIndex('byAdvertiser', 'pageId');
          db.createObjectStore('advertisers', { keyPath: 'id' });
          const members = db.createObjectStore('memberships', { keyPath: ['sessionId', 'adId'] });
          members.createIndex('bySession', 'sessionId');
          members.createIndex('byAd', 'adId');
          db.createObjectStore('observations', { keyPath: ['sessionId', 'adId'] }).createIndex('bySession', 'sessionId');
        }
        if (oldVersion < 2) {
          request.transaction.objectStore('sessions').createIndex('byUpdated', 'updatedAt');
          request.transaction.objectStore('observations').createIndex('byAdvertiser', 'ad.pageId');
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = null; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Close other research dashboard tabs and retry the database upgrade.'));
    }).catch((error) => { connection = null; throw error; });
  }
  return connection;
}

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction(names, mode, work) {
  const db = await openDatabase();
  const tx = db.transaction(names, mode);
  const stores = Object.fromEntries(names.map((name) => [name, tx.objectStore(name)]));
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('The research transaction was interrupted.'));
  });
  try {
    const value = await work(stores);
    await done;
    return value;
  } catch (error) {
    try { tx.abort(); } catch { /* Already finished. */ }
    await done.catch(() => {});
    throw error;
  }
}

export async function createSession(session) {
  await transaction(['sessions'], 'readwrite', ({ sessions }) => result(sessions.add(session)));
}

async function writeRecords(stores, session, records, observedAt, historical) {
  const { ads, advertisers, memberships, observations } = stores;
  const added = [];
  const advertiserIds = new Set(session.advertiserIds || []);
  for (const ad of records) {
    if (session.count >= session.limit) break;
    const key = [session.id, ad.id];
    const existing = await result(memberships.get(key));
    if (existing) continue;
    const known = await result(ads.get(ad.id));
    const firstObserved = Math.min(known?.firstObserved ?? observedAt, observedAt);
    const lastObserved = Math.max(known?.lastObserved ?? observedAt, observedAt);
    if (ad.pageId) {
      const advertiser = await result(advertisers.get(ad.pageId));
      advertisers.put({ id: ad.pageId, name: ad.advertiser ?? advertiser?.name ?? null });
      advertiserIds.add(ad.pageId);
    }
    ads.put({ id: ad.id, pageId: ad.pageId ?? known?.pageId ?? null, firstObserved, lastObserved });
    const observation = { sessionId: session.id, adId: ad.id, ad, observedAt,
      firstObserved: historical?.firstObserved ?? firstObserved, lastObserved: historical?.lastObserved ?? lastObserved, position: session.count + 1 };
    memberships.add({ sessionId: session.id, adId: ad.id });
    observations.add(observation);
    session.count += 1;
    added.push(observation);
  }
  session.advertiserIds = [...advertiserIds];
  return added;
}

export function appendBatch(id, batch, now = Date.now()) {
  return transaction(STORES, 'readwrite', async (stores) => {
    const session = await result(stores.sessions.get(id));
    if (!session || !ACTIVE.has(session.status)) return null;
    const added = await writeRecords(stores, session, batch, now);
    session.updatedAt = now;
    stores.sessions.put(session);
    return { session, added };
  });
}

export function changeSession(id, changes, onlyActive = false) {
  return transaction(['sessions'], 'readwrite', async ({ sessions }) => {
    const session = await result(sessions.get(id));
    if (!session || (onlyActive && !ACTIVE.has(session.status))) return session;
    Object.assign(session, changes);
    sessions.put(session);
    return session;
  });
}

export async function listSessions() {
  const saved = await transaction(['sessions'], 'readonly', ({ sessions }) => result(sessions.index('byUpdated').getAll()));
  for (const session of saved) {
    if (!ACTIVE.has(session.status)) continue;
    await navigator.locks.request(runLock(session.id), { ifAvailable: true }, async (lock) => {
      if (lock) Object.assign(session, await changeSession(session.id, {
        status: 'interrupted', reason: 'The dashboard closed during this import.',
      }, true));
    });
  }
  return saved.reverse();
}

export function readSession(id) {
  return transaction(['sessions', 'observations'], 'readonly', async ({ sessions, observations }) => {
    const session = await result(sessions.get(id));
    if (!session) return null;
    const rows = await result(observations.index('bySession').getAll(id));
    for (const row of rows) row.ad.cta = ctaLabel(row.ad.cta);
    return { session, rows: rows.sort((a, b) => a.position - b.position) };
  });
}

// Discovery needs only a bounded read of records already saved by the collector.
export function discoveryAds() {
  return transaction(['observations'], 'readonly', ({ observations }) => new Promise((resolve, reject) => {
    const records = [];
    const request = observations.openCursor(null, 'prev');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || records.length === 1200) return resolve(records);
      const { id, pageId, advertiser, destination } = cursor.value.ad;
      records.push({ id, pageId, advertiser, destination });
      cursor.continue();
    };
  }));
}

export function deleteSession(id) {
  return transaction(STORES, 'readwrite', async (stores) => {
    const session = await result(stores.sessions.get(id));
    if (ACTIVE.has(session?.status)) throw new Error('Stop the import before deleting this research.');
    const keys = await result(stores.memberships.index('bySession').getAllKeys(id));
    const affectedPages = new Set();
    for (const key of keys) {
      const adId = key[1];
      const ad = await result(stores.ads.get(adId));
      const observation = await result(stores.observations.get(key));
      if (ad?.pageId) affectedPages.add(ad.pageId);
      if (observation?.ad.pageId) affectedPages.add(observation.ad.pageId);
      stores.observations.delete(key);
      stores.memberships.delete(key);
      const remaining = await result(stores.memberships.index('byAd').getAllKeys(adId));
      if (!remaining.length) {
        stores.ads.delete(adId);
        continue;
      }
      const history = await Promise.all(remaining.map((key) => result(stores.observations.get(key))));
      history.sort((a, b) => b.observedAt - a.observedAt);
      stores.ads.put({ id: adId, pageId: history.find((item) => item.ad.pageId)?.ad.pageId || null,
        firstObserved: history.at(-1).observedAt, lastObserved: history[0].observedAt });
    }
    for (const pageId of affectedPages) {
      if (!await result(stores.ads.index('byAdvertiser').count(pageId))) {
        // A historical page ID can differ from an ad's latest known page ID.
        const history = await result(stores.observations.index('byAdvertiser').count(pageId));
        if (!history) stores.advertisers.delete(pageId);
      }
    }
    stores.sessions.delete(id);
  });
}

export function clearResearch() {
  return transaction(STORES, 'readwrite', async (stores) => {
    const sessions = await result(stores.sessions.getAll());
    if (sessions.some((session) => ACTIVE.has(session.status))) throw new Error('Stop active imports before clearing research.');
    for (const store of Object.values(stores)) store.clear();
  });
}

export function backupResearch() {
  return transaction(['sessions', 'observations'], 'readonly', async (stores) => ({
    format: 'amh-research', version: 1, sessions: await result(stores.sessions.getAll()),
    observations: await result(stores.observations.getAll()),
  }));
}

const uid = (value) => typeof value === 'string' && /^[a-f\d-]{36}$/i.test(value);
const timestamp = (value) => Number.isSafeInteger(value) && value > 0 && value <= 8640000000000000;
const label = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export async function restoreResearch(backup) {
  if (backup?.format !== 'amh-research' || backup.version !== 1 ||
      !Array.isArray(backup.sessions) || !Array.isArray(backup.observations)) throw new Error('Invalid research backup.');
  const groups = new Map();
  for (const raw of backup.sessions) {
    const context = libraryContext(raw?.context?.url);
    if (!context || !uid(raw.id) || groups.has(raw.id) || !validLimit(raw.limit) ||
        !timestamp(raw.createdAt) || !timestamp(raw.updatedAt) || !STATUSES.has(raw.status)) {
      throw new Error('Invalid session in research backup.');
    }
    groups.set(raw.id, { session: { id: raw.id, context, name: label(raw.name, 120),
      limit: raw.limit, count: 0, createdAt: raw.createdAt, updatedAt: raw.updatedAt,
      status: ACTIVE.has(raw.status) ? 'interrupted' : raw.status, reason: label(raw.reason, 300),
      reportedCount: Number.isSafeInteger(raw.reportedCount) && raw.reportedCount >= 0 ? raw.reportedCount : null,
      reportedCountApproximate: raw.reportedCountApproximate === true },
    rows: [], ids: new Set() });
  }
  for (const row of backup.observations) {
    const group = groups.get(row?.sessionId);
    const source = row?.ad?.provenance;
    const provenance = ['api-shaped-file', 'pasted-text', 'rendered-card'].includes(source) ? source : 'user-file';
    const ad = normalizeAd(row?.ad, provenance);
    if (!group || !ad || ad.id !== row.adId || group.ids.has(ad.id) ||
        !timestamp(row.observedAt) || !Number.isSafeInteger(row.position) ||
        row.position < 1 || row.position > group.session.limit || group.rows.length >= group.session.limit) {
      throw new Error('Invalid observation in research backup.');
    }
    group.ids.add(ad.id);
    const firstObserved = timestamp(row.firstObserved) && row.firstObserved <= row.observedAt ? row.firstObserved : row.observedAt;
    const lastObserved = timestamp(row.lastObserved) && row.lastObserved >= row.observedAt ? row.lastObserved : row.observedAt;
    group.rows.push({ ad, observedAt: row.observedAt, position: row.position, firstObserved, lastObserved });
  }
  return transaction(STORES, 'readwrite', async (stores) => {
    let restored = 0;
    for (const { session, rows } of groups.values()) {
      if (await result(stores.sessions.get(session.id))) continue;
      for (const row of rows.sort((a, b) => a.position - b.position)) {
        await writeRecords(stores, session, [row.ad], row.observedAt, row);
      }
      if (session.status === 'completed' && session.count !== session.limit) session.status = 'interrupted';
      stores.sessions.add(session);
      restored += 1;
    }
    return restored;
  });
}

export async function researchUsage() {
  const data = await backupResearch();
  return { sessions: data.sessions.length, observations: data.observations.length,
    backupBytes: new TextEncoder().encode(JSON.stringify(data)).byteLength };
}
