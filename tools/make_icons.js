// Makes icon-192.png and icon-512.png (a little house, drawn here: own work) without any dependency: writes PNG by hand.
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x / size, y / size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function house(u, v) {
  const bg = [29, 42, 34];
  if (u > 0.2 && u < 0.8 && v > 0.45 && v < 0.82) {                 // walls
    if (u > 0.44 && u < 0.56 && v > 0.6) return [176, 122, 62];       // door
    if (u > 0.27 && u < 0.38 && v > 0.52 && v < 0.64) return [159, 216, 240]; // window
    if (u > 0.62 && u < 0.73 && v > 0.52 && v < 0.64) return [159, 216, 240];
    return [133, 115, 95];
  }
  if (v > 0.2 && v <= 0.45 && Math.abs(u - 0.5) < (v - 0.2) * 1.4 + 0.02) return [196, 92, 74]; // roof
  if (v >= 0.82 && v < 0.9 && u > 0.1 && u < 0.9) return [127, 176, 105]; // grass
  return bg;
}
const dir = path.join(__dirname, '..');
for (const s of [192, 512]) fs.writeFileSync(path.join(dir, 'icon-' + s + '.png'), png(s, house));
console.log('icons written');
