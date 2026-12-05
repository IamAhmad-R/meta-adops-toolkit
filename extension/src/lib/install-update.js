import { mapLimit } from './pool.js';
import { validatePackageManifest } from './updates.js';

export const UPDATE_WRITE_CONCURRENCY = 4;
const MAX_BACKUP_BYTES = 32 * 1024 * 1024;
const MANIFEST = 'manifest.json';

const pathKey = (path) => path.normalize('NFC').toLowerCase();

function identical(a, b) {
  if (!a || !b) return a === b;
  if (a.byteLength !== b.byteLength) return false;
  for (let index = 0; index < a.byteLength; index++) {
    if (a[index] !== b[index]) return false;
  }
  return true;
}

async function digest(bytes) {
  if (!bytes) return null;
  const sha = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(sha, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function maybeMissing(operation) {
  try {
    return await operation();
  } catch (error) {
    if (error.name === 'NotFoundError') return null;
    throw error;
  }
}

function directoryAccess(root) {
  const existing = new Map();
  const created = new Map();
  const missing = new Set();
  const split = (path) => {
    const slash = path.lastIndexOf('/');
    return [slash === -1 ? '' : path.slice(0, slash), path.slice(slash + 1)];
  };

  function directory(path, create) {
    if (!path) return Promise.resolve(root);
    const cache = create ? created : existing;
    if (!cache.has(path)) {
      const [parent, name] = split(path);
      cache.set(path, create
        ? (async () => await directory(path, false) ||
            (await directory(parent, true)).getDirectoryHandle(name, { create: true }))()
        : (async () => {
            const handle = await directory(parent, false);
            const subdirectory = handle && await maybeMissing(() => handle.getDirectoryHandle(name));
            if (!subdirectory) missing.add(path);
            return subdirectory;
          })());
    }
    return cache.get(path);
  }

  async function file(path, create = false) {
    const [parent, name] = split(path);
    const handle = await directory(parent, create);
    if (!handle) return null;
    return create
      ? handle.getFileHandle(name, { create: true })
      : maybeMissing(() => handle.getFileHandle(name));
  }

  async function remove(path, forDirectory = false) {
    const [parent, name] = split(path);
    const handle = await directory(parent, false);
    if (handle) await maybeMissing(() => handle.removeEntry(name));
    if (forDirectory) existing.delete(path);
  }

  return { file, remove, missing };
}

async function fileBytes(access, path, reserve = () => {}) {
  const handle = await access.file(path);
  if (!handle) return null;
  const file = await handle.getFile();
  reserve(file.size);
  return new Uint8Array(await file.arrayBuffer());
}

export async function verifyUpdateFolder(directory, current) {
  let manifest;
  try {
    const file = await directory.getFileHandle(MANIFEST);
    manifest = JSON.parse(await (await file.getFile()).text());
  } catch {
    throw new Error('Could not read manifest.json. Select this extension’s folder and check its permissions.');
  }
  try {
    validatePackageManifest(manifest, current.version, current.key);
  } catch {
    throw new Error('That folder does not match this installed extension and version.');
  }
}

async function writeFile(access, path, bytes) {
  const handle = await access.file(path, true);
  const writable = await handle.createWritable({ mode: 'exclusive' });
  try {
    await writable.write(bytes);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  }
}

// Once a failure is observed, stop starting work and let open streams settle
// before any rollback touches their paths.
async function runFiles(rows, width, perform) {
  let failure;
  const results = await mapLimit(rows, width, async (row) => {
    if (failure) return;
    try {
      return await perform(row);
    } catch (error) {
      failure ||= error;
    }
  });
  if (failure) throw failure;
  return results;
}

async function rollback(directory, pending, touched) {
  const access = directoryAccess(directory);
  const rows = pending.rows.filter((row) => !touched || touched.has(row.path));
  for (const { path, before, after } of rows) {
    const actual = await fileBytes(access, path, (size) => {
      if (size > MAX_BACKUP_BYTES) throw new Error('A file changed outside the updater.');
    });
    if (identical(actual, before)) continue;
    const newEmptyFile = before === null && actual?.byteLength === 0;
    if (!newEmptyFile && await digest(actual) !== after) {
      throw new Error(`A file changed outside the updater: ${path}`);
    }
    if (before === null) await access.remove(path);
    else await writeFile(access, path, before);
    if (!identical(await fileBytes(access, path), before)) throw new Error(`Could not verify recovery of ${path}.`);
  }
  // FSA refuses to remove a directory containing unrelated files.
  for (const path of pending.createdDirectories) {
    try {
      await access.remove(path, true);
    } catch (error) {
      if (error.name !== 'InvalidModificationError') throw error;
    }
  }
}

export async function recoverUpdate(directory, state, previous) {
  if (!previous.pending || !await directory.isSameEntry(previous.pending.directory)) {
    throw new Error('Select the same extension folder used for the interrupted update.');
  }
  await rollback(directory, previous.pending);
  await state.save({ receipt: previous.receipt });
}

export async function installUpdate(directory, entries, {
  current, version, state, previous, progress = () => {}, concurrency = UPDATE_WRITE_CONCURRENCY,
}) {
  if (previous.pending) throw new Error('Recover the previous update before installing another release.');
  progress('inspecting');
  const access = directoryAccess(directory);
  const receipt = previous.receipt;
  const priorFiles = receipt?.version === current.version && await directory.isSameEntry(receipt.directory)
    ? receipt.files
    : [];
  const packagePaths = new Map([...entries.keys()].map((path) => [pathKey(path), path]));
  for (const [path] of priorFiles) {
    if (packagePaths.has(pathKey(path)) && packagePaths.get(pathKey(path)) !== path) {
      throw new Error(`The update changes the spelling of an installed path: ${path}`);
    }
  }
  let backupBytes = 0;
  const reserve = (size) => {
    backupBytes += size;
    if (backupBytes > MAX_BACKUP_BYTES) throw new Error('The existing files exceed the update backup limit.');
  };
  const inspected = await runFiles([...entries], concurrency, async ([path, bytes]) => {
    const before = await fileBytes(access, path, reserve);
    const after = await digest(bytes);
    if (identical(before, bytes)) {
      backupBytes -= before.byteLength;
      return { path, after };
    }
    return { path, after, change: { path, before, after } };
  });
  const obsolete = await runFiles(priorFiles.filter(([path]) => !entries.has(path)), concurrency, async ([path, hash]) => {
    const before = await fileBytes(access, path, reserve);
    if (before && await digest(before) === hash) return { path, before, after: null };
    backupBytes -= before?.byteLength || 0;
    return null;
  });
  const changed = inspected.flatMap((row) => row.change ? [row.change] : []);
  const removed = obsolete.filter(Boolean);
  const manifest = changed.find((row) => row.path === MANIFEST);
  try {
    validatePackageManifest(JSON.parse(new TextDecoder().decode(manifest?.before)), current.version, current.key);
  } catch {
    throw new Error('The installed manifest changed before writing. Recheck the selected folder.');
  }
  const data = changed.filter((row) => row.path !== MANIFEST);
  const pending = {
    directory,
    rows: [...data, ...removed, ...(manifest ? [manifest] : [])],
    createdDirectories: [...access.missing].sort((a, b) => b.length - a.length),
  };
  progress('backup');
  await state.save({ receipt, pending });
  const touched = new Set();
  let written = 0;
  const write = async ({ path }) => {
    touched.add(path);
    await writeFile(access, path, entries.get(path));
    progress('writing', { done: ++written, total: changed.length });
  };

  try {
    progress('writing', { done: 0, total: changed.length });
    await runFiles(data, concurrency, write);
    if (removed.length) progress('cleanup');
    await runFiles(removed, concurrency, async ({ path }) => {
      touched.add(path);
      await access.remove(path);
    });
    progress('verifying');
    // Open handles anew, including those in directories that did not exist before.
    const installed = directoryAccess(directory);
    const verify = async (path, expected) => {
      if (!identical(await fileBytes(installed, path, (size) => {
        if (size !== expected?.byteLength) throw new Error(`Installed file size differs: ${path}`);
      }), expected)) {
        throw new Error(`Installed file contents differ: ${path}`);
      }
    };
    await runFiles(inspected.filter(({ path }) => path !== MANIFEST), concurrency,
      ({ path }) => verify(path, entries.get(path)));
    await runFiles(removed, concurrency, ({ path }) => verify(path, null));
    progress('manifest');
    if (manifest) await write(manifest);
    await verify(MANIFEST, entries.get(MANIFEST));
    progress('recording');
    await state.save({ receipt: { directory, version, files: inspected.map(({ path, after }) => [path, after]) } });
    return { written, skipped: entries.size - written, removed: removed.length };
  } catch (error) {
    progress('rollback');
    try {
      await rollback(directory, pending, touched);
      await state.save({ receipt });
    } catch (recoveryError) {
      throw new Error(`Update interrupted. Recovery is required before reloading. ${recoveryError.message}`, { cause: error });
    }
    throw new Error(`Update failed. Previous files were restored. ${error.message}`, { cause: error });
  }
}
