// Renders one slice of the Hagia Sophia video: node render.mjs <part> <parts> [samples]
// Serves nothing itself: expects index.html on http://localhost:8000. Writes seg_<part>.mp4 (H.264, 30 fps).
import { chromium } from 'playwright';
import fs from 'fs';
import { execFileSync } from 'child_process';
const [part, parts, samples = '16'] = process.argv.slice(2).map(Number);
const FPS = 30;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto('http://localhost:8000/index.html', { waitUntil: 'domcontentloaded', timeout: 180000 });
await p.waitForFunction(() => window.READY, null, { timeout: 600000 });
const N = Math.round((await p.evaluate(() => window.DURATION)) * FPS);
const a = Math.floor(N * part / parts), z = Math.floor(N * (part + 1) / parts);
fs.mkdirSync('frames', { recursive: true });
console.log(`part ${part}/${parts}: frames ${a}..${z - 1} of ${N}, ${samples} samples`);
const t0 = Date.now();
for (let i = a; i < z; i++) {
  const d = await p.evaluate(([i, n]) => { window.seek(i / 30, n); return document.getElementById('c').toDataURL('image/jpeg', 0.95); }, [i, samples]);
  fs.writeFileSync(`frames/${String(i).padStart(6, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  if ((i - a) % 10 === 0) { const el = (Date.now() - t0) / 1000, k = i - a + 1; console.log(`frame ${i} · ${(el / k).toFixed(1)} s/frame · ~${Math.round(el / k * (z - i - 1) / 60)} min left`); }
}
await b.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-start_number', String(a), '-i', 'frames/%06d.jpg', '-frames:v', String(z - a),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), `seg_${String(part).padStart(3, '0')}.mp4`], { stdio: 'inherit' });
console.log('done', ((Date.now() - t0) / 60000).toFixed(1), 'min');
