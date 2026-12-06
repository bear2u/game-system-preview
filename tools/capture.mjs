// 사용법: node tools/capture.mjs [demoId ...]  (생략하면 demos/ 전체)
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'guide', 'gifs');
const tmpRoot = process.env.FRAMES_DIR || path.join(root, '.frames');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };

const server = http.createServer(async (req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root)) { res.writeHead(403); return res.end(); }
  try { const b = await fs.readFile(p); res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

let ids = process.argv.slice(2);
if (!ids.length) ids = (await fs.readdir(path.join(root, 'demos'))).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 400 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await fs.mkdir(outDir, { recursive: true });
const report = [];
for (const id of ids) {
  await page.goto(`http://127.0.0.1:${port}/capture.html?demo=${id}&capture`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  const frames = await page.evaluate(() => window.__capture());
  const dir = path.join(tmpRoot, id);
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
  await Promise.all(frames.map((d, i) => fs.writeFile(path.join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(d.split(',')[1], 'base64'))));
  const gif = path.join(outDir, `${id}.gif`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, 'f%04d.png'),
    '-vf', 'split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
    gif]);
  const kb = Math.round((await fs.stat(gif)).size / 1024);
  report.push({ id, frames: frames.length, seconds: +(frames.length / 30).toFixed(2), kb });
  console.log(JSON.stringify(report.at(-1)));
}
await browser.close();
server.close();
