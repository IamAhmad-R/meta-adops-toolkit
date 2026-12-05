// Minimal ZIP reader for the GitHub release asset. Uses the browser's
// DecompressionStream for deflated entries and validates every offset against
// the downloaded buffer. No third-party ZIP dependency.
const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const MAX_ENTRIES = 2000;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_TOTAL_BYTES = 32 * 1024 * 1024;

function zipError(message) {
  return new Error(`The update ZIP is not usable: ${message}`);
}

function findEndOfCentralDirectory(view) {
  const length = view.byteLength;
  const stop = Math.max(0, length - 22 - 0xffff);
  for (let offset = length - 22; offset >= stop; offset -= 1) {
    if (view.getUint32(offset, true) === EOCD) return offset;
  }
  return -1;
}

function decodeName(bytes) {
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

async function inflate(buffer, size) {
  if (typeof DecompressionStream !== 'function') {
    throw zipError('this browser cannot decompress ZIP files.');
  }
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const bytes = new Uint8Array(size);
  let position = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (position + value.byteLength > size) throw zipError('decompressed data exceeds its declared size.');
      bytes.set(value, position);
      position += value.byteLength;
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (position !== size) throw zipError('the decompressed size is wrong.');
  return bytes;
}

function registerPath(paths, name, directory) {
  const segments = name.split('/');
  let path = '';
  for (const [index, segment] of segments.entries()) {
    if (!segment || /^[.]|[. ]$|[<>:"|?*\x00-\x1f]/.test(segment) ||
        /^(?:CON|PRN|AUX|NUL|(?:COM|LPT)[0-9¹²³])(?:\.|$)/i.test(segment)) {
      throw zipError(`unsafe entry path: ${name}`);
    }
    path += (path ? '/' : '') + segment;
    const key = path.normalize('NFC').toLowerCase();
    const file = !directory && index === segments.length - 1;
    const existing = paths.get(key);
    if (existing && (existing.path !== path || existing.file || file)) {
      throw zipError(`conflicting entry path: ${name}`);
    }
    if (!existing) paths.set(key, { path, file });
  }
}

/**
 * Reads a ZIP into a Map of normalized relative path -> Uint8Array.
 * Directory entries and unsafe paths are rejected before the caller writes
 * anything to disk.
 */
export async function readZip(input) {
  const archive = input instanceof ArrayBuffer
    ? new Uint8Array(input)
    : ArrayBuffer.isView(input) && new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (!archive || archive.byteLength < 22) {
    throw zipError('the file is empty.');
  }
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const eocd = findEndOfCentralDirectory(view);
  if (eocd < 0) throw zipError('no end-of-central-directory record was found.');
  const entries = view.getUint16(eocd + 10, true);
  const directorySize = view.getUint32(eocd + 12, true);
  const directoryOffset = view.getUint32(eocd + 16, true);
  if (entries === 0 || entries > MAX_ENTRIES) throw zipError('the entry count is invalid.');
  const directoryEnd = directoryOffset + directorySize;
  if (directoryEnd > eocd) {
    throw zipError('the central directory is outside the file.');
  }

  const output = new Map();
  const paths = new Map();
  let total = 0;
  let offset = directoryOffset;
  for (let index = 0; index < entries; index += 1) {
    if (offset + 46 > directoryEnd || view.getUint32(offset, true) !== CENTRAL) {
      throw zipError('a central-directory entry is corrupt.');
    }
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    if (flags & 0x1) throw zipError('encrypted entries are not supported.');
    if (uncompressedSize > MAX_FILE_BYTES) throw zipError('an entry is too large.');
    total += uncompressedSize;
    if (total > MAX_TOTAL_BYTES) throw zipError('the archive is too large.');
    const nameStart = offset + 46;
    const nameEnd = nameStart + nameLength;
    offset = nameEnd + extraLength + commentLength;
    if (offset > directoryEnd) throw zipError('the central directory is truncated.');
    const name = decodeName(archive.subarray(nameStart, nameEnd)).replace(/\\/g, '/');
    const directory = name.endsWith('/');
    registerPath(paths, directory ? name.slice(0, -1) : name, directory);
    if (directory) continue;

    if (localOffset + 30 > directoryOffset || view.getUint32(localOffset, true) !== LOCAL) {
      throw zipError(`the local header for ${name} is corrupt.`);
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > directoryOffset) throw zipError(`the data for ${name} is outside the file.`);
    const compressed = archive.subarray(dataStart, dataEnd);
    let bytes;
    if (method === 0) {
      if (compressedSize !== uncompressedSize) throw zipError(`the stored size of ${name} is wrong.`);
      bytes = compressed;
    } else if (method === 8) {
      bytes = await inflate(compressed, uncompressedSize);
    } else {
      throw zipError(`compression method ${method} is not supported.`);
    }
    output.set(name, bytes);
  }
  if (output.size === 0) throw zipError('the archive contains no files.');
  return output;
}
