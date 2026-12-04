import { extname, posix } from 'node:path';

const scripts = new Set(['.js', '.mjs']);

// Inspect packaged literal script references. Dynamically generated URLs are
// exercised by the Chromium tests rather than resolved by this static check.
export function scriptReferences(path, source) {
  if (extname(path) === '.html') {
    return [...source.matchAll(/<script\b[^>]*\ssrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)]
      .map((match) => match[1] || match[2] || match[3]);
  }
  if (!scripts.has(extname(path))) return [];
  const imports = [...source.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?)(['"])(\.[^'"\r\n]+)\1/g)].map((match) => match[2]);
  const workerScripts = [...source.matchAll(/\bimportScripts\s*\(([^)]+)\)/g)]
    .flatMap((match) => [...match[1].matchAll(/(['"])(\.[^'"\r\n]+)\1/g)].map((argument) => argument[2]));
  return [...imports, ...workerScripts];
}

export function scriptResourceProblem(owner, reference, paths) {
  const pathname = reference.split(/[?#]/, 1)[0];
  if (!scripts.has(extname(pathname))) return `${owner}: script reference must be JavaScript: ${reference}`;
  const target = pathname.startsWith('/') ? posix.normalize(pathname).slice(1) :
    posix.join(posix.dirname(owner), pathname);
  if (!paths.has(target)) return `${owner}: missing script: ${reference}`;
  return null;
}
