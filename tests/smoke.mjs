// RepRise behaviour tests: run the real app in headless Chrome and check the things that went wrong before.
// Run: npm test   (needs Chrome; set CHROME_PATH if it isn't at a usual place)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = join(process.cwd(), 'www');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  if (path.includes('..')) { res.writeHead(400); return res.end(); }
  try { const body = await readFile(join(ROOT, path || 'index.html')); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, r));
const URL0 = `http://127.0.0.1:${server.address().port}/index.html`;

const chrome = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && existsSync(p));
if (!chrome) { console.error('No Chrome found. Set CHROME_PATH.'); process.exit(1); }
const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox'] });

// A returning user: setup done, light theme, no Vyora-only migrations pending.
const SETTINGS = { onboarded: true, gymOnboard: 1, gymInit: 1, v55: 1, v80: 1, notifAsked: true, theme: 'light', name: 'Test', hx: { race: '', five: '', eq: ['Wall ball', 'Sandbag'] } };
let failures = 0;
import { appendFileSync } from 'node:fs';
const dbg = m => { if (process.env.DEBUG) appendFileSync('/tmp/smoke.log', m + '\n'); };
const ok = (cond, name, extra = '') => { dbg(name); console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' · ' + extra : ''}`); if (!cond) failures++; };

async function app(settings = SETTINGS) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(s => { if (!localStorage.getItem('kw_settings')) localStorage.setItem('kw_settings', s); }, JSON.stringify(settings));
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(/raw\.githubusercontent|tile\.openstreetmap|fonts\.g/, r => r.abort());
  await page.goto(URL0); await page.waitForTimeout(2500);
  await page.evaluate(() => document.querySelectorAll('.backdrop').forEach(x => x.remove()));
  return { ctx, page, errors };
}

try {
  // 1. Boots as RepRise with the new Home
  {
    const { ctx, page, errors } = await app();
    ok(await page.evaluate(() => window.APP_MODE === 'gym' && document.title === 'RepRise'), 'boots as RepRise');
    ok(await page.locator('.rhero').count() === 1, 'Home shows one Today card');
    ok(await page.locator('.dock .dk').count() === 4, 'dock has four tabs');
    for (const tab of ['gx', 'gp', 'gs', 'gh']) { dbg('tab ' + tab); await page.evaluate(t => document.querySelector(`[data-dest="${t}"]`).click(), tab); await page.waitForTimeout(600); }
    ok(errors.length === 0, 'no script errors across the four tabs', errors.join(' | '));
    await ctx.close();
  }

  // 2. Backup checks: damaged records are refused before anything changes (audit F07)
  {
    const { ctx, page } = await app();
    const r = await page.evaluate(async () => {
      const bad = { app: 'vyora', version: 1, log: [null], plan: { 1: 5 }, settings: [], customEx: { a: 1 } };
      const good = { app: 'vyora', version: 1, log: [{ id: 'a', date: '2026-12-01', title: 'X', dur: 60 }], plan: null, settings: {}, customEx: [] };
      const before = log.length;
      const pr = restoreFromText(JSON.stringify(bad));
      await new Promise(r => setTimeout(r, 400));
      const box = document.querySelector('.backdrop .btn.primary'); const msg = (document.querySelector('.backdrop') || {}).textContent || '';
      if (box) box.click();
      const res = await pr;
      return { msg, probs: backupProblems(bad), goodProbs: backupProblems(good), res, unchanged: log.length === before, path: backupProblems({ files: { '../etc/x': 'a' } }) };
    });
    ok(r.probs.length >= 3, 'damaged backup records are found', r.probs.join('; '));
    ok(r.goodProbs.length === 0, 'a good backup passes the checks');
    ok(r.res === 'fail' && r.unchanged && /damaged/i.test(r.msg), 'a damaged backup changes nothing and says why');
    ok(r.path.length === 1, 'photo paths outside the app folders are refused');
    await ctx.close();
  }

  // 3. A run that can't be saved stays as a draft; retry saves exactly one (audit F04)
  {
    const { ctx, page } = await app();
    const r = await page.evaluate(() => {
      const real = Storage.prototype.setItem; const n0 = log.length;
      const entry = { id: 'run-test', date: dkey(new Date()), at: Date.now(), title: 'Run · 1.00 km', kind: 'route', rkind: 'run', dur: 400, dist: 1000, route: [] };
      Storage.prototype.setItem = function (k, v) { if (k === 'kw_log') throw new Error('QuotaExceededError'); return real.call(this, k, v); }; // phone storage full
      const first = Route.commitRoute(entry);
      const draft = !!DB.get('routedraft', null), n1 = log.length;
      document.querySelectorAll('.backdrop').forEach(x => x.remove());
      Storage.prototype.setItem = real;
      const second = Route.commitRoute(entry);
      document.querySelectorAll('.screen.routescr').forEach(x => x.remove());
      return { first, draft, n1, n0, second, n2: log.filter(x => x.id === 'run-test').length, draftAfter: !!DB.get('routedraft', null) };
    });
    ok(r.first === false && r.draft && r.n1 === r.n0, 'failed run save keeps a draft and claims nothing');
    ok(r.second === true && r.n2 === 1 && !r.draftAfter, 'retry saves the run exactly once');
    await ctx.close();
  }

  // 4. Laps survive minimising the run screen (audit F05)
  {
    const { ctx, page } = await app();
    const lap = await page.evaluate(async () => {
      let pts = [];
      P.Place = { status: async () => ({ granted: true, routeRunning: false }), requestPermission: async () => ({ granted: true }), startRoute: async () => ({}),
        routeStatus: async () => ({ route: JSON.stringify({ kind: 'run', start: Date.now() - 60000, dist: 500, pts }) }), current: async () => null, stopRoute: async () => ({ route: '{}' }) };
      await Route.start('run', { hyrox: true, planRef: 'hx-r2', planName: 'HYROX Run 2' });
      await new Promise(r => setTimeout(r, 300));
      document.querySelector('.routescr [data-a="lap"]').click(); document.querySelector('.routescr [data-a="lap"]').click();
      document.querySelector('.routescr [data-a="min"]').click();
      P.Place.status = async () => ({ granted: true, routeRunning: true });
      await Route.resumeIfRunning(); await new Promise(r => setTimeout(r, 300));
      const t = document.querySelector('#rlap').textContent; const s = DB.get('routesession', null);
      return { t, laps: s && s.laps.length, plan: s && s.planRef };
    });
    ok(/Lap 2/.test(lap.t) && lap.laps === 2, 'two laps are still two laps after minimise and reopen', lap.t);
    ok(lap.plan === 'hx-r2', 'the run keeps its planned session');
    await ctx.close();
  }

  // 5. Lighter weeks and missing equipment really change the session (audit F06)
  {
    const { ctx, page } = await app();
    const r = await page.evaluate(() => {
      const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7) - 21); // week 4
      S.hxStart = dkey(mon);
      const a = Rep.adapt(Coach.byId('hx-a'));
      const squat = a.w.blocks.find(b => b.items[0].name === 'Squat');
      const sled = a.w.blocks.some(b => b.items.some(i => i.name === 'Sled Push'));
      S.hxStart = dkey(new Date(Date.now() - 864e5)); // week 1
      const b = Rep.adapt(Coach.byId('hx-b'));
      return { rounds: squat && squat.rounds, sled, changes: a.changes, pull: b.changes.join(' | ') };
    });
    ok(r.rounds === 2, 'week 4 cuts Squat to 2 sets', `rounds ${r.rounds}`);
    ok(!r.sled && r.changes.some(c => /Sled Push/.test(c)), 'no sled: Sled Push is swapped and listed', r.changes.join(' | '));
    ok(/Sled Pull/.test(r.pull), 'no sled: Sled Pull is swapped in week 1 too');
    await ctx.close();
  }

  // 6. Swapping an exercise mid-workout saves what was actually done (audit F02)
  {
    const { ctx, page } = await app();
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const w = { id: 'swap-test', name: 'Swap test', warm: false, cool: false, blocks: [{ id: 'b1', kind: 'single', rounds: 2, rest: 5, gap: 0, items: [{ name: 'Squat', reps: 5, time: null, w: 20, backup: 'Leg Press' }] }] };
      Coach.play(w); await wait(400);
      const btn = a => document.querySelector(`.coach [data-a="${a}"]`);
      let swapped = false;
      for (let i = 0; i < 30 && document.querySelector('.coach'); i++) {
        if (document.querySelector('.coach .cdone')) break;
        if (btn('done')) { btn('done').click(); await wait(250); if (!swapped && btn('busy')) { btn('busy').click(); swapped = true; await wait(250); } continue; }
        if (btn('next')) btn('next').click(); else if (btn('skip')) btn('skip').click();
        await wait(250);
      }
      const e = log.filter(x => x.title === 'Swap test').pop();
      return { swapped, ex: e ? e.exercises.map(x => `${x.name}:${x.sets.length}${x.planned ? ' (planned ' + x.planned + ')' : ''}`) : null, tpl: w.blocks[0].items[0].name, dur: e && e.dur, elapsed: e && e.elapsed };
    });
    ok(r.ex && r.ex.includes('Squat:1') && r.ex.some(x => /^Leg Press:1 \(planned Squat\)/.test(x)), 'history names the exercises actually done', JSON.stringify(r.ex));
    ok(r.tpl === 'Squat', 'the saved workout itself is not changed by a swap');
    ok(r.dur != null && r.elapsed != null && r.dur <= r.elapsed, 'active time and total time are both saved', `${r.dur}s active · ${r.elapsed}s total`);
    await ctx.close();
  }

  // 7. Each workout gets its own cool-down and warm-up
  {
    const { ctx, page } = await app();
    const r = await page.evaluate(() => {
      const phase = (w, p) => Coach.buildSteps(w).filter(s => s.phase === p).map(s => s.name).join(', ');
      const a = Coach.byId('hx-a'), b = Coach.byId('hx-b');
      return { coolA: phase(a, 'Cool-down'), coolB: phase(b, 'Cool-down'), warmA: phase(a, 'Warm-up'), again: phase(a, 'Cool-down') };
    });
    ok(r.coolA && r.coolB && r.coolA !== r.coolB, 'lower and upper days get different cool-downs', `A: ${r.coolA} | B: ${r.coolB}`);
    ok(/Stretch|Pose/.test(r.coolB) && /Chest|Back|Biceps|Tricep/.test(r.coolB), 'upper day stretches the upper body');
    ok(/Squat$/.test(r.warmA), 'warm-up ends by rehearsing the first lift', r.warmA);
    ok(r.again === r.coolA, 'the same workout keeps the same cool-down');
    await ctx.close();
  }

  // 8. Sled, carries and holds are timed
  {
    const { ctx, page } = await app();
    const r = await page.evaluate(() => {
      const it = n => { for (const id of ['hx-a', 'hx-b', 'hx-c']) for (const b of Coach.byId(id).blocks) for (const i of b.items) if (i.name === n) return i; };
      return { push: it('Sled Push'), pull: it('Sled Pull'), def: Moves.get('Sled Push').def, carry: Moves.get('Farmer Carry').def, squat: Moves.get('Squat').def };
    });
    ok(r.push && r.push.time > 0 && !r.push.reps && r.pull && r.pull.time > 0 && !r.pull.reps, 'plan sled sets are in seconds');
    ok(r.def.time > 0 && r.carry.time > 0 && r.squat.reps > 0, 'sled and carries default to seconds, lifts to reps');
    await ctx.close();
  }
} finally {
  await browser.close(); server.close();
}
console.log(failures ? `\n${failures} test(s) failed` : '\nAll tests passed');
process.exit(failures ? 1 : 0);
