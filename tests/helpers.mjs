// Sert public/ en local et ouvre l'appli en mode démo dans Chromium (Playwright), pour tester le vrai code de la page.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const ROOT = new URL('../public/', import.meta.url).pathname;
const TYPES = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml',
  '.png':'image/png', '.webp':'image/webp', '.woff2':'font/woff2'};

export async function openDemo(){
  const server = http.createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
    try { const body = await readFile(file);
      res.writeHead(200, {'Content-Type':TYPES[extname(file)] || 'application/octet-stream'}); res.end(body); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH, args:['--no-sandbox']} : {});
  const page = await browser.newPage({viewport:{width:390, height:844}});
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?demo=1`);
  await page.waitForFunction(() => typeof partScore === 'function' && document.querySelector('#app').children.length > 0);
  return {page, errors, close: async () => { await browser.close(); server.closeAllConnections(); server.close(); }};
}
