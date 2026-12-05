const DATABASE = 'adops-updater-v1';
const STORE = 'installation';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('The update recovery store is unavailable.'));
  });
}

async function transact(mode, operation) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode,
        mode === 'readwrite' ? { durability: 'strict' } : undefined);
      const request = operation(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const updateState = {
  async load() {
    return await transact('readonly', (store) => store.get('current')) || {};
  },
  save(value) {
    return transact('readwrite', (store) => store.put(value, 'current'));
  },
};

export function withUpdateLock(run, unavailable) {
  return navigator.locks.request('adops-extension-updater', { ifAvailable: true }, (lock) =>
    lock ? run() : unavailable());
}
