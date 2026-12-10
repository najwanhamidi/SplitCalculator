(function () {
  'use strict';
  var E = window.SplitEngine;
  var KEY = 'splitcalc.v2';
  var $ = function (id) { return document.getElementById(id); };
  var DEFAULTS = {
    km: 10, goal: 'time', T: 3060,
    splitM: 1000, mode: 'outdoor', round: false, paceStep: 5, speedStep: 0.5, group: 0, comp: false,
    firstSlow: 0, kick: 0,
    sel: ['even', 'negative', 'alternating'],
    sp: {},      // per-strategy settings
    view: {},    // per-card chart view: 'pace' | 'bank'
    tview: 'split', // table rows: 'split' | 'km' | '5k'
    incline: 0, mp: 330, zoneOff: Object.assign({}, E.ZONE_DEFAULTS),
    tcust: { unit: 'km', v: 2 },   // custom table rows: every v km or every v min
    zones: { on: false, lthr: 165, raceM: 10000, raceSec: 3000, pm: 'best', hm: 'best' },
    slots: {},   // strategy -> colour slot 1..8, kept while selected
    ver: 5
  };
  var STRATS = E.STRATEGIES;
  var st = load();
  var ui = { tuneOpen: {}, tableClosed: {}, expOpen: {} };   // per-session UI state, not saved
  var last = {};                                 // latest plan per strategy (for hover/copy)

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(into, from) { for (var k in from) if (k in into) into[k] = from[k]; return into; }
  function load() {
    var o = clone(DEFAULTS);
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) merge(o, migrate(JSON.parse(raw)));
    } catch (e) {}
    // Shared link: #s=<base64 json>
    try {
      var m = location.hash.match(/^#s=(.+)$/);
      if (m) {
        merge(o, migrate(JSON.parse(atob(decodeURIComponent(m[1])))));
        history.replaceState(null, '', location.pathname + location.search);
      }
    } catch (e) {}
    return o;
  }
  /* Older saved settings for reshaped strategies (splits or % based) would mean something else now. */
  function migrate(o) {
    if (o && o.ver !== 5 && o.sp) E.RESHAPED_V5.forEach(function (id) { delete o.sp[id]; });
    if (o) o.ver = 5;
    return o;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  /* Colours: up to 8 selected strategies each hold a categorical slot while selected, so a colour
     never jumps when others are toggled. Any further selections are drawn in neutral grey. */
  function syncSlots() {
    var used = {};
    Object.keys(st.slots).forEach(function (id) {
      if (st.sel.indexOf(id) < 0 || used[st.slots[id]]) delete st.slots[id]; else used[st.slots[id]] = 1;
    });
    st.sel.forEach(function (id) {
      if (st.slots[id]) return;
      for (var k = 1; k <= 8; k++) if (!used[k]) { st.slots[id] = k; used[k] = 1; return; }
    });
  }
  var colorOf = function (id) { return st.slots[id] ? 'var(--s' + st.slots[id] + ')' : 'var(--ink3)'; };
  var nameOf = function (id) { return STRATS.filter(function (s) { return s.id === id; })[0].name; };
  var tm = function () { return st.mode === 'treadmill'; };
  var unit = function () { return tm() ? 'km/h' : '/km'; };
  var kmTxt = function (m) { return E.fmtKm(m); };
  function pv(pace) { return tm() ? (3600 / pace).toFixed(1) + ' km/h' : E.fmtT(pace) + ' /km'; }
  /* Training zones from LTHR and a recent race (null when switched off or not enough input). */
  function zm() { return st.zones.on ? E.zoneModel(st.zones) : null; }
  function pB(z, i) { var q = z.pm.zones[i]; return '<span class="zb zp" data-l="' + q.lvl + '" title="' + esc(q.name) + '">' + esc(q.code) + '</span>'; }
  function hB(z, i) { var q = z.hm.zones[i]; return '<span class="zb zh" data-l="' + q.lvl + '" title="' + esc(q.name) + '">' + esc(q.code) + '</span>'; }
  /* Pace zone, HR zone and expected heart rate for one steady pace. */
  function zText(z, pace, walk) {
    var out = pB(z, E.paceZoneOf(pace, z, walk));
    if (z.lthr) { var h = E.hrZoneOf(pace, z, walk); out += ' ' + hB(z, h) + ' <span class="hr">' + E.hrText(z, h) + ' bpm, ≈' + E.hrExpected(pace, z, walk) + '</span>'; }
    return out;
  }
  function spanB(z, sp, f) { return f(z, sp[0]) + (sp[1] !== sp[0] ? '–' + f(z, sp[1]) : ''); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function targetSec() { return st.T; }
  /* Goal from whichever goal fields are showing (time, pace or speed). */
  function goalFromFields() {
    if (st.goal === 'pace') return (num('pm', 0) * 60 + num('ps', 0)) * st.km;
    if (st.goal === 'speed') { var v = num('spd', 0); return v > 0 ? st.km / v * 3600 : 0; }
    return num('th', 0) * 3600 + num('tm', 0) * 60 + num('ts', 0);
  }
  function cfg() {
    return {
      km: st.km, T: targetSec(), treadmill: tm(), round: st.round, paceStep: st.paceStep, speedStep: st.speedStep,
      group: st.group, comp: st.comp, splitM: st.splitM, sp: st.sp, mp: st.mp, zoneOff: st.zoneOff, firstSlow: st.firstSlow, kick: st.kick
    };
  }

  /* ---------- inputs <-> state ---------- */
  function fill() {
    $('km').value = st.km; setGoalFields(st.T);
    $('splitM').value = st.splitM;
    $('round').checked = st.round; $('comp').checked = st.comp;
    $('paceStep').value = st.paceStep; $('speedStep').value = st.speedStep; $('group').value = st.group;
    $('incline').value = st.incline; $('firstSlow').value = st.firstSlow; $('kick').value = st.kick;
    var box = $('strats'), html = '';
    [['race', 'Race pacing profiles'], ['tactic', 'Race tactics and run-walk'], ['workout', 'Workouts'], ['marathon', 'Marathon-pace templates'], ['lrmp', 'Marathon-pace long runs'], ['lrot', 'Other long-run workouts']].forEach(function (g) {
      var fold = g[0] === 'lrmp' || g[0] === 'lrot';
      var any = STRATS.some(function (s) { return s.group === g[0] && st.sel.indexOf(s.id) >= 0; });
      var cnt = STRATS.filter(function (s) { return s.group === g[0]; }).length;
      if (fold) html += '<details class="grp"' + (any ? ' open' : '') + '><summary>' + g[1] + ' <span class="count">' + cnt + ' structures</span></summary>';
      else html += '<h3 class="sub-h">' + g[1] + '</h3>';
      if (g[0] === 'marathon') html += '<div class="mpbox"><span class="lbl" id="l-mp">Your target marathon pace</span><div class="time two">' +
        '<label><input id="mpm" type="number" inputmode="numeric" min="2" max="15" aria-label="Marathon pace minutes"><span>min</span></label>' +
        '<label><input id="mps" type="number" inputmode="numeric" min="0" max="59" placeholder="0" aria-label="Marathon pace seconds"><span>sec /km</span></label></div>' +
        '<div class="time one" id="mpSpeed" hidden><label><input id="mpk" type="number" inputmode="decimal" step="0.1" min="4" max="30" aria-label="Marathon speed in km per hour"><span>km/h</span></label></div>' +
        '<p class="hint" id="mpOut"></p><p class="hint">These parts keep exactly this pace. The easy parts adjust so the whole run still matches your distance and goal time.</p>' +
        '<details class="zones"><summary>Pace zones for the long-run structures</summary>' +
        '<p class="hint">Each zone is set against your marathon pace, in seconds per km. Negative is faster. The long-run workouts below use these.</p><div class="zgrid">' +
        Object.keys(E.ZONE_LABELS).map(function (k) {
          return '<label><span>' + E.ZONE_LABELS[k] + '</span><input id="zo-' + k + '" type="number" inputmode="numeric" step="1" min="-120" max="120" aria-label="' + E.ZONE_LABELS[k] + ' offset in seconds per km"><small id="zoo-' + k + '"></small></label>';
        }).join('') + '</div><button type="button" class="btn" id="zoreset">Reset zones</button></details></div>';
      html += '<div class="chips strat" role="group" aria-label="' + g[1] + '">';
      STRATS.forEach(function (s) {
        if (s.group === g[0]) html += '<button type="button" data-id="' + s.id + '"><span class="dot"></span>' + s.name + '</button>';
      });
      html += '</div>' + (fold ? '</details>' : '');
    });
    box.innerHTML = html;
    setMpFields(); setZoneFields();
    $('pmodel').innerHTML = E.PACE_MODEL_IDS.map(function (k) { return '<option value="' + k + '">' + esc(E.PACE_MODEL_NAMES[k]) + '</option>'; }).join('');
    $('hmodel').innerHTML = E.HR_MODEL_IDS.map(function (k) { return '<option value="' + k + '">' + esc(E.HR_MODELS[k].name) + '</option>'; }).join('');
    $('pmodel').value = E.PACE_MODEL_IDS.indexOf(st.zones.pm) >= 0 ? st.zones.pm : 'best';
    $('hmodel').value = E.HR_MODEL_IDS.indexOf(st.zones.hm) >= 0 ? st.zones.hm : 'best';
    $('zonesOn').checked = st.zones.on; $('lthr').value = st.zones.lthr || ''; $('raceM').value = String(st.zones.raceM);
    var rs = Math.round(st.zones.raceSec || 0);
    $('rh').value = Math.floor(rs / 3600) || ''; $('rmin').value = Math.floor((rs % 3600) / 60) || ''; $('rsec').value = rs % 60 || '';
    syncUi();
  }
  /* Show the goal in all three forms. The goal time st.T stays the source of truth. */
  /* Marathon pace is stored as seconds per km. Show it as min/sec outdoors, km/h on a treadmill. */
  function setMpFields(skip) {
    if (skip !== 'pace') { $('mpm').value = Math.floor(st.mp / 60); $('mps').value = Math.round(st.mp % 60) || ''; }
    if (skip !== 'speed') $('mpk').value = Math.round(3600 / st.mp * 10) / 10;
  }
  function setZoneFields() {
    Object.keys(E.ZONE_LABELS).forEach(function (k) { $('zo-' + k).value = st.zoneOff[k] != null ? st.zoneOff[k] : E.ZONE_DEFAULTS[k]; });
  }
  function setGoalFields(T) {
    if (!(T > 0) || !(st.km > 0)) return;
    var t = Math.round(T), p = Math.round(T / st.km);
    $('th').value = Math.floor(t / 3600) || ''; $('tm').value = Math.floor((t % 3600) / 60) || ''; $('ts').value = t % 60 || '';
    $('pm').value = Math.floor(p / 60); $('ps').value = p % 60 || '';
    $('spd').value = Math.round(st.km / T * 36000) / 10;
  }
  function pressed(sel, fn) { document.querySelectorAll(sel).forEach(function (b) { b.setAttribute(b.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-pressed', String(fn(b))); }); }
  function syncUi() {
    pressed('[data-mode]', function (b) { return b.dataset.mode === st.mode; });
    pressed('[data-goal]', function (b) { return b.dataset.goal === st.goal; });
    syncSlots();
    pressed('#strats button', function (b) { return st.sel.indexOf(b.dataset.id) >= 0; });
    document.querySelectorAll('#strats button').forEach(function (b) { b.style.setProperty('--c', colorOf(b.dataset.id)); });
    pressed('#presets button', function (b) { return Math.abs(+b.dataset.km - st.km) < 1e-6; });
    pressed('#splitPresets button', function (b) { return Math.abs(+b.dataset.split - st.splitM) < 0.01; });
    $('goalTime').hidden = st.goal !== 'time'; $('goalPace').hidden = st.goal !== 'pace'; $('goalSpeed').hidden = st.goal !== 'speed';
    $('roundOpts').hidden = !st.round;
    $('paceStep').hidden = tm(); $('speedStep').hidden = !tm();
    $('stepLbl').textContent = tm() ? 'Round speed to nearest' : 'Round pace to nearest';
    $('tmHint').hidden = !(tm() && !st.round);
    $('compWrap').hidden = !(st.round || tm());
    $('mpm').closest('.time').hidden = tm(); $('mpSpeed').hidden = !tm();
    $('mpOut').textContent = 'Marathon at this pace: ' + E.fmtT(st.mp * 42.195) + ' · ' + (tm() ? E.fmtT(st.mp) + ' /km' : (3600 / st.mp).toFixed(1) + ' km/h');
    Object.keys(E.ZONE_LABELS).forEach(function (k) {
      var off = st.zoneOff[k] != null ? st.zoneOff[k] : E.ZONE_DEFAULTS[k], pc = st.mp + off;
      $('zoo-' + k).textContent = pc > 0 ? (tm() ? (3600 / pc).toFixed(1) + ' km/h' : E.fmtT(pc) + ' /km') : '';
    });
    zoneInfo();
    $('firstOut').textContent = st.firstSlow; $('kickOut').textContent = st.kick;
  }
  function zoneInfo() {
    var box = $('zoneInfo'), z = E.zoneModel(st.zones);
    if (!z) { box.innerHTML = '<p class="warn">Enter a recent race time to work out your zones.</p>'; return; }
    var sp = function (p) { return tm() ? (3600 / p).toFixed(1) : E.fmtT(p); };
    var rng = function (q) {
      if (q.slow === Infinity) return (tm() ? 'under ' : 'slower than ') + sp(q.fast);
      return tm() ? sp(q.slow) + '–' + sp(q.fast) : sp(q.fast) + '–' + sp(q.slow);
    };
    var hrAt = function (q) {
      if (!z.lthr) return '–';
      var a = E.hrExpected(q.slow === Infinity ? q.fast * 1.15 : q.slow, z), b = E.hrExpected(q.fast, z);
      return q.slow === Infinity ? '<' + (b + 1) : (a === b ? '≈' + a : a + '–' + b);
    };
    var prow = z.pm.zones.map(function (q, i) {
      return '<tr><td>' + pB(z, i) + '</td><td class="zn">' + esc(q.name) + '</td><td>' + rng(q) + '</td><td>' + hrAt(q) + '</td></tr>';
    }).join('');
    var hrow = z.hm.zones.map(function (q, i) {
      var pv_ = z.hm.zones[i - 1], pct = i === 0 ? '<' + z.hm.zones[1].lo : (q.hi === Infinity ? '>' + (pv_.hi >= q.lo ? q.lo : pv_.hi) : q.lo + '–' + q.hi);
      return '<tr><td>' + hB(z, i) + '</td><td class="zn">' + esc(q.name) + '</td><td>' + pct + '%</td><td>' + (z.lthr ? E.hrText(z, i) : '–') + '</td></tr>';
    }).join('');
    var mp = z.preds[3].t / 42.195;
    // all pace models side by side
    var cmp = E.PACE_MODEL_IDS.map(function (id) {
      var m = E.zoneModel({ raceM: st.zones.raceM, raceSec: st.zones.raceSec, lthr: 0, pm: id, hm: 'best' });
      var e = m.pm.zones.filter(function (q) { return q.tag === 'easy'; })[0];
      return '<tr' + (id === z.pm.id ? ' class="cur"' : '') + '><td class="zn">' + esc(E.PACE_MODEL_NAMES[id]) + '<br><small>marathon ' + E.fmtT(m.preds[3].t) + '</small></td><td>' + (e ? rng(e) : '–') + '</td><td>' + sp(m.preds[3].t / 42.195) + '</td><td>' + sp(m.tp) + '</td></tr>';
    }).join('');
    var hcmp = z.lthr ? E.HR_MODEL_IDS.map(function (id) {
      var m = E.zoneModel({ raceM: st.zones.raceM, raceSec: st.zones.raceSec, lthr: z.lthr, pm: 'vdot', hm: id });
      return '<div class="hcmp' + (id === z.hm.id ? ' cur' : '') + '"><b>' + esc(m.hm.name) + '</b><div>' + m.hm.zones.map(function (q, i) { return '<span class="nw">' + hB(m, i) + ' ' + E.hrText(m, i) + '</span>'; }).join(' ') + '</div></div>';
    }).join('') : '';
    var u = tm() ? 'km/h' : '/km';
    box.innerHTML = '<p class="hint">Threshold (1-hour race) pace <b>' + pv(z.tp) + '</b>' + (z.lthr ? ', expected at about <b>' + z.lthr + ' bpm</b>' : '') + '. Fitness (VDOT) ' + z.V.toFixed(1) + '.<br>Equivalent races: ' +
      z.preds.map(function (p) { return p.label + ' ' + E.fmtT(p.t); }).join(' · ') + '</p>' +
      '<h4 class="plan-h">Pace zones · ' + esc(z.pm.name) + '</h4>' +
      '<div class="tablewrap"><table class="ztab"><thead><tr><th>Zone</th><th class="zn">Name</th><th>' + (tm() ? 'km/h' : 'Pace /km') + '</th><th>Expected HR</th></tr></thead><tbody>' + prow + '</tbody></table></div>' +
      '<p class="hint">' + esc(z.pm.note) + '</p>' +
      '<h4 class="plan-h">Heart-rate zones · ' + esc(z.hm.name) + '</h4>' +
      (z.lthr ? '' : '<p class="warn">Enter your LTHR to see heart-rate ranges.</p>') +
      '<div class="tablewrap"><table class="ztab"><thead><tr><th>Zone</th><th class="zn">Name</th><th>% LTHR</th><th>bpm</th></tr></thead><tbody>' + hrow + '</tbody></table></div>' +
      '<details class="zcmp"><summary>Compare pace models</summary><div class="tablewrap"><table class="ztab"><thead><tr><th class="zn">Model</th><th>Easy</th><th>MP</th><th>Threshold ' + u + '</th></tr></thead><tbody>' + cmp + '</tbody></table></div>' +
      '<p class="hint">McMillan, Tinman and Hansons use Daniels race equivalents for their predicted times. Riegel and Cameron use their own formulas. The best estimate averages Daniels, Riegel and Cameron.</p></details>' +
      (hcmp ? '<details class="zcmp"><summary>Compare heart-rate systems (bpm)</summary>' + hcmp + '</details>' : '') +
      '<div class="actions"><button type="button" class="btn" id="useMp" data-mp="' + mp.toFixed(2) + '">Use ' + pv(mp) + ' as my marathon pace</button></div>';
  }
  function num(id, def) { var v = parseFloat($(id).value); return isFinite(v) ? v : def; }
  function readInputs() {
    st.km = num('km', 0);
    st.splitM = num('splitM', 0);
    st.round = $('round').checked; st.comp = $('comp').checked;
    st.paceStep = +$('paceStep').value; st.speedStep = +$('speedStep').value; st.group = +$('group').value;
    st.firstSlow = +$('firstSlow').value; st.kick = +$('kick').value;
    st.incline = Math.min(15, Math.max(0, num('incline', 0)));
    st.zones = { on: $('zonesOn').checked, lthr: num('lthr', 0), raceM: +$('raceM').value, raceSec: num('rh', 0) * 3600 + num('rmin', 0) * 60 + num('rsec', 0), pm: $('pmodel').value, hm: $('hmodel').value };
  }

  /* ---------- rendering ---------- */
  function render() {
    save(); syncUi();
    var T = targetSec();
    var msg = $('msg'), res = $('results');
    var err = '';
    if (!(st.km >= 0.1 && st.km <= 250)) err = 'Enter a distance between 0.1 and 250 km.';
    else if (!(T > 0)) err = 'Enter a goal greater than zero.';
    else if (!(st.splitM >= 50)) err = 'Enter a split length of at least 50 m.';
    else if (st.km * 1000 / st.splitM > 500) err = 'That makes more than 500 splits. Choose a longer split length.';
    if (err) { msg.textContent = err; msg.hidden = false; res.innerHTML = ''; $('avg').textContent = ''; return; }
    msg.hidden = true;

    var avgPace = T / st.km;
    var nSplits = Math.ceil(st.km * 1000 / st.splitM - 0.0005);
    $('avg').innerHTML = 'Goal <b>' + E.fmtT(T) + '</b> · <b>' + E.fmtT(avgPace) + ' /km</b> · <b>' + (3600 / avgPace).toFixed(1) + ' km/h</b> · ' + nSplits + ' splits';
    if (3600 / avgPace > 30) { msg.textContent = 'That goal needs over 30 km/h. Check the distance and goal.'; msg.hidden = false; }

    var c = cfg();
    var plans = STRATS.filter(function (s) { return st.sel.indexOf(s.id) >= 0; }).map(function (s) {
      var r = E.plan(s.id, c); last[s.id] = r; lastBase[s.id] = r.base; return { s: s, r: r };
    });
    if (!plans.length) { res.innerHTML = '<p class="hint">Pick at least one strategy above.</p>'; return; }
    var html = '';
    if (plans.length > 1) html += '<article class="card" id="compare" style="--c:var(--ink3)">' + compareInner(plans) + '</article>';
    plans.forEach(function (p) { html += card(p); });
    res.innerHTML = html;
  }

  function stat(label, value) { return '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>'; }

  function card(p) {
    var id = p.s.id;
    return '<article class="card" style="--c:' + colorOf(id) + '" data-id="' + id + '">' +
      '<h3>' + esc(p.s.name) + '</h3><p class="blurb">' + esc(p.s.blurb) + '</p>' +
      tuneHtml(id) + '<div class="body" id="body-' + id + '">' + bodyHtml(p.r) + '</div></article>';
  }

  /* Per-strategy controls ("Adjust this strategy"), defined in the engine for every strategy.
     Settings that place or size a part of the run can be set in km (default) or as % of the run. */
  var lastBase = {};
  var SOFT = { wu: 1, cd: 1, rec: 1, steady: 1, float: 1 };   // roles not highlighted in the pace plan
  var FMT = {
    sw: function (v, id) { var b = lastBase[id]; return '±' + v + '%' + (b > 0 ? ' (≈ ±' + Math.round(b * v / 100) + ' s/km)' : ''); },
    pctv: function (v, id) { var b = lastBase[id]; return v + '%' + (b > 0 && v > 0 ? ' (≈ ' + Math.round(b * v / 100) + ' s/km)' : ''); },
    pctvmp: function (v) { return v + '% vs MP (≈ ' + Math.round(st.mp * v / 100) + ' s/km)'; }, pctmp: function (v) { return v + '% of MP speed'; },
    x: function (v) { return v; }, km: function (v) { return v + ' km'; }, s: function (v) { return v + ' s'; },
    min: function (v) { return v + ' min'; }, laps: function (v) { return v + (v === 1 ? ' lap' : ' laps'); },
    pace: function (v) { return tm() ? (3600 / v).toFixed(1) + ' km/h' : E.fmtT(v) + ' /km'; },
    onoff: function (v) { return +v ? 'on' : 'off'; }, curve: function (v) { return ['even fade', 'steeper late', 'steepest late'][+v] || v; },
    steps: function (v) { return +v ? v + ' steps' : 'smooth'; }, reps: function (v) { return +v ? v : 'as many as fit'; },
    extra2: function (v) { return +v ? 'cool-down' : 'warm-up'; }, extra3: function (v) { return ['warm-up', 'easy middle', 'cool-down'][+v]; },
    inpct: function (v) { return v + '% into each'; }, pct: function (v) { return v + '%'; },
    pcti: function (v) { return v + '% incline'; }, fl: function (v) { return +v ? 'float' : 'easy jog'; }, z2: function (v) { return +v ? '10K pace' : 'half-marathon pace'; },
    off: function (v) { return 'MP' + (v >= 0 ? '+' : '−') + Math.abs(v) + ' s/km'; }
  };
  var tuneDefs = function (id) { return E.UI_DEFS[id] || []; };
  var hasPos = function (id) { return tuneDefs(id).some(function (d) { return d[6]; }); };
  var unitOf = function (id) { return (st.sp[id] && st.sp[id].u) === 'pct' ? 'pct' : 'km'; };
  var r2 = function (v, step) { return Math.round(v / step) * step; };
  var trim = function (v) { return +(+v).toFixed(2); };
  function kmStep(tot) { return tot <= 5 ? 0.05 : (tot <= 25 ? 0.1 : (tot <= 60 ? 0.25 : 0.5)); }
  /* One slider: its stored key, range, value and label text, in the card's current unit. */
  function sliderOf(id, d, rp) {
    var k = d[0], pos = d[6], tot = st.km, v = rp[k], zero = d[7];
    var label = function (val, txt) { return +val === 0 && zero ? zero : txt; };
    if (!pos) return { key: k, min: d[2], max: d[3], step: d[4], v: v, txt: label(v, (FMT[d[5]] || FMT.x)(v, id)) };
    var km = pos === 'km' ? v : v * tot / 100, pc = pos === 'pct' ? v : (tot > 0 ? v / tot * 100 : 0);
    var both = function () { return trim(km) + ' km · ' + Math.round(pc) + '%'; };
    if (unitOf(id) === 'km') {
      if (pos === 'km') return { key: k, min: d[2], max: Math.max(d[2], Math.min(d[3], tot)), step: d[4], v: v, txt: label(v, both()) };
      var s = kmStep(tot);
      return { key: k + 'Km', min: trim(r2(d[2] * tot / 100, s)), max: trim(r2(d[3] * tot / 100, s)), step: s, v: trim(r2(km, s)), txt: label(v, both()) };
    }
    if (pos === 'pct') return { key: k, min: d[2], max: d[3], step: d[4] < 1 ? d[4] : 1, v: v, txt: label(v, both()) };
    return { key: k + 'Pct', min: trim(Math.max(0, d[2] / tot * 100)), max: trim(Math.min(100, d[3] / tot * 100)), step: 0.5, v: trim(r2(pc, 0.5)), txt: label(v, both()) };
  }
  function tuneHtml(id) {
    var defs = tuneDefs(id);
    if (!defs.length) return '';
    var rp = E.resolveParams(id, st.sp, st.km);
    var fields = defs.map(function (d) {
      var o = sliderOf(id, d, rp);
      return '<label><span>' + d[1] + ': <b data-out="' + d[0] + '">' + esc(o.txt) + '</b></span>' +
        '<input type="range" data-strat="' + id + '" data-k="' + d[0] + '" data-key="' + o.key + '" min="' + o.min + '" max="' + o.max + '" step="' + o.step + '" value="' + o.v + '"></label>';
    }).join('');
    var u = unitOf(id);
    var unitSeg = hasPos(id) ? '<div class="unitrow"><span class="lbl">Set positions and lengths in</span><div class="seg" role="radiogroup" aria-label="Set positions and lengths in">' +
      '<button type="button" role="radio" data-unit="km" data-ustrat="' + id + '" aria-checked="' + (u === 'km') + '">km</button>' +
      '<button type="button" role="radio" data-unit="pct" data-ustrat="' + id + '" aria-checked="' + (u === 'pct') + '">% of run</button></div></div>' : '';
    return '<details class="tune" data-tune="' + id + '"' + (ui.tuneOpen[id] ? ' open' : '') + '><summary>Adjust this strategy</summary>' + unitSeg +
      '<div class="grid2">' + fields + '</div><button type="button" class="btn" data-resetstrat="' + id + '">Reset to default</button></details>';
  }
  /* Refresh the value labels in an open Adjust panel after a change. */
  function refreshTune(id) {
    var box = document.querySelector('[data-tune="' + id + '"]'); if (!box) return;
    var rp = E.resolveParams(id, st.sp, st.km);
    tuneDefs(id).forEach(function (d) {
      var out = box.querySelector('[data-out="' + d[0] + '"]');
      if (out) out.textContent = sliderOf(id, d, rp).txt;
    });
  }
  /* Switch a strategy between km and % without changing its plan. */
  function setUnit(id, u) {
    var rp = E.resolveParams(id, st.sp, st.km), sp = st.sp[id] = st.sp[id] || {}, tot = st.km;
    tuneDefs(id).forEach(function (d) {
      var k = d[0];
      if (d[6] === 'pct') { if (u === 'km') sp[k + 'Km'] = trim(rp[k] * tot / 100); else { sp[k] = rp[k]; delete sp[k + 'Km']; } }
      if (d[6] === 'km') { if (u === 'pct') sp[k + 'Pct'] = trim(rp[k] / tot * 100); else { sp[k] = trim(rp[k]); delete sp[k + 'Pct']; } }
    });
    sp.u = u;
  }

  /* Table row options: the chosen split, whole km, and 5 km blocks where they add something. */
  function splitName() {
    var m = st.splitM;
    if (Math.abs(m - 1609.34) < 0.5) return '1 mile';
    return m >= 1000 ? (Math.round(m / 10) / 100) + ' km' : Math.round(m) + ' m';
  }
  function tableViews(r) {
    var v = [{ k: 'split', label: 'Per split (' + splitName() + ')', len: st.splitM }];
    if (Math.abs(st.splitM - 1000) > 0.01 && r.totalM > 1000) v.push({ k: 'km', label: 'Per km', len: 1000 });
    if (Math.abs(st.splitM - 5000) > 0.01 && r.totalM > 10000) v.push({ k: '5k', label: 'Per 5 km', len: 5000 });
    var c = st.tcust || { unit: 'km', v: 2 };
    v.push({ k: 'custom', btn: 'Custom', label: 'Every ' + c.v + (c.unit === 'min' ? ' min' : ' km'), len: c.v * 1000, sec: c.unit === 'min' ? c.v * 60 : 0 });
    return v;
  }
  /* Rows for the chosen table view. Custom rows cut by distance or by running time; very short cuts are stretched so a table stays under 600 rows. */
  function tableRows(r, cur) {
    if (cur.sec) return E.windowsByTime(r, Math.max(cur.sec, r.finish / 600));
    return E.windows(r, Math.max(cur.len, r.totalM / 600));
  }
  function currentView(tv) { return tv.filter(function (v) { return v.k === st.tview; })[0] || tv[0]; }

  /* Treadmill plan used for the QZ workout file: speeds always on the 0.1 km/h grid, time kept on target. */
  function exportPlan(id) {
    var c = cfg();
    if (!c.treadmill) { c.treadmill = true; c.comp = true; c.speedStep = 0.1; }
    return E.plan(id, c);
  }
  function exportHtml(id) {
    var q = E.qzWorkout(exportPlan(id), { incline: st.incline, zones: zm() });
    return '<details class="tune export" data-exp="' + id + '"' + (ui.expOpen[id] ? ' open' : '') + '><summary>Export to QZ workout (.xml)</summary>' +
      '<p class="hint">For qdomyos-zwift treadmill workouts: ' + q.rows.length + ' intervals, ' + E.fmtT(q.total) + ' total' +
      (tm() ? '.' : '. Speeds snap to 0.1 km/h, and time is kept on target, so a few intervals may differ slightly from the outdoor paces shown.') + '</p>' +
      '<div class="actions"><button type="button" class="btn" data-dl="' + id + '">Download .xml</button>' +
      '<button type="button" class="btn" data-copyxml="' + id + '">Copy XML</button></div></details>';
  }
  function fileName(id) {
    var T = E.fmtT(targetSec()).replace(/:/g, '-');
    return (nameOf(id) + '_' + (Math.round(st.km * 100) / 100) + 'km_' + T).replace(/[^A-Za-z0-9_.-]+/g, '_') + '.xml';
  }
  function download(id) {
    var q = E.qzWorkout(exportPlan(id), { incline: st.incline, zones: zm() });
    var blob = new Blob([q.xml], { type: 'application/xml' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fileName(id);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function bodyHtml(r) {
    var id = r.id;
    var d = Math.round(r.diff);
    var delta = d === 0 ? 'On target' : (d > 0 ? '+' : '−') + E.fmtT(Math.abs(d)) + (d > 0 ? ' slower' : ' faster');
    var hd = r.half2 - r.half1;
    var halfNote = Math.abs(hd) < 0.5 ? 'even halves' : (hd < 0 ? 'negative by ' : 'positive by ') + E.fmtT(Math.abs(hd));

    var zr = zm(), z = zr;
    var runs = E.runs(r, tm()).map(function (x) {
      return '<li' + (x.walk ? ' class="walk"' : (E.ZONE_TAG[x.role] && !SOFT[x.role] ? ' class="mpr"' : '')) + '>' + kmTxt(x.startM) + '–' + kmTxt(x.endM) + ' km · ' + (x.walk ? 'walk ' : '') + (E.ZONE_TAG[x.role] ? E.ZONE_TAG[x.role] + ' ' : '') + '<b>' + x.label + '</b> ' + unit() + (tm() && x.incline != null ? ' @ ' + x.incline + '% incline' : '') + ' · until ' + E.fmtT(x.endT) + (zr ? ' · ' + zText(zr, (x.endT - x.startT) / ((x.endM - x.startM) / 1000), x.walk) : '') + '</li>';
    }).join('');
    var cps = E.checkpoints(r);
    var cpHtml = cps.length ? '<div class="cp"><h4>Checkpoints</h4><ul class="plan">' + cps.map(function (c) {
      return '<li>' + c.label + ' <b>' + E.fmtT(c.t) + '</b></li>';
    }).join('') + '</ul></div>' : '';

    var view = st.view[id] === 'bank' ? 'bank' : 'pace';
    var tv = tableViews(r), cur = currentView(tv);
    var head = tm()
      ? '<th>To km</th><th>km/h</th><th>Pace</th><th>Time</th><th>Elapsed</th><th>Vs even</th>'
      : '<th>To km</th><th>Pace</th><th>km/h</th><th>Time</th><th>Elapsed</th><th>Vs even</th>';
    if (z) head = head.replace('<th>Time</th>', '<th>Zone</th>' + (z.lthr ? '<th>HR zone</th>' : '') + '<th>Time</th>');
    var prev = null, anyMixed = false;
    var tr = tableRows(r, cur);
    var zCells = function (g) {
      if (!z) return '';
      var sp = E.zoneSpan(r, g.startM, g.endM, z);
      return '<td class="zc">' + spanB(z, sp.p, pB) + '</td>' + (z.lthr ? '<td class="zc">' + spanB(z, sp.h, hB) + ' <span class="hr">' + E.hrText(z, sp.h[0], sp.h[1]) + '</span></td>' : '');
    };
    var rows = tr.map(function (g) {
      var key = tm() ? g.speed.toFixed(1) : E.fmtT(g.pace);
      var chg = prev !== null && key !== prev; prev = key;
      var avg = g.mixed ? ' <small>avg</small>' : '';
      if (g.mixed) anyMixed = true;
      var cells = tm()
        ? '<td class="pv">' + g.speed.toFixed(1) + avg + '</td><td>' + E.fmtT(g.pace) + '</td>'
        : '<td class="pv">' + E.fmtT(g.pace) + avg + '</td><td>' + g.speed.toFixed(1) + '</td>';
      return '<tr' + (chg ? ' class="chg"' : '') + '><td>' + kmTxt(g.endM) + (g.walk ? ' <small>walk</small>' : '') + '</td>' + cells + zCells(g) + '<td>' + E.fmtT(g.time) + '</td><td>' + E.fmtT(g.cum) + '</td><td>' + E.fmtSigned(g.bank) + '</td></tr>';
    }).join('');
    var tvSeg = tv.length > 1 ? '<div class="seg sm" role="radiogroup" aria-label="Table rows">' + tv.map(function (v) {
      return '<button type="button" role="radio" data-tview="' + v.k + '" aria-checked="' + (v.k === cur.k) + '">' + (v.btn || v.label) + '</button>';
    }).join('') + '</div>' : '';
    if (cur.k === 'custom') tvSeg += '<div class="tcust"><label>Row every <input type="text" inputmode="decimal" data-tcust="v" data-card="' + id + '" value="' + esc(ui.tcustText || String(st.tcust.v)) + '" aria-label="Custom row length"></label>' +
      '<select data-tcust="unit" data-card="' + id + '" aria-label="Custom row unit"><option value="km"' + (st.tcust.unit === 'km' ? ' selected' : '') + '>km</option><option value="min"' + (st.tcust.unit === 'min' ? ' selected' : '') + '>min</option></select></div>';

    var notes = (r.notes || []).map(function (w) { return '<p class="note">' + esc(w) + '</p>'; }).join('');
    var warn = notes + (r.warn || []).map(function (w) { return '<p class="warn" role="note">' + esc(w) + '</p>'; }).join('');
    var easy = E.isMpLike(id) && !r.warn.length ? stat('Easy parts', pv(r.base)) : '';
    return warn + '<dl class="stats">' +
      stat('Finish', E.fmtT(r.finish)) + stat('Vs goal', delta) + stat('Average', pv(r.avgPace)) +
      stat('Fastest', pv(r.fastest)) + stat('Slowest', pv(r.slowest)) + easy +
      stat('Halves', E.fmtT(r.half1) + ' / ' + E.fmtT(r.half2) + '<small>' + halfNote + '</small>') + '</dl>' +
      tizHtml(r, zr) +
      '<h4 class="plan-h">Pace plan</h4><ul class="plan" aria-label="Pace plan">' + runs + '</ul>' + cpHtml +
      '<div class="seg sm" role="radiogroup" aria-label="Chart view">' +
      '<button type="button" role="radio" data-view="pace" data-card="' + id + '" aria-checked="' + (view === 'pace') + '">' + (tm() ? 'Speed' : 'Pace') + '</button>' +
      '<button type="button" role="radio" data-view="bank" data-card="' + id + '" aria-checked="' + (view === 'bank') + '">Time vs even</button></div>' +
      (view === 'bank' ? chartBank(r) : chartSingle(r)) +
      '<div class="readout" id="ro-' + id + '">Tap or hover the chart for split details.</div>' +
      '<details class="tbl" data-tbl="' + id + '"' + (ui.tableClosed[id] ? '' : ' open') + '><summary>Split table (' + tr.length + ' rows, ' + cur.label.toLowerCase() + ')</summary>' + tvSeg + '<div class="tablewrap"><table><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (anyMixed ? '<p class="note">avg: the pace changes inside this row, so the value shown is the average. The pace plan above lists every change.</p>' : '') +
      '<p class="note">Vs even: time behind (+) or ahead (−) of running the goal at a perfectly even pace.</p></details>' +
      exportHtml(id) +
      '<div class="actions"><button type="button" class="btn" data-copy="' + id + '">Copy plan</button></div>';
  }

  function tizHtml(r, z) {
    if (!z) return '';
    var t = E.timeInZones(r, z);
    var one = function (arr, list, badge, title) {
      var tot = arr.reduce(function (a, b) { return a + b; }, 0) || 1;
      var bar = arr.map(function (v, i) { return v > 0 ? '<i data-l="' + list[i].lvl + '" style="width:' + (v / tot * 100).toFixed(2) + '%"></i>' : ''; }).join('');
      var leg = arr.map(function (v, i) {
        return v > 0.5 ? '<li>' + badge(z, i) + ' ' + esc(list[i].name) + ' <b>' + E.fmtT(v) + '</b> <small>' + Math.round(v / tot * 100) + '%</small></li>' : '';
      }).join('');
      return '<h4 class="plan-h">' + title + '</h4><div class="tizbar ' + (badge === pB ? 'zp' : 'zh') + '" aria-hidden="true">' + bar + '</div><ul class="plan tiz">' + leg + '</ul>';
    };
    return one(t.p, z.pm.zones, pB, 'Time in pace zones') + (z.lthr ? one(t.h, z.hm.zones, hB, 'Time in heart-rate zones (expected)') : '');
  }
  function compareInner(plans) {
    var rs = plans.map(function (p) { return p.r; });
    var sc = scale(rs, true);
    var drawn = plans.filter(function (p) { return st.slots[p.s.id]; });
    var lines = drawn.map(function (p) {
      return '<path class="ln" d="' + stepPath(sc, p.r) + '" style="stroke:' + colorOf(p.s.id) + '"/>';
    }).join('');
    var leg = drawn.map(function (p) { return '<li style="--c:' + colorOf(p.s.id) + '"><i></i>' + esc(p.s.name) + '</li>'; }).join('');
    var extra = plans.length - drawn.length;
    var rows = plans.map(function (p) {
      var r = p.r;
      return '<tr style="--c:' + colorOf(p.s.id) + '"><td><i></i>' + esc(p.s.name) + '</td><td>' + E.fmtT(r.finish) + '</td><td>' + E.fmtT(r.half1) + '</td><td>' + E.fmtT(r.half2) + '</td><td>' +
        (tm() ? (3600 / r.fastest).toFixed(1) : E.fmtT(r.fastest)) + '</td><td>' + (tm() ? (3600 / r.slowest).toFixed(1) : E.fmtT(r.slowest)) + '</td><td>' + (E.runs(r, tm()).length - 1) + '</td></tr>';
    }).join('');
    return '<h3>Compare</h3>' +
      '<p class="blurb">' + (tm() ? 'Treadmill speed (km/h)' : 'Pace per km') + ' for every selected strategy. Higher is faster.' + (rs.some(function (r) { return r.segs.some(function (g) { return g.walk; }); }) ? ' Walk breaks run off the bottom edge.' : '') + '</p>' +
      '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Comparison of selected strategies">' + axes(sc) + lines + '</svg>' +
      '<ul class="legend">' + leg + '</ul>' +
      (extra > 0 ? '<p class="note">The chart shows up to 8 strategies so each keeps a distinct colour. ' + extra + ' more ' + (extra > 1 ? 'are' : 'is') + ' in the table below.</p>' : '') +
      '<div class="tablewrap compare-table"><table class="cmp"><thead><tr><th>Strategy</th><th>Finish</th><th>1st half</th><th>2nd half</th><th>Fastest</th><th>Slowest</th><th>Changes</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="note">Changes: how many times you change ' + (tm() ? 'speed' : 'pace') + ' during the run.</p>';
  }

  /* ---------- charts ---------- */
  var W = 640, H = 250, ML = 66, MR = 14, MT = 14, MB = 36;
  function niceStep(range, opts, maxTicks) {
    for (var i = 0; i < opts.length; i++) if (range / opts[i] <= maxTicks) return opts[i];
    return opts[opts.length - 1];
  }
  function xAxis(totalM) {
    var pw = W - ML - MR;
    return function (m) { return ML + m / totalM * pw; };
  }
  function scale(rs, skipWalk) {
    var lo = Infinity, hi = -Infinity;
    rs.forEach(function (r) {
      r.segs.forEach(function (g) { if (skipWalk && g.walk) return; var v = tm() ? g.speed : g.pace; lo = Math.min(lo, v); hi = Math.max(hi, v); });
    });
    var minRange = tm() ? 1.2 : 24;
    var range = Math.max(hi - lo, minRange), mid = (hi + lo) / 2;
    lo = mid - range * 0.7; hi = mid + range * 0.7;
    var step = tm() ? niceStep(hi - lo, [0.1, 0.2, 0.5, 1, 2, 5], 5) : niceStep(hi - lo, [5, 10, 15, 30, 60, 120], 5);
    var ticks = [];
    for (var t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);
    var totalM = rs[0].totalM, ph = H - MT - MB;
    return {
      X: xAxis(totalM),
      Y: function (v) { return tm() ? MT + (hi - v) / (hi - lo) * ph : MT + (v - lo) / (hi - lo) * ph; },
      val: function (g) { return tm() ? g.speed : g.pace; },
      tickLabel: function (t) { return tm() ? t.toFixed(1) : E.fmtT(t); },
      ticks: ticks, totalM: totalM, base: MT + ph
    };
  }
  function axes(sc) {
    var out = '';
    sc.ticks.forEach(function (t) {
      var y = sc.Y(t).toFixed(1);
      out += '<line class="gl" x1="' + ML + '" x2="' + (W - MR) + '" y1="' + y + '" y2="' + y + '"/>' +
        '<text x="' + (ML - 8) + '" y="' + (+y + 5) + '" text-anchor="end">' + sc.tickLabel(t) + '</text>';
    });
    var km = sc.totalM / 1000, xs = niceStep(km, [0.5, 1, 2, 5, 10, 20, 50], 8);
    for (var k = 0; k <= km + 1e-9; k += xs) {
      var x = sc.X(k * 1000).toFixed(1);
      out += '<line class="ax" x1="' + x + '" x2="' + x + '" y1="' + sc.base + '" y2="' + (sc.base + 4) + '"/>' +
        '<text x="' + x + '" y="' + (H - 10) + '" text-anchor="middle">' + (Math.round(k * 10) / 10) + '</text>';
    }
    out += '<line class="ax" x1="' + ML + '" x2="' + (W - MR) + '" y1="' + sc.base + '" y2="' + sc.base + '"/>';
    return out;
  }
  function stepPath(sc, r) {
    var d = '';
    r.segs.forEach(function (g, i) {
      var y = Math.min(sc.base, Math.max(MT, sc.Y(sc.val(g)))).toFixed(1), x0 = sc.X(g.startM).toFixed(1), x1 = sc.X(g.endM).toFixed(1);
      d += (i === 0 ? 'M' : 'L') + x0 + ',' + y + 'L' + x1 + ',' + y;
    });
    return d;
  }
  function hits(sc, r) {
    return '<rect class="hl" x="0" y="' + MT + '" width="0" height="' + (sc.base - MT) + '"/>' + r.segs.map(function (g, i) {
      return '<rect class="hit" data-i="' + i + '" x="' + sc.X(g.startM).toFixed(1) + '" y="' + MT + '" width="' + Math.max(1, sc.X(g.endM) - sc.X(g.startM)).toFixed(1) + '" height="' + (sc.base - MT) + '"/>';
    }).join('');
  }
  function chartSingle(r) {
    var sc = scale([r]);
    var path = stepPath(sc, r);
    var area = path + 'L' + sc.X(sc.totalM).toFixed(1) + ',' + sc.base + 'L' + sc.X(0).toFixed(1) + ',' + sc.base + 'Z';
    var avgV = tm() ? 3600 / r.avgPace : r.avgPace, ay = sc.Y(avgV).toFixed(1);
    var label = (tm() ? 'Speed in km/h' : 'Pace per km') + ' by distance, ' + nameOf(r.id);
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + label + '" data-id="' + r.id + '">' +
      axes(sc) +
      '<path d="' + area + '" style="fill:var(--c);opacity:.14"/>' +
      '<line class="avgl" x1="' + ML + '" x2="' + (W - MR) + '" y1="' + ay + '" y2="' + ay + '"/>' +
      '<path class="ln" d="' + path + '" style="stroke:var(--c)"/>' + hits(sc, r) + '</svg>';
  }
  /* Time vs even pace: above the zero line = ahead of an even-pace runner. */
  function chartBank(r) {
    var vals = [0].concat(r.segs.map(function (g) { return g.bank; }));
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var range = Math.max(hi - lo, 10), mid = (hi + lo) / 2;
    lo = mid - range * 0.65; hi = mid + range * 0.65;
    var step = niceStep(hi - lo, [1, 2, 5, 10, 15, 30, 60, 120, 300, 600], 5);
    var ph = H - MT - MB, base = MT + ph;
    var X = xAxis(r.totalM);
    var Y = function (v) { return MT + (v - lo) / (hi - lo) * ph; };   // negative (ahead) at top
    var sc = {
      X: X, base: base, totalM: r.totalM, ticks: [],
      Y: Y, tickLabel: function (t) { return E.fmtSigned(t); }
    };
    for (var t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) sc.ticks.push(t);
    var pts = 'M' + X(0).toFixed(1) + ',' + Y(0).toFixed(1);
    r.segs.forEach(function (g) { pts += 'L' + X(g.endM).toFixed(1) + ',' + Y(g.bank).toFixed(1); });
    var dots = r.segs.length <= 60 ? r.segs.map(function (g) {
      return '<circle class="dotm" cx="' + X(g.endM).toFixed(1) + '" cy="' + Y(g.bank).toFixed(1) + '" r="4.5" style="fill:var(--c)"/>';
    }).join('') : '';
    var zy = Y(0).toFixed(1);
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Time ahead or behind even pace, ' + nameOf(r.id) + '" data-id="' + r.id + '">' +
      axes(sc) + '<line class="zero" x1="' + ML + '" x2="' + (W - MR) + '" y1="' + zy + '" y2="' + zy + '"/>' +
      '<text x="' + (W - MR) + '" y="' + (MT + 14) + '" text-anchor="end">ahead</text>' +
      '<text x="' + (W - MR) + '" y="' + (base - 6) + '" text-anchor="end">behind</text>' +
      '<path class="ln" d="' + pts + '" style="stroke:var(--c)"/>' + dots + hits(sc, r) + '</svg>';
  }

  function updateCard(id) {
    var r = E.plan(id, cfg()); last[id] = r; lastBase[id] = r.base;
    var body = $('body-' + id); if (body) body.innerHTML = bodyHtml(r);
    var cmp = $('compare');
    if (cmp) {
      var plans = STRATS.filter(function (s) { return st.sel.indexOf(s.id) >= 0; }).map(function (s) { return { s: s, r: last[s.id] }; });
      cmp.innerHTML = compareInner(plans);
    }
  }

  /* ---------- interaction ---------- */
  function hover(e) {
    var t = e.target;
    if (!t.classList || !t.classList.contains('hit')) return;
    var svg = t.ownerSVGElement, id = svg.dataset.id, r = last[id];
    if (!r) return;
    var g = r.segs[+t.dataset.i];
    var hl = svg.querySelector('.hl');
    hl.setAttribute('x', t.getAttribute('x')); hl.setAttribute('width', t.getAttribute('width'));
    var v = tm() ? g.speed.toFixed(1) + ' km/h (' + E.fmtT(g.pace) + ' /km)' : E.fmtT(g.pace) + ' /km (' + g.speed.toFixed(1) + ' km/h)';
    var bank = Math.round(g.bank);
    var bt = bank === 0 ? 'level with even pace' : E.fmtT(Math.abs(bank)) + (bank < 0 ? ' ahead of even' : ' behind even');
    $('ro-' + id).textContent = kmTxt(g.startM) + '–' + kmTxt(g.endM) + ' km: ' + (g.walk ? 'walk ' : '') + v + ', split ' + E.fmtT(g.time) + ', elapsed ' + E.fmtT(g.cum) + ', ' + bt + zHover(g);
  }
  function zHover(g) {
    var z = zm(); if (!z) return '';
    var p = z.pm.zones[E.paceZoneOf(g.pace, z, g.walk)], hi = E.hrZoneOf(g.pace, z, g.walk), h = z.hm.zones[hi];
    return ', ' + p.code + ' ' + p.name.toLowerCase() + (z.lthr ? ', ' + h.code + ' HR ' + E.hrText(z, hi) + ' bpm (≈' + E.hrExpected(g.pace, z, g.walk) + ')' : '');
  }
  function zPlain(z, pace, walk) {
    var p = z.pm.zones[E.paceZoneOf(pace, z, walk)].code, hi = E.hrZoneOf(pace, z, walk);
    return p + (z.lthr ? ' ' + z.hm.zones[hi].code + ' HR ' + E.hrText(z, hi) : '');
  }
  function zPlainSpan(z, sp) {
    var c = function (list, a) { return list[a[0]].code + (a[1] !== a[0] ? '–' + list[a[1]].code : ''); };
    return c(z.pm.zones, sp.p) + (z.lthr ? ' ' + c(z.hm.zones, sp.h) + ' HR ' + E.hrText(z, sp.h[0], sp.h[1]) : '');
  }
  function copyText(id) {
    var r = last[id] || E.plan(id, cfg());
    var lines = [nameOf(id) + ' · ' + st.km + ' km · ' + (tm() ? 'treadmill' : 'outdoor') + ' · finish ' + E.fmtT(r.finish)];
    var z = zm();
    E.runs(r, tm()).forEach(function (x) {
      var zz = z ? '  ' + zPlain(z, (x.endT - x.startT) / ((x.endM - x.startM) / 1000), x.walk) : '';
      lines.push(kmTxt(x.startM) + '–' + kmTxt(x.endM) + ' km: ' + (x.walk ? 'walk ' : '') + x.label + ' ' + unit() + ' (until ' + E.fmtT(x.endT) + ')' + zz);
    });
    var cps = E.checkpoints(r);
    if (cps.length) lines.push('Checkpoints: ' + cps.map(function (c) { return c.label + ' ' + E.fmtT(c.t); }).join(', '));
    lines.push('');
    var cur = currentView(tableViews(r));
    lines.push(cur.label + ':');
    tableRows(r, cur).forEach(function (g) {
      var zs = z ? E.zoneSpan(r, g.startM, g.endM, z) : null;
      lines.push(kmTxt(g.endM) + ' km  ' + (tm() ? g.speed.toFixed(1) + ' km/h  ' : '') + E.fmtT(g.pace) + '/km' + (g.mixed ? ' (avg)' : '') + '  time ' + E.fmtT(g.time) + '  total ' + E.fmtT(g.cum) + (zs ? '  ' + zPlainSpan(z, zs) : ''));
    });
    return lines.join('\n');
  }
  function copy(btn, text, label) {
    var done = function (ok) { btn.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(function () { btn.textContent = label; }, 1500); };
    try { navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); }); } catch (err) { done(false); }
  }

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.strat) {
      var id = t.dataset.strat;
      st.sp[id] = st.sp[id] || {};
      st.sp[id][t.dataset.key] = +t.value;
      save(); updateCard(id); refreshTune(id);
      return;
    }
    if (t.dataset && t.dataset.tcust) {
      var card = t.dataset.card;
      if (t.dataset.tcust === 'unit') { st.tcust.unit = t.value === 'min' ? 'min' : 'km'; ui.tcustText = ''; }
      else {
        var cv = parseFloat(String(t.value).replace(',', '.'));
        ui.tcustText = t.value;
        if (!(cv > 0)) return;
        st.tcust.v = cv;
      }
      render();
      var again = document.querySelector('[data-tcust="' + t.dataset.tcust + '"][data-card="' + card + '"]');
      if (again) { again.focus(); if (again.setSelectionRange) { var L = again.value.length; again.setSelectionRange(L, L); } }
      return;
    }
    if (t.id && t.id.indexOf('zo-') === 0) {
      var zk = t.id.slice(3), zv = parseFloat(t.value);
      st.zoneOff[zk] = isFinite(zv) ? Math.max(-120, Math.min(120, zv)) : 0;
      render();
      return;
    }
    if (t.closest && t.closest('main')) {
      var oldKm = st.km;
      readInputs();
      if (/^(th|tm|ts|pm|ps|spd)$/.test(t.id)) st.T = goalFromFields();
      else if (t.id === 'mpk') { st.mp = Math.min(1800, Math.max(120, 3600 / Math.max(2, num('mpk', 0) || 2))); setMpFields('speed'); }
      else if (t.id === 'mpm' || t.id === 'mps') { st.mp = Math.max(120, num('mpm', 0) * 60 + num('mps', 0)); setMpFields('pace'); }
      else if (t.id === 'km' && st.km > 0) kmChanged(oldKm);
      render();
    }
  });
  /* New distance: a time goal keeps its time, a pace or speed goal keeps its pace. */
  function kmChanged(oldKm) {
    if (st.goal !== 'time' && oldKm > 0) st.T = st.T / oldKm * st.km;
    var keep = document.activeElement;
    setGoalFields(st.T);
    if (keep && keep.focus) keep.focus();
  }
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d.dataset && d.dataset.tune) ui.tuneOpen[d.dataset.tune] = d.open;
    if (d.dataset && d.dataset.exp) ui.expOpen[d.dataset.exp] = d.open;
    if (d.dataset && d.dataset.tbl) ui.tableClosed[d.dataset.tbl] = !d.open;
  }, true);
  document.addEventListener('pointermove', hover);
  document.addEventListener('pointerdown', hover);
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.km) {
      var oldKm = st.km;
      st.km = +b.dataset.km; $('km').value = st.km;
      kmChanged(oldKm); render();
    } else if (b.dataset.split) { st.splitM = +b.dataset.split; $('splitM').value = st.splitM; render(); }
    else if (b.dataset.goal) { st.goal = b.dataset.goal; setGoalFields(st.T); render(); }
    else if (b.dataset.mode) { st.mode = b.dataset.mode; render(); }
    else if (b.dataset.dl) { download(b.dataset.dl); }
    else if (b.dataset.copyxml) { copy(b, E.qzWorkout(exportPlan(b.dataset.copyxml), { incline: st.incline, zones: zm() }).xml, 'Copy XML'); }
    else if (b.dataset.tview) { st.tview = b.dataset.tview; render(); }
    else if (b.dataset.view) { st.view[b.dataset.card] = b.dataset.view; save(); updateCard(b.dataset.card); }
    else if (b.dataset.ustrat) { setUnit(b.dataset.ustrat, b.dataset.unit); ui.tuneOpen[b.dataset.ustrat] = true; save(); render(); }
    else if (b.dataset.resetstrat) { delete st.sp[b.dataset.resetstrat]; ui.tuneOpen[b.dataset.resetstrat] = true; render(); }
    else if (b.id === 'useMp') { st.mp = Math.round(+b.dataset.mp); setMpFields(); render(); }
    else if (b.id === 'zoreset') { st.zoneOff = Object.assign({}, E.ZONE_DEFAULTS); setZoneFields(); render(); }
    else if (b.closest('#strats')) {
      var i = st.sel.indexOf(b.dataset.id);
      if (i >= 0) st.sel.splice(i, 1); else st.sel.push(b.dataset.id);
      st.sel.sort(function (a, c) { return STRATS.findIndex(function (s) { return s.id === a; }) - STRATS.findIndex(function (s) { return s.id === c; }); });
      render();
    } else if (b.dataset.copy) { copy(b, copyText(b.dataset.copy), 'Copy plan'); }
    else if (b.id === 'share') {
      var url = location.href.split('#')[0] + '#s=' + encodeURIComponent(btoa(JSON.stringify(st)));
      copy(b, url, 'Copy share link');
    } else if (b.id === 'reset') {
      st = clone(DEFAULTS); ui = { tuneOpen: {}, tableClosed: {}, expOpen: {} }; fill(); render();
    }
  });

  fill(); render();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
