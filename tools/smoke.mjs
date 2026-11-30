// Loads the service worker module graph with a no-op chrome stub. Catches
// top-level crashes (bad imports, undefined constants) without a browser.

function stub() {
  const fn = () => ({ catch: () => undefined });
  return new Proxy(fn, {
    get: (_target, property) => {
      if (property === 'then') return undefined;
      return stub();
    },
    apply: () => ({ catch: () => undefined }),
  });
}

function storageArea() {
  return {
    get: async () => ({}),
    set: async () => undefined,
    remove: async () => undefined,
  };
}

const chromeStub = new Proxy(stub(), {
  get: (_target, property) => {
    if (property === 'storage') {
      return {
        local: storageArea(),
        sync: storageArea(),
        session: storageArea(),
        onChanged: { addListener: () => undefined },
      };
    }
    return stub();
  },
});

globalThis.chrome = chromeStub;

try {
  await import('../extension/src/background.js');
  console.log('ok   background module graph evaluated');
} catch (error) {
  console.error(`FAIL background module: ${error.message}`);
  process.exitCode = 1;
}
