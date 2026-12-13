// Performance test: plays the production build in headless Chrome and fails if any scenario goes over its budget in perf/budget.json.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, preview } from 'vite';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const VIEWPORT = { width: 1440, height: 900, deviceScaleFactor: 2 };
const SETTLE_MS = 3000;
const MEASURE_MS = 8000;
/** Each scenario is measured this many times and judged on the median of each metric: CPU figures swing with the machine's load. */
const RUNS = 3;
const SAVE_KEY = 'isolotto-save-v2';
/** Set PERF_SHOTS to a folder to also save a screenshot of each scenario there. */
const SHOTS = process.env.PERF_SHOTS;
const budget = JSON.parse(readFileSync(new URL('./budget.json', import.meta.url), 'utf8'));

// ---------- scenarios ----------
async function buildSaves() {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
  const mod = await vite.ssrLoadModule('/perf/scenario.ts');
  const saves = { start: mod.startSave(), city: mod.citySave() };
  await vite.close();
  return saves;
}

function scenarios(saves) {
  return [
    { name: 'start', save: saves.start, day: 'day' },
    { name: 'city', save: saves.city, day: 'day' },
    { name: 'city-fast', save: saves.city, day: 'day', speedUps: 2 },
    { name: 'city-night', save: saves.city, day: 'night' },
    { name: 'city-pan', save: saves.city, day: 'day', drive: panFor },
    { name: 'city-zoom', save: saves.city, day: 'day', drive: zoomFor },
  ];
}

// ---------- Chrome DevTools Protocol ----------
function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), 'nesos-perf-'));
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--autoplay-policy=no-user-gesture-required', 'about:blank'];
  const proc = spawn(CHROME, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = new Promise((resolve, reject) => {
    let err = '';
    proc.stderr.on('data', (d) => {
      err += d;
      const m = err.match(/DevTools listening on (ws:\S+)/);
      if (m) resolve(m[1]);
    });
    proc.on('exit', () => reject(new Error(`Chrome exited: ${err}`)));
  });
  const close = async () => {
    const exited = new Promise((r) => proc.once('exit', r));
    proc.kill();
    await exited;
    rmSync(profile, { recursive: true, force: true });
  };
  return { ws, close };
}

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((r) => socket.addEventListener('open', r, { once: true }));
  let nextId = 1;
  const pending = new Map();
  const listeners = [];
  socket.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) listeners.forEach((l) => l(msg));
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const once = (method, sessionId) => new Promise((r) => listeners.push((m) => m.method === method && m.sessionId === sessionId && r(m.params)));
  return { send, once, close: () => socket.close() };
}

// ---------- in-page probes ----------
/** Counts canvas draw calls, times the frames that actually drew something, and keeps every canvas for its memory. */
const PROBE = `
  window.__perf = { ops: 0, frames: [] };
  window.__canvases = [];
  const create = document.createElement.bind(document);
  document.createElement = (tag, o) => {
    const e = create(tag, o);
    if (String(tag).toLowerCase() === 'canvas') window.__canvases.push(new WeakRef(e));
    return e;
  };
  const proto = CanvasRenderingContext2D.prototype;
  for (const m of ['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'fillText', 'strokeText', 'putImageData']) {
    const f = proto[m];
    proto[m] = function (...a) { window.__perf.ops++; return f.apply(this, a); };
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    const before = window.__perf.ops;
    const start = performance.now();
    cb(t);
    if (window.__perf.ops > before) window.__perf.frames.push(performance.now() - start);
  });
`;

const seedStorage = (sc) => `
  if (!sessionStorage.getItem('perf-seeded')) {
    sessionStorage.setItem('perf-seeded', '1');
    localStorage.setItem(${JSON.stringify(SAVE_KEY)}, ${JSON.stringify(JSON.stringify({ ...sc.save, savedAt: Date.now() + 1e9 }))});
    localStorage.setItem('nesos-daylight', ${JSON.stringify(sc.day)});
  }
`;

// ---------- measuring ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function cpuTimes(cdp) {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const out = { renderer: 0, gpu: 0, total: 0 };
  for (const p of processInfo) {
    if (p.type === 'renderer') out.renderer += p.cpuTime;
    if (p.type === 'GPU') out.gpu += p.cpuTime;
    out.total += p.cpuTime;
  }
  return out;
}

async function metric(cdp, sid, name) {
  const { metrics } = await cdp.send('Performance.getMetrics', {}, sid);
  return metrics.find((m) => m.name === name).value;
}

/** Pixel memory of every live canvas (the page's and the offscreen caches), in MB. */
const CANVAS_MB = `(() => {
  const all = new Set([...document.querySelectorAll('canvas'), ...window.__canvases.map((r) => r.deref()).filter(Boolean)]);
  let bytes = 0;
  for (const c of all) bytes += c.width * c.height * 4;
  return Math.round(bytes / 104857.6) / 10;
})()`;

const evaluate = async (cdp, sid, expression) => (await cdp.send('Runtime.evaluate', { expression, returnByValue: true }, sid)).result.value;

/** Holds the pan keys, switching direction every second so the camera keeps moving. */
async function panFor(cdp, sid, ms) {
  const keys = ['d', 's', 'a', 'w'];
  for (let i = 0; i * 1000 < ms; i++) {
    const key = keys[i % keys.length];
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: `Key${key.toUpperCase()}` }, sid);
    await wait(1000);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: `Key${key.toUpperCase()}` }, sid);
  }
}

/** Wheel steps this far apart and this strong sweep the whole zoom range in about a second each way. */
const WHEEL = { everyMs: 25, delta: 25, stepsEachWay: 40 };

/** Zooms in and out over the city with the wheel. */
async function zoomFor(cdp, sid, ms) {
  const end = performance.now() + ms;
  for (let i = 0; performance.now() < end; i++) {
    const deltaY = Math.floor(i / WHEEL.stepsEachWay) % 2 ? WHEEL.delta : -WHEEL.delta;
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: VIEWPORT.width / 2, y: VIEWPORT.height / 2, deltaX: 0, deltaY }, sid);
    await wait(WHEEL.everyMs);
  }
}

/** Presses Play with the mouse: a scripted click would leave the sound, which waits for a real one, off. */
async function pressPlay(cdp, sid) {
  const at = await evaluate(cdp, sid, `(() => { const r = document.querySelector('[data-action="play"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 }, sid);
}

async function measure(cdp, url, sc) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: sid } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sid);
  await cdp.send('Performance.enable', {}, sid);
  await cdp.send('Emulation.setDeviceMetricsOverride', { ...VIEWPORT, mobile: false }, sid);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: seedStorage(sc) + PROBE }, sid);
  const loaded = cdp.once('Page.loadEventFired', sid);
  await cdp.send('Page.navigate', { url }, sid);
  await loaded;
  await pressPlay(cdp, sid);
  for (let i = 0; i < (sc.speedUps ?? 0); i++) await evaluate(cdp, sid, `document.getElementById('btn-speed').click()`);
  await wait(SETTLE_MS);

  const t0 = performance.now();
  const cpu0 = await cpuTimes(cdp);
  const task0 = await metric(cdp, sid, 'TaskDuration');
  const probe0 = await evaluate(cdp, sid, 'window.__perf');
  if (sc.drive) await sc.drive(cdp, sid, MEASURE_MS);
  else await wait(MEASURE_MS);
  const probe1 = await evaluate(cdp, sid, 'window.__perf');
  const task1 = await metric(cdp, sid, 'TaskDuration');
  const cpu1 = await cpuTimes(cdp);
  const secs = (performance.now() - t0) / 1000;

  if (SHOTS) {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' }, sid);
    writeFileSync(join(SHOTS, `${sc.name}.png`), Buffer.from(data, 'base64'));
  }
  await cdp.send('HeapProfiler.collectGarbage', {}, sid);
  const heap = await metric(cdp, sid, 'JSHeapUsedSize');
  const canvasMB = await evaluate(cdp, sid, CANVAS_MB);
  await cdp.send('Target.closeTarget', { targetId });
  const times = probe1.frames.slice(probe0.frames.length).sort((a, b) => a - b);
  const pct = (a, b) => Math.round(((b - a) / secs) * 1000) / 10;
  return {
    fps: Math.round(times.length / secs),
    frameP50Ms: percentile(times, 0.5),
    frameP99Ms: percentile(times, 0.99),
    drawCallsPerSec: Math.round((probe1.ops - probe0.ops) / secs),
    mainThreadPct: pct(task0, task1),
    rendererCpuPct: pct(cpu0.renderer, cpu1.renderer),
    gpuCpuPct: pct(cpu0.gpu, cpu1.gpu),
    totalCpuPct: pct(cpu0.total, cpu1.total),
    heapMB: Math.round((heap / 1048576) * 10) / 10,
    canvasMB,
  };
}

/** The value `share` of the way up a sorted list, to a tenth. */
const percentile = (sorted, share) => Math.round(sorted[Math.floor((sorted.length - 1) * share)] * 10) / 10;

/** The middle value of each metric over several runs. */
function median(results) {
  const mid = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  return Object.fromEntries(Object.keys(results[0]).map((k) => [k, mid(results.map((r) => r[k]))]));
}

async function measureMedian(cdp, url, sc) {
  const results = [];
  for (let i = 0; i < RUNS; i++) results.push(await measure(cdp, url, sc));
  return median(results);
}

// ---------- report ----------
/** Budgets are maxima: each "maxFoo" in budget.json caps the metric "foo". */
function check(name, result) {
  const limits = budget[name] ?? {};
  const failures = [];
  for (const [key, max] of Object.entries(limits)) {
    const metricName = key[3].toLowerCase() + key.slice(4);
    if (result[metricName] > max) failures.push(`${metricName} ${result[metricName]} > ${max}`);
  }
  return failures;
}

async function main() {
  const saves = await buildSaves();
  const server = await preview({ preview: { port: 4317, strictPort: false }, logLevel: 'silent' });
  const url = server.resolvedUrls.local[0];
  const chrome = launchChrome();
  const cdp = await connect(await chrome.ws);
  let failed = false;
  try {
    const rows = {};
    for (const sc of scenarios(saves)) {
      const result = await measureMedian(cdp, url, sc);
      const failures = check(sc.name, result);
      rows[sc.name] = { ...result, verdict: failures.length ? 'FAIL' : 'ok' };
      for (const f of failures) console.error(`  ${sc.name}: ${f}`);
      failed ||= failures.length > 0;
    }
    console.table(rows);
  } finally {
    cdp.close();
    await chrome.close();
    await server.close();
  }
  console.log(failed ? 'Performance budget exceeded.' : 'Performance within budget.');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
