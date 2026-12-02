// Gera src-tauri/app-icon.png (1024×1024) sem bibliotecas: um globo dourado sobre azul-marinho.
// Depois: npm run tauri icon src-tauri/app-icon.png
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const N = 1024, raw = Buffer.alloc(N * (N * 4 + 1));
const navy = [29, 43, 69], gold = [201, 162, 39], light = [244, 241, 232];
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const dx = x - N / 2, dy = y - N / 2, r = Math.hypot(dx, dy);
    // cantos arredondados
    const qx = Math.max(0, Math.abs(dx) - 330), qy = Math.max(0, Math.abs(dy) - 330);
    let col = navy, alpha = Math.hypot(qx, qy) <= 180 ? 255 : 0;
    if (r < 350) {
      col = gold;
      if (r < 310) {
        col = navy;
        const lat = Math.abs(dy) < 14 || Math.abs(Math.abs(dy) - 165) < 12;
        const e1 = Math.abs(Math.hypot(dx / 0.48, dy) - 310) < 24, meridian = Math.abs(dx) < 13;
        if (lat || meridian || e1) col = light;
      }
    }
    const i = y * (N * 4 + 1) + 1 + x * 4;
    raw[i] = col[0]; raw[i + 1] = col[1]; raw[i + 2] = col[2]; raw[i + 3] = alpha;
  }
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
const head = Buffer.alloc(13); head.writeUInt32BE(N, 0); head.writeUInt32BE(N, 4); head[8] = 8; head[9] = 6;
mkdirSync(new URL('../src-tauri/', import.meta.url), { recursive: true });
writeFileSync(new URL('../src-tauri/app-icon.png', import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
console.log('src-tauri/app-icon.png');
