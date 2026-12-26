// Runs the test pages, each in its own headless Chrome at the same time. No packages needed: node tests/run.js [page]
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => p && fs.existsSync(p));
if (!chrome) { console.error('Chrome niet gevonden; geef het pad mee met CHROME=...'); process.exit(2); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'coco-test-'));
const pages = ['layout', 'speech', 'flow'].filter((p) => !process.argv[2] || p === process.argv[2]);
const done = new Set();
const logic = spawnSync(process.execPath, ['--test', ...['progress', 'matching'].map((n) => path.join(__dirname, `${n}.test.js`))], { encoding: 'utf8' });
if (logic.status !== 0) console.log(logic.stdout.split('\n').filter((l) => /^not ok|^  error:|^# (pass|fail)/.test(l)).join('\n'));
console.log(`logica: ${logic.status === 0 ? 'geslaagd' : 'FOUT'}`);
let failed = logic.status !== 0;
const browsers = [];
function finish(code) {
  browsers.forEach((b) => b.kill('SIGKILL'));
  setTimeout(() => { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); process.exit(code); }, 300);
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/done/')) {
    const page = req.url.slice(6);
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      res.end();
      const { checks, failures } = JSON.parse(body);
      failures.slice(0, 40).forEach((f) => console.log('FOUT', f));
      console.log(`${page}: ${checks} controles, ${failures.length} fouten`);
      if (failures.length || !checks) failed = true;
      done.add(page);
      if (done.size === pages.length) finish(failed ? 1 : 0);
    });
    return;
  }
  const file = path.normalize(path.join(root, decodeURIComponent(req.url.split('?')[0])));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.statusCode = 404; res.end(); return; }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
server.listen(0, '127.0.0.1', () => {
  for (const page of pages) {
    browsers.push(spawn(chrome, ['--headless=new', '--no-first-run', '--mute-audio', '--window-size=1500,1200', `--user-data-dir=${path.join(profile, page)}`,
      `http://127.0.0.1:${server.address().port}/tests/${page}.html`], { stdio: 'ignore' }));
  }
});
setTimeout(() => { console.error(`Geen uitslag binnen 60 seconden; klaar: ${[...done]}`); finish(2); }, 60000);
