/* RepRise (8.3): the gym-only app built from the same code as Vyora (window.APP_MODE === 'gym').
   New screens: Home (week strip with lift/run/rest key, today's session, this week, plan card), Exercises (3D library),
   HYROX plan (12 weeks), first-run setup with "Restore my Vyora backup". Every older gym screen is reused as it is:
   Workouts, Calendar, Health, Progress and Settings. Uses app.js helpers ($, el, esc, ic, view, go, sheet, S, log, plan…). */
'use strict';

const Rep = (() => {
  if (GYM) document.title = 'RepRise';
  if (!GYM) return { on: false, render() {}, after() {}, start() {}, onboard() {} };
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const RUNS = new Set(['hx-r1', 'hx-r2']);
  const mondayOf = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  /* ---------- the HYROX plan: which week and phase you are in ---------- */
  const PHASES = [
    [1, 3, 'Base', 'Learn the lifts; 2–3 good reps left in every set', 'Tue run-walk up to 45 min · Sat 4 × 500 m + station'],
    [4, 4, 'Lighter week', 'Same lifts, 2 sets instead of 3–4', 'Cut run time by about a third'],
    [5, 7, 'Build', 'Add 2.5 kg when every set hits the top of its range', 'Tue up to 55 min · Sat 5 × 800 m + station'],
    [8, 8, 'Lighter week', 'As week 4', 'As week 4'],
    [9, 11, 'HYROX-specific', 'Sled to race weight; longer unbroken lunges and wall balls', 'Tue 60 min · Sat 6–8 × 1 km at goal pace'],
    [12, 12, 'Test week', 'Two light lift days only', 'Saturday: half-race test, 4 × 1 km + 4 stations'],
  ];
  const hxStart = () => { if (!S.hxStart) { S.hxStart = dkey(mondayOf(new Date())); saveSettings(); } return new Date(S.hxStart + 'T00:00:00'); };
  const weekNo = () => Math.max(1, Math.floor((mondayOf(new Date()) - mondayOf(hxStart())) / (7 * 864e5)) + 1);
  const phaseOf = w => PHASES.find(p => w >= p[0] && w <= p[1]) || PHASES[PHASES.length - 1];
  const hasHyrox = () => plan && Object.values(plan).some(d => d && (d.items || []).some(i => /^hx-/.test(i.ref || '')));

  /* ---------- plan days ---------- */
  const itemOf = d => { const day = plan && plan[d.getDay()]; return day && !day.rest && day.items && day.items[0] ? day.items[0] : null; };
  const kindOf = it => !it ? 'rest' : (RUNS.has(it.ref) || /run/i.test(it.name || '')) ? 'run' : 'lift';
  // Done = a matching guided workout or a linked GPS run that covers the whole session.
  // A GPS run linked to a run + core session counts as part done (partOn) until the rest is logged.
  const doneOn = (it, k) => log.some(x => x.date === k && (it ? ((x.wk === it.ref && !x.part) || x.title === it.name) : true));
  const partOn = (it, k) => !!it && !doneOn(it, k) && log.some(x => x.date === k && x.wk === it.ref && x.part);
  const anyOn = k => log.some(x => x.date === k);
  const wkOf = it => it && it.type === 'wk' ? Coach.byId(it.ref) : null;
  const minsOf = it => { const w = wkOf(it); return w ? Math.round(Coach.estSec(w) / 60) : null; };
  const movesOf = it => { const w = wkOf(it); return w ? w.blocks.reduce((n, b) => n + b.items.length, 0) : 0; };
  const firstMove = it => { const w = wkOf(it); if (!w) return null; for (const b of w.blocks) for (const x of b.items) if (Ex3D.idFor(x.name)) return x.name; return null; };
  const shortName = it => String(it ? it.name : '').replace(/^HYROX\s*(A|B|C|Run \d)\s*·\s*/i, '');
  const art = it => { const n = firstMove(it); const id = n && Ex3D.idFor(n); return id ? Ex3D.posterHtml(id) : ''; };
  let pick = null; // the day shown in Home's session card (null = today)

  /* ---------- Home: one Today card, a weekly summary, the week list, then everything else ---------- */
  const weekMins = mon => Math.round(log.filter(x => x.date >= dkey(mon) && x.date < dkey(addDays(mon, 7))).reduce((a, x) => a + (x.dur || 0), 0) / 60);
  const monthSessions = now => { const p = dkey(now).slice(0, 7); return log.filter(x => x.date.startsWith(p) && x.kind !== 'steps').length; };
  const ring = (pct, size = 92) => { const r = size / 2 - 8, c = 2 * Math.PI * r; return `<svg class="rring" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rr0"/>${pct ? '' : '<!--'}<circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rr1" stroke-dasharray="${(c * pct / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>${pct ? '' : '-->'}<text x="50%" y="50%" dy=".35em" text-anchor="middle">${pct}%</text></svg>`; };
  function home() {
    const now = new Date(), today = dkey(now), mon = mondayOf(now);
    const days = [...Array(7)].map((_, i) => addDays(mon, i));
    const sel = pick ? new Date(pick + 'T00:00:00') : now; const selK = dkey(sel);
    const it = itemOf(sel), kind = kindOf(it), st = computeStats();
    const planned = days.filter(d => itemOf(d)), doneN = planned.filter(d => doneOn(itemOf(d), dkey(d))).length;
    const pct = planned.length ? Math.round(doneN / planned.length * 100) : 0;
    const dayBtn = d => {
      const k = dkey(d), i = itemOf(d), kd = kindOf(i), past = k < today, dn = i ? doneOn(i, k) : anyOn(k), pt = partOn(i, k);
      const state = dn ? 'done' : pt ? 'part' : past && i ? 'missed' : '';
      return `<button class="gday ${k === selK ? 'sel' : ''} ${k === today ? 'today' : ''} ${state}" data-gday="${k}" aria-pressed="${k === selK}" aria-label="${DAYS[d.getDay()]} ${d.getDate()}: ${kd === 'rest' ? 'rest day' : kd + (dn ? ', done' : pt ? ', part done' : state === 'missed' ? ', missed' : '')}">
        <span class="gdw">${DAYS[d.getDay()]}</span><b>${d.getDate()}</b><i class="gdot ${kd}">${dn ? ic('check') : ''}</i></button>`;
    };
    const dn = it && doneOn(it, selK), pt = it && partOn(it, selK);
    const label = selK === today ? "Today's workout" : `${DAYS[sel.getDay()]}, ${sel.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
    const hero = it ? `<section class="rhero ${kind}" aria-label="${esc(label)}">
        <span class="rhart" aria-hidden="true">${art(it)}</span>
        <span class="rhlab">${esc(label)}${dn ? ' · done' : pt ? ' · run done, core to go' : ''}</span>
        <h2>${esc(shortName(it))}</h2>
        <p>${minsOf(it) ? minsOf(it) + ' min' : ''}${movesOf(it) ? ' · ' + movesOf(it) + ' exercises' : ''}</p>
        <div class="rhbtns"><button class="rhgo" data-gstartday="${selK}">${ic('play')}${dn ? 'Do it again' : pt ? 'Finish the session' : 'Start workout'}</button>
          ${kind === 'run' ? `<button class="rhgps" data-grun="${it.ref === 'hx-r2' ? 'hyrox' : 'run'}" data-gref="${esc(it.ref || '')}" data-gname="${esc(it.name || '')}">${ic('run')}GPS run</button>` : ''}</div>
      </section>`
      : `<section class="rhero rest" aria-label="Rest day"><span class="rhlab">${esc(label)}</span><h2>Rest day</h2><p>A 20–30 min walk and 15 min of mobility</p>
        <div class="rhbtns"><button class="rhgo" data-gyoga>${ic('leaf')}Mobility</button></div></section>`;
    const row = d => {
      const i = itemOf(d); if (!i) return '';
      const k = dkey(d), d1 = doneOn(i, k), p1 = partOn(i, k), mins = minsOf(i), mv = movesOf(i);
      return `<button class="rrow ${d1 ? 'done' : ''}" data-gopen="${k}"><span class="rrart" aria-hidden="true">${art(i)}</span>
        <span class="rrtx"><b>${esc(shortName(i))}</b><small>${k === today ? 'Today' : DAYS[d.getDay()]}${mins ? ' · ' + mins + ' min' : ''}${mv ? ' · ' + mv + ' exercises' : ''}${d1 ? ' · done' : p1 ? ' · part done' : k < today ? ' · missed' : ''}</small></span>
        <span class="rrgo" aria-hidden="true">${d1 ? ic('check') : ic('chevR')}</span></button>`;
    };
    const wn = weekNo(), ph = phaseOf(wn);
    view.innerHTML = `<div class="page ghome">
      <div class="ghead"><h1>Ready to rise${S.name ? `, <span>${esc(S.name)}</span>` : ''}?</h1>
        <span class="gstreak" aria-label="${st.cur} day streak">${ic('flame')}${st.cur}</span></div>
      <div class="gdays" role="group" aria-label="This week">${days.map(dayBtn).join('')}</div>
      ${hero}
      <div class="rstats">
        <div><span>${ic('flame')}<b>${st.cur}</b></span><small>Day streak</small></div>
        <div><span>${ic('calendar')}<b>${monthSessions(now)}</b></span><small>Sessions this month</small></div>
        <div><span>${ic('clock')}<b>${weekMins(mon)}</b></span><small>Minutes this week</small></div>
      </div>
      ${planned.length ? `<section class="rgoal" aria-label="Weekly goal: ${doneN} of ${planned.length} workouts">${ring(pct)}
        <div><b>Weekly goal</b><small>${doneN} of ${planned.length} workouts</small>
        <div class="rchk" aria-hidden="true">${planned.map(d => { const k = dkey(d), i = itemOf(d); return `<i class="${doneOn(i, k) ? 'y' : partOn(i, k) ? 'p' : k < today ? 'm' : ''}">${doneOn(i, k) ? ic('check') : ''}</i>`; }).join('')}</div></div></section>
      <div class="gsect"><h2>Your week</h2><button class="linkbtn" data-gplan>See plan</button></div>
      <div class="rlist">${days.map(row).join('')}</div>`
      : `<button class="nudge" data-geditplan><b>Plan your week</b><span>Pick a workout for each training day.</span></button>`}
      ${hasHyrox() ? `<button class="rplan" data-gplan><span><b>HYROX 5-day plan</b><small>Week ${Math.min(wn, 12)} of 12 · ${esc(ph[2])}</small></span>
        <span class="gprog" aria-hidden="true"><i style="width:${Math.round(Math.min(wn, 12) / 12 * 100)}%"></i></span>${ic('chevR')}</button>` : ''}
      <div class="gsect"><h2>More training</h2></div>
      <div class="gtiles">
        <button data-grun="run">${ic('run')}<b>Outdoor run</b><small>GPS, pace, laps</small></button>
        <button data-gyoga>${ic('leaf')}<b>Yoga &amp; mobility</b><small>Guided routines</small></button>
        <button data-tab="timers">${ic('dumbbell')}<b>All workouts</b><small>Templates, builder, programs</small></button>
        <button data-tab="g-lib">${ic('cube')}<b>3D exercises</b><small>680 moves</small></button>
      </div>
    </div>`;
  }

  /* ---------- Progress: this week's summary on top of the existing charts ---------- */
  function progressTop() {
    const now = new Date(), mon = mondayOf(now), lastMon = addDays(mon, -7);
    const inWeek = (x, m) => x.date >= dkey(m) && x.date < dkey(addDays(m, 7)) && x.kind !== 'steps';
    const thisW = log.filter(x => inWeek(x, mon)), lastW = log.filter(x => inWeek(x, lastMon));
    const perDay = [...Array(7)].map((_, i) => { const k = dkey(addDays(mon, i)); return Math.round(log.filter(x => x.date === k && x.kind !== 'steps').reduce((a, x) => a + (x.dur || 0), 0) / 60); });
    const mx = Math.max(30, ...perDay);
    const diff = lastW.length ? Math.round((thisW.length - lastW.length) / lastW.length * 100) : null;
    const allMins = Math.round(log.reduce((a, x) => a + (x.kind === 'steps' ? 0 : x.dur || 0), 0) / 60);
    let wkStreak = 0; for (let m = new Date(mon); ; m = addDays(m, -7)) { if (log.some(x => inWeek(x, m))) wkStreak++; else if (dkey(m) !== dkey(mon)) break; if (wkStreak > 520) break; }
    const prs = log.filter(x => (x.prs || []).length).sort((a, b) => b.at - a.at).slice(0, 2);
    return `<div class="rprog">
      <section class="rpsum"><div class="rpsh"><div><b class="rpbig">${thisW.length}</b> <b>workout${thisW.length === 1 ? '' : 's'}</b><small>This week${diff != null ? ` · ${diff >= 0 ? '+' : ''}${diff}% vs last week` : ''}</small></div></div>
        <div class="rpbars" role="img" aria-label="Active minutes per day this week: ${perDay.join(', ')}">${perDay.map((v, i) => `<span><i style="height:${Math.max(4, Math.round(v / mx * 100))}%" class="${v ? '' : 'z'}"></i><small>${DAYS[(i + 1) % 7]}</small></span>`).join('')}</div>
        <p class="hint" style="margin:6px 0 0">Bars show active minutes (pauses not counted).</p></section>
      <div class="rptiles"><div>${ic('clock')}<b>${allMins >= 60 ? Math.floor(allMins / 60) + 'h ' + (allMins % 60) + 'm' : allMins + 'm'}</b><small>Total training time</small></div>
        <div>${ic('flame')}<b>${wkStreak} week${wkStreak === 1 ? '' : 's'}</b><small>Weeks in a row with training</small></div></div>
      ${prs.length ? `<div class="gsect"><h2>Recent personal records</h2></div><div class="rlist">${prs.map(x => `<div class="rrow"><span class="rrart rpr" aria-hidden="true">${ic('trophy') || ic('star')}</span><span class="rrtx"><b>${esc(x.prs[0])}</b><small>${esc(shortDate(x.at))}${x.prs.length > 1 ? ` · +${x.prs.length - 1} more` : ''}</small></span></div>`).join('')}</div>` : ''}
    </div>`;
  }

  /* ---------- Exercises: the 3D library as a page ---------- */
  const GROUPS = [['all', 'All'], ['legs', 'Legs'], ['back', 'Back'], ['chest', 'Chest'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['core', 'Core'], ['hyrox', 'HYROX']];
  const GRX = { legs: /quad|hamstring|glute|calf|calves|adductor|abductor|hip|soleus|tibialis/i, back: /lat|trap|rhomboid|erector|lower back|upper back|teres/i, chest: /pec|chest/i,
    shoulders: /delt|shoulder|rotator/i, arms: /bicep|tricep|forearm|brachi/i, core: /ab|oblique|core|transverse|serratus/i };
  const HYROX_IDS = new Set(['sled-push-pull', 'sled-pull', 'wall-ball', 'walking-lunge', 'long-run', 'treadmill-run', 'running-intervals', 'farmers-walk', 'kettlebell-swing', 'burpee', 'box-jump', 'broad-jump']);
  let lib = { q: '', g: 'all', n: 40 };
  async function library() {
    view.innerHTML = `<div class="page glib"><div class="gtitle"><h1>Exercises</h1><small>680 in 3D</small></div>
      <label class="gsearch">${ic('search')}<input id="gq" type="search" placeholder="Search exercises" aria-label="Search exercises" value="${esc(lib.q)}" autocomplete="off"></label>
      <div class="gfil" role="group" aria-label="Filter by muscle">${GROUPS.map(([k, n]) => `<button data-gg="${k}" class="${lib.g === k ? 'on' : ''}" aria-pressed="${lib.g === k}">${n}</button>`).join('')}</div>
      <div class="ggrid" id="ggrid"><div class="empty" style="grid-column:1/-1">Loading…</div></div></div>`;
    const j = await Ex3D.ready(); if (currentTab !== 'g-lib') return;
    if (!j) { $('#ggrid').innerHTML = '<div class="empty" style="grid-column:1/-1"><b>Couldn\'t open the library</b>Try again in a moment.</div>'; return; }
    drawLib(j);
    $('#gq').addEventListener('input', e => { lib.q = e.target.value; lib.n = 40; drawLib(j); });
  }
  function drawLib(j) {
    const t = lib.q.toLowerCase().split(/\s+/).filter(Boolean);
    const all = Object.entries(j.ex).filter(([id, e]) => {
      const txt = (e.n + ' ' + e.m.map(m => m[0]).join(' ')).toLowerCase();
      if (!t.every(w => txt.includes(w))) return false;
      if (lib.g === 'hyrox') return HYROX_IDS.has(id) || /sled|wall ball|burpee|farmer|lunge|run/i.test(e.n);
      if (lib.g !== 'all') return e.m.slice(0, 2).some(m => GRX[lib.g].test(m[0]));
      return true;
    }).map(([id, e]) => ({ id, n: e.n, m: e.m.slice(0, 2).map(m => m[0]).join(' · '), p: Ex3D.posterHtml(id) }))
      .sort((a, b) => (b.p ? 1 : 0) - (a.p ? 1 : 0) || a.n.localeCompare(b.n));
    const box = $('#ggrid'); if (!box) return;
    box.innerHTML = all.slice(0, lib.n).map(x => `<button class="gtile" data-gex="${x.id}"><span class="gtart" aria-hidden="true">${x.p || ic('cube')}</span><span class="gtx"><b>${esc(x.n)}</b><small>${esc(x.m)}</small></span></button>`).join('')
      + (all.length > lib.n ? `<button class="btn gmore" data-gmore style="grid-column:1/-1">Show more (${all.length - lib.n} left)</button>` : '')
      + (all.length ? '' : '<div class="empty" style="grid-column:1/-1"><b>No match</b>Try another word or filter.</div>');
  }

  /* ---------- HYROX plan screen ---------- */
  function openPlan() {
    const wn = weekNo();
    const rows = [...Array(12)].map((_, i) => { const w = i + 1, p = phaseOf(w); return `<div class="gpw ${w === wn ? 'now' : ''} ${w < wn ? 'past' : ''} ${/Lighter|Test/.test(p[2]) ? 'light' : ''}">
      <span class="gpn">${w}</span><span class="gpx"><b>${esc(p[2])}${w === wn ? ' · this week' : ''}</b><small>${esc(p[3])}</small><small>${esc(p[4])}</small></span>
      <span class="gpd">${addDays(mondayOf(hxStart()), i * 7).toLocaleDateString([], { day: 'numeric', month: 'short' })}</span></div>`; }).join('');
    const race = S.hx && S.hx.race ? Math.ceil((new Date(S.hx.race + 'T00:00:00') - new Date()) / 864e5) : null;
    const wk = [1, 2, 3, 4, 5, 6, 0].map(d => { const day = plan && plan[d]; const i = day && !day.rest && day.items && day.items[0];
      return `<div class="gpday"><span>${DAYS[d]}</span><b>${i ? esc(shortName(i)) : 'Rest'}</b>${i ? `<button class="linkbtn" data-gwk="${esc(i.ref || '')}">Open</button>` : ''}</div>`; }).join('');
    const scr = el(`<section class="screen gplanscr"><div class="topbar"><button class="round-btn" data-a="close" aria-label="Back">${ic('chevL')}</button><h1>HYROX 5-day plan</h1></div>
      <div class="page">
        <p class="sub" style="margin:0 0 12px">${wn > 12 ? 'Plan finished' : `Week ${wn} of 12 · ${esc(phaseOf(wn)[2])}`}${race != null ? ` · ${race >= 0 ? race + ' days to your race' : 'race day passed'}` : ''}</p>
        ${wn > 12 ? `<div class="block" style="padding:14px 16px"><b>You finished the 12 weeks.</b><p class="sub" style="margin:4px 0 10px">Start a new block from week 1 with heavier starting weights, or keep training the same week while you decide.</p><button class="btn primary" data-a="again">Start a new 12 weeks</button></div>` : ''}
        <div class="sect">Your week</div><div class="block gpweek">${wk}</div>
        <div class="sect">12 weeks</div><div class="block gpweeks">${rows}</div>
        <div class="btns two"><button class="btn" data-a="start">Change start week</button><button class="btn" data-a="edit">Edit weekly plan</button></div>
        <p class="hint">Weeks 4, 8 and 12 are lighter on purpose: when you start a plan workout in those weeks, the app offers a version with 2 sets per lift and shorter runs. Missing equipment from "About your training" is swapped the same way. You always see the changes first and can pick the full workout.</p>
      </div></section>`);
    layer.appendChild(scr);
    const unback = pushBack(() => close()); const close = () => { unback(); scr.remove(); };
    scr.addEventListener('click', async e => {
      const b = e.target.closest('[data-a],[data-gwk]'); if (!b) return; tap();
      if (b.dataset.gwk) { const w = Coach.byId(b.dataset.gwk); if (w) startAdapted(w); return; }
      if (b.dataset.a === 'close') return close();
      if (b.dataset.a === 'edit') { close(); return openPlanEditor(); }
      if (b.dataset.a === 'again') { S.hxStart = dkey(mondayOf(new Date())); saveSettings(); close(); openPlan(); if (currentTab === 'g-home') render(); return; }
      if (b.dataset.a === 'start') {
        const v = await promptText('Which week are you in now?', { placeholder: '1 to 12', ok: 'Save', type: 'number' }); const n = parseInt(v, 10);
        if (!(n >= 1 && n <= 12)) return;
        S.hxStart = dkey(addDays(mondayOf(new Date()), -(n - 1) * 7)); saveSettings(); close(); openPlan(); if (currentTab === 'g-home') render();
      }
    });
  }

  /* ---------- This week's version of a plan workout ----------
     Lighter weeks (4 and 8) and the test week (12): 2 sets per lift, one round less, runs cut by a third.
     Missing equipment (from "About your training"): the station is swapped for a move your gym can do.
     Returns the changed copy and a plain list of what changed, shown before you start (you can still pick the full version). */
  const SWAPS = [
    ['Sled', /^Sled Push$/i, ['Walking Lunge', 'Barbell Reverse Lunge'], { reps: 20 }, 'no sled'],
    ['Sled', /^Sled Pull$/i, ['Barbell Row', 'Chest-Supported Row'], { reps: 12 }, 'no sled'],
    ['Wall ball', /^Wall Ball$/i, ['Dumbbell Thruster', 'Barbell Thruster'], {}, 'no wall ball'],
    ['Sandbag', /^Sandbag Walking Lunge$/i, ['Walking Lunge'], {}, 'no sandbag: hold dumbbells'],
  ];
  function adapt(w) {
    if (!w || !/^hx-/.test(w.id || '')) return { w, changes: [] };
    const out = clone(w), changes = [], wn = weekNo(), ph = phaseOf(Math.min(wn, 12)), light = /Lighter|Test/.test(ph[2]);
    const eq = S.hx && Array.isArray(S.hx.eq) && S.gymOnboard ? new Set(S.hx.eq) : null;
    const known = n => !Moves.isKnown || Moves.isKnown(n);
    const swapItem = it => {
      if (!eq) return;
      const sw = SWAPS.find(([need, re]) => !eq.has(need) && re.test(it.name || '')); if (!sw) return;
      const to = sw[2].find(known); if (!to) return;
      changes.push(`${it.name} → ${to} (${sw[4]})`); it.name = to; if (sw[3].reps) { it.reps = sw[3].reps; it.time = null; }
    };
    out.blocks.forEach(b => {
      if (light) {
        // A single block's rounds are its sets; supersets and circuits lose one round.
        if (b.kind === 'single') { if ((b.rounds || 0) > 2 && !/run|stride/i.test(b.items[0].name || '')) b.rounds = 2; }
        else if ((b.rounds || 0) > 1) b.rounds -= 1;
        b.items.forEach(it => { if (/run/i.test(it.name || '') && it.time > 300) it.time = Math.round(it.time * 2 / 3 / 60) * 60; });
      }
      b.items.forEach(swapItem);
    });
    if (light) changes.unshift(`${ph[2]} (week ${Math.min(wn, 12)}): 2 sets per lift, one round less, runs about a third shorter`);
    return { w: out, changes };
  }
  async function startAdapted(w) {
    const ad = adapt(w);
    if (!ad.changes.length) return Coach.openDetail(w);
    const v = await confirmBox("This week's version", ad.changes.join('\n'), [{ label: "Use this week's version", cls: 'primary', value: 'ad' }, { label: 'Use the full workout', cls: 'ghost', value: 'full' }]);
    if (!v) return;
    return Coach.openDetail(v === 'ad' ? ad.w : w);
  }

  /* ---------- the dock's Start button: today's session, or a choice ---------- */
  function start() {
    const it = itemOf(new Date());
    if (it && !doneOn(it, dkey(new Date()))) return startPlanItem(it);
    if (typeof openStartSheet === 'function') return openStartSheet();
    go('timers');
  }

  /* ---------- first run: restore a Vyora backup or set up fresh ---------- */
  function onboard(force) {
    if (S.gymOnboard && !force) { if (S.onboarded && !$('#layer > .screen')) Coach.offerResume(); return; }
    let eq = new Set((S.hx && S.hx.eq) || []), five = (S.hx && S.hx.five) || '', race = (S.hx && S.hx.race) || '';
    const scr = el(`<section class="screen gonb" role="dialog" aria-label="Set up RepRise"><div class="page">
      <div class="gonbhero" aria-hidden="true"><img class="gonbmark" src="brand/reprise-mark.png" alt=""><span class="gonbart">${(() => { const i3 = Ex3D.idFor('Squat'); return i3 ? Ex3D.posterHtml(i3) : ''; })()}</span></div>
      <div id="o1" ${force ? 'hidden' : ''}><h1>Welcome to RepRise</h1><p class="sub">Your workouts, plan and progress in one place, with 3D exercise demos.</p>
        <button class="gbig" data-o="fresh">${ic('plus')}<span><b>Start fresh</b><small>Your HYROX 5-day plan is ready to go.</small></span></button>
        <button class="gbig ghost" data-o="restore">${ic('download')}<span><b>Import from Vyora</b><small>Have a Vyora backup file? Bring in your plan, workouts, history, body weight and steps. Money and Life stay in Vyora.</small></span></button>
        <p class="hint" id="orestmsg" aria-live="polite"></p></div>
      <div id="o2" ${force ? '' : 'hidden'}><h1>About your training</h1><p class="sub">Missing equipment is swapped in your plan workouts, and you see each change before you start. Race date and 5 km time are for the countdown and your notes; they don't change the workouts. Edit any time in Profile.</p>
        <label class="gfld"><span>Race date (optional)</span><input type="date" id="orace" value="${esc(race)}"></label>
        <div class="gfld"><span>Your 5 km time now</span><div class="gchips" data-grp="five">${['Under 25 min', '25–30 min', 'Over 30 min', 'Don\'t know'].map(x => `<button data-v="${esc(x)}" class="${five === x ? 'on' : ''}" aria-pressed="${five === x}">${esc(x)}</button>`).join('')}</div></div>
        <div class="gfld"><span>What your gym has</span><div class="gchips" data-grp="eq">${['Sled', 'Wall ball', 'Sandbag', 'SkiErg', 'Rower', 'Air bike'].map(x => `<button data-v="${x}" class="${eq.has(x) ? 'on' : ''}" aria-pressed="${eq.has(x)}">${x}</button>`).join('')}</div></div>
        <p class="hint" id="oswap"></p>
        <button class="btn primary big" data-o="done">${ic('check')}Done</button></div>
    </div></section>`);
    layer.appendChild(scr);
    const swapHint = () => { const miss = ['Sled', 'Wall ball', 'Sandbag'].filter(x => !eq.has(x)); $('#oswap', scr).textContent = miss.length ? `Not ticked: ${miss.join(', ')}. Those stations get a gym swap in your plan workouts. Try the real equipment 2–3 times before a race.` : 'Your plan workouts use the real stations.'; };
    swapHint();
    const finish = () => {
      S.hx = { race: $('#orace', scr).value || '', five, eq: [...eq] }; S.gymOnboard = 1; S.onboarded = true; hxStart(); saveSettings();
      scr.remove(); if (currentTab === 'g-home') render();
    };
    scr.addEventListener('click', async e => {
      const c = e.target.closest('[data-grp] button');
      if (c) { tap(); const g = c.parentNode.dataset.grp, v = c.dataset.v;
        if (g === 'five') { five = v; $$('button', c.parentNode).forEach(x => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', String(x === c)); }); }
        else { eq.has(v) ? eq.delete(v) : eq.add(v); c.classList.toggle('on', eq.has(v)); c.setAttribute('aria-pressed', String(eq.has(v))); swapHint(); }
        return; }
      const b = e.target.closest('[data-o]'); if (!b) return; tap();
      if (b.dataset.o === 'restore') {
        const msg = $('#orestmsg', scr); msg.textContent = '';
        const r = await importBackup();
        if (r !== 'ok') { msg.textContent = r === 'cancel' ? 'No file picked. Choose your backup again, or start fresh.' : 'That backup could not be restored. Nothing was changed. Try another file, or start fresh.'; return; }
        S.onboarded = true; saveSettings();
        eq = new Set((S.hx && S.hx.eq) || []); five = (S.hx && S.hx.five) || five; race = (S.hx && S.hx.race) || race;
        $('#o1', scr).hidden = true; $('#o2', scr).hidden = false; return;
      }
      if (b.dataset.o === 'fresh') { $('#o1', scr).hidden = true; $('#o2', scr).hidden = false; return; }
      if (b.dataset.o === 'done') finish();
    });
  }

  /* ---------- Profile: gym extras on top of Settings ---------- */
  function after(tab) {
    if (tab === 'progress') { const pg = $('#view .page'); if (pg && !$('.rprog', pg)) { const h = pg.querySelector('h1, .ptitle'); (h ? h : pg.firstElementChild || pg).insertAdjacentHTML(h ? 'afterend' : 'beforebegin', progressTop()); } return; }
    if (tab !== 'settings') return;
    const pg = $('#view .page'); if (!pg || $('.gprof', pg)) return;
    const st = computeStats();
    pg.insertAdjacentHTML('afterbegin', `<div class="gprof">
      <div class="gpf"><span class="gav">${esc((S.name || 'Me').slice(0, 1).toUpperCase())}</span><span><b>${esc(S.name || 'Your profile')}</b><small>${log.length} workouts · best streak ${(st.bestRun && st.bestRun.len) || st.cur || 0} days</small></span></div>
      <div class="block">
        <button class="set-row" data-gp="restore"><span class="st"><div class="t">Restore my Vyora backup</div><div class="s">Bring in workouts, plan and history from Vyora. Money and Life stay in Vyora.</div></span>${ic('download')}</button>
        <button class="set-row" data-gp="hx"><span class="st"><div class="t">About your training</div><div class="s">${S.hx && S.hx.race ? 'Race ' + esc(S.hx.race) + ' · ' : ''}${esc((S.hx && S.hx.five) || '5 km time not set')}${S.hx && S.hx.eq && S.hx.eq.length ? ' · ' + esc(S.hx.eq.join(', ')) : ''}</div></span>${ic('chevR')}</button>
        <button class="set-row" data-gp="plan"><span class="st"><div class="t">HYROX plan</div><div class="s">Week ${Math.min(weekNo(), 12)} of 12 · ${esc(phaseOf(weekNo())[2])}</div></span>${ic('chevR')}</button>
      </div></div>`);
    pg.querySelector('.gprof').addEventListener('click', e => { const b = e.target.closest('[data-gp]'); if (!b) return; tap();
      if (b.dataset.gp === 'restore') return importBackup(); if (b.dataset.gp === 'hx') return onboard(true); if (b.dataset.gp === 'plan') return openPlan(); });
  }

  function render(tab) {
    if (tab === 'g-lib') return library();
    return home();
  }

  // Clicks on the gym screens.
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-gday],[data-gopen],[data-gstartday],[data-grun],[data-gyoga],[data-gplan],[data-geditplan],[data-gg],[data-gex],[data-gmore],.ghome [data-tab]'); if (!t) return;
    tap(); const d = t.dataset;
    if (d.tab) return go(d.tab);
    if (d.gday) { pick = d.gday === dkey(new Date()) ? null : d.gday; return rerenderKeepScroll(); }
    if (d.gopen || d.gstartday) { const it = itemOf(new Date((d.gopen || d.gstartday) + 'T00:00:00')); return startPlanItem(it); }
    if (d.grun) return Route.start('run', { hyrox: d.grun === 'hyrox', planRef: d.gref || null, planName: d.gname || null });
    if (t.hasAttribute('data-gyoga')) return Yoga.openPicker();
    if (t.hasAttribute('data-gplan')) return openPlan();
    if (t.hasAttribute('data-geditplan')) return openPlanEditor();
    if (d.gg) { lib.g = d.gg; lib.n = 40; $$('[data-gg]').forEach(b => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', String(b === t)); }); return Ex3D.ready().then(drawLib); }
    if (d.gex) return Ex3D.open(d.gex);
    if (t.hasAttribute('data-gmore')) { lib.n += 40; return Ex3D.ready().then(drawLib); }
  });

  return { on: true, render, after, start, onboard, openPlan, adapt, startAdapted };
})();
