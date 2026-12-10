// THE PASSENGERS — logica di gioco. Creato da AgonyApp
import { Renderer, Builder, M4 } from './engine.js';
import { T } from './textures.js';
import { Audio } from './audio.js';
import { World, ENV_ANOMS, CORPSE_ANOMS, HARD } from './world.js';
import { Person, PASSENGERS, initPeople, drawCompanion } from './people.js';
import { STR, NAMES, ENDINGS } from './i18n.js';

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
const SAVE_KEY = 'tp_save_v1', RUN_KEY = 'tp_run_v1';
const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return d; } };
const save = load(SAVE_KEY, { warned: false, lang: (navigator.language || 'it').startsWith('it') ? 'it' : 'en', sens: 1, vol: 0.8, quality: 'high', night: false, notebook: {}, endings: {}, ruled: false });
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };
const saveRun = () => { try { localStorage.setItem(RUN_KEY, JSON.stringify(run)); } catch (e) { } };
let run = null;
const S = () => STR[save.lang]; const LI = () => save.lang === 'it' ? 0 : 1;
const nm = id => (NAMES[id] || [id, id])[LI()];
audio.vol = save.vol; R.scale = save.quality === 'low' ? 0.3 : 0.42; R.resize();

// ---------- stato ----------
const P = { x: 0, y: 1.62, z: 0.5, yaw: 0, pitch: 0, roll: 0, walk: false, turnT: 0, turnFrom: 0, stepAcc: 0, bob: 0, aim: false, aimT: 0, recoil: 0, shake: 0 };
let mode = 'boot', ls = null, time = 0, paused = false, flashSteps = { flash: 0 }, deathT = 0, deathBy = null, transitioning = false;
const keys = {};
let decals = [];

function newRun() {
  run = { loop: 0, guilt: 0, corpses: [], wasted: 0, fired: 0, stopped: 0, loopsWalked: 0, deaths: 0, time: 0, prevAnom: null, streak: 0, night: !!save.night, id: Date.now() };
  saveRun();
}

// anomalie dell'impiegato facili da notare (primi giri) e quelle che ti sbarrano la strada
const EASY_P = ['headback', 'smile', 'blank', 'black', 'tall', 'longArms', 'noHead', 'boyBack', 'trail'];
const AGGRO = ['black', 'longArms', 'smile', 'noHead'];
const pick = a => a[Math.floor(Math.random() * a.length)];

function genLoop() {
  const n = run.loop, final = n >= 8;
  const L = { final, env: null, pType: 'worker', pAnom: null, person: null, innocentKilled: false, shot: false, spawnAt: 1.5 + Math.random() * 2, spawned: false, knockDone: 0, passedPlayer: false, corpsesDraw: [], phoneT: 0, cried: 0, dripT: 0, echo: false, trailT: 0, startT: time };
  if (final) { L.pType = null; return L; }
  // il giro 0 è sempre normale: serve a imparare il corridoio
  let anomaly = n > 0 && Math.random() < 0.55;
  if (run.streak >= 2) anomaly = false;           // mai tre anomalie di fila
  if (n > 0 && !anomaly && run.streak <= -2) anomaly = true; // mai tre giri normali di fila
  const easy = n <= 2;
  const nC = run.corpses.length;
  if (anomaly) {
    if (Math.random() < 0.5) {
      let pool = PASSENGERS.worker.anoms.filter(a => !easy || EASY_P.includes(a));
      let a = pick(pool); for (let k = 0; k < 10 && a === run.prevAnom; k++) a = pick(pool);
      if (n >= 4 && Math.random() < 0.12) { L.pType = 'double'; a = 'doubleA'; }
      L.pAnom = a; run.prevAnom = a;
    } else {
      let pool = ENV_ANOMS.slice();
      if (nC >= 1 && Math.random() < 0.45) pool = CORPSE_ANOMS.filter(c => !(c === 'cLine' && nC < 2));
      if (easy) pool = pool.filter(a => !HARD.includes(a));
      let a = pick(pool); for (let k = 0; k < 10 && a === run.prevAnom; k++) a = pick(pool);
      L.env = a; run.prevAnom = a;
    }
    run.streak = Math.max(1, run.streak + 1);
  } else if (n > 0) run.streak = Math.min(-1, run.streak - 1);
  return L;
}
function rulesCfg() { const s = S(); return { key: save.lang, title: s.rulesTitle, lines: s.rules }; }
function buildWorld(cfg) { world.build(Object.assign({ rules: rulesCfg() }, cfg)); R.lights = world.lights; }

function buildCorpses() {
  const list = run.corpses.map(c => ({ ...c }));
  const an = ls.env;
  const visible = list.slice(-12), pile = list.slice(0, Math.max(0, list.length - 12));
  pile.forEach((c, i) => { c.x = -1.3 + (i % 2) * 0.4; c.z = -2.3; c.yaw = i * 1.7; c.lift = 0.22 * i; });
  let target = visible.length ? visible[Math.floor(Math.random() * visible.length)] : null;
  if (an === 'cMoved' && target) { target.z = Math.max(1, Math.min(world.L - 1, target.z + (Math.random() < 0.5 ? -3 : 3))); target.x = -target.x * 0.8; target.yaw += 1.6; }
  if (an === 'cEyes' && target) target.eyes = true;
  if (an === 'cYou' && target) target.type = 'double';
  if (an === 'cMissing' && target) target.missing = true;
  if (an === 'cPhone' && target) target.phone = true;
  if (an === 'cBreath' && target) target.breath = true;
  if (an === 'cLine') visible.forEach((c, i) => { c.x = -0.2; c.z = 4 + i * 2; c.yaw = Math.PI; });
  if (an === 'cExtra') visible.push({ type: pick(['worker', 'student', 'grandpa', 'builder', 'tourist', 'cleaner']), x: (Math.random() - 0.5) * 2.4, z: 6 + Math.random() * (world.L - 10), yaw: Math.random() * 6, pose: Math.random(), extra: true });
  ls.corpsesDraw = [...pile, ...visible].map(c => {
    const p = new Person(c.type, null, { x: c.x, z: c.z, yaw: c.yaw, corpse: true, pose: c.pose });
    p.setFace(c.eyes ? 'stare' : 'dead'); p.lift = c.lift || 0; p.missing = c.missing; p.phone = c.phone; p.breath = c.breath; p.eyes = c.eyes;
    p.bloodPos = corpseChest(c); return p;
  });
  if (target) ls.target = ls.corpsesDraw.find(p => p.x === target.x && p.z === target.z);
}
function corpseChest(c) { return [c.x - Math.sin(c.yaw) * 1.2, c.z - Math.cos(c.yaw) * 1.2]; }

function startLoop(first) {
  ls = genLoop();
  buildWorld({ loop: run.loop, anomaly: ls.env, final: ls.final, night: run.night, dread: run.guilt >= 4 });
  decals = [];
  buildCorpses();
  P.x = 0; P.z = 0.2; P.yaw = 0; P.pitch = 0; P.y = 1.62; P.turnT = 0; P.aim = false; P.aimT = 0;
  ls.echo = ls.env === 'stepEcho';
  updateAmmo();
  audio.setTension(Math.min(1, run.guilt / 10 + run.loop / 16));
  saveRun();
  // annunci
  const lines = S();
  if (run.guilt >= 3 && Math.random() < 0.6) setTimeout(() => announce(Math.random() < 0.5 ? lines.annGuilt : lines.annGuilt2), 2500);
  else if (Math.random() < 0.3 || first) setTimeout(() => announce(lines.ann), 2000);
  if (ls.final) setTimeout(() => sub(S().stair), 1500);
  if (first && !save.ruled) startHints();
}
function announce(pair) { if (mode !== 'play') return; audio.chime(); setTimeout(() => { audio.speak(pair[0], 'ko-KR'); sub(pair[1], pair[0], 4200); }, 1400); }
let subTimer;
function sub(txt, kr, ms = 3000) { const el = $('sub'); el.innerHTML = (kr ? `<span class="kr">${kr}</span>` : '') + txt; el.style.opacity = 1; clearTimeout(subTimer); subTimer = setTimeout(() => el.style.opacity = 0, ms); }
const coarse = matchMedia('(pointer: coarse)').matches;
let hint = null;
function startHints() { hint = { step: 0, z0: P.z, yaw0: P.yaw, t: 0 }; setHint(); }
function setHint() {
  const s = S(), h = $('hint');
  if (!hint) { h.textContent = ''; return; }
  h.textContent = [coarse ? s.hintWalk : s.hintWalkPC, coarse ? s.hintLook : s.hintLookPC, s.hintRead][hint.step] || '';
}
const POSTER = { x: 2, z: 2.4 };
let reading = false;
function readPanel(on) {
  if (on === reading) return; reading = on;
  const el = $('read'), s = S();
  if (on) el.innerHTML = `<b>안내 · ${s.rulesTitle}</b><ol>${s.rules.map(r => `<li>${r}</li>`).join('')}</ol>`;
  el.classList.toggle('on', on);
}
function updateReading() {
  const d = Math.hypot(POSTER.x - P.x, POSTER.z - P.z);
  const facing = Math.abs(wrap(angleTo(P.x, P.z, POSTER.x, POSTER.z) - P.yaw)) < 0.6;
  readPanel(mode === 'play' && !ls.final && d < 3.4 && facing);
}
function updateHints(dt) {
  if (!hint) return;
  hint.t += dt;
  if (hint.step === 0 && Math.abs(P.z - hint.z0) > 1.2) { hint.step = 1; hint.yaw0 = P.yaw; setHint(); }
  else if (hint.step === 1 && Math.abs(P.yaw - hint.yaw0) > 0.6) { hint.step = 2; hint.t = 0; setHint(); }
  else if (hint.step === 2 && (hint.t > 6 || P.z > 4)) { hint = null; setHint(); save.ruled = true; persist(); }
}
function updateAmmo() { $('ammo').textContent = ls && ls.shot ? '' : '●'; $('btnFire').classList.toggle('empty', !!(ls && ls.shot)); }

// ---------- passante ----------
function spawnPassenger() {
  ls.spawned = true;
  if (!ls.pType) return;
  const L = world.L;
  const p = new Person(ls.pType, ls.pAnom, { x: 5.5, z: L + 1.6, yaw: -Math.PI / 2 });
  p.path = [[0.7, L + 1.6], [0.7, -1.6], [-6, -1.6]]; p.pi = 0; p.lane = 0.7; p.stopDone = false;
  if (run.night) p.speed *= 1.25;
  p.aggro = AGGRO.includes(ls.pAnom);
  if (run.guilt >= 5 && !ls.pAnom) { p.flee = true; p.speed = 2.4; }
  ls.person = p;
}
function angleTo(ax, az, bx, bz) { return Math.atan2(bx - ax, bz - az); }
function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
function updatePassenger(dt) {
  const p = ls.person; if (!p || !p.path) return;
  const dx = P.x - p.x, dz = P.z - p.z, dist = Math.hypot(dx, dz);
  const pan = Math.max(-1, Math.min(1, Math.sin(wrap(angleTo(P.x, P.z, p.x, p.z) - P.yaw)))) * -1;
  const vol = Math.max(0, 1 - dist / 22);
  if (p.state === 'falling') { p.deathT += dt; if (p.deathT > 0.7) { p.state = 'corpse'; } ls.blood = Math.min(1, (ls.blood || 0.15) + dt * 0.35); return; }
  if (p.state === 'corpse') { ls.blood = Math.min(1, (ls.blood || 0.15) + dt * 0.3); return; }
  if (p.state === 'dying') { p.deathT += dt; p.spasm = Math.max(0, 1 - p.deathT / 0.7); if (p.deathT > 0.5) p.melt = Math.min(1, (p.deathT - 0.5) / 1.2); if (p.deathT > 1.9) { ls.person = null; } return; }
  if (p.state === 'gone') return;
  if (dist < 9 && !save.notebook['p_' + p.type]) { save.notebook['p_' + p.type] = 1; persist(); }
  // suoni firma
  if (p.state !== 'stop') { const ph0 = p.phase; p.phase += dt * p.speed * 5.2 * (p.an === 'glide' ? 0 : 1); if (Math.floor(ph0 / Math.PI) !== Math.floor(p.phase / Math.PI) && vol > 0) audio.heel(pan, 0.12 * vol); }
  if (p.an === 'glide' && vol > 0.5 && Math.random() < dt * 0.5) audio.noise(0.4, 200, 1, 0.05 * vol, 'lowpass', 0.6, pan);
  if (p.type === 'student' && !ls.hummed && dist < 13) { ls.hummed = true; audio.hum(p.an === 'humRev', pan, 0.09); setTimeout(() => ls && ls.person === p && p.state === 'walk' && audio.hum(p.an === 'humRev', pan, 0.11), 2600); }
  if (p.type === 'boydog' && p.an !== 'silentDog' && !ls.barked && dist < 11) { ls.barked = true; audio.bark(pan, 0.35); }
  if (p.type === 'mother' && p.an === 'cry' && dist < 16) { ls.cried -= dt; if (ls.cried <= 0) { ls.cried = 2.6; audio.cry(pan, 0.2 * vol + 0.05); } }
  if (p.type === 'stranger' && p.an !== 'dry') { ls.dripT -= dt; if (ls.dripT <= 0) { ls.dripT = 0.35 + Math.random() * 0.4; if (dist < 14) audio.drip(pan); decals.push({ x: p.x + 0.3, z: p.z, s: 0.08, water: true, life: 6 }); } }
  if (p.an === 'trail') { ls.trailT -= dt; if (ls.trailT <= 0) { ls.trailT = 0.25; decals.push({ x: p.x, z: p.z + 0.5, s: 0.35 + Math.random() * 0.2 }); } }
  // sguardo
  let wantHead = 0;
  const toP = wrap(angleTo(p.x, p.z, P.x, P.z) - p.yaw);
  if (p.an === 'stare' || p.an === 'lookYou' && p.state === 'stop') wantHead = Math.max(-1.5, Math.min(1.5, toP));
  else if (run.guilt >= 4 && dist < 7) wantHead = Math.max(-1.2, Math.min(1.2, toP));
  else if (dist < 3 && Math.abs(toP) < 1.4) wantHead = toP * 0.6;
  else if (p.state === 'stop' && p.type === 'tourist') wantHead = 0;
  if (run.guilt >= 1 && run.guilt < 4 && ls.corpsesDraw.length && dist > 7) {
    const near = ls.corpsesDraw.find(c => Math.abs(c.z - p.z) < 3 && !c.missing);
    if (near) wantHead = Math.max(-1.3, Math.min(1.3, wrap(angleTo(p.x, p.z, near.x, near.z) - p.yaw)));
  }
  p.headYaw += (wantHead - p.headYaw) * Math.min(1, dt * 4);
  // anomalie aggressive: si fermano e ti sbarrano la strada; se ti avvicini ti saltano addosso
  if (p.aggro && (p.state === 'walk') && p.pi === 1 && p.z - P.z < 7.5 && p.z > P.z) { p.state = 'wait'; p.waitT = 0; audio.sting(); }
  if (p.state === 'wait' || p.state === 'stalk') {
    p.yaw = angleTo(p.x, p.z, P.x, P.z); p.headYaw = 0; p.waitT += dt;
    if (p.state === 'wait' && p.waitT > 9) p.state = 'stalk';
    if (p.state === 'stalk') { p.x += Math.sin(p.yaw) * 0.5 * dt; p.z += Math.cos(p.yaw) * 0.5 * dt; p.phase += dt * 3; }
    if (dist < 3.4) { p.state = 'attack'; audio.scream(0.45, 0.8 + Math.random() * 0.4); if (p.faceVar !== 'blank') p.setFace('black'); }
    return;
  }
  if (p.state === 'attack') {
    const a = angleTo(p.x, p.z, P.x, P.z); p.yaw = a; p.headYaw = 0;
    const sp = 4.4 * (run.night ? 1.15 : 1);
    p.x += Math.sin(a) * sp * dt; p.z += Math.cos(a) * sp * dt; p.phase += dt * 12;
    if (dist < 0.75) playerDie(p);
    return;
  }
  // si ferma a fissarti a metà corridoio
  if (p.an === 'lookYou' && !p.stopDone && p.pi === 1 && p.z - P.z < 9 && p.z > P.z) { p.stopDone = true; p.state = 'stop'; p.stopT = 3.2; }
  // fermate (turista, pulizie)
  if (p.state === 'stop') { p.stopT -= dt; if (p.stopT <= 0) p.state = 'walk'; return; }
  if (!p.stopDone && p.pi === 1) {
    if (p.type === 'tourist' && p.an !== 'noStop' && p.z < world.L - 4.6) { p.stopDone = true; p.state = 'stop'; p.stopT = 2.4; return; }
    if (p.type === 'cleaner' && p.z < world.L * 0.55) { p.stopDone = true; p.state = 'stop'; p.stopT = 2.0; decals.push({ x: p.x, z: p.z - 0.7, s: 0.4, water: true, life: 30 }); return; }
  }
  // corsia: evita il giocatore
  if (p.pi === 1) {
    const ahead = p.z - P.z;
    if (ahead > 0 && ahead < 7) { if (Math.abs(P.x - p.lane) < 0.75) p.lane = P.x > 0 ? P.x - 0.85 : P.x + 0.85; p.lane = Math.max(-1.4, Math.min(1.4, p.lane)); }
    p.path[1][0] = p.lane;
  }
  const tgt = p.path[p.pi];
  let tx = tgt[0], tz = tgt[1];
  if (p.pi === 1) tx = p.x + (p.lane - p.x) * Math.min(1, dt * 2.5);
  const ddx = (p.pi === 1 ? 0 : tx - p.x), ddz = tz - p.z, dd = Math.hypot(ddx, ddz);
  if (p.pi === 1) p.x = tx;
  if (dd < 0.15) { p.pi++; if (p.pi >= p.path.length) { p.state = 'gone'; ls.person = null; } return; }
  const desired = Math.atan2(ddx, ddz);
  p.yaw += wrap(desired - p.yaw) * Math.min(1, dt * 6);
  const sp = p.speed;
  p.x += Math.sin(p.yaw) * sp * dt * (p.pi === 1 ? 0 : 1); p.z += (p.pi === 1 ? -sp * dt : Math.cos(p.yaw) * sp * dt);
  if (p.pi === 1) p.yaw = Math.PI;
  if (p.z < P.z - 1 && !ls.passedPlayer) ls.passedPlayer = true;
}

// ---------- sparo ----------
function shoot() {
  if (!ls || ls.shot || mode !== 'play') return;
  ls.shot = true; run.fired++; updateAmmo();
  audio.gunshot(); P.recoil = 1; P.shake = 0.35; R.fx.white = 0.35;
  const spread = 0.015;
  const yaw = P.yaw + (Math.random() - 0.5) * spread * 2, pitch = P.pitch + (Math.random() - 0.5) * spread * 2;
  const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  // lampo della canna: luce temporanea
  world.lights.push({ p: [P.x + dir[0] * 0.6, P.y, P.z + dir[2] * 0.6], c: [1, 0.8, 0.5], i: 4, base: 0, ph: 0, z: P.z, muzzle: 0.08 });
  const p = ls.person;
  let hit = false;
  if (p && ['walk', 'stop', 'attack', 'leave', 'wait', 'stalk'].includes(p.state)) {
    // cilindro verticale (o passeggino da solo)
    let cx = p.x, cz = p.z, r = 0.34, y0 = 0.1, y1 = 1.78 * p.scaleH;
    if (p.an === 'strollerAlone') { cx = p.x + Math.sin(p.yaw) * 0.75; cz = p.z + Math.cos(p.yaw) * 0.75; r = 0.45; y1 = 1.1; }
    const ox = P.x - cx, oz = P.z - cz;
    const a = dir[0] ** 2 + dir[2] ** 2, b = 2 * (ox * dir[0] + oz * dir[2]), c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / (2 * a); const y = P.y + dir[1] * t; if (t > 0 && t < 40 && y > y0 && y < y1) hit = true; }
  }
  if (!hit) { run.wasted++; audio.noise(0.2, 3000, 2, 0.2, 'bandpass', 0.8, 0, 0.1); return; }
  {
    p.state = 'falling'; p.deathT = 0; p.yaw = angleTo(P.x, P.z, p.x, p.z) + Math.PI; p.yaw = wrap(p.yaw + Math.PI);
    ls.innocentKilled = true; run.guilt++;
    audio.scream(0.35, 1.3); setTimeout(() => { audio.thud(0.6); audio.splat(); }, 650); setTimeout(() => audio.heartbeat(0.6), 1300); setTimeout(() => audio.heartbeat(0.5), 2200);
    R.fx.red = 0.35;
    setTimeout(() => { sub(S().innocent, null, 2600); }, 900);
    const pose = Math.random();
    // il corpo cade all'indietro rispetto al giocatore
    const fy = angleTo(p.x, p.z, P.x, P.z);
    p.yaw = fy; p.pose = pose;
    run.corpses.push({ type: p.type === 'double' ? 'worker' : p.type, x: p.x, z: p.z, yaw: fy, pose });
    ls.bloodAt = corpseChest({ x: p.x, z: p.z, yaw: fy }); ls.blood = 0.15;
    saveRun();
  }
}

// ---------- morte ----------
function playerDie(p) {
  if (mode !== 'play') return;
  mode = 'dying'; deathT = 0; deathBy = p.an || ls.env; run.deaths++;
  save.notebook[deathBy] = 1; persist();
  audio.scream(0.8, 0.7); audio.sting(); audio.thud(0.8);
  P.shake = 1; R.fx.red = 0.8; R.fx.dist = 1;
  $('hud').classList.add('hidden'); P.jMv = P.jStrafe = 0; resetJoy();
  if (locked()) document.exitPointerLock();
}
function showDead(kind, anomId) {
  mode = 'dead'; const s = S(); $('hud').classList.add('hidden'); readPanel(false);
  let html = '';
  if (kind === 'death') html = `<h1>${s.died}</h1><div class="why">${s.killedBy}</div><div class="an">${nm(anomId)}</div>`;
  else if (kind === 'missed') html = `<h1 class="warn">${s.wrongT}</h1><div class="why">${s.wrongMissed}</div><div class="an">${nm(anomId)}</div>`;
  else html = `<h1 class="warn">${s.wrongT}</h1><div class="an" style="white-space:pre-line">${s.wrongNone}</div>`;
  screen(`<div class="dead">${html}<div class="restart">${s.restart}</div><div class="tap">${s.tapCont}</div></div>`);
  R.fx.fade = 0.75;
  setTimeout(() => { $('screen').onclick = () => { $('screen').onclick = null; screen(''); R.fx.fade = 0; R.fx.red = 0; R.fx.dist = 0; run.loop = 0; run.streak = 0; mode = 'play'; $('hud').classList.remove('hidden'); startLoop(); }; }, 700);
}

// ---------- valutazione del giro ----------
function finishLoop(dir) {
  if (transitioning) return; transitioning = true;
  run.loopsWalked++;
  const anomId = ls.env || ls.pAnom;
  let ok = ls.final ? dir === 'forward' : dir === (anomId ? 'back' : 'forward');
  let failKind = null;
  if (!ok) failKind = anomId ? 'missed' : 'none';
  if (anomId) { save.notebook[anomId] = 1; persist(); if (ok) run.stopped++; }
  fade(true);
  setTimeout(() => {
    transitioning = false;
    if (ok) { run.loop++; startLoop(); fade(false); audio.whoosh(); }
    else { fade(false); showDead(failKind, anomId); }
  }, 450);
}
function fade(on) { $('flash').style.opacity = on ? 1 : 0; }

// ---------- controlli ----------
// touch: metà sinistra = joystick che appare dove appoggi il dito; metà destra = guardarsi intorno.
// PC: WASD + mouse (pointer lock), clic sinistro o spazio per sparare, Q per girarsi.
const touch = { walkId: null, lookId: null, jx: 0, jy: 0, lx: 0, ly: 0 };
const JR = 60; // raggio del joystick in px
const walkZone = $('walkZone'), joy = $('joy'), knob = $('joyKnob');
const locked = () => document.pointerLockElement === walkZone;
function look(dx, dy, k) { P.yaw -= dx * k; P.pitch = Math.max(-0.6, Math.min(0.6, P.pitch - dy * k)); }
walkZone.addEventListener('pointerdown', e => {
  audio.init();
  if (mode !== 'play') return;
  e.preventDefault();
  if (e.pointerType === 'mouse') {
    if (!locked()) { walkZone.requestPointerLock && walkZone.requestPointerLock(); return; }
    if (e.button === 0) shoot();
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
    P.jMv = Math.abs(fy) < 0.15 ? 0 : fy; P.jStrafe = Math.abs(fx) < 0.25 ? 0 : fx * 0.7;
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
function resetJoy() { joy.classList.remove('on'); joy.style.left = joy.style.top = ''; knob.style.transform = ''; }
const quickTurn = () => { if (mode === 'play' && P.turnT <= 0) { P.turnT = 0.45; P.turnFrom = P.yaw; audio.whoosh(); } };
$('btnFire').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.init(); shoot(); });
$('btnPause').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode === 'play') pauseMenu(); });
addEventListener('keydown', e => {
  keys[e.code] = true; audio.init();
  if (mode !== 'play') return;
  if (e.code === 'Space') shoot();
  if (e.code === 'KeyQ') quickTurn();
  if (e.code === 'Escape' || e.code === 'KeyP') pauseMenu();
});
addEventListener('keyup', e => { keys[e.code] = false; });
document.addEventListener('pointerlockchange', () => { if (!locked() && mode === 'play') pauseMenu(); });
addEventListener('resize', () => R.resize());
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pauseMenu(); });

// ---------- movimento e collisioni ----------
function inside(x, z) {
  const L = world.L, F = ls && ls.final;
  if (x > 1.1 && z > 5.95 && z < 7.05) return false; // distributore
  if (x >= -1.72 && x <= 1.72 && z >= -2.7 && z <= L + 2.7) return true;
  if (x <= -1.5 && x >= -7.6 && z >= -2.3 && z <= -0.9) return true;
  if (x >= 1.5 && x <= 7.6 && z >= L + 0.9 && z <= L + 2.3) return true;
  if (F && x >= -1.72 && x <= 1.72 && z >= L + 2.5 && z <= L + 10.2) return true;
  return false;
}
function movePlayer(dt) {
  let mv = P.jMv || 0, strafe = P.jStrafe || 0;
  if (keys.KeyW || keys.ArrowUp) mv = 1; if (keys.KeyS || keys.ArrowDown) mv = -0.7;
  if (keys.KeyA) strafe = -0.6; if (keys.KeyD) strafe = 0.6;
  if (mv < 0) mv *= 0.7;
  if (keys.ArrowLeft) P.yaw += dt * 2; if (keys.ArrowRight) P.yaw -= dt * 2;
  if (P.turnT > 0) { P.turnT -= dt; const k = 1 - Math.max(0, P.turnT) / 0.45; P.yaw = P.turnFrom + Math.PI * (k * k * (3 - 2 * k)); }
  const mag = Math.min(1, Math.hypot(mv, strafe));
  const sp = 2.0 * mag;
  { const h = Math.max(1, Math.hypot(mv, strafe)); mv /= h; strafe /= h; }
  if (sp) {
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    const vx = (fx * mv + fz * -strafe) * sp * dt, vz = (fz * mv - fx * -strafe) * sp * dt;
    if (inside(P.x + vx, P.z + vz)) { P.x += vx; P.z += vz; } else if (inside(P.x + vx, P.z)) P.x += vx; else if (inside(P.x, P.z + vz)) P.z += vz;
    P.stepAcc += dt * mag; P.bob += dt * 9 * mag;
    if (P.stepAcc > 0.5) {
      P.stepAcc = 0; audio.step(0, 0.13); flashSteps.flash = 0.13;
      if (ls.echo) audio.step(0, 0.11, 0.42);
    }
  }
  const L = world.L;
  P.y = 1.62 + Math.sin(P.bob) * 0.025 * (sp ? 1 : 0);
  if (ls.final && P.z > L + 3.05) P.y += Math.min(2.88, (P.z - (L + 3.05)) * 0.6);
  // trigger
  if (!transitioning && mode === 'play') {
    if (P.x < -3.6) finishLoop('back');
    else if (P.x > 3.6) finishLoop('forward');
    else if (ls.final && P.z > L + 9.2) startEnding();
  }
}

// ---------- mani e pistola ----------
let handMeshes = null;
function buildHands() {
  const sleeve = new Builder().box(0, -0.01, 0.14, 0.085, 0.085, 0.3);
  const hand = new Builder().box(0, 0.0, -0.04, 0.07, 0.08, 0.1);
  const gun = new Builder().box(0, 0.05, -0.2, 0.05, 0.06, 0.26).box(0, -0.03, -0.12, 0.045, 0.12, 0.06).box(0, 0.09, -0.32, 0.012, 0.02, 0.012);
  handMeshes = { sleeve: R.mesh(sleeve), hand: R.mesh(hand), gun: R.mesh(gun) };
}
function drawHands(dt) {
  if (!handMeshes) buildHands();
  R.viewSpace(true);
  P.recoil = Math.max(0, P.recoil - dt * 5);
  const aimK = P.aim ? Math.min(1, P.aimT / 0.3) : 0;
  const bx = 0.2 * (1 - aimK) + 0.0 * aimK, by = -0.19 * (1 - aimK) - 0.1 * aimK, bz = -0.46;
  const bob = Math.sin(P.bob) * 0.012, bob2 = Math.abs(Math.cos(P.bob)) * 0.01;
  const m = M4.chain(M4.trans(bx + bob, by + bob2 + P.recoil * 0.04, bz + P.recoil * 0.06), M4.rotX(P.recoil * 0.5), M4.rotY(0.06 * (1 - aimK)));
  R.draw(handMeshes.sleeve, m, { tex: TX('cl#c89a18', () => T.cloth('#c89a18')) });
  R.draw(handMeshes.hand, m, { tex: TX('skinm', () => T.plain('#c9a58a', 0.2)) });
  R.draw(handMeshes.gun, m, { tex: TX('gun', () => T.plain('#1a1a1c', 0.3)), spec: 1.2 });
  R.viewSpace(false);
}

// ---------- disegno ----------
let bloodTex, waterTex;
function drawScene(cam, dt) {
  R.begin(cam);
  world.draw(time);
  if (!bloodTex) { bloodTex = TX('blood', T.blood); waterTex = TX('water', () => { const c = T.blood(); const g = c.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(30,40,50,0.9)'; g.fillRect(0, 0, 128, 128); return c; }); }
  if (ls) {
    for (const c of ls.corpsesDraw) {
      R.draw(world.bloodMesh, M4.chain(M4.trans(c.bloodPos[0], 0.004 + (c.lift || 0) * 0, c.bloodPos[1]), M4.rotY(c.yaw)), { tex: bloodTex, spec: 1.5, color: [0.85, 0.85, 0.85] });
      if (c.missing) continue;
      if (c.lift) { const sv = c.x; c.draw(time, cam); continue; }
      if (c.breath) c.breathK = time;
      drawCorpse(c, cam);
    }
    if (ls.blood && ls.bloodAt) R.draw(world.bloodMesh, M4.chain(M4.trans(ls.bloodAt[0], 0.005, ls.bloodAt[1]), M4.scale(ls.blood, 1, ls.blood)), { tex: bloodTex, spec: 1.5 });
    for (const d of decals) R.draw(world.bloodMesh, M4.chain(M4.trans(d.x, 0.006, d.z), M4.scale(d.s, 1, d.s)), { tex: d.water ? waterTex : bloodTex, spec: 2 });
    const p = ls.person;
    if (p && p.state !== 'gone') {
      if (!(p.an === 'strollerAlone' && p.state !== 'corpse' && p.state !== 'falling')) p.draw(time, cam);
      if (p.melt < 0.6) drawCompanion(p, time);
    }
  }
  if (mode === 'play' || mode === 'dying') drawHands(dt);
  R.end(time);
}
function drawCorpse(c, cam) {
  if (c.eyes) c.headYaw = Math.max(-1.3, Math.min(1.3, wrap(angleTo(c.x, c.z, cam.x, cam.z) - c.yaw) * 0.8));
  else c.headYaw = (c.pose - 0.5) * 1.6;
  if (c.breath) { const s = c.scaleH; c.scaleH = s * (1 + Math.max(0, Math.sin(time * 2.4)) * 0.06); c.draw(time, cam); c.scaleH = s; }
  else c.draw(time, cam);
  if (c.phone) {
    R.draw(world.bloodMesh, M4.chain(M4.trans(c.x + 0.45, 0.01, c.z - 0.6), M4.scale(0.05, 1, 0.09)), { tex: TX('phonescr', () => T.glow('#a8d8ff')), emis: 1 });
  }
}

// ---------- ciclo principale ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (paused) dt = 0;
  time += dt;
  flashSteps.flash = Math.max(0, flashSteps.flash - dt);
  R.fx.white = Math.max(0, R.fx.white - dt * 3);
  for (const l of world.lights) if (l.muzzle !== undefined) { l.muzzle -= dt; l.i = l.muzzle > 0 ? 4 : 0; }
  world.lights = world.lights.filter(l => l.muzzle === undefined || l.muzzle > -0.1); R.lights = world.lights;
  decals.forEach(d => { if (d.life) d.life -= dt; }); decals = decals.filter(d => !d.life || d.life > 0);
  let cam;
  if (mode === 'play' && ls) {
    run.time += dt;
    if (!ls.spawned && time - ls.startT > ls.spawnAt) spawnPassenger();
    movePlayer(dt);
    updatePassenger(dt);
    updateHints(dt); updateReading();
    // eventi audio d'ambiente
    if (ls.env === 'doorKnock' && Math.abs(P.z - 10) < 7 && ls.knockDone < 2 && Math.random() < dt * 0.8) { ls.knockDone++; audio.knock(Math.sin(wrap(angleTo(P.x, P.z, -2, 10) - P.yaw)) * -1); }
    if (ls.target && ls.target.phone) { ls.phoneT -= dt; if (ls.phoneT <= 0) { ls.phoneT = 2.2; const t = ls.target; const d = Math.hypot(t.x - P.x, t.z - P.z); if (d < 18) audio.ring(Math.sin(wrap(angleTo(P.x, P.z, t.x, t.z) - P.yaw)) * -1); } }
    if (run.guilt >= 6 && Math.random() < dt * 0.15) audio.heartbeat(0.25);
    R.fx.red = Math.max(run.guilt >= 10 ? 0.06 : 0, R.fx.red - dt * 0.4);
    R.fx.noise = Math.min(0.08, run.guilt * 0.006);
    R.fx.dist = Math.max(run.guilt >= 8 ? 0.15 : 0, R.fx.dist - dt);
    P.shake = Math.max(0, P.shake - dt * 2);
    world.update(dt, time, P, flashSteps);
    cam = { x: P.x + (Math.random() - 0.5) * P.shake * 0.05, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch + (Math.random() - 0.5) * P.shake * 0.04, roll: Math.sin(P.bob * 0.5) * 0.006, fov: 1.0 };
  } else if (mode === 'dying') {
    deathT += dt;
    const p = ls.person;
    if (p) { const hp = p.headPos(); const want = angleTo(P.x, P.z, hp[0], hp[2]); P.yaw += wrap(want - P.yaw) * Math.min(1, dt * 10); P.pitch += (Math.atan2(hp[1] - P.y, Math.hypot(hp[0] - P.x, hp[2] - P.z)) - P.pitch) * Math.min(1, dt * 10); p.phase += dt * 20; }
    P.shake = Math.max(0.3, P.shake - dt);
    cam = { x: P.x + (Math.random() - 0.5) * P.shake * 0.08, y: P.y - deathT * 0.4, z: P.z, yaw: P.yaw, pitch: P.pitch + (Math.random() - 0.5) * 0.06, roll: deathT * 0.5, fov: 1.0 - deathT * 0.1 };
    R.fx.fade = Math.min(1, Math.max(0, (deathT - 1.4) / 0.6));
    world.update(dt, time, P, flashSteps);
    if (deathT > 2.2) showDead('death', deathBy);
  } else if (mode === 'menu' || mode === 'dead' || mode === 'pause' || mode === 'boot') {
    if (mode === 'menu' || mode === 'boot') {
      const t = time * 0.12;
      world.update(dt, time, { x: 0, z: 10 }, flashSteps);
      cam = { x: Math.sin(t) * 0.4, y: 1.55, z: 9 + (time * 0.5) % 14, yaw: Math.sin(t * 0.7) * 0.25, pitch: 0.05, roll: 0, fov: 0.95 };
      menuPassenger(dt);
    } else cam = lastCam;
  } else if (mode === 'ending') { cam = lastCam; }
  if (cam) { lastCam = cam; drawScene(cam, dt); }
}
let lastCam = null, menuP = null;
function menuPassenger(dt) {
  if (!ls) return;
  if (!menuP || menuP.z < -2) { menuP = new Person('worker', null, { x: 1.1, z: 30, yaw: Math.PI }); ls.person = menuP; menuP.state = 'walk'; }
  menuP.phase += dt * menuP.speed * 5.2; menuP.z -= menuP.speed * dt;
}

// ---------- schermate ----------
function screen(html) { $('screen').innerHTML = html; }
function btn(id, label, cls = '') { return `<button class="btn ${cls}" id="${id}">${label}</button>`; }
function on(id, fn) { const e = $(id); if (e) e.onclick = ev => { ev.stopPropagation(); audio.init(); audio.click(); fn(); }; }

function warnScreen() {
  const s = S();
  screen(`<div class="panel" style="text-align:center"><h2 style="color:#c01010">${s.warnTitle}</h2><p>${s.warn}</p>${btn('bAcc', s.accept, 'main')}</div>`);
  on('bAcc', () => { save.warned = true; persist(); mainMenu(); });
}
function mainMenu() {
  mode = 'menu'; const s = S(); $('hud').classList.add('hidden'); $('cine').style.display = 'none';
  R.fx.fade = 0.35; R.fx.red = 0; R.fx.dist = 0;
  if (!ls || ls.final || !world.batches.length) { ls = { corpsesDraw: [], person: null }; buildWorld({ loop: 8, anomaly: null, night: false }); }
  let saved = null; try { saved = JSON.parse(localStorage.getItem(RUN_KEY)); } catch (e) { }
  const canCont = saved && saved.loop !== undefined && !saved.done;
  const anyEnd = Object.keys(save.endings).length > 0;
  screen(`<div class="menuwrap"><div class="logo"><h1>THE<br>PASSENGERS</h1><div class="kr">승객들</div><div class="tag">${s.madeBy.toUpperCase()}</div></div><div class="menu">
    ${canCont ? btn('bCont', s.cont + ` · ${s.exit} ${saved.loop}`, 'main') : ''}
    ${btn('bPlay', s.play, canCont ? '' : 'main')}
    <div class="row">${btn('bNote', s.notebook, 'small')}${btn('bEnd', s.endings, 'small')}</div>
    ${anyEnd ? btn('bNight', save.night ? s.nightOn : s.nightOff, 'small') : ''}
    <div class="row">${btn('bOpt', s.options, 'small')}${btn('bLang', s.lang, 'small')}</div>
    ${btn('bCred', s.credits, 'small')}</div></div>`);
  on('bPlay', () => { newRun(); beginPlay(true); });
  on('bCont', () => { run = saved; run.fired = run.fired || 0; beginPlay(false); });
  on('bNote', notebookScreen); on('bEnd', endingsScreen); on('bOpt', optionsScreen); on('bCred', creditsScreen);
  on('bLang', () => { save.lang = save.lang === 'it' ? 'en' : 'it'; document.documentElement.lang = save.lang; persist(); ls = null; mainMenu(); });
  on('bNight', () => { save.night = !save.night; persist(); mainMenu(); });
}
function beginPlay(first) {
  audio.init(); screen(''); mode = 'play'; R.fx.fade = 0; menuP = null;
  $('hud').classList.remove('hidden');
  if (first) run.night = !!save.night;
  ls = null;
  if (!coarse && walkZone.requestPointerLock) walkZone.requestPointerLock();
  fade(true); setTimeout(() => { startLoop(first); fade(false); }, 300);
}
function pauseMenu() {
  readPanel(false); mode = 'pause'; paused = true; const s = S(); P.jMv = P.jStrafe = 0; touch.walkId = touch.lookId = null; resetJoy(); if (locked()) document.exitPointerLock();
  $('hud').classList.add('hidden');
  screen(`<div class="menu"><div class="logo"><h1 style="font-size:30px">${s.pause}</h1><div class="tag">${s.exit} ${run.loop}</div></div>${btn('bRes', s.resume, 'main')}${btn('bOpt2', s.options, 'small')}${btn('bQuit', s.quit, 'small')}</div>`);
  on('bRes', () => { screen(''); paused = false; mode = 'play'; $('hud').classList.remove('hidden'); });
  on('bOpt2', () => optionsScreen(true));
  on('bQuit', () => { paused = false; saveRun(); ls = null; mainMenu(); });
}
function notebookScreen() {
  const s = S();
  const pas = ['worker', 'double'];
  const pAn = pas.flatMap(t => PASSENGERS[t].anoms);
  const all = [...pAn, ...ENV_ANOMS, ...CORPSE_ANOMS];
  const got = all.filter(a => save.notebook[a]).length;
  screen(`<div class="panel"><h2>${s.nbTitle}</h2>
    <h3>${s.nbPass} · ${pas.filter(t => save.notebook['p_' + t]).length}/${pas.length}</h3>
    ${pas.map(t => `<div class="entry ${save.notebook['p_' + t] ? '' : 'off'}"><span>${save.notebook['p_' + t] ? nm(t) : s.unknown}</span></div>`).join('')}
    <h3>${s.nbAnom} · ${got}/${all.length}</h3>
    ${all.map(a => `<div class="entry ${save.notebook[a] ? '' : 'off'}"><span>${save.notebook[a] ? nm(a) : s.unknown}</span></div>`).join('')}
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
  mode = 'ending'; $('hud').classList.add('hidden'); readPanel(false);
  if (locked()) document.exitPointerLock();
  let k = run.guilt === 0 ? (run.fired === 0 ? 'secret' : 'clean') : run.guilt >= 4 ? 'massacre' : 'exit';
  const first = !Object.keys(save.endings).length;
  save.endings[k] = 1; persist();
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
  let i = 0, t0 = performance.now();
  const sounds = { exit: () => audio.noise(3, 500, 0.3, 0.12, 'lowpass', 0.3), massacre: () => audio.tone(700, 1.2, 'sine', 0.05, 0.6, 0, 900), clean: () => audio.tone(1200, 0.08, 'square', 0.03, 0.2), secret: () => audio.drip(0) };
  const drawImg = (tt) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H * 0.36;
    if (k === 'exit') {
      g.fillStyle = '#1a1a20'; g.fillRect(cx - 90, cy - 60, 180, 120); g.fillStyle = '#334'; g.fillRect(cx - 82, cy - 52, 164, 104);
      if (i >= 4) { g.fillStyle = '#c89a18'; g.fillRect(cx - 18, cy - 10, 36, 52); g.fillStyle = '#c9a58a'; g.fillRect(cx - 10, cy - 34, 20, 24); }
      g.fillStyle = '#a00'; g.fillRect(cx - 82, cy + 34, 164, 18); g.fillStyle = '#fff'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText('속보 · BREAKING', cx, cy + 46);
    } else if (k === 'massacre') {
      for (let s = 0; s < 7; s++) { g.fillStyle = '#111620'; g.fillRect(10 + s * 37, cy + 10, 32, 80); g.fillStyle = '#2a3a5a'; g.fillRect(14 + s * 37, cy + 16, 24, 30); }
      g.fillStyle = Math.sin(tt * 8) > 0 ? '#c00' : '#00c'; g.fillRect(0, 0, W, 6);
      if (i >= 2) { g.drawImage(T.ad('milk', 'corridor'), cx - 64, cy - 90, 128, 80); }
    } else if (k === 'clean') {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { g.fillStyle = '#0b120e'; g.fillRect(cx - 100 + c * 68, cy - 70 + r * 50, 64, 46); g.fillStyle = (r * 3 + c) === 4 && i >= 6 ? '#3a5a4a' : '#16261e'; g.fillRect(cx - 97 + c * 68, cy - 67 + r * 50, 58, 40); }
      if (i >= 6) { g.fillStyle = '#c89a18'; g.fillRect(cx - 4, cy - 30, 6, 12); }
      g.fillStyle = '#f2c21b'; g.fillRect(cx - 40, cy + 90, 80, 22); g.fillStyle = '#111'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('0번 출구 · EXIT 0', cx, cy + 105);
    } else {
      g.fillStyle = '#050507'; g.fillRect(cx - 14, cy - 40, 28, 90); g.fillStyle = '#0b0b0d'; g.fillRect(cx - 16, cy - 62, 32, 26);
      g.fillStyle = '#050507'; g.fillRect(cx + 16, cy - 20, 4, 80);
      for (let d = 0; d < 6; d++) { const y = (tt * 60 + d * 23) % 60; g.fillStyle = '#6a8aa8'; g.fillRect(cx + 17, cy + 60 + y, 2, 3); }
      if (i >= 6) { g.fillStyle = '#c89a18'; g.fillRect(cx - 6, H - 60, 12, 22); }
    }
    // rumore
    const id = g.getImageData(0, 0, W, H), d = id.data; for (let p = 0; p < d.length; p += 4) { const n = (Math.random() - 0.5) * 30; d[p] += n; d[p + 1] += n; d[p + 2] += n; } g.putImageData(id, 0, 0);
  };
  const step = () => {
    if (i >= lines.length) { setTimeout(() => balanceScreen(k, firstEnd), 1800); return; }
    $('eline').textContent = lines[i]; sounds[k](); i++;
    if (k === 'massacre' && i === lines.length) { setTimeout(() => { audio.gunshot(); R.fx.white = 1; cv.style.display = 'none'; }, 1500); }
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
    <div class="stat"><span>${s.guiltLabel}</span><b>${run.guilt}</b></div>
    <div class="stat"><span>${s.stopped}</span><b>${run.stopped}</b></div>
    <div class="stat"><span>${s.loopsT}</span><b>${run.loopsWalked}</b></div>
    <div class="stat"><span>${s.timeT}</span><b>${mm}:${String(ss).padStart(2, '0')}</b></div>
    <div style="text-align:center" class="madeby">${s.madeBy.toUpperCase()}</div><br>
    ${firstEnd ? `<p style="text-align:center;color:#8fa898;font-size:13px">${s.night} ✓</p>` : ''}
    ${btn('bMenu', s.menu, 'main')}</div>`);
  try { localStorage.removeItem(RUN_KEY); } catch (e) { }
  on('bMenu', () => { ls = null; mainMenu(); });
}

// ---------- avvio ----------
document.documentElement.lang = save.lang;
ls = { corpsesDraw: [], person: null };
buildWorld({ loop: 8, anomaly: null, night: false });
requestAnimationFrame(frame);
if (!save.warned) warnScreen(); else mainMenu();
function forceLoop(cfg) { ls = genLoop(); Object.assign(ls, cfg); buildWorld({ loop: run.loop, anomaly: ls.env, final: ls.final, night: run.night, dread: run.guilt >= 4 }); buildCorpses(); P.x = 0; P.z = 0.2; P.yaw = 0; P.pitch = 0; P.y = 1.62; updateAmmo(); }
window.__TP = { forceLoop, spawnPassenger, startEnding, get mode() { return mode; }, P, get ls() { return ls; }, get run() { return run; }, world, setMode: m => mode = m, startLoop, finishLoop, shoot, newRun, beginPlay };
