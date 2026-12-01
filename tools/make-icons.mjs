import { deflateSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL('../extension/icons', import.meta.url));
mkdirSync(OUT, { recursive: true });

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = pixel(x, y, size);
      const offset = y * (size * 4 + 1) + 1 + x * 4;
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// The source mark uses rounded, opaque rectangles on a 32-unit canvas.
const vector = readFileSync(join(OUT, 'product-mark.svg'), 'utf8');
const shapes = [...vector.matchAll(/<rect\b([^>]+)\/>/g)].reverse().map(([, attributes]) => {
  const values = Object.fromEntries([...attributes.matchAll(/(\w+)="([^"]+)"/g)].map(([, name, value]) => [name, value]));
  const [x, y, width, height, radius] = ['x', 'y', 'width', 'height', 'rx'].map((name) => Number(values[name]));
  const rgb = values.fill.match(/[a-f\d]{2}/gi).map((value) => Number.parseInt(value, 16));
  return { x, y, width, height, radius, rgb };
});

function paint(x, y, size) {
  const sampling = 4;
  const colors = [0, 0, 0];
  let covered = 0;
  for (let row = 0; row < sampling; row++) {
    for (let col = 0; col < sampling; col++) {
      const u = (x + (col + .5) / sampling) * 32 / size;
      const v = (y + (row + .5) / sampling) * 32 / size;
      const hit = shapes.find(({ x, y, width, height, radius }) => {
        const cx = Math.min(Math.max(u, x + radius), x + width - radius);
        const cy = Math.min(Math.max(v, y + radius), y + height - radius);
        return Math.hypot(u - cx, v - cy) <= radius;
      });
      if (!hit) continue;
      covered++;
      hit.rgb.forEach((channel, index) => { colors[index] += channel; });
    }
  }
  return covered ? [...colors.map((sum) => Math.round(sum / covered)), Math.round(255 * covered / sampling ** 2)] : [0, 0, 0, 0];
}

for (const size of [16, 32, 48, 128]) {
  const png = encodePng(size, paint);
  writeFileSync(join(OUT, `icon${size}.png`), png);
  console.log(`icon${size}.png ${png.length} bytes`);
}
