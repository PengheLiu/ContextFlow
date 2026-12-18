// 极简 PNG 解码（仅 8-bit RGB/RGBA，非隔行），用于兼容矩阵的像素级高亮可见性判定。
// 只服务 Playwright/Chromium 截图，不追求通用；不引入任何依赖。
import { inflateSync } from 'node:zlib';

export function decodePng(buffer) {
  const sig = buffer.subarray(0, 8).toString('hex');
  if (sig !== '89504e470d0a1a0a') throw new Error('not a PNG');
  let off = 8, width = 0, height = 0, depth = 0, type = 0, interlace = 0;
  const idat = [];
  while (off < buffer.length) {
    const len = buffer.readUInt32BE(off), kind = buffer.toString('ascii', off + 4, off + 8);
    const data = buffer.subarray(off + 8, off + 8 + len);
    if (kind === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      depth = data[8]; type = data[9]; interlace = data[12];
    } else if (kind === 'IDAT') idat.push(data);
    else if (kind === 'IEND') break;
    off += 12 + len;
  }
  if (depth !== 8 || (type !== 2 && type !== 6) || interlace) throw new Error(`unsupported PNG depth=${depth} type=${type}`);
  const bpp = type === 6 ? 4 : 3, stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  const out = Buffer.alloc(width * height * 4);
  let prev = Buffer.alloc(stride), pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = Buffer.from(raw.subarray(pos, pos + stride)); pos += stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      line[x] = v & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4, i = x * bpp;
      out[o] = line[i]; out[o + 1] = line[i + 1]; out[o + 2] = line[i + 2]; out[o + 3] = bpp === 4 ? line[i + 3] : 255;
    }
    prev = line;
  }
  return { width, height, data: out };
}

/**
 * 两张同尺寸截图在 region（CSS 像素 × scale）内「明显变色」像素占比，以及新增的偏黄像素占比。
 * region 缺省为整图。
 */
export function diffStats(beforePng, afterPng, region, scale = 1) {
  const a = decodePng(beforePng), b = decodePng(afterPng);
  if (a.width !== b.width || a.height !== b.height) return { changed: 1, yellowGain: 0, note: 'size mismatch' };
  const x0 = Math.max(0, Math.floor((region?.x ?? 0) * scale)), y0 = Math.max(0, Math.floor((region?.y ?? 0) * scale));
  const x1 = Math.min(a.width, Math.ceil(((region ? region.x + region.width : a.width / scale)) * scale));
  const y1 = Math.min(a.height, Math.ceil(((region ? region.y + region.height : a.height / scale)) * scale));
  let changed = 0, yellowBefore = 0, yellowAfter = 0;
  const n = Math.max(1, (x1 - x0) * (y1 - y0));
  const yellow = (d, o) => d[o] > 180 && d[o + 1] > 150 && d[o + 2] < d[o] - 40 && d[o + 2] < d[o + 1] - 25;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const o = (y * a.width + x) * 4;
    const delta = Math.abs(a.data[o] - b.data[o]) + Math.abs(a.data[o + 1] - b.data[o + 1]) + Math.abs(a.data[o + 2] - b.data[o + 2]);
    if (delta > 40) changed++;
    if (yellow(a.data, o)) yellowBefore++;
    if (yellow(b.data, o)) yellowAfter++;
  }
  return { changed: changed / n, yellowGain: (yellowAfter - yellowBefore) / n };
}
