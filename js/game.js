// THE PASSENGERS — caccia alle anomalie. Creato da AgonyApp
import { Renderer, Builder, M4 } from './engine.js';
import { T } from './textures.js';
import { Audio } from './audio.js';
import { World } from './world.js';
import { Person, initPeople } from './people.js';
import { STR, NAMES, ENDINGS, STORY } from './i18n.js';
import { ZONE_ANOMS } from './zones.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
let R;
try { R = new Renderer(canvas); } catch (e) { document.body.innerHTML = '<p style="color:#ccc;padding:30px;font-family:sans-serif">WebGL2 non disponibile / not available.<br>' + e.message + '</p>'; throw e; }
const texCache = {};
const TX = (k, fn) => texCache[k] || (texCache[k] = R.texFromCanvas(fn()));
TX.update = (k, cv) => { texCache[k] = R.texFromCanvas(cv, true, texCache[k]); };
initPeople(R, TX);
const audio = new Audio();
const world = new World(R, TX);

// ---------- salvataggi ----------
const SAVE_KEY = 'tp_save_v2', RUN_KEY = 'tp_run_v3';
const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return d; } };
const save = load(SAVE_KEY, { warned: false, lang: (navigator.language || 'it').startsWith('it') ? 'it' : 'en', sens: 1, vol: 0.8, quality: 'high', night: false, notebook: {}, endings: {}, tut0: false, tut1: false, best: 0 });
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };
const saveRun = () => { try { localStorage.setItem(RUN_KEY, JSON.stringify(run)); } catch (e) { } };
const S = () => STR[save.lang]; const LI = () => save.lang === 'it' ? 0 : 1;
const nm = id => (NAMES[id] || [id, id])[LI()];
audio.vol = save.vol; R.scale = save.quality === 'low' ? 0.3 : 0.42; R.resize();

// ---------- regole del gioco ----------
// la partita: tre zone, ognuna con un giro di prova (n = 0) e tre giri con anomalie, poi le scale
const STAGES = [
  { zone: 'corridor', n: 0, k: 0 }, { zone: 'corridor', n: 1, k: 1 }, { zone: 'corridor', n: 2, k: 1 }, { zone: 'corridor', n: 3, k: 2 },
  { zone: 'platform', n: 0, k: 0 }, { zone: 'platform', n: 4, k: 2 }, { zone: 'platform', n: 5, k: 2 }, { zone: 'platform', n: 6, k: 3 },
  { zone: 'car', n: 0, k: 0 }, { zone: 'car', n: 7, k: 3 }, { zone: 'car', n: 8, k: 3 }, { zone: 'car', n: 9, k: 4 },
  { zone: 'corridor', n: 0, k: 0, final: true },
];
const LAST = 9;                                   // giri con anomalie
const MAX_LIVES = 3, PHOTO_RANGE = 9, RECHARGE = 1.3;
const PASS = ['headback', 'noHead', 'tall', 'longArms', 'blank', 'boyBack', 'doubleA', 'trail', 'black', 'smile'];
const ENV = [...new Set(Object.values(ZONE_ANOMS).flat())];
// anomalie meno evidenti: mai nel primo giro di una zona
const SUBTLE = ['signWrong', 'lightOff', 'posterEyes', 'vendFace', 'blank', 'boyBack', 'black', 'smile', 'shoes', 'clockWrong'];
const ALL = [...ENV, ...PASS];
// anomalie che non devono comparire insieme (stesso oggetto)
const SLOT = id => id.startsWith('sign') ? 'sign' : id.startsWith('light') ? 'light' : id.startsWith('poster') ? 'poster' : id.startsWith('vend') ? 'vend' : PASS.includes(id) ? 'pass' : id;
const timeFor = k => Math.round((35 + 22 * k) * (run.night ? 0.75 : 1));
const stage = () => STAGES[Math.min(run.level, STAGES.length - 1)];

// ---------- stato ----------
const P = { x: 0, y: 1.62, z: 0.2, yaw: 0, pitch: 0, turnT: 0, turnFrom: 0, stepAcc: 0, bob: 0, recoil: 0, shake: 0, jMv: 0, jStrafe: 0 };
let mode = 'boot', run = null, ls = null, time = 0, paused = false, flashSteps = { flash: 0 }, deathT = 0, transitioning = false, camReady = 0;
const keys = {};
let decals = [];

function newRun() {
  run = { level: 0, lives: MAX_LIVES, score: 0, wrong: 0, deaths: 0, found: 0, time: 0, night: !!save.night, prev: [] };
  saveRun();
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function genAnoms(st) {
  if (window.__forceAnoms) { const f = window.__forceAnoms; window.__forceAnoms = null; return f; } // solo per i test
  let k = st.k; if (run.night && k) k = Math.min(4, k + 1);
  const firstOfZone = STAGES[run.level - 1] && STAGES[run.level - 1].k === 0;
  let pool = [...ZONE_ANOMS[st.zone], ...PASS].filter(a => !(firstOfZone || st.n < 3) || !SUBTLE.includes(a)).filter(a => !run.prev.includes(a));
  const out = [], slots = new Set();
  for (let tries = 0; out.length < k && tries < 300; tries++) {
    const a = pick(pool); if (slots.has(SLOT(a))) continue;
    out.push(a); slots.add(SLOT(a));
  }
  run.prev = out.slice();
  return out;
}

// ---------- giro ----------
function startLevel() {
  const st = stage(), final = !!st.final;
  const anoms = final ? [] : genAnoms(st);
  const envAnoms = anoms.filter(a => !PASS.includes(a));
  world.build({ env: st.zone, loop: final ? LAST : st.n, anoms: envAnoms, final, night: run.night, rules: rulesCfg() });
  R.lights = world.lights;
  const k = anoms.length, sp = world.spots, rr = (a, b) => a + Math.random() * (b - a);
  ls = {
    level: run.level, n: st.n, zone: st.zone, final, anoms, found: new Set(), film: k + 2, timer: k > 0, timeLeft: k ? timeFor(k) : 0, open: k === 0 && !final, shutterY: k === 0 && !final ? 3 : 0,
    pAnom: anoms.find(a => PASS.includes(a)) || null, person: null, pTimer: 2 + Math.random() * 2, hurried: false, blackout: false, attacker: null,
    hang: null, figure: null, pool: null, track: null, trailT: 0, startT: time,
  };
  if (anoms.includes('hanging')) { const h = new Person('builder', null, { x: sp.hang.x, z: rr(sp.hang.z0, sp.hang.z1), yaw: Math.PI }); h.hang = world.H - 0.25; h.state = 'stop'; h.setFace('dead'); ls.hang = h;
    world.lights.push({ p: [h.x, 1.0, h.z - 1.2], c: [1, 0.92, 0.8], i: 1.1, base: 1.1, ph: 4, z: h.z }); }
  if (anoms.includes('figureEnd')) { const f = new Person('stranger', null, { x: sp.figure.x, z: sp.figure.z, yaw: Math.PI }); f.state = 'stop'; f.setFace('black'); ls.figure = f; }
  if (anoms.includes('bloodPool')) ls.pool = { x: sp.pool.x, z: rr(sp.pool.z0, sp.pool.z1) };
  if (anoms.includes('trackFigure')) { const t = new Person('student', null, { x: sp.track.x, z: rr(sp.track.z0, sp.track.z1), yaw: Math.PI }); t.yOff = sp.track.y; t.state = 'stop'; t.setFace('blank'); ls.track = t;
    world.lights.push({ p: [t.x - 1.0, 1.0, t.z - 1.5], c: [0.9, 0.95, 1], i: 1.6, base: 1.6, ph: 7, z: t.z }); }
  world.onTrain = () => { if (mode === 'play') { audio.noise(6, 110, 0.6, 0.45, 'lowpass', 0.7); audio.noise(4, 900, 0.8, 0.08, 'bandpass', 0.6, 0, 1.2); if (world.train.faces) setTimeout(() => audio.scream(0.15, 0.6), 1800); } };
  decals = [];
  P.x = world.startPos.x; P.z = world.startPos.z; P.yaw = 0; P.pitch = 0; P.y = 1.62; P.turnT = 0;
  audio.setTension(Math.min(1, st.n / 11));
  saveRun();
  const s = S();
  if (final) setTimeout(() => toast(s.stair, '', 'dim', 3000), 1200);
  else if (Math.random() < 0.3 || run.level === 0) setTimeout(() => announce(s.ann), 1800);
  // tutorial e cartellini
  hint = null; setHint('');
  if (run.level === 0 && !save.tut0) startHint0();
  else if (k === 0 && !final) setHint(st.zone === 'platform' ? `${s.tZone} ${s.tExitP}` : st.zone === 'car' ? `${s.tZone} ${s.tExitC}` : '');
  if (st.n === 1 && !save.tut1) setHint(s.t1a);
  if (k > 0) {
    const el = $('lvcard');
    el.innerHTML = `<b>${s.level} ${st.n}</b><span>${k} ${k === 1 ? s.toFind1 : s.toFind}</span>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(lvTimer); lvTimer = setTimeout(() => el.classList.remove('on'), 2600);
  }
  updateHUD(true);
}
// capitolo all'ingresso di ogni zona
function chapterCard(then) {
  const st = stage(), ch = STORY.chapters[st.zone][save.lang], s = S();
  const num = { corridor: 1, platform: 2, car: 3 }[st.zone];
  mode = 'chapter'; $('hud').classList.add('hidden'); R.fx.fade = 0.9;
  screen(`<div class="chapter"><div class="cn">${s.chapter} ${num}</div><h1>${ch[0]}</h1>${ch.slice(1).map(l => `<p>${l}</p>`).join('')}<div class="tap">${s.tapCont}</div></div>`);
  audio.sting();
  setTimeout(() => { $('screen').onclick = () => { $('screen').onclick = null; screen(''); R.fx.fade = 0; mode = 'play'; $('hud').classList.remove('hidden'); then(); }; }, 900);
}
let lvTimer;
function rulesCfg() { const s = S(); return { key: save.lang, title: s.rulesTitle, lines: s.rules }; }
function announce(pair) { if (mode !== 'play') return; audio.chime(); setTimeout(() => { audio.speak(pair[0], 'ko-KR'); sub(pair[1], pair[0], 4200); }, 1400); }
let subTimer;
function sub(txt, kr, ms = 3000) { const el = $('sub'); el.innerHTML = (kr ? `<span class="kr">${kr}</span>` : '') + txt; el.style.opacity = 1; clearTimeout(subTimer); subTimer = setTimeout(() => el.style.opacity = 0, ms); }

// ---------- messaggi ----------
let toastTimer, polTimer, capture = false, card = null;
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
function showPolaroid(url, c) {
  if (!c) return;
  const el = $('polaroid');
  el.className = c.cls;
  el.innerHTML = `${url ? `<img src="${url}">` : '<div class="noimg"></div>'}<i>${c.cls === 'ok' ? '✔' : c.cls === 'bad' ? '✖' : ''}</i><b>${c.title}</b>${c.sub ? `<span>${c.sub}</span>` : ''}`;
  void el.offsetWidth; el.classList.add('on');
  clearTimeout(polTimer); polTimer = setTimeout(() => el.classList.remove('on'), c.cls === 'dim' ? 1500 : 2600);
}
function toast(title, subtxt = '', cls = '', ms = 1800) {
  const el = $('toast'); el.className = 'on ' + cls;
  el.innerHTML = `<b>${title}</b>${subtxt ? `<span>${subtxt}</span>` : ''}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.className = cls, ms);
}
const coarse = matchMedia('(pointer: coarse)').matches;
let hint = null;
function setHint(t) { $('hint').textContent = t || ''; }
function startHint0() { hint = { step: 0, z0: P.z, yaw0: P.yaw, t: 0 }; showHint0(); }
function showHint0() { const s = S(); setHint([coarse ? s.t0a : s.pc0a, coarse ? s.t0b : s.pc0b, s.t0c, s.t0d][hint.step]); }
function updateHints(dt) {
  if (!hint) return;
  hint.t += dt;
  if (hint.step === 0 && Math.abs(P.z - hint.z0) > 1.2) { hint.step = 1; hint.yaw0 = P.yaw; showHint0(); }
  else if (hint.step === 1 && Math.abs(P.yaw - hint.yaw0) > 0.6) { hint.step = 2; hint.t = 0; showHint0(); }
  else if (hint.step === 2 && (hint.t > 7 || P.z > 14)) { hint.step = 3; showHint0(); }
}

// ---------- HUD ----------
let hudAcc = 0;
function updateHUD(force) {
  if (!run || !ls) return;
  hudAcc += 1; if (!force && hudAcc % 6) return;
  const s = S();
  $('hLevel').textContent = ls.final ? '' : ls.n ? `${s.level} ${ls.n}` : s.zone[ls.zone];
  $('hLives').textContent = '♥'.repeat(Math.max(0, run.lives)) + '♡'.repeat(Math.max(0, MAX_LIVES - run.lives));
  const k = ls.anoms.length;
  $('hFound').textContent = k ? `${ls.found.size}/${k} ${s.found}` : '';
  $('hFilm').textContent = k ? `${s.film} ${'▮'.repeat(Math.max(0, ls.film))}` : '';
  const t = Math.max(0, Math.ceil(ls.timeLeft));
  $('hTime').textContent = ls.timer && !ls.open ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : '';
  $('hTime').classList.toggle('low', ls.timer && !ls.open && t <= 15);
  $('vf').classList.toggle('busy', time < camReady || ls.film <= 0);
}

// ---------- passante ----------
function spawnPassenger() {
  const pa = world.pass, an = ls.found.has(ls.pAnom) ? null : ls.pAnom;
  const type = an === 'doubleA' ? 'double' : 'worker';
  const p = new Person(type, an, { x: pa.x, z: pa.z0, yaw: Math.PI });
  p.lane = pa.x; if (run.night) p.speed *= 1.2;
  ls.person = p;
}
function angleTo(ax, az, bx, bz) { return Math.atan2(bx - ax, bz - az); }
function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
function updatePassenger(dt) {
  const p = ls.person;
  if (!p) { if (!ls.final && !ls.blackout) { ls.pTimer -= dt; if (ls.pTimer <= 0) spawnPassenger(); } return; }
  if (p.vanish !== undefined) { p.vanish += dt; p.melt = Math.min(1, p.vanish / 0.8); p.spasm = 1 - p.melt; if (p.vanish > 0.9) { ls.person = null; ls.pTimer = 3; } return; }
  const dx = P.x - p.x, dz = P.z - p.z, dist = Math.hypot(dx, dz);
  const pan = -Math.max(-1, Math.min(1, Math.sin(wrap(angleTo(P.x, P.z, p.x, p.z) - P.yaw))));
  const vol = Math.max(0, 1 - dist / 22);
  const ph0 = p.phase; p.phase += dt * p.speed * 5.2;
  if (Math.floor(ph0 / Math.PI) !== Math.floor(p.phase / Math.PI) && vol > 0) audio.heel(pan, 0.12 * vol);
  if (p.an === 'trail') { ls.trailT -= dt; if (ls.trailT <= 0) { ls.trailT = 0.22; decals.push({ x: p.x, z: p.z + 0.4, s: 0.4 + Math.random() * 0.2, life: 40 }); } }
  // sguardo: guarda il giocatore quando passa vicino
  const toP = wrap(angleTo(p.x, p.z, P.x, P.z) - p.yaw);
  const want = dist < 4 && Math.abs(toP) < 1.5 ? toP * 0.7 : 0;
  p.headYaw += (want - p.headYaw) * Math.min(1, dt * 4);
  // corsia: evita il giocatore
  const ahead = p.z - P.z;
  const pa = world.pass;
  if (ahead > 0 && ahead < 6 && Math.abs(P.x - p.lane) < 0.75) { const a = P.x - 0.85, b = P.x + 0.85; p.lane = Math.max(pa.xmin, Math.min(pa.xmax, a >= pa.xmin ? a : b)); }
  p.x += (p.lane - p.x) * Math.min(1, dt * 2.5);
  p.yaw = Math.PI; p.z -= p.speed * dt;
  if (p.z < world.pass.z1) { ls.person = null; ls.pTimer = 4 + Math.random() * 4; }
}

// ---------- fotocamera ----------
function camDir() { return [Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch)]; }
function targetsOf(id) {
  if (world.targets[id]) return world.targets[id];
  if (world.dynTargets) { const d = world.dynTargets(id, P); if (d.length) return d; }
  if (id === 'trackFigure' && ls.track) return [[ls.track.x, ls.track.yOff + 1.0, ls.track.z, 0.8]];
  if (id === 'hanging' && ls.hang) return [[ls.hang.x, ls.hang.hang - 1.0, ls.hang.z, 0.8]];
  if (id === 'figureEnd' && ls.figure) return [[ls.figure.x, 1.0, ls.figure.z, 0.8]];
  if (id === 'bloodPool' && ls.pool) return [[ls.pool.x, 0, ls.pool.z, 1.2]];
  return [];
}
function aimed() {
  const d = camDir(), eye = [P.x, P.y, P.z];
  const cands = [];
  for (const id of ls.anoms) if (!PASS.includes(id)) for (const t of targetsOf(id)) cands.push({ id, t });
  const p = ls.person;
  if (p && p.vanish === undefined) { const h = p.scaleH; cands.push({ id: p.an || null, t: [p.x, 1.0 * h, p.z, 0.55] }, { id: p.an || null, t: [p.x, 1.6 * h, p.z, 0.4] }); }
  let best = null;
  for (const c of cands) {
    const vx = c.t[0] - eye[0], vy = c.t[1] - eye[1], vz = c.t[2] - eye[2], dist = Math.hypot(vx, vy, vz);
    if (dist < 0.01) continue;
    const cos = (vx * d[0] + vy * d[1] + vz * d[2]) / dist; if (cos <= 0) continue;
    const ang = Math.acos(Math.min(1, cos)), allowed = Math.atan(c.t[3] / dist) + 0.07;
    const score = ang / allowed;
    if (score < 1 && (!best || score < best.score)) best = { id: c.id, dist, score };
  }
  return best;
}
function photo() {
  if (mode !== 'play' || !ls || ls.final || ls.blackout) return;
  const s = S();
  if (time < camReady) { toast(s.recharge, '', 'dim', 900); return; }
  if (ls.anoms.length && ls.film <= 0) { toast(s.noFilm, '', 'bad', 1400); return; }
  camReady = time + RECHARGE;
  audio.click(); audio.noise(0.12, 5000, 1, 0.25, 'highpass', 0.3);
  P.recoil = 0.5; capture = true; card = null; buzz(30);
  world.lights.push({ p: [P.x + Math.sin(P.yaw) * 0.8, P.y, P.z + Math.cos(P.yaw) * 0.8], c: [1, 1, 1], i: 5, base: 0, ph: 0, z: P.z, muzzle: 0.1 });
  const hit = aimed();
  if (!ls.anoms.length) { card = { cls: 'dim', title: s.badPhoto }; return; } // giri di prova: niente penalità
  if (hit && hit.id && ls.found.has(hit.id)) { card = { cls: 'dim', title: s.already, sub: nm(hit.id) }; return; }
  ls.film--;
  if (hit && hit.id && hit.dist > PHOTO_RANGE) { card = { cls: 'dim', title: s.tooFar }; updateHUD(true); return; }
  if (hit && hit.id) found(hit.id);
  else wrongPhoto();
  updateHUD(true);
}
function found(id) {
  const s = S();
  ls.found.add(id); run.found++; run.score += 100;
  save.notebook[id] = 1; if (ls.n === 1) save.tut1 = true; persist();
  setHint('');
  card = { cls: 'ok', title: s.okPhoto, sub: nm(id) };
  audio.tone(660, 0.12, 'sine', 0.12, 0.4); audio.tone(990, 0.25, 'sine', 0.12, 0.4, 0.1);
  // l'anomalia "si spezza" dopo lo scatto
  if (PASS.includes(id) && ls.person) ls.person.vanish = 0;
  if (id === 'hanging') setTimeout(() => { if (ls) ls.hang = null; }, 500);
  if (id === 'figureEnd') setTimeout(() => { if (ls) ls.figure = null; }, 500);
  if (id === 'trackFigure') setTimeout(() => { if (ls) ls.track = null; }, 500);
  if (ls.found.size === ls.anoms.length) {
    ls.open = true; audio.whoosh(); setTimeout(() => audio.chime(), 400);
    setTimeout(() => toast(s.open, '', 'ok', 2200), 2300);
    world.cfg.dread = false;
  }
  saveRun();
}
function wrongPhoto() {
  const s = S();
  run.lives--; run.wrong++; run.score = Math.max(0, run.score - 50);
  ls.timeLeft = Math.max(1, ls.timeLeft - 10);
  card = { cls: 'bad', title: s.badPhoto, sub: s.badSub }; buzz([80, 40, 80]);
  audio.sting(); R.fx.red = 0.5; P.shake = 0.4;
  saveRun();
  if (run.lives <= 0) setTimeout(gameOver, 900);
}

// ---------- buio e morte ----------
function blackout() {
  ls.blackout = true; world.blackout = true; ls.timeLeft = 0;
  audio.thud(0.7); audio.sting(); toast(S().dark, '', 'bad', 1500);
  if (ls.person) ls.person = null;
  setTimeout(() => {
    if (!ls || !ls.blackout || mode !== 'play') return;
    const a = new Person('worker', 'black', { x: P.x + Math.sin(P.yaw) * 7, z: P.z + Math.cos(P.yaw) * 7, yaw: P.yaw + Math.PI });
    a.state = 'attack'; a.setFace('black'); ls.attacker = a;
    audio.scream(0.5, 0.8);
  }, 1600);
}
function updateAttacker(dt) {
  const a = ls.attacker; if (!a) return;
  const ang = angleTo(a.x, a.z, P.x, P.z); a.yaw = ang;
  a.x += Math.sin(ang) * 4.2 * dt; a.z += Math.cos(ang) * 4.2 * dt; a.phase += dt * 12;
  if (Math.hypot(P.x - a.x, P.z - a.z) < 0.8) playerDie();
}
function playerDie() {
  if (mode !== 'play') return;
  mode = 'dying'; deathT = 0;
  audio.scream(0.8, 0.7); audio.thud(0.8); buzz(450);
  P.shake = 1; R.fx.red = 0.8; R.fx.dist = 1;
  $('hud').classList.add('hidden'); resetJoy(); readPanel(false);
  if (locked()) document.exitPointerLock();
}
function showDied() {
  mode = 'dead'; const s = S();
  run.lives--; run.deaths++; saveRun();
  const missed = ls.anoms.filter(a => !ls.found.has(a));
  if (run.lives <= 0) { gameOver(); return; }
  screen(`<div class="dead"><h1>${s.died}</h1>${missed.length ? `<div class="why">${s.missed}</div>${missed.map(a => `<div class="an">${nm(a)}</div>`).join('')}` : ''}
    <div class="restart">${s.livesLeft}: <span class="hearts">${'♥'.repeat(run.lives)}</span></div><div class="tap">${s.tapCont}</div></div>`);
  R.fx.fade = 0.75;
  setTimeout(() => { $('screen').onclick = () => { $('screen').onclick = null; resume(); }; }, 700);
}
function resume() { screen(''); R.fx.fade = 0; R.fx.red = 0; R.fx.dist = 0; mode = 'play'; $('hud').classList.remove('hidden'); startLevel(); }
function gameOver() {
  mode = 'dead'; const s = S(); $('hud').classList.add('hidden'); resetJoy(); readPanel(false);
  if (locked()) document.exitPointerLock();
  const nb = run.score > save.best; if (nb) { save.best = run.score; persist(); }
  try { localStorage.removeItem(RUN_KEY); } catch (e) { }
  R.fx.fade = 0.8;
  screen(`<div class="panel" style="text-align:center"><h2 style="color:#c01010">${s.over}</h2><p>${s.overSub}</p>
    <div class="stat"><span>${s.level}</span><b>${stage().n || '-'}</b></div>
    <div class="stat"><span>${s.score}</span><b>${run.score}</b></div>
    <div class="stat"><span>${s.best}</span><b>${save.best}</b></div>
    ${nb ? `<p style="color:#f2c21b;letter-spacing:3px">${s.newBest}</p>` : ''}
    ${btn('bAgain', s.play, 'main')}${btn('bMenu', s.menu, 'small')}</div>`);
  on('bAgain', () => { newRun(); beginPlay(); });
  on('bMenu', () => { run = null; ls = null; mainMenu(); });
}

// ---------- fine giro ----------
function levelClear() {
  if (transitioning) return; transitioning = true;
  const s = S();
  if (ls.level === 0) { save.tut0 = true; persist(); }
  setHint('');
  const intro = !ls.anoms.length;
  const bonus = ls.timer ? Math.floor(ls.timeLeft) * 5 : 0;
  run.score += bonus; if (!intro) run.lives = Math.min(MAX_LIVES, run.lives + 1);
  fade(true); audio.whoosh();
  setTimeout(() => {
    transitioning = false;
    if (intro) { run.level++; saveRun(); enterStage(); fade(false); return; }
    mode = 'clear'; $('hud').classList.add('hidden'); fade(false); R.fx.fade = 0.75;
    const frag = STORY.frags[save.lang][ls.n - 1];
    screen(`<div class="clear"><h1>${s.clear}</h1><div class="lv">${s.level} ${ls.n} / ${LAST}</div>
      ${bonus ? `<div class="row2"><span>${s.timeBonus}</span><b>+${bonus}</b></div>` : ''}
      <div class="row2"><span>${s.score}</span><b>${run.score}</b></div>
      <div class="hearts">${'♥'.repeat(run.lives)}</div>
      ${frag ? `<div class="frag">${frag}</div>` : ''}<div class="tap">${s.tapCont}</div></div>`);
    run.level++; saveRun();
    setTimeout(() => { $('screen').onclick = () => { $('screen').onclick = null; screen(''); R.fx.fade = 0; mode = 'play'; $('hud').classList.remove('hidden'); enterStage(); }; }, 600);
  }, 450);
}
// entra nella tappa corrente: costruisce il giro e, se è l'inizio di una zona, mostra il capitolo
function enterStage() {
  startLevel();
  const st = stage();
  if (!st.final && st.k === 0) chapterCard(() => { });
}
function fade(on) { $('flash').style.opacity = on ? 1 : 0; }

// ---------- controlli ----------
// telefono: joystick fisso in basso a sinistra (salta sotto il dito se tocchi altrove a sinistra),
// metà destra dello schermo = guardarsi intorno, pulsante fotocamera.
// PC: WASD + mouse (pointer lock), clic sinistro o spazio = foto, Q = girarsi.
const touch = { walkId: null, lookId: null, jx: 0, jy: 0, lx: 0, ly: 0 };
const JR = 60;
const walkZone = $('walkZone'), joy = $('joy'), knob = $('joyKnob');
const locked = () => document.pointerLockElement === walkZone;
function look(dx, dy, k) { P.yaw -= dx * k; P.pitch = Math.max(-0.7, Math.min(0.7, P.pitch - dy * k)); }
walkZone.addEventListener('pointerdown', e => {
  audio.init();
  if (mode !== 'play') return;
  e.preventDefault();
  if (e.pointerType === 'mouse') {
    if (!locked()) { walkZone.requestPointerLock && walkZone.requestPointerLock(); return; }
    if (e.button === 0) photo();
    return;
  }
  walkZone.setPointerCapture(e.pointerId);
  if (e.clientX < innerWidth * 0.45 && touch.walkId === null) {
    touch.walkId = e.pointerId; touch.jx = e.clientX; touch.jy = e.clientY;
    joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; joy.classList.add('on'); knob.style.transform = '';
  } else if (touch.lookId === null) { touch.lookId = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY; }
});
walkZone.addEventListener('pointermove', e => {
  if (mode !== 'play') return;
  if (e.pointerType === 'mouse') { if (locked()) look(e.movementX, e.movementY, 0.0024 * save.sens); return; }
  if (e.pointerId === touch.walkId) {
    let dx = e.clientX - touch.jx, dy = e.clientY - touch.jy; const d = Math.hypot(dx, dy);
    if (d > JR) { dx *= JR / d; dy *= JR / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const fx = dx / JR, fy = -dy / JR;
    P.jMv = Math.abs(fy) < 0.15 ? 0 : fy; P.jStrafe = Math.abs(fx) < 0.2 ? 0 : fx * 0.75;
  } else if (e.pointerId === touch.lookId) {
    look(e.clientX - touch.lx, e.clientY - touch.ly, 0.0055 * save.sens);
    touch.lx = e.clientX; touch.ly = e.clientY;
  }
});
const endPtr = e => {
  if (e.pointerId === touch.walkId) { touch.walkId = null; P.jMv = 0; P.jStrafe = 0; resetJoy(); }
  if (e.pointerId === touch.lookId) touch.lookId = null;
};
walkZone.addEventListener('pointerup', endPtr); walkZone.addEventListener('pointercancel', endPtr);
function resetJoy() { joy.classList.remove('on'); joy.style.left = joy.style.top = ''; knob.style.transform = ''; touch.walkId = null; P.jMv = P.jStrafe = 0; }
const quickTurn = () => { if (mode === 'play' && P.turnT <= 0) { P.turnT = 0.45; P.turnFrom = P.yaw; audio.whoosh(); } };
$('btnPhoto').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.init(); photo(); });
$('btnPause').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode === 'play') pauseMenu(); });
addEventListener('keydown', e => {
  keys[e.code] = true; audio.init();
  if (mode !== 'play') return;
  if (e.code === 'Space') photo();
  if (e.code === 'KeyQ') quickTurn();
  if (e.code === 'Escape' || e.code === 'KeyP') pauseMenu();
});
addEventListener('keyup', e => { keys[e.code] = false; });
document.addEventListener('pointerlockchange', () => { if (!locked() && mode === 'play') pauseMenu(); });
addEventListener('resize', () => R.resize());
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pauseMenu(); });

// ---------- movimento e collisioni ----------
function inside(x, z) { return world.inside(x, z, ls && ls.open, ls && ls.final); }
function movePlayer(dt) {
  let mv = P.jMv, strafe = P.jStrafe;
  if (keys.KeyW || keys.ArrowUp) mv = 1; if (keys.KeyS || keys.ArrowDown) mv = -1;
  if (keys.KeyA) strafe = -0.75; if (keys.KeyD) strafe = 0.75;
  if (keys.ArrowLeft) P.yaw += dt * 2; if (keys.ArrowRight) P.yaw -= dt * 2;
  if (mv < 0) mv *= 0.7;
  if (P.turnT > 0) { P.turnT -= dt; const k = 1 - Math.max(0, P.turnT) / 0.45; P.yaw = P.turnFrom + Math.PI * (k * k * (3 - 2 * k)); }
  const mag = Math.min(1, Math.hypot(mv, strafe));
  { const h = Math.max(1, Math.hypot(mv, strafe)); mv /= h; strafe /= h; }
  const sp = 2.2 * mag;
  if (sp) {
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    const vx = (fx * mv + fz * -strafe) * sp * dt, vz = (fz * mv - fx * -strafe) * sp * dt;
    if (inside(P.x + vx, P.z + vz)) { P.x += vx; P.z += vz; } else if (inside(P.x + vx, P.z)) P.x += vx; else if (inside(P.x, P.z + vz)) P.z += vz;
    P.stepAcc += dt * mag; P.bob += dt * 9 * mag;
    if (P.stepAcc > 0.5) { P.stepAcc = 0; audio.step(0, 0.13); flashSteps.flash = 0.13; }
  }
  const L = world.L;
  P.y = 1.62 + Math.sin(P.bob) * 0.025 * (sp ? 1 : 0);
  if (ls.final && P.z > L + 3.05) P.y += Math.min(2.88, (P.z - (L + 3.05)) * 0.6);
  if (!transitioning && mode === 'play') {
    if (!ls.final && ls.open && world.exitDef.trigger(P.x, P.z)) levelClear();
    else if (ls.final && P.z > L + 9.2) startEnding();
  }
}

// ---------- mani e fotocamera ----------
let handMeshes = null;
function buildHands() {
  const body = new Builder().box(0, 0, 0, 0.2, 0.12, 0.07).box(0.06, 0.075, 0, 0.05, 0.03, 0.05);
  const lens = new Builder().box(-0.02, -0.005, -0.06, 0.08, 0.08, 0.06);
  const glass = new Builder().box(-0.02, -0.005, -0.092, 0.06, 0.06, 0.004);
  const hand = new Builder().box(0, 0, 0, 0.07, 0.09, 0.1);
  const sleeve = new Builder().box(0, 0, 0.17, 0.085, 0.085, 0.3);
  handMeshes = { body: R.mesh(body), lens: R.mesh(lens), glass: R.mesh(glass), hand: R.mesh(hand), sleeve: R.mesh(sleeve) };
}
function drawHands(dt) {
  if (!handMeshes) buildHands();
  R.viewSpace(true);
  P.recoil = Math.max(0, P.recoil - dt * 4);
  const bob = Math.sin(P.bob) * 0.01, bob2 = Math.abs(Math.cos(P.bob)) * 0.008;
  const base = M4.chain(M4.trans(0.02 + bob, -0.2 + bob2 - P.recoil * 0.02, -0.42 + P.recoil * 0.03), M4.rotX(-0.05));
  R.draw(handMeshes.body, base, { tex: TX('cambody', () => T.plain('#1c1c1e', 0.3)), spec: 0.8 });
  R.draw(handMeshes.lens, base, { tex: TX('camlens', () => T.plain('#2a2a2c', 0.2)), spec: 1 });
  R.draw(handMeshes.glass, base, { tex: TX('camglass', () => T.glow('#3a5a7a')), emis: 0.4, spec: 2 });
  for (const sd of [-1, 1]) {
    const hm = M4.chain(base, M4.trans(sd * 0.13, -0.02, 0.02));
    R.draw(handMeshes.hand, hm, { tex: TX('skinm', () => T.plain('#c9a58a', 0.2)) });
    R.draw(handMeshes.sleeve, M4.chain(hm, M4.rotY(-sd * 0.25)), { tex: TX('cl#2a2e36', () => T.cloth('#2a2e36')) });
  }
  R.viewSpace(false);
}

// ---------- disegno ----------
let bloodTex, shutterMesh, ropeMesh;
function drawScene(cam, dt, noHands) {
  R.begin(cam);
  world.draw(time);
  if (!bloodTex) bloodTex = TX('blood', T.blood);
  if (!shutterMesh) shutterMesh = R.mesh(new Builder().box(0, 0, 0, 0.05, 3.0, 2.0, { unit: true }));
  if (ls && world.shutterIn) {
    const stex = TX('shutter_' + save.lang, () => T.shutter(save.lang === 'it' ? 'CHIUSO' : 'CLOSED'));
    const si = world.shutterIn, so = world.exitDef;
    R.draw(shutterMesh, M4.chain(M4.trans(...si.p), M4.rotY(si.rot)), { tex: stex, spec: 0.6 });
    if (ls.shutterY !== undefined && ls.shutterY < 2.95) R.draw(shutterMesh, M4.chain(M4.trans(so.p[0], so.p[1] + ls.shutterY, so.p[2]), M4.rotY(so.rot)), { tex: stex, spec: 0.6 });
    for (const d of decals) R.draw(world.bloodMesh, M4.chain(M4.trans(d.x, 0.006, d.z), M4.scale(d.s, 1, d.s)), { tex: bloodTex, spec: 2 });
    if (ls.pool) R.draw(world.bloodMesh, M4.chain(M4.trans(ls.pool.x, 0.005, ls.pool.z), M4.scale(2.4, 1, 2.8)), { tex: bloodTex, spec: 2, color: [1.6, 0.9, 0.9] });
    if (ls.hang) { ls.hang.yaw = Math.PI + Math.sin(time * 0.35) * 1.4; if (!ropeMesh) ropeMesh = R.mesh(new Builder().box(0, 0, 0, 0.03, 0.3, 0.03)); R.draw(ropeMesh, M4.trans(ls.hang.x, world.H - 0.12, ls.hang.z), { tex: TX('rope', () => T.plain('#6a5a3a', 0.4)) }); ls.hang.draw(time, cam); }
    if (ls.track) { ls.track.yaw = angleTo(ls.track.x, ls.track.z, cam.x, cam.z); ls.track.draw(time, cam); }
    if (ls.figure) { ls.figure.yaw = angleTo(ls.figure.x, ls.figure.z, cam.x, cam.z); ls.figure.draw(time, cam); }
    if (ls.person) ls.person.draw(time, cam);
    if (ls.attacker) ls.attacker.draw(time, cam);
  }
  if (!noHands && (mode === 'play' || mode === 'dying')) drawHands(dt);
  R.end(time);
}

// ---------- ciclo principale ----------
let last = performance.now(), lastCam = null, menuP = null;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (paused) dt = 0;
  time += dt;
  flashSteps.flash = Math.max(0, flashSteps.flash - dt);
  R.fx.white = Math.max(0, R.fx.white - dt * 3);
  for (const l of world.lights) if (l.muzzle !== undefined) { l.muzzle -= dt; l.i = l.muzzle > 0 ? 5 : 0; }
  world.lights = world.lights.filter(l => l.muzzle === undefined || l.muzzle > -0.1); R.lights = world.lights;
  decals.forEach(d => { if (d.life) d.life -= dt; }); decals = decals.filter(d => !d.life || d.life > 0);
  let cam;
  if (mode === 'play' && ls) {
    run.time += dt;
    movePlayer(dt);
    updatePassenger(dt);
    updateAttacker(dt);
    updateHints(dt); updateReading();
    if (ls.figure) {
      const f = ls.figure, away = Math.abs(wrap(angleTo(P.x, P.z, f.x, f.z) - P.yaw));
      if (away > 1.4 && !ls.figAway) { ls.figAway = true; const nz = Math.max(P.z + 3.5, f.z - 2.5); if (nz < f.z) { f.z = nz; audio.heel(0, 0.25); } }
      else if (away < 0.9) ls.figAway = false;
    }
    // serranda
    if (ls.open && ls.shutterY < 3) ls.shutterY = Math.min(3, ls.shutterY + dt * 1.2);
    // timer
    if (ls.timer && !ls.open && !ls.blackout) {
      ls.timeLeft -= dt;
      if (ls.timeLeft <= 15 && !ls.hurried) { ls.hurried = true; world.cfg.dread = true; toast(S().hurry, '', 'bad', 2200); audio.setTension(1); }
      if (ls.hurried && Math.random() < dt * 0.9) audio.heartbeat(0.3);
      if (ls.timeLeft <= 0) blackout();
    }
    updateHUD();
    if (world.sway && Math.random() < dt * 0.5) audio.noise(0.25, 140, 1, 0.12, 'lowpass', 0.3); // sferragliare del treno
    R.fx.red = Math.max(0, R.fx.red - dt * 0.6);
    R.fx.dist = Math.max(0, R.fx.dist - dt);
    R.fx.noise = ls.blackout ? 0.08 : ls.hurried ? 0.04 : 0;
    P.shake = Math.max(0, P.shake - dt * 2);
    world.update(dt, time, P, flashSteps);
    cam = { x: P.x + (Math.random() - 0.5) * P.shake * 0.05, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch + (Math.random() - 0.5) * P.shake * 0.04, roll: Math.sin(P.bob * 0.5) * 0.006 + (world.sway ? Math.sin(time * 1.3) * 0.012 : 0), fov: 1.0 };
  } else if (mode === 'dying') {
    deathT += dt;
    const a = ls.attacker;
    if (a) { const hp = a.headPos(); const want = angleTo(P.x, P.z, hp[0], hp[2]); P.yaw += wrap(want - P.yaw) * Math.min(1, dt * 10); P.pitch += (Math.atan2(hp[1] - P.y, Math.hypot(hp[0] - P.x, hp[2] - P.z)) - P.pitch) * Math.min(1, dt * 10); a.phase += dt * 20; }
    P.shake = Math.max(0.3, P.shake - dt);
    cam = { x: P.x + (Math.random() - 0.5) * P.shake * 0.08, y: P.y - deathT * 0.4, z: P.z, yaw: P.yaw, pitch: P.pitch + (Math.random() - 0.5) * 0.06, roll: deathT * 0.5, fov: 1.0 - deathT * 0.1 };
    R.fx.fade = Math.min(1, Math.max(0, (deathT - 1.4) / 0.6));
    world.update(dt, time, P, flashSteps);
    if (deathT > 2.2) showDied();
  } else if (mode === 'menu' || mode === 'boot') {
    const t = time * 0.12;
    world.update(dt, time, { x: 0, z: 10 }, flashSteps);
    cam = { x: Math.sin(t) * 0.4, y: 1.55, z: 9 + (time * 0.5) % 14, yaw: Math.sin(t * 0.7) * 0.25, pitch: 0.05, roll: 0, fov: 0.95 };
    menuPassenger(dt);
  } else cam = lastCam;
  if (cam) {
    lastCam = cam;
    if (capture) { R.fx.white = 0; drawScene(cam, dt, true); let url = ''; try { url = canvas.toDataURL('image/jpeg', 0.75); } catch (e) { } capture = false; R.fx.white = 0.85; showPolaroid(url, card); }
    else drawScene(cam, dt);
  }
}
function menuPassenger(dt) {
  if (!ls) return;
  if (!menuP || menuP.z < -2) { menuP = new Person('worker', null, { x: 1.1, z: 30, yaw: Math.PI }); ls.person = menuP; }
  menuP.phase += dt * menuP.speed * 5.2; menuP.z -= menuP.speed * dt;
}

// ---------- cartello leggibile da vicino ----------
let reading = false;
function readPanel(on) {
  if (on === reading) return; reading = on;
  const el = $('read'), s = S();
  if (on) el.innerHTML = `<b>안내 · ${s.rulesTitle}</b><ol>${s.rules.map(r => `<li>${r}</li>`).join('')}</ol>`;
  el.classList.toggle('on', on);
}
function updateReading() {
  const po = world.poster; if (!po) { readPanel(false); return; }
  const d = Math.hypot(po.x - P.x, po.z - P.z);
  const facing = Math.abs(wrap(angleTo(P.x, P.z, po.x, po.z) - P.yaw)) < 0.6;
  readPanel(mode === 'play' && !ls.final && d < 3.4 && facing);
}

// ---------- schermate ----------
function screen(html) { $('screen').innerHTML = html; }
function btn(id, label, cls = '') { return `<button class="btn ${cls}" id="${id}">${label}</button>`; }
function on(id, fn) { const e = $(id); if (e) e.onclick = ev => { ev.stopPropagation(); audio.init(); audio.click(); fn(); }; }
function menuWorld() { ls = { anoms: [], found: new Set(), person: null }; world.build({ loop: 8, anoms: [], night: false, rules: rulesCfg() }); R.lights = world.lights; menuP = null; }

function warnScreen() {
  const s = S();
  screen(`<div class="panel" style="text-align:center"><h2 style="color:#c01010">${s.warnTitle}</h2><p>${s.warn}</p>${btn('bAcc', s.accept, 'main')}</div>`);
  on('bAcc', () => { save.warned = true; persist(); mainMenu(); });
}
function mainMenu() {
  mode = 'menu'; const s = S(); $('hud').classList.add('hidden'); $('cine').style.display = 'none'; setHint('');
  R.fx.fade = 0.35; R.fx.red = 0; R.fx.dist = 0; R.fx.noise = 0;
  if (!ls || ls.level !== undefined || !world.batches.length) menuWorld();
  let saved = null; try { saved = JSON.parse(localStorage.getItem(RUN_KEY)); } catch (e) { }
  const canCont = saved && saved.level > 0 && saved.lives > 0 && !saved.done;
  const anyEnd = Object.keys(save.endings).length > 0;
  screen(`<div class="menuwrap"><div class="logo"><h1>THE<br>PASSENGERS</h1><div class="kr">승객들</div><div class="tag">${s.madeBy.toUpperCase()}</div>${save.best ? `<div class="tag">${s.best}: ${save.best}</div>` : ''}</div><div class="menu">
    ${canCont ? btn('bCont', `${s.cont} · ${STAGES[saved.level] && STAGES[saved.level].n ? `${s.level} ${STAGES[saved.level].n}` : (STAGES[saved.level] ? s.zone[STAGES[saved.level].zone] : '')}`, 'main') : ''}
    ${btn('bPlay', s.play, canCont ? '' : 'main')}
    <div class="row">${btn('bNote', s.notebook, 'small')}${btn('bEnd', s.endings, 'small')}</div>
    ${anyEnd ? btn('bNight', save.night ? s.nightOn : s.nightOff, 'small') : ''}
    <div class="row">${btn('bOpt', s.options, 'small')}${btn('bLang', s.lang, 'small')}</div>
    ${btn('bCred', s.credits, 'small')}</div></div>`);
  on('bPlay', () => { newRun(); beginPlay(); });
  on('bCont', () => { run = saved; beginPlay(); });
  on('bNote', notebookScreen); on('bEnd', endingsScreen); on('bOpt', optionsScreen); on('bCred', creditsScreen);
  on('bLang', () => { save.lang = save.lang === 'it' ? 'en' : 'it'; document.documentElement.lang = save.lang; persist(); menuWorld(); mainMenu(); });
  on('bNight', () => { save.night = !save.night; persist(); mainMenu(); });
}
function beginPlay() {
  audio.init(); screen(''); mode = 'play'; R.fx.fade = 0; R.fx.noise = 0; menuP = null;
  $('hud').classList.remove('hidden');
  if (!coarse && walkZone.requestPointerLock) walkZone.requestPointerLock();
  fade(true); setTimeout(() => { enterStage(); fade(false); }, 300);
}
function pauseMenu() {
  readPanel(false); mode = 'pause'; paused = true; const s = S(); resetJoy(); touch.lookId = null;
  if (locked()) document.exitPointerLock();
  $('hud').classList.add('hidden');
  screen(`<div class="menu"><div class="logo"><h1 style="font-size:30px">${s.pause}</h1><div class="tag">${stage().n ? `${s.level} ${stage().n}` : s.zone[stage().zone]} · ${s.score} ${run.score}</div></div>${btn('bRes', s.resume, 'main')}${btn('bOpt2', s.options, 'small')}${btn('bQuit', s.quit, 'small')}</div>`);
  on('bRes', () => { screen(''); paused = false; mode = 'play'; $('hud').classList.remove('hidden'); if (!coarse && walkZone.requestPointerLock) walkZone.requestPointerLock(); });
  on('bOpt2', () => optionsScreen(true));
  on('bQuit', () => { paused = false; saveRun(); ls = null; mainMenu(); });
}
function notebookScreen() {
  const s = S();
  const got = ALL.filter(a => save.notebook[a]).length;
  screen(`<div class="panel"><h2>${s.nbTitle}</h2>
    <h3>${s.nbAnom} · ${got}/${ALL.length}</h3>
    ${ALL.map(a => `<div class="entry ${save.notebook[a] ? '' : 'off'}"><span>${save.notebook[a] ? nm(a) : s.unknown}</span></div>`).join('')}
    <br>${btn('bBack', s.back, 'small')}</div>`);
  on('bBack', mainMenu);
}
function endingsScreen() {
  const s = S();
  screen(`<div class="panel"><h2>${s.endTitle}</h2><div class="ends">${Object.keys(ENDINGS).map(k => `<div class="endbox ${save.endings[k] ? 'got' : ''}">${save.endings[k] ? ENDINGS[k].name[LI()] : '?'}</div>`).join('')}</div><br>${btn('bBack', s.back, 'small')}</div>`);
  on('bBack', mainMenu);
}
function optionsScreen(fromPause) {
  const s = S(); let armed = false;
  screen(`<div class="panel"><h2>${s.options}</h2>
    <label class="opt">${s.sens}</label><input type="range" id="oSens" min="0.4" max="2.2" step="0.05" value="${save.sens}">
    <label class="opt">${s.vol}</label><input type="range" id="oVol" min="0" max="1" step="0.05" value="${save.vol}">
    <label class="opt">${s.quality}</label><div class="row">${btn('qL', s.qLow, 'small' + (save.quality === 'low' ? ' main' : ''))}${btn('qH', s.qHigh, 'small' + (save.quality === 'high' ? ' main' : ''))}</div>
    <br>${fromPause ? '' : btn('bReset', s.reset, 'small')}<br><br>${btn('bBack', s.back, 'small')}</div>`);
  $('oSens').oninput = e => { save.sens = +e.target.value; persist(); };
  $('oVol').oninput = e => { save.vol = +e.target.value; audio.setVol(save.vol); persist(); };
  on('qL', () => { save.quality = 'low'; R.scale = 0.3; R.resize(); persist(); optionsScreen(fromPause); });
  on('qH', () => { save.quality = 'high'; R.scale = 0.42; R.resize(); persist(); optionsScreen(fromPause); });
  on('bReset', () => { if (!armed) { armed = true; $('bReset').textContent = s.resetQ; return; } localStorage.removeItem(SAVE_KEY); localStorage.removeItem(RUN_KEY); location.reload(); });
  on('bBack', fromPause ? pauseMenu : mainMenu);
}
function creditsScreen() { const s = S(); screen(`<div class="panel" style="text-align:center"><p>${s.credits_text}</p>${btn('bBack', s.back, 'small')}</div>`); on('bBack', mainMenu); }

// ---------- finali ----------
function startEnding() {
  if (mode !== 'play') return;
  mode = 'ending'; $('hud').classList.add('hidden'); readPanel(false); setHint('');
  if (locked()) document.exitPointerLock();
  const k = run.night ? 'night' : (run.wrong === 0 && run.deaths === 0 ? 'perfect' : 'exit');
  const first = !Object.keys(save.endings).length;
  save.endings[k] = 1;
  if (run.score > save.best) save.best = run.score;
  persist();
  run.done = true; saveRun();
  R.fx.white = 0; let wt = 0;
  const wi = setInterval(() => { wt += 0.05; R.fx.white = Math.min(1, wt); if (wt >= 1) { clearInterval(wi); cinematic(k, first); } }, 50);
  audio.sting();
}
function cinematic(k, firstEnd) {
  const cv = $('cine'); cv.style.display = 'block';
  const H = cv.height = 220, W = cv.width = Math.round(220 * innerWidth / innerHeight); const g = cv.getContext('2d');
  const lines = ENDINGS[k].lines[save.lang];
  screen(`<div class="endline" id="eline"></div>`);
  let i = 0; const t0 = performance.now();
  const sounds = { exit: () => audio.noise(3, 500, 0.3, 0.12, 'lowpass', 0.3), perfect: () => audio.tone(1200, 0.08, 'square', 0.03, 0.2), night: () => audio.drip(0) };
  const drawImg = tt => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H * 0.36;
    if (k === 'exit') { // una polaroid con una figura che si avvicina
      g.fillStyle = '#e8e4d8'; g.fillRect(cx - 60, cy - 70, 120, 140); g.fillStyle = '#1a1e1a'; g.fillRect(cx - 52, cy - 62, 104, 100);
      g.fillStyle = '#3a4038'; g.beginPath(); g.moveTo(cx - 52, cy - 62); g.lineTo(cx - 8, cy - 18); g.lineTo(cx + 8, cy - 18); g.lineTo(cx + 52, cy - 62); g.fill();
      const fs = 4 + Math.min(i, 6) * 3; g.fillStyle = '#000'; g.fillRect(cx - fs / 3, cy - 12 - fs / 2, fs * 0.66, fs * 1.6);
    } else if (k === 'perfect') { // muro di monitor
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { g.fillStyle = '#0b120e'; g.fillRect(cx - 100 + c * 68, cy - 70 + r * 50, 64, 46); g.fillStyle = (r * 3 + c) === 4 && i >= 5 ? '#3a5a4a' : '#16261e'; g.fillRect(cx - 97 + c * 68, cy - 67 + r * 50, 58, 40); }
      if (i >= 5) { g.fillStyle = '#2a2e36'; g.fillRect(cx - 4, cy - 30, 6, 12); g.fillStyle = '#fff'; g.fillRect(cx - 2, cy - 26, 2, 2); }
    } else { // corridoio buio, il flash
      const fl = Math.max(0, Math.sin(tt * 3)) > 0.97 || i === 3;
      g.fillStyle = fl ? '#d8dcd0' : '#050505'; g.fillRect(0, 0, W, H);
      if (fl) { g.fillStyle = '#1d2438'; g.fillRect(cx - 18, cy - 10, 36, 70); g.fillStyle = '#d8b39a'; g.fillRect(cx - 12, cy - 36, 24, 26); g.fillStyle = '#000'; g.fillRect(cx - 8, cy - 28, 5, 5); g.fillRect(cx + 3, cy - 28, 5, 5); }
    }
    const id = g.getImageData(0, 0, W, H), d = id.data; for (let p = 0; p < d.length; p += 4) { const n = (Math.random() - 0.5) * 30; d[p] += n; d[p + 1] += n; d[p + 2] += n; } g.putImageData(id, 0, 0);
  };
  const step = () => {
    if (i >= lines.length) { setTimeout(() => balanceScreen(k, firstEnd), 1800); return; }
    $('eline').textContent = lines[i]; sounds[k](); i++;
    setTimeout(step, 2900);
  };
  R.fx.white = 0; R.fx.fade = 1;
  const anim = () => { if (mode !== 'ending' || cv.style.display === 'none') return; drawImg((performance.now() - t0) / 1000); requestAnimationFrame(anim); };
  anim(); step();
}
function balanceScreen(k, firstEnd) {
  const s = S(); $('cine').style.display = 'none'; R.fx.white = 0; R.fx.fade = 0.85;
  const mm = Math.floor(run.time / 60), ss = Math.floor(run.time % 60);
  screen(`<div class="panel"><h2>${s.balance}</h2><div style="text-align:center;color:#c8a018;letter-spacing:4px;margin-bottom:10px">${ENDINGS[k].name[LI()]}</div>
    <div class="stat"><span>${s.score}</span><b>${run.score}</b></div>
    <div class="stat"><span>${s.foundT}</span><b>${run.found}</b></div>
    <div class="stat"><span>${s.wrongT}</span><b>${run.wrong}</b></div>
    <div class="stat"><span>${s.timeT}</span><b>${mm}:${String(ss).padStart(2, '0')}</b></div>
    <div class="stat"><span>${s.best}</span><b>${save.best}</b></div>
    <div style="text-align:center" class="madeby">${s.madeBy.toUpperCase()}</div><br>
    ${firstEnd ? `<p style="text-align:center;color:#8fa898;font-size:13px">${s.night} ✓</p>` : ''}
    ${btn('bMenu', s.menu, 'main')}</div>`);
  try { localStorage.removeItem(RUN_KEY); } catch (e) { }
  on('bMenu', () => { ls = null; run = null; mainMenu(); });
}

// ---------- avvio ----------
document.documentElement.lang = save.lang;
menuWorld();
requestAnimationFrame(frame);
if (!save.warned) warnScreen(); else mainMenu();
// aiuti per i test automatici
window.__TP = { get mode() { return mode; }, P, get ls() { return ls; }, get run() { return run; }, world, newRun, beginPlay, startLevel, enterStage, photo, aimed, levelClear, startEnding, blackout, targetsOf };
