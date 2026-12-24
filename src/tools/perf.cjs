/* perf.cjs — замер производительности портфолио через CDP в headless Edge/Chrome.
 * Сценарии S1–S6 по промпту perf. Медиана по 3 прогонам (fresh profile, localStorage чист).
 * Запуск: node tools/perf.cjs --runs 3 --viewport 1440x900 --out <dir>
 * Честность: headless Chromium; абсолютный FPS ненадёжен — в отчёте честные сравнения медиан.
 */
const { spawn, execSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_OUT = 'C:\\Users\\filya\\AppData\\Local\\Temp\\gigatool\\perf';
const EDGE_EXE = process.env.EDGE_EXE ||
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const args = process.argv.slice(2);
function opt(name, def) {
  const i = args.indexOf('--' + name);
  return i === -1 ? def : (args[i + 1] || def);
}
const RUNS = Math.max(1, parseInt(opt('runs', '3'), 10));
const VIEWPORT = opt('viewport', '1440x900');
const OUT_DIR = opt('out', DEFAULT_OUT);
const ONLY = (opt('only', '') || '').split(',').filter(Boolean);
const UNCAPPED = args.includes('--uncapped');
const ABLATE_CSS = opt('css', '');
const PORT = parseInt(opt('port', '9333'), 10);
const REDUCED = args.includes('--reduced');
const NO3D = args.includes('--no3d');
const NO_STORE = args.includes('--no-store');
const KBD = args.includes('--kbd');
const TAG = opt('tag', '');

const [VW, VH] = VIEWPORT.split('x').map(n => parseInt(n, 10));
const SCENARIOS = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
const ACTIVE = ONLY.length ? ONLY : SCENARIOS;

const PAGE = path.resolve(__dirname, '..', '..', 'portfolio-ferzin.html');
const FILE_OPT = opt('file', '');
const TARGET = FILE_OPT ? path.resolve(FILE_OPT) : (fs.existsSync(PAGE) ? PAGE : path.resolve(__dirname, '..', 'index.html'));
const OUT_FILE = path.join(OUT_DIR, `perf-${VIEWPORT}${UNCAPPED ? '-uncapped' : ''}${TAG ? '-' + TAG : ''}-${Date.now()}.json`);

// ---------- CDP ----------
function makeCdp(ws) {
  let id = 0;
  const pending = new Map();
  const waiters = {};
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
    if (msg.method && waiters[msg.method]) {
      waiters[msg.method].forEach(fn => { try { fn(msg.params); } catch (e) {} });
      waiters[msg.method] = [];
    }
  });
  return {
    onEvent(method, fn) { (waiters[method] = waiters[method] || []).push(fn); },
    send(method, params) {
      return new Promise(resolve => {
        const reqId = ++id;
        pending.set(reqId, resolve);
        ws.send(JSON.stringify({ id: reqId, method, params }));
      });
    },
    evaluate(expression, awaitPromise) {
      return this.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: !!awaitPromise,
        timeout: 150000,
      }).then(r => {
        if (r.error) return { error: r.error };
        const res = r.result || {};
        if (res.exceptionDetails) return { error: res.exceptionDetails };
        return res.result ? res.result.value : res;
      }).catch(e => ({ error: String(e && e.message || e) }));
    }
  };
}

async function getJson(port, urlPath) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: urlPath, timeout: 5000 }, res => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

function launchEdge(port, profileDir) {
  const args = [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profileDir,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--window-size=' + VW + ',' + VH,
  ];
  if (UNCAPPED) args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
  return spawn(EDGE_EXE, args, { detached: true, stdio: 'ignore', windowsHide: true });
}

function waitPort(port, timeoutMs) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const req = http.get({ host: '127.0.0.1', port, path: '/json/version', timeout: 1500 }, res => { res.resume(); res.on('end', () => resolve()); });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) reject(new Error('port timeout'));
        else setTimeout(probe, 250);
      });
      req.on('timeout', () => { req.destroy(); });
    };
    probe();
  });
}

function killEdge(child, profileDir) {
  // Лаунчер msedge может завершиться раньше «настоящего» браузера, поэтому
  // надёжнее добить все процессы с нашим временным профилем (только perf-edge-*).
  if (profileDir) {
    try {
      execSync(
        `powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name='msedge.exe'\\" | Where-Object { $_.CommandLine -like '*${profileDir}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"`,
        { stdio: 'ignore', timeout: 20000, windowsHide: true }
      );
    } catch (e) {}
  }
  if (!child || !child.pid) return;
  try {
    spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
  } catch (e) {}
}

function fileUrl(p) {
  const q = path.resolve(p).replace(/\\/g, '/');
  return 'file://' + (q.startsWith('/') ? '' : '') + q;
}

async function getEdgeVersion() {
  try {
    const out = execSync(`"${EDGE_EXE}" --version`, { encoding: 'utf8', timeout: 15000, windowsHide: true }).trim();
    return out;
  } catch (e) { return 'unknown'; }
}

const S = {
  S1: `(function(){
    window.__probe.reset();
    return new Promise(function(resolve){ setTimeout(function(){ resolve(window.__probe.stats()); }, 2600); }).then(function(s){ s.scenario = 'S1'; return s; });
  })()`,
  S2: `(function(){
    window.__probe.reset();
    return (async function(){
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      if (max <= 0) return Object.assign({scenario:'S2', noScroll:true}, window.__probe.stats());
      const wheel = function(dy){ window.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true, view: window })); };
      let guard = 0, stable = 0, lastY = window.scrollY;
      while (window.scrollY < max * 0.985 && guard < 180) {
        wheel(110);
        await new Promise(r => setTimeout(r, 95));
        const y = window.scrollY;
        if (Math.abs(y - lastY) < 1) stable++; else stable = 0;
        lastY = y; guard++;
        if (stable > 6) break;
      }
      await new Promise(r => setTimeout(r, 700));
      const s = Object.assign({scenario:'S2', scrollY: Math.round(window.scrollY), scrollMax: Math.round(max)}, window.__probe.stats());
      // Наверх — штатным путём страницы (якорь #top → lenis.scrollTo); запасной вариант — колесо вверх
      const topLink = document.querySelector('a.logo[href="#top"]');
      if (topLink) topLink.click();
      await new Promise(r => setTimeout(r, 1900));
      if (window.scrollY > 5) {
        let g2 = 0;
        while (window.scrollY > 5 && g2 < 80) { wheel(-260); await new Promise(r => setTimeout(r, 40)); g2++; }
        await new Promise(r => setTimeout(r, 700));
      }
      s.topAfter = Math.round(window.scrollY);
      s.partClass = (document.getElementById('part') || {}).className || '';
      return s;
    })();
  })()`,
  S3: `(function(){
    const hero = document.querySelector('.hero');
    if (!hero) return { scenario: 'S3', error: 'no hero' };
    window.__probe.reset();
    return (async function(){
      const r = hero.getBoundingClientRect();
      for (let i = 0; i < 60; i++) {
        const cx = r.left + ((i % 30) / 29) * r.width;
        const cy = r.top + Math.floor(i / 30) * 0.5 * r.height;
        hero.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, pointerType: 'mouse', pointerId: 1, isPrimary: true }));
        await new Promise(res => setTimeout(res, 22));
      }
      hero.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.5, pointerType: 'mouse', pointerId: 1 }));
      await new Promise(res => setTimeout(res, 600));
      return Object.assign({scenario:'S3', startScrollY: Math.round(window.scrollY), partClass: (document.getElementById('part') || {}).className || ''}, window.__probe.stats());
    })();
  })()`,
  S4: `(function(){
    window.__probe.reset();
    return (async function(){
      const q = id => document.getElementById(id);
      const setVal = function(el, v){
        if (!el) return;
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      setVal(q('slesarRange'), '7.0');
      await sleep(260);
      setVal(q('cncRange'), '90');
      await sleep(260);
      const zB = document.querySelector('[data-zone="B"]');
      if (zB) zB.click();
      await sleep(260);
      setVal(q('budgetDesign'), '225'); await sleep(130);
      setVal(q('budgetProd'), '225');   await sleep(130);
      setVal(q('budgetReserve'), '50');  await sleep(380);
      for (const key of ['ui', 'logic', 'ai']) {
        const slot = document.querySelector('.proto-slot[data-slot="' + key + '"]');
        const chip = document.querySelector('.proto-chip[data-for="' + key + '"]');
        if (chip) chip.click(); await sleep(120);
        if (slot) slot.click(); await sleep(200);
      }
      await sleep(450);
      const P = window.FerzinPath;
      return Object.assign({scenario:'S4', done: P ? P.doneCount() : null, total: P ? P.total : null, xp: P ? P.xp() : null}, window.__probe.stats());
    })();
  })()`,
  S5: `(function(){
    window.__probe.reset();
    return (async function(){
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      for (const id of ['ble','whitebird','mind']) {
        const sec = document.querySelector('.passport[data-case="' + id + '"]');
        if (!sec) continue;
        const btn = sec.querySelector('.media-open');
        if (!btn) continue;
        // как пользователь: сначала докручиваем кейс в зону видимости, потом открываем
        sec.scrollIntoView({ block: 'center', behavior: 'instant' });
        await sleep(260);
        btn.click();
        await sleep(800);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await sleep(450);
      }
      return Object.assign({scenario:'S5'}, window.__probe.stats());
    })();
  })()`,
  S6: `(function(){
    window.__probe.reset();
    return (async function(){
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      for (const name of ['light', 'retro', 'dark']) {
        const btn = document.querySelector('[data-theme-btn="' + name + '"]');
        if (!btn) continue;
        btn.click();
        await sleep(330);
      }
      await sleep(350);
      return Object.assign({scenario:'S6'}, window.__probe.stats());
    })();
  })()`,
};

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = [];
  for (let run = 1; run <= RUNS; run++) {
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-edge-'));
    let child, ws, cdp;
    let runOut = { run, profileDir };
    try {
      child = launchEdge(PORT, profileDir);
      await waitPort(PORT, 60000);
      const targets = await getJson(PORT, '/json');
      const target = targets.find(t => t.type === 'page') || targets[0];
      if (!target) throw new Error('no page target');
      ws = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((resolve, reject) => {
        ws.addEventListener('open', resolve, { once: true });
        ws.addEventListener('error', reject, { once: true });
      });
      cdp = makeCdp(ws);
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');
      await cdp.send('Performance.enable');
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: VW, height: VH, deviceScaleFactor: 1, mobile: false,
        screenWidth: VW, screenHeight: VH,
      });
      if (REDUCED) {
        await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      }
      if (NO_STORE) {
        // диагностика: localStorage недоступен (приватный режим/запрет) — страница не должна падать
        await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
          source: `(function(){try{Object.defineProperty(window,'localStorage',{configurable:true,get:function(){throw new Error('localStorage disabled');}});}catch(e){}})();`
        });
      }
      if (NO3D) {
        // диагностика: WebGL-контекст недоступен → initPart3D уходит в эскиз, 3D-рендера нет
        await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
          source: `(function(){var o=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){if(t==='webgl'||t==='webgl2'||t==='experimental-webgl')return null;return o.apply(this,arguments);};})();`
        });
      }
      await cdp.send('Page.navigate', { url: fileUrl(TARGET) });
      let ready = false;
      for (let i = 0; i < 240; i++) {
        const st = await cdp.evaluate('document.readyState');
        if (st === 'complete') { ready = true; break; }
        await new Promise(r => setTimeout(r, 250));
      }
      if (!ready) throw new Error('page load timeout');
      await new Promise(r => setTimeout(r, 2600)); // ждём 3D (idle callback)

      await cdp.evaluate(`(function(){
        if (window.__probe) return 'exists';
        const frames = [];
        const longtasks = [];
        let last = performance.now();
        function tick(){
          const now = performance.now();
          const dt = now - last;
          if (dt > 0) frames.push(dt);
          if (frames.length > 5000) frames.splice(0, frames.length - 5000);
          last = now;
          requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
        if (window.PerformanceObserver) {
          try {
            new PerformanceObserver(list => {
              for (const e of list.getEntries()) longtasks.push({ duration: e.duration, startTime: e.startTime });
              if (longtasks.length > 200) longtasks.splice(0, longtasks.length - 200);
            }).observe({ type: 'longtask', buffered: true });
          } catch (e) {}
        }
        window.__probe = {
          frames: frames,
          longtasks: longtasks,
          t0: performance.now(),
          reset(){ frames.length = 0; longtasks.length = 0; window.__probe.t0 = performance.now(); },
          stats(){
            const n = frames.length;
            const f = frames.slice().sort((a,b) => a - b);
            const avg = frames.reduce((a,b) => a + b, 0) / Math.max(1, n);
            const p = q => n ? f[Math.min(n - 1, Math.floor(q * (n - 1)))] : 0;
            const span = performance.now() - window.__probe.t0;
            const over83 = f.filter(x => x > 8.3).length;
            const over167 = f.filter(x => x > 16.7).length;
            const lt = longtasks.filter(x => x.duration > 50);
            const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
            return {
              frames: n,
              avgMs: +avg.toFixed(2),
              medianMs: +p(0.5).toFixed(2),
              p95Ms: +p(0.95).toFixed(2),
              p99Ms: +p(0.99).toFixed(2),
              over83Ms: over83,
              over167Ms: over167,
              over20Ms: f.filter(x => x > 20).length,
              over25Ms: f.filter(x => x > 25).length,
              longTasks: lt.length,
              longTaskMs: +lt.reduce((a,b) => a + b.duration, 0).toFixed(1),
              windowMs: +span.toFixed(0),
              fps: span > 200 ? +(n / (span / 1000)).toFixed(1) : null,
              memMB: mem,
            };
          },
        };
        return 'installed';
      })()`);

      if (ABLATE_CSS) {
        await cdp.evaluate('(function(){var s=document.createElement("style"); s.id="__ablate"; s.textContent=' + JSON.stringify(ABLATE_CSS) + '; document.head.appendChild(s); return "ok";})()');
      }
      const PMETRICS = ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount', 'JSHeapUsedSize'];
      async function readMetrics() {
        const r = await cdp.send('Performance.getMetrics', {});
        const out = {};
        if (r && r.result && Array.isArray(r.result.metrics)) {
          r.result.metrics.forEach(m => { if (PMETRICS.indexOf(m.name) !== -1) out[m.name] = m.value; });
        }
        return out;
      }
      if (KBD) {
        // Клавиатурный проход «как человек»: реальные trusted-события через CDP Input
        const kbd = {};
        const kpress = async (key, code, vk, text) => {
          await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
          if (text) await cdp.send('Input.dispatchKeyEvent', { type: 'char', key, text, unmodifiedText: text });
          await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
          await new Promise(r => setTimeout(r, 140));
        };
        kbd.focusRange = await cdp.evaluate("(function(){var el=document.getElementById('slesarRange'); if(!el) return 'no-el'; el.focus(); return document.activeElement===el;})()");
        await kpress('ArrowRight', 'ArrowRight', 39);
        kbd.rangeValue = await cdp.evaluate("(function(){var el=document.getElementById('slesarRange'); return el ? el.value : null;})()");
        kbd.focusChip = await cdp.evaluate("(function(){var el=document.querySelector('.proto-chip[data-for=\"ui\"]'); if(!el) return 'no-el'; el.focus(); return document.activeElement===el;})()");
        await kpress('Enter', 'Enter', 13, '\r');
        kbd.chipPressed = await cdp.evaluate("(function(){var el=document.querySelector('.proto-chip[data-for=\"ui\"]'); return el ? el.getAttribute('aria-pressed') : null;})()");
        kbd.focusMedia = await cdp.evaluate("(function(){var el=document.querySelector('.passport[data-case=\"ble\"] .media-open'); if(!el) return 'no-el'; el.focus(); return document.activeElement===el;})()");
        await kpress('Enter', 'Enter', 13, '\r');
        kbd.lightboxOpen = await cdp.evaluate("(function(){var lb=document.getElementById('lightbox'); return lb ? lb.getAttribute('aria-hidden') : null;})()");
        kbd.focusAfterOpen = await cdp.evaluate("(function(){return document.activeElement ? (document.activeElement.id || document.activeElement.className) : null;})()");
        await kpress('Tab', 'Tab', 9);
        kbd.focusAfterTab = await cdp.evaluate("(function(){return document.activeElement ? (document.activeElement.id || document.activeElement.className) : null;})()");
        await kpress('Escape', 'Escape', 27);
        await new Promise(r => setTimeout(r, 350));
        kbd.lightboxClosed = await cdp.evaluate("(function(){var lb=document.getElementById('lightbox'); return lb ? lb.getAttribute('aria-hidden') : null;})()");
        kbd.focusReturned = await cdp.evaluate("(function(){var a=document.activeElement; return a ? (a.className||a.id||a.tagName) : null;})()");
        runOut.kbd = kbd;
        console.log('KBD ' + JSON.stringify(kbd));
        // сценарии в kbd-режиме пропускаем
        ACTIVE.length = 0;
      }
      for (const sc of ACTIVE) {
        const before = await readMetrics();
        const res = await cdp.evaluate(S[sc], true);
        const after = await readMetrics();
        const val = res && res.value !== undefined ? res.value : res;
        const obj = (val && typeof val === 'object') ? val : { scenario: sc, error: 'no result', raw: String(res) };
        // дельты main-thread метрик
        obj.mt = {
          taskMs: +(((after.TaskDuration || 0) - (before.TaskDuration || 0)) * 1000).toFixed(1),
          scriptMs: +(((after.ScriptDuration || 0) - (before.ScriptDuration || 0)) * 1000).toFixed(1),
          layoutMs: +(((after.LayoutDuration || 0) - (before.LayoutDuration || 0)) * 1000).toFixed(1),
          styleMs: +(((after.RecalcStyleDuration || 0) - (before.RecalcStyleDuration || 0)) * 1000).toFixed(1),
          layoutCount: Math.max(0, Math.round((after.LayoutCount || 0) - (before.LayoutCount || 0))),
          styleCount: Math.max(0, Math.round((after.RecalcStyleCount || 0) - (before.RecalcStyleCount || 0))),
          heapMB: +(((after.JSHeapUsedSize || 0)) / 1048576).toFixed(1),
        };
        runOut[sc] = obj;
      }

      // WebGL + environment
      try {
        const gl = await cdp.evaluate(`(function(){
          const c = document.getElementById('partCanvas');
          if (!c) return null;
          try {
            const ctx = c.getContext('webgl2') || c.getContext('webgl');
            if (!ctx) return { webgl: false };
            const ext = ctx.getExtension('WEBGL_debug_renderer_info');
            const renderer = ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER);
            const part = document.getElementById('part');
            return {
              webgl: true,
              renderer: renderer,
              canvasSize: (c.width || 0) + 'x' + (c.height || 0),
              is3d: !!(part && part.classList.contains('is-3d')),
            };
          } catch (e) { return { webgl: false, error: String(e) }; }
        })()`);
        runOut.env = {
          webgl: gl && gl.value ? gl.value : gl,
          dpr: await cdp.evaluate('window.devicePixelRatio').then(v => typeof v === 'number' ? v : (v && v.value)),
          reducedMotion: await cdp.evaluate('window.matchMedia("(prefers-reduced-motion: reduce)").matches').then(v => typeof v === 'boolean' ? v : (v && v.value)),
          viewportOK: await cdp.evaluate('!!(window.innerWidth > 500 && window.innerHeight > 500)').then(v => typeof v === 'boolean' ? v : (v && v.value)),
          pathXp: await cdp.evaluate('(window.FerzinPath ? window.FerzinPath.xp() : null)').then(v => v),
        };
      } catch (e) { runOut.env = { webgl: { webgl: null, error: String(e) } }; }
      try { ws && ws.close(); } catch (e) {}
    } catch (e) {
      runOut.error = String(e && e.message || e);
    } finally {
      try { killEdge(child, profileDir); } catch (e) {}
      await new Promise(r => setTimeout(r, 1000));
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e) {}
    }
    results.push(runOut);
    console.log(`run ${run}/${RUNS}: ${runOut.error ? 'ERROR ' + runOut.error : 'done'}`);
  }

  const merged = merge(results, ACTIVE);
  const report = {
    startedAt: new Date().toISOString(),
    bundle: TARGET,
    viewport: VIEWPORT,
    uncapped: UNCAPPED,
    ablateCss: ABLATE_CSS || null,
    reduced: REDUCED,
    scenarios: ACTIVE,
    runs: RUNS,
    edgeVersion: await getEdgeVersion(),
    scenariosMedian: merged,
    kbd: results.map(r => r.kbd).filter(Boolean)[0] || null,
    raw: results,
    note: 'Headless Chromium (Edge) — абсолютный FPS в headless ненадёжен, видел лишь относительные медианы; GPU сверять по webgl.renderer.',
  };
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2), 'utf8');
  console.log('report:', OUT_FILE);
}

function median(arr) {
  const a = arr.filter(x => x !== null && x !== undefined && typeof x === 'number' && !isNaN(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
function merge(results, scenarios) {
  const out = {};
  for (const sc of scenarios) {
    const runs = results.filter(r => r[sc] && !r[sc].error).map(r => r[sc]);
    if (!runs.length) { out[sc] = { runs: 0, error: 'нет данных' }; continue; }
    const obj = { runs: runs.length };
    for (const k of ['frames','avgMs','medianMs','p95Ms','p99Ms','over83Ms','over167Ms','over20Ms','over25Ms','longTasks','longTaskMs','fps','memMB']) {
      obj[k] = median(runs.map(r => r[k]));
    }
    const mt = runs.filter(r => r.mt).map(r => r.mt);
    if (mt.length) {
      obj.mt = {};
      for (const k of ['taskMs','scriptMs','layoutMs','styleMs','layoutCount','styleCount','heapMB']) {
        obj.mt[k] = median(mt.map(m => m[k]));
      }
    }
    obj.doneCount = median(runs.map(r => r.done).filter(v => v !== undefined));
    obj.scrollY = median(runs.map(r => r.scrollY).filter(v => v !== undefined));
    if (runs.some(r => r.noScroll)) obj.noScroll = true;
    out[sc] = obj;
  }
  return out;
}

main().catch(e => { console.error(e); process.exit(1); });
