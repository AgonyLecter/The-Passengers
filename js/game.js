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
  run = { loop: 0, guilt: 0, corpses: [], wasted: 0, strangerPassed: 0, stopped: 0, loopsWalked: 0, deaths: 0, time: 0, prevAnom: null, streak: 0, night: !!save.night, id: Date.now() };
  saveRun();
}

const EASY_P = ['headback', 'smile', 'stare', 'glide', 'strollerAlone', 'cry', 'tall', 'longArms', 'black', 'blank', 'dogHeadless', 'boyBack', 'noHead', 'trail', 'helmetOn', 'lookYou'];
const pick = a => a[Math.floor(Math.random() * a.length)];

function genLoop() {
  const n = run.loop, final = n >= 8;
  const L = { final, env: null, pType: null, pAnom: null, person: null, innocentKilled: false, shot: false, spawnAt: 1.0 + Math.random() * 1.5, spawned: false, announced: false, knockDone: 0, passedPlayer: false, corpsesDraw: [], extraCorpse: null, phoneT: 0, hummed: false, barked: false, cried: 0, dripT: 0, echo: false, trailT: 0, startT: time };
  if (final) return L;
  const pAnomTable = [0.4, 0.42, 0.45, 0.55, 0.55, 0.6, 0.68, 0.72];
  let anomaly = Math.random() < pAnomTable[n];
  if (run.streak >= 2) anomaly = false;           // almeno un giro normale ogni tre
  if (!anomaly && run.streak <= -3) anomaly = true;
  const easy = n <= 2;
  const nC = run.corpses.length;
  if (anomaly) {
    const passengerSide = Math.random() < 0.55;
    if (passengerSide) {
      let types = Object.keys(PASSENGERS).filter(t => t !== 'stranger' && t !== 'double');
      if (n >= 3) types.push('stranger'); if (n >= 4 && Math.random() < 0.3) types.push('double');
      let t = pick(types), a;
      for (let k = 0; k < 10; k++) { t = pick(types); a = pick(PASSENGERS[t].anoms); if (a !== run.prevAnom && (!easy || EASY_P.includes(a))) break; }
      L.pType = t; L.pAnom = a; run.prevAnom = a;
    } else {
      let pool = ENV_ANOMS.slice();
      if (nC >= 1 && Math.random() < 0.45) pool = CORPSE_ANOMS.filter(c => !(c === 'cLine' && nC < 2));
      if (easy) pool = pool.filter(a => !HARD.includes(a));
      let a = pick(pool); for (let k = 0; k < 10 && a === run.prevAnom; k++) a = pick(pool);
      L.env = a; run.prevAnom = a;
      if (Math.random() < (n >= 3 ? 0.75 : 0.5)) L.pType = pick(['worker', 'student', 'grandpa', 'mother', 'builder', 'tourist', 'boydog', 'cleaner']);
    }
    run.streak = Math.max(1, run.streak + 1);
  } else {
    run.streak = Math.min(-1, run.streak - 1);
    if (Math.random() < 0.85) {
      const types = ['worker', 'student', 'grandpa', 'mother', 'builder', 'tourist', 'boydog', 'cleaner'];
      if (n >= 3 && Math.random() < 0.22) L.pType = 'stranger'; else L.pType = pick(types);
    }
  }
  return L;
}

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
  world.build({ loop: run.loop, anomaly: ls.env, final: ls.final, night: run.night, dread: run.guilt >= 6 });
  R.lights = world.lights;
  decals = [];
  buildCorpses();
  P.x = 0; P.z = 0.2; P.yaw = 0; P.pitch = 0; P.y = 1.62; P.turnT = 0; P.aim = false; P.aimT = 0;
  ls.echo = ls.env === 'stepEcho';
  updateAmmo();
  audio.setTension(Math.min(1, run.guilt / 10 + run.loop / 16));
  saveRun();
  // annunci
  const lines = S();
  if (ls.env === 'announce') setTimeout(() => announce(lines.annWeird), 2500);
  else if (run.guilt >= 8 && Math.random() < 0.6) setTimeout(() => announce(Math.random() < 0.5 ? lines.annGuilt : lines.annGuilt2), 2500);
  else if (Math.random() < 0.3 || first) setTimeout(() => announce(lines.ann), 2000);
  if (ls.final) setTimeout(() => sub(S().stair), 1500);
  if (first && !save.ruled) showHints();
}
function announce(pair) { if (mode !== 'play') return; audio.chime(); setTimeout(() => { audio.speak(pair[0], 'ko-KR'); sub(pair[1], pair[0], 4200); }, 1400); }
let subTimer;
function sub(txt, kr, ms = 3000) { const el = $('sub'); el.innerHTML = (kr ? `<span class="kr">${kr}</span>` : '') + txt; el.style.opacity = 1; clearTimeout(subTimer); subTimer = setTimeout(() => el.style.opacity = 0, ms); }
function showHints() {
  const h = $('hint'), s = S(); const seq = [s.hintWalk, s.hintLook, s.hintTurn, s.hintShoot]; let i = 0;
  const nx = () => { if (mode !== 'play' || i >= seq.length) { h.textContent = ''; return; } h.textContent = seq[i++]; setTimeout(nx, 3200); }; nx();
  save.ruled = true; persist();
}
function updateAmmo() { $('ammo').textContent = ls && ls.shot ? '' : '●'; $('btnFire').classList.toggle('empty', !!(ls && ls.shot)); }

// ---------- passante ----------
function spawnPassenger() {
  ls.spawned = true;
  if (!ls.pType) return;
  const L = world.L;
  const p = new Person(ls.pType, ls.pAnom, { x: 5.5, z: L + 1.6, yaw: -Math.PI / 2 });
  p.path = [[0.7, L + 1.6], [0.7, -1.6], [-6, -1.6]]; p.pi = 0; p.lane = 0.7; p.stopDone = false;
  if (run.night) p.speed *= 1.3;
  if (run.guilt >= 12 && !ls.pAnom) { p.flee = true; p.speed = 2.6; }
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
  // attacco delle anomalie
  if (ls.pAnom && p.state !== 'attack' && dist < 4.2 && p.state !== 'leave') {
    p.state = 'attack'; audio.scream(0.45, 0.8 + Math.random() * 0.4); audio.sting();
    if (p.faceVar !== 'blank') p.setFace('black');
  }
  if (p.state === 'attack') {
    const a = angleTo(p.x, p.z, P.x, P.z); p.yaw = a; p.headYaw = 0;
    const sp = 3.6 * (run.night ? 1.15 : 1);
    p.x += Math.sin(a) * sp * dt; p.z += Math.cos(a) * sp * dt; p.phase += dt * 12;
    if (dist < 0.75) playerDie(p);
    return;
  }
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
  if (dd < 0.15) { p.pi++; if (p.pi >= p.path.length) { p.state = 'gone'; if (p.type === 'stranger' && !p.an) run.strangerPassed++; ls.person = null; } return; }
  const desired = Math.atan2(ddx, ddz);
  p.yaw += wrap(desired - p.yaw) * Math.min(1, dt * 6);
  const sp = p.speed;
  p.x += Math.sin(p.yaw) * sp * dt * (p.pi === 1 ? 0 : 1); p.z += (p.pi === 1 ? -sp * dt : Math.cos(p.yaw) * sp * dt);
  if (p.pi === 1) p.yaw = Math.PI;
  if (p.z < P.z - 1 && !ls.passedPlayer) { ls.passedPlayer = true; if (p.type === 'stranger' && !p.an) run.strangerPassed++; }
}

// ---------- sparo ----------
function shoot() {
  if (!ls || ls.shot || mode !== 'play') return;
  ls.shot = true; updateAmmo();
  audio.gunshot(); P.recoil = 1; P.shake = 0.35; R.fx.white = 0.35;
  const spread = (1 - Math.min(1, P.aimT / 0.55)) * 0.1;
  const yaw = P.yaw + (Math.random() - 0.5) * spread * 2, pitch = P.pitch + (Math.random() - 0.5) * spread * 2;
  const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  // lampo della canna: luce temporanea
  world.lights.push({ p: [P.x + dir[0] * 0.6, P.y, P.z + dir[2] * 0.6], c: [1, 0.8, 0.5], i: 4, base: 0, ph: 0, z: P.z, muzzle: 0.08 });
  const p = ls.person;
  let hit = false;
  if (p && ['walk', 'stop', 'attack', 'leave'].includes(p.state)) {
    // cilindro verticale (o passeggino da solo)
    let cx = p.x, cz = p.z, r = 0.34, y0 = 0.1, y1 = 1.78 * p.scaleH;
    if (p.an === 'strollerAlone') { cx = p.x + Math.sin(p.yaw) * 0.75; cz = p.z + Math.cos(p.yaw) * 0.75; r = 0.45; y1 = 1.1; }
    const ox = P.x - cx, oz = P.z - cz;
    const a = dir[0] ** 2 + dir[2] ** 2, b = 2 * (ox * dir[0] + oz * dir[2]), c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / (2 * a); const y = P.y + dir[1] * t; if (t > 0 && t < 40 && y > y0 && y < y1) hit = true; }
  }
  if (!hit) { run.wasted++; audio.noise(0.2, 3000, 2, 0.2, 'bandpass', 0.8, 0, 0.1); return; }
  if (ls.pAnom) {
    p.state = 'dying'; p.deathT = 0; run.stopped++;
    audio.groan(0.5); setTimeout(() => audio.scream(0.3, 0.45), 200);
    save.notebook[ls.pAnom] = 1; persist();
    ls.pAnomStopped = true;
  } else {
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
    if (p.type === 'stranger') run.strangerKilled = true;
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
  $('hud').classList.add('hidden');
}
function showDead(kind, anomId) {
  mode = 'dead'; const s = S();
  let html = '';
  if (kind === 'death') html = `<div class="dead"><h1>${s.died}</h1><div class="why">${s.killedBy}</div><div class="an">${nm(anomId)}</div><div class="tap">${s.tapCont}</div></div>`;
  else if (kind === 'missed') html = `<div class="dead"><h1 style="font-size:26px;color:#c8a018">0</h1><div class="why">${s.wrongMissed}</div><div class="an">${nm(anomId)}</div><div class="tap">${s.tapCont}</div></div>`;
  else if (kind === 'none') html = `<div class="dead"><h1 style="font-size:26px;color:#c8a018">0</h1><div class="an">${s.wrongNone}</div><div class="tap">${s.tapCont}</div></div>`;
  else if (kind === 'innocent') html = `<div class="dead"><h1 style="font-size:26px;color:#c01010">0</h1><div class="an">${s.innocent}</div><div class="tap">${s.tapCont}</div></div>`;
  screen(html);
  R.fx.fade = 0.75;
  setTimeout(() => { $('screen').onclick = () => { $('screen').onclick = null; screen(''); R.fx.fade = 0; R.fx.red = 0; R.fx.dist = 0; run.loop = 0; mode = 'play'; $('hud').classList.remove('hidden'); startLoop(); }; }, 700);
}

// ---------- valutazione del giro ----------
function finishLoop(dir) {
  if (transitioning) return; transitioning = true;
  run.loopsWalked++;
  const envA = !!ls.env;
  const pAlive = ls.pAnom && ls.person && !['dying', 'gone'].includes(ls.person.state) && !ls.pAnomStopped;
  const pAnomUnseen = ls.pAnom && !ls.spawned;
  let ok = !ls.innocentKilled && !pAlive && !pAnomUnseen && dir === (envA ? 'back' : 'forward');
  if (ls.final) ok = dir === 'forward';
  let failKind = null, failId = null;
  if (!ok) {
    if (ls.innocentKilled) failKind = 'innocent';
    else if (envA && dir === 'forward') { failKind = 'missed'; failId = ls.env; }
    else if ((pAlive || pAnomUnseen) && dir) { failKind = 'missed'; failId = ls.pAnom; }
    else failKind = 'none';
  } else if (envA) { save.notebook[ls.env] = 1; persist(); }
  if (failId) { save.notebook[failId] = 1; persist(); }
  fade(true);
  setTimeout(() => {
    transitioning = false;
    if (ok) { run.loop++; startLoop(); fade(false); audio.whoosh(); }
    else { fade(false); showDead(failKind, failId); }
  }, 450);
}
function fade(on) { $('flash').style.opacity = on ? 1 : 0; }

// ---------- controlli ----------
const touch = { walkId: null, lookId: null, lx: 0, ly: 0, fireId: null };
const walkZone = $('walkZone');
walkZone.addEventListener('pointerdown', e => {
  audio.init();
  if (mode !== 'play') return;
  e.preventDefault(); walkZone.setPointerCapture(e.pointerId);
  const lower = e.clientX < innerWidth * 0.5;
  if (lower && touch.walkId === null) { touch.walkId = e.pointerId; P.walk = true; }
  else if (touch.lookId === null) touch.lookId = e.pointerId;
  touch['x' + e.pointerId] = e.clientX; touch['y' + e.pointerId] = e.clientY;
});
walkZone.addEventListener('pointermove', e => {
  if (mode !== 'play') return;
  const px = touch['x' + e.pointerId]; if (px === undefined) return;
  const dx = e.clientX - px, dy = e.clientY - touch['y' + e.pointerId];
  touch['x' + e.pointerId] = e.clientX; touch['y' + e.pointerId] = e.clientY;
  const k = 0.0055 * save.sens * (P.aim ? 0.45 : 1);
  P.yaw -= dx * k; P.pitch = Math.max(-0.6, Math.min(0.6, P.pitch - dy * k));
});
const endPtr = e => { if (e.pointerId === touch.walkId) { touch.walkId = null; P.walk = false; } if (e.pointerId === touch.lookId) touch.lookId = null; delete touch['x' + e.pointerId]; };
walkZone.addEventListener('pointerup', endPtr); walkZone.addEventListener('pointercancel', endPtr);
$('btnTurn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode === 'play' && P.turnT <= 0) { P.turnT = 0.45; P.turnFrom = P.yaw; audio.whoosh(); } });
const fireBtn = $('btnFire');
fireBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.init(); if (mode !== 'play' || ls.shot) return; fireBtn.setPointerCapture(e.pointerId); P.aim = true; P.aimT = 0; fireBtn.classList.add('aim'); audio.click(); });
const fireUp = e => { if (!P.aim) return; P.aim = false; fireBtn.classList.remove('aim'); shoot(); };
fireBtn.addEventListener('pointerup', fireUp); fireBtn.addEventListener('pointercancel', () => { P.aim = false; fireBtn.classList.remove('aim'); });
// pointermove sul pulsante di fuoco: permette di mirare trascinando
fireBtn.addEventListener('pointermove', e => {
  if (!P.aim) return; const k = 0.004 * save.sens;
  if (touch.fx !== undefined) { P.yaw -= (e.clientX - touch.fx) * k; P.pitch = Math.max(-0.6, Math.min(0.6, P.pitch - (e.clientY - touch.fy) * k)); }
  touch.fx = e.clientX; touch.fy = e.clientY;
});
fireBtn.addEventListener('pointerdown', e => { touch.fx = e.clientX; touch.fy = e.clientY; });
$('btnPause').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode === 'play') pauseMenu(); });
addEventListener('keydown', e => { keys[e.code] = true; audio.init(); if (e.code === 'Space' && mode === 'play' && !ls.shot && !P.aim) { P.aim = true; P.aimT = 0; } if (e.code === 'KeyQ' && mode === 'play' && P.turnT <= 0) { P.turnT = 0.45; P.turnFrom = P.yaw; } if (e.code === 'Escape' && mode === 'play') pauseMenu(); });
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' && P.aim) { P.aim = false; shoot(); } });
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
  let mv = 0, strafe = 0;
  if (P.walk || keys.KeyW || keys.ArrowUp) mv = 1; if (keys.KeyS || keys.ArrowDown) mv = -0.7;
  if (keys.KeyA) strafe = -0.6; if (keys.KeyD) strafe = 0.6;
  if (keys.ArrowLeft) P.yaw += dt * 2; if (keys.ArrowRight) P.yaw -= dt * 2;
  if (P.turnT > 0) { P.turnT -= dt; const k = 1 - Math.max(0, P.turnT) / 0.45; P.yaw = P.turnFrom + Math.PI * (k * k * (3 - 2 * k)); }
  const sp = (P.aim ? 0.9 : 2.0) * (mv || strafe ? 1 : 0);
  if (sp) {
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    const vx = (fx * mv + fz * -strafe) * sp * dt, vz = (fz * mv - fx * -strafe) * sp * dt;
    if (inside(P.x + vx, P.z + vz)) { P.x += vx; P.z += vz; } else if (inside(P.x + vx, P.z)) P.x += vx; else if (inside(P.x, P.z + vz)) P.z += vz;
    P.stepAcc += dt * (P.aim ? 0.6 : 1); P.bob += dt * 9;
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
    if (P.aim) P.aimT += dt;
    $('cross').style.opacity = P.aim ? 1 : 0;
    const sz = 60 - Math.min(1, P.aimT / 0.55) * 34; $('cross').style.width = $('cross').style.height = (P.aim ? sz : 60) + 'px';
    // eventi audio d'ambiente
    if (ls.env === 'doorKnock' && Math.abs(P.z - 10) < 7 && ls.knockDone < 2 && Math.random() < dt * 0.8) { ls.knockDone++; audio.knock(Math.sin(wrap(angleTo(P.x, P.z, -2, 10) - P.yaw)) * -1); }
    if (ls.target && ls.target.phone) { ls.phoneT -= dt; if (ls.phoneT <= 0) { ls.phoneT = 2.2; const t = ls.target; const d = Math.hypot(t.x - P.x, t.z - P.z); if (d < 18) audio.ring(Math.sin(wrap(angleTo(P.x, P.z, t.x, t.z) - P.yaw)) * -1); } }
    if (run.guilt >= 6 && Math.random() < dt * 0.15) audio.heartbeat(0.25);
    R.fx.red = Math.max(run.guilt >= 10 ? 0.06 : 0, R.fx.red - dt * 0.4);
    R.fx.noise = Math.min(0.08, run.guilt * 0.006);
    R.fx.dist = Math.max(run.guilt >= 8 ? 0.15 : 0, R.fx.dist - dt);
    P.shake = Math.max(0, P.shake - dt * 2);
    world.update(dt, time, P, flashSteps);
    cam = { x: P.x + (Math.random() - 0.5) * P.shake * 0.05, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch + (Math.random() - 0.5) * P.shake * 0.04, roll: Math.sin(P.bob * 0.5) * 0.006, fov: P.aim ? 0.78 : 1.0 };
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
  if (!menuP || menuP.z < -2) { menuP = new Person(pick(['worker', 'grandpa', 'stranger', 'student', 'cleaner']), null, { x: 1.1, z: 30, yaw: Math.PI }); ls.person = menuP; menuP.state = 'walk'; }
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
  if (!ls || ls.final || !world.batches.length) { run = run || null; ls = { corpsesDraw: [], person: null }; world.build({ loop: 8, anomaly: null, night: false }); R.lights = world.lights; }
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
  on('bPlay', () => { newRun(); rulesScreen(); });
  on('bCont', () => { run = saved; rulesScreen(true); });
  on('bNote', notebookScreen); on('bEnd', endingsScreen); on('bOpt', optionsScreen); on('bCred', creditsScreen);
  on('bLang', () => { save.lang = save.lang === 'it' ? 'en' : 'it'; document.documentElement.lang = save.lang; persist(); mainMenu(); });
  on('bNight', () => { save.night = !save.night; persist(); mainMenu(); });
}
function rulesScreen(cont) {
  const s = S();
  screen(`<div class="notice"><h2>${s.rulesTitle}</h2><ol>${s.rules.map(r => `<li>${r}</li>`).join('')}</ol><div class="ft">${s.rulesFoot}</div>${btn('bGo', s.go)}</div>`);
  on('bGo', () => { screen(''); beginPlay(!cont); });
}
function beginPlay(first) {
  audio.init(); mode = 'play'; R.fx.fade = 0; menuP = null;
  $('hud').classList.remove('hidden');
  if (first) run.night = !!save.night;
  ls = null;
  fade(true); setTimeout(() => { startLoop(first); fade(false); }, 300);
}
function pauseMenu() {
  mode = 'pause'; paused = true; const s = S(); P.walk = false; P.aim = false; touch.walkId = touch.lookId = null;
  $('hud').classList.add('hidden');
  screen(`<div class="menu"><div class="logo"><h1 style="font-size:30px">${s.pause}</h1><div class="tag">${s.exit} ${run.loop}</div></div>${btn('bRes', s.resume, 'main')}${btn('bOpt2', s.options, 'small')}${btn('bQuit', s.quit, 'small')}</div>`);
  on('bRes', () => { screen(''); paused = false; mode = 'play'; $('hud').classList.remove('hidden'); });
  on('bOpt2', () => optionsScreen(true));
  on('bQuit', () => { paused = false; saveRun(); ls = null; mainMenu(); });
}
function notebookScreen() {
  const s = S();
  const pas = Object.keys(PASSENGERS);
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
  mode = 'ending'; $('hud').classList.add('hidden');
  let k = run.guilt === 0 ? (run.wasted === 0 && run.strangerPassed >= 1 && !run.strangerKilled ? 'secret' : 'clean') : run.guilt >= 8 ? 'massacre' : 'exit';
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
world.build({ loop: 8, anomaly: null, night: false }); R.lights = world.lights;
requestAnimationFrame(frame);
if (!save.warned) warnScreen(); else mainMenu();
function forceLoop(cfg) { ls = genLoop(); Object.assign(ls, cfg); world.build({ loop: run.loop, anomaly: ls.env, final: ls.final, night: run.night, dread: run.guilt >= 6 }); R.lights = world.lights; buildCorpses(); P.x = 0; P.z = 0.2; P.yaw = 0; P.pitch = 0; P.y = 1.62; updateAmmo(); }
window.__TP = { forceLoop, spawnPassenger, startEnding, get mode() { return mode; }, P, get ls() { return ls; }, get run() { return run; }, world, setMode: m => mode = m, startLoop, finishLoop, shoot, newRun, beginPlay };
