// Zone nuove della stazione: la banchina con i binari e il vagone del treno 2-48.
// Ogni zona imposta sul mondo (w) la stessa interfaccia del corridoio:
// L, H, lights, fixtures, targets, shutterIn, exitDef, inside(), pass, spots, zoneUpdate(), zoneDraw().
import { M4, Builder } from './engine.js';
import { T, rnd } from './textures.js';
import { STATION } from './world.js';

// anomalie d'ambiente disponibili in ogni zona (le "sottili" sono elencate a parte in game.js)
export const ZONE_ANOMS = {
  corridor: ['signUpside', 'signBack', 'signDrip', 'signWrong', 'lightRed', 'lightOff', 'doorAjar', 'posterScream', 'posterEyes', 'vendRed', 'vendFace', 'ledBehind', 'handprints', 'hanging', 'figureEnd', 'bloodPool'],
  platform: ['trainFaces', 'trackFigure', 'clockWrong', 'shoes', 'lightRed', 'lightOff', 'ledBehind', 'posterScream', 'vendRed', 'handprints', 'hanging', 'figureEnd', 'bloodPool', 'signUpside'],
  car: ['windowFace', 'seatBlood', 'stroller', 'doorOpen', 'lightRed', 'lightOff', 'ledBehind', 'handprints', 'hanging', 'figureEnd', 'bloodPool', 'posterScream'],
};

// luci a soffitto con eventuale luce spenta / rossa (comune alle zone)
function ceilingLights(w, ctx, xs, H, z0, z1, step, color) {
  const { G, has, TX } = ctx;
  w.lights = []; w.fixtures = [];
  const zs = []; for (let z = z0; z <= z1; z += step) zs.push(z);
  for (const z of zs) for (const x of xs) { w.lights.push({ p: [x, H - 0.25, z], c: color.slice(), i: 1.0, base: 1.0, ph: rnd() * 10, z }); w.fixtures.push({ x, z }); }
  const n = w.fixtures.length;
  w.offIdx = has('lightOff') ? Math.floor(n * 0.35 + rnd() * n * 0.4) : -1;
  w.redIdx = has('lightRed') ? Math.floor(n * 0.3 + rnd() * n * 0.45) : -1;
  if (w.redIdx === w.offIdx) w.offIdx = -1;
  w.fixtures.forEach((f, i) => {
    const off = i === w.offIdx, red = i === w.redIdx, key = off ? 'fixOff' : red ? 'fixRed' : 'fix';
    G(key, () => ({ tex: TX(key, () => T.glow(off ? '#202422' : red ? '#ff2a1a' : '#f0fff4')), emis: off ? 0 : 1 })).box(f.x, H - 0.03, f.z, 0.22, 0.05, 1.6, { faces: 'y' });
    G('fixframe', () => ({ tex: TX('fixf', () => T.plain('#888c88', 0.2)) })).box(f.x, H - 0.015, f.z, 0.34, 0.03, 1.8, { faces: 'y' });
  });
  w.lights.forEach((l, i) => { if (i === w.offIdx) { l.base = 0; l.i = 0; } if (i === w.redIdx) { l.c = [1, 0.1, 0.06]; l.base = 1.9; } });
  const T_ = w.targets;
  if (w.redIdx >= 0) { const f = w.fixtures[w.redIdx]; T_.lightRed = [[f.x, H - 0.1, f.z, 1.0]]; }
  if (w.offIdx >= 0) { const f = w.fixtures[w.offIdx]; T_.lightOff = [[f.x, H - 0.1, f.z, 1.0]]; }
}
const between = (a, b) => a + rnd() * (b - a);

// ===================== BANCHINA =====================
export function buildPlatform(w, ctx) {
  const { G, tile, upper, floor, ceil, black, base, lightbox, has, cfg, TX, R } = ctx;
  const L = 30, H = 3.4, xL = -2.2, xE = 1.8, xT = 6.4, lowH = 2.2;
  w.L = L; w.H = H; w.targets = {};
  const zA = -3, zB = L + 3, tz0 = -14, tz1 = L + 14;
  const T_ = w.targets;
  const concrete = () => ({ tex: TX('tunnel', T.tunnel), uv: 0.5, spec: 0.1 });
  // pavimento della banchina, bordo, striscia tattile
  G('floor', floor).box((xL + xE) / 2, -0.05, (zA + zB) / 2, xE - xL, 0.1, zB - zA, { faces: 'Y' });
  G('edge', concrete).box(xE, -0.55, (zA + zB) / 2, 0.02, 1.1, zB - zA, { faces: 'X' });
  G('edgeW', () => ({ tex: TX('edgeW', () => T.plain('#d8d8cc', 0.3)) })).box(xE - 0.08, 0.004, (zA + zB) / 2, 0.16, 0.008, zB - zA, { faces: 'Y' });
  G('tactile', () => ({ tex: TX('tact', () => T.tactile(false)), uv: 2.5, spec: 0.3 })).box(1.4, 0.003, (zA + zB) / 2, 0.34, 0.006, zB - zA, { faces: 'Y' });
  // binari: massicciata, rotaie, traversine, parete della galleria
  G('ballast', concrete).box((xE + xT) / 2, -1.15, (tz0 + tz1) / 2, xT - xE, 0.1, tz1 - tz0, { faces: 'Y' });
  const rail = () => ({ tex: TX('railm', () => T.plain('#8a8a88', 0.2)), spec: 1.4 });
  for (const rx of [3.35, 4.85]) G('railm', rail).box(rx, -1.02, (tz0 + tz1) / 2, 0.07, 0.12, tz1 - tz0);
  for (let z = tz0; z < tz1; z += 0.7) G('sleeper', () => ({ tex: TX('sleep', () => T.plain('#3a332c', 0.6)) })).box(4.1, -1.08, z, 2.4, 0.05, 0.22, { faces: 'Yzz' });
  G('tunnelW', concrete).box(xT, (H - 1.1) / 2, (tz0 + tz1) / 2, 0.02, H + 1.1, tz1 - tz0, { faces: 'x' });
  G('black', black).box((xE + xT) / 2, H / 2 - 0.5, tz0, xT - xE, H + 1.2, 0.02, { faces: 'Z' });
  G('black', black).box((xE + xT) / 2, H / 2 - 0.5, tz1, xT - xE, H + 1.2, 0.02, { faces: 'z' });
  G('ceil', ceil).box((xE + xT) / 2, H + 0.05, (tz0 + tz1) / 2, xT - xE, 0.1, tz1 - tz0, { faces: 'y' });
  G('ceil', ceil).box((xL + xE) / 2, H + 0.05, (zA + zB) / 2, xE - xL, 0.1, zB - zA, { faces: 'y' });
  // parete di sinistra con apertura d'uscita in fondo
  const wallL = (z0, z1) => {
    const zc = (z0 + z1) / 2, len = z1 - z0;
    G('tile', tile).box(xL, lowH / 2, zc, 0.02, lowH, len, { faces: 'X' });
    G('upper', upper).box(xL, (H + lowH) / 2, zc, 0.02, H - lowH, len, { faces: 'X' });
    G('base', base).box(xL + 0.03, 0.06, zc, 0.06, 0.12, len, { faces: 'XY' });
    for (let z = z0; z < z1 - 0.01; z += 4) {
      const ww = Math.min(4, z1 - z), m = M4.mul(M4.trans(xL + 0.012, lowH + 0.125, z + ww / 2), M4.rotY(Math.PI / 2));
      G('stripe', () => ({ tex: TX('stripe', () => T.stripe(STATION)), spec: 0.3 })).box(0, 0, 0, ww, 0.25, 0.001, { m, unit: true, faces: 'Z' });
    }
  };
  wallL(zA, L + 0.6); wallL(L + 2.6, zB);
  for (const [z, f] of [[zA, 'Z'], [zB, 'z']]) {
    G('tile', tile).box((xL + xE) / 2, lowH / 2, z, xE - xL, lowH, 0.02, { faces: f });
    G('upper', upper).box((xL + xE) / 2, (H + lowH) / 2, z, xE - xL, H - lowH, 0.02, { faces: f });
  }
  // corridoio d'uscita (buio) a sinistra, in fondo
  {
    const z0 = L + 0.6, z1 = L + 2.6, xs = xL, xe = xL - 6, xc = (xs + xe) / 2;
    G('floor', floor).box(xc, -0.05, (z0 + z1) / 2, 6, 0.1, z1 - z0, { faces: 'Y' });
    G('ceil', ceil).box(xc, H + 0.05, (z0 + z1) / 2, 6, 0.1, z1 - z0, { faces: 'y' });
    G('tile', tile).box(xc, H / 2, z0, 6, H, 0.02, { faces: 'Z' }); G('tile', tile).box(xc, H / 2, z1, 6, H, 0.02, { faces: 'z' });
    G('black', black).box(xe, H / 2, (z0 + z1) / 2, 0.02, H, z1 - z0, { faces: 'X' });
  }
  // pilastri, panchine
  w.pillars = [7, 15, 23];
  for (const z of w.pillars) G('tile', tile).box(-0.2, H / 2, z, 0.6, H, 0.6, { faces: 'xXzZ' });
  w.benches = [3.5, 11, 19, 27];
  const metal = () => ({ tex: TX('benchm', () => T.plain('#7a8088', 0.2)), spec: 1 });
  for (const z of w.benches) { G('bench', metal).box(xL + 0.3, 0.45, z, 0.45, 0.05, 1.6); G('bench', metal).box(xL + 0.3, 0.22, z - 0.7, 0.4, 0.44, 0.05); G('bench', metal).box(xL + 0.3, 0.22, z + 0.7, 0.4, 0.44, 0.05); }
  // luci
  ceilingLights(w, ctx, [-1.1, 0.9], H, 1, 29, 4, [0.85, 1.0, 0.9]);
  for (let z = -6; z < L + 8; z += 6) w.lights.push({ p: [5.6, 1.2, z], c: [1, 0.82, 0.55], i: 0.7, base: 0.7, ph: rnd() * 10, z });
  // pubblicità sulla parete della galleria
  lightbox(has('posterScream') ? 'adScream' : 'adClinic', () => T.ad('clinic', has('posterScream') ? 'scream' : 'ok', 0), xT, 1.5, 9, 2.6, 1.6, 1, 0.6);
  lightbox('adMilk', () => T.ad('milk', 'ok'), xT, 1.5, 21, 2.6, 1.6, 1, 0.6);
  T_.posterScream = [[xT, 1.5, 9, 1.3]];
  // nome della stazione (capovolto se anomalia)
  {
    const key = has('signUpside') ? 'stSignUp' : 'stSign';
    lightbox(key, () => { const c = T.stationSign(STATION); if (!has('signUpside')) return c; const c2 = document.createElement('canvas'); c2.width = c.width; c2.height = c.height; const g = c2.getContext('2d'); g.translate(c.width, c.height); g.rotate(Math.PI); g.drawImage(c, 0, 0); return c2; }, xL, 1.6, 13, 1.8, 0.9, -1, 0.65);
    T_.signUpside = [[xL, 1.6, 13, 1.0]];
  }
  // distributore contro la parete
  {
    const v = has('vendRed') ? 'red' : 'ok';
    const m = M4.mul(M4.trans(xL + 0.38, 0.95, 8.2), M4.rotY(Math.PI / 2));
    G('vend' + v, () => ({ tex: TX('vend' + v, () => T.vending(v)), emis: 0.45, spec: 0.6 })).box(0, 0, 0.36, 0.9, 1.9, 0.001, { m, unit: true, faces: 'Z' });
    G('vendbody', () => ({ tex: TX('vbody', () => T.plain('#1b3a6b', 0.3)), spec: 0.5 })).box(0, 0, 0, 0.92, 1.92, 0.72, { m, faces: 'xXYz' });
    w.lights.push({ p: [xL + 1.2, 1.2, 8.2], c: v === 'red' ? [1, 0.08, 0.06] : [0.4, 0.55, 1.0], i: v === 'red' ? 1.4 : 0.35, base: v === 'red' ? 1.4 : 0.35, ph: 1, z: 8.2 });
    T_.vendRed = [[xL + 0.4, 1.0, 8.2, 1.0]];
  }
  // mani di sangue sulla parete
  if (has('handprints')) { const m = M4.mul(M4.trans(xL + 0.012, 1.3, 17), M4.rotY(Math.PI / 2)); G('hands', () => ({ tex: TX('handprints', T.handprints), uv: 1 })).box(0, 0, 0, 2.2, 1.6, 0.001, { m, unit: true, faces: 'Z' }); }
  T_.handprints = [[xL, 1.3, 17, 1.2]];
  // scarpe sul bordo, rivolte verso i binari
  if (has('shoes')) {
    // una fila di scarpe allineate sul bordo, rivolte verso i binari: le scarpe dei passeggeri
    const sz = between(9, 18); w.shoesZ = sz;
    const cols = ['#b01818', '#e8e8e0', '#1a1a1a', '#6a4a2a', '#2a4a8a', '#c8a020', '#e8e8e0', '#1a1a1a', '#8a1a5a', '#3a6a3a', '#b01818', '#6a4a2a'];
    cols.forEach((c, i) => { const z = sz + i * 0.5; G('shoe' + c, () => ({ tex: TX('shoe' + c, () => T.plain(c, 0.3)), spec: 0.6 })).box(1.6, 0.05, z - 0.09, 0.3, 0.1, 0.12).box(1.6, 0.05, z + 0.09, 0.3, 0.1, 0.12); });
    w.lights.push({ p: [1.0, 1.2, sz + 2.8], c: [1, 0.95, 0.85], i: 0.9, base: 0.9, ph: 6, z: sz + 2.8 });
    T_.shoes = [[1.6, 0.1, sz + 1.5, 1.0], [1.6, 0.1, sz + 4.0, 1.0]];
  }
  // tabellone LED appeso sopra la banchina
  w.led = { msg: has('ledBehind') ? '뒤에 있어 · BEHIND YOU · 뒤에 있어 · BEHIND YOU' : '망각역 · 23:48 열차 곧 도착 · TRAIN 2-48 ARRIVING · 안전선 뒤로', red: has('ledBehind'), off: 0 };
  w.ledPos = [-0.2, H - 0.6, 10.6]; w.ledFront = true;
  G('ledframe', () => ({ tex: TX('ledf', () => T.plain('#111', 0.2)) })).box(-0.2, H - 0.6, 10.66, 2.7, 0.42, 0.08, { faces: 'xXyYZ' });
  T_.ledBehind = [[-0.2, H - 0.6, 10.6, 1.3]];
  // orologio sul pilastro centrale (dinamico: segna sempre le 23:48)
  w.clock = { pos: [-0.2, 2.3, 15 - 0.31], spin: has('clockWrong'), a: [((11 + 48 / 60) / 12) * Math.PI * 2, (48 / 60) * Math.PI * 2] };
  T_.clockWrong = [[-0.2, 2.3, 14.7, 0.6]];
  // il treno che passa (dinamico)
  w.train = { z: has('trainFaces') ? tz1 + 22 : tz1 + 60, active: false, next: has('trainFaces') ? 1.5 : between(10, 22), speed: has('trainFaces') ? 7 : 18, faces: has('trainFaces'), len: 40 };
  // ingresso / uscita / collisioni
  w.shutterIn = { p: [0, H / 2 - 0.2, zA + 0.04], rot: Math.PI / 2 };
  w.exitDef = { p: [xL + 0.04, H / 2, L + 1.6], rot: 0, trigger: (x, z) => x < -3.0 };
  w.inside = (x, z, open) => {
    for (const pz of w.pillars) if (Math.abs(x + 0.2) < 0.5 && Math.abs(z - pz) < 0.5) return false;
    for (const bz of w.benches) if (x < xL + 0.65 && Math.abs(z - bz) < 0.9) return false;
    if (x < xL + 0.9 && Math.abs(z - 8.2) < 0.6) return false;
    if (x >= xL + 0.3 && x <= 1.55 && z >= zA + 0.3 && z <= zB - 0.3) return true;
    if (open && x <= xL + 0.7 && x >= xL - 5.4 && z >= L + 0.9 && z <= L + 2.3) return true;
    return false;
  };
  w.pass = { x: 0.85, z0: L - 0.3, z1: -2.3, xmin: 0.45, xmax: 1.4 };
  w.spots = { hang: { x: 0.9, z0: 9, z1: 13 }, figure: { x: 0.9, z: L - 1.0 }, pool: { x: 0.8, z0: 9, z1: 21 }, track: { x: 4.1, y: -1.1, z0: 14, z1: 24 } };
  w.poster = null;
  w.startPos = { x: 0.2, z: -1.5 };
  // bersaglio mobile: il treno con le facce
  w.dynTargets = (id, P) => {
    if (id !== 'trainFaces' || !w.train.active) return [];
    const tr = w.train, z = Math.max(tr.z - tr.len / 2 + 2, Math.min(tr.z + tr.len / 2 - 2, P.z + 2));
    return [[4.1, 1.3, z, 1.6]];
  };
  // aggiornamento: treno e orologio
  w.zoneUpdate = (dt, time) => {
    const tr = w.train;
    if (!tr.active) { tr.next -= dt; if (tr.next <= 0) { tr.active = true; tr.z = tz1 + tr.len / 2 + 30; w.onTrain && w.onTrain(); } }
    else { tr.z -= tr.speed * dt; if (tr.z < tz0 - tr.len / 2 - 30) { tr.active = false; tr.next = tr.faces ? 6 : between(18, 30); } }
    if (w.clock.spin) { w.clock.a[1] -= dt * 9; w.clock.a[0] -= dt * 0.75; }
  };
  w.zoneDraw = time => {
    const TXc = ctx.TX, Rr = ctx.R;
    if (!w.trainMesh) {
      const b = new Builder(), seg = 10, n = 4;
      for (let i = 0; i < n; i++) b.box(-1.45, 0, -w.train.len / 2 + seg * (i + 0.5), 0.001, 3.0, seg, { unit: true, faces: 'x' });
      w.trainMesh = Rr.mesh(b);
      w.trainBody = Rr.mesh(new Builder().box(0, 0, 0, 2.9, 3.0, w.train.len, { faces: 'yYzZ' }));
      w.clockMesh = Rr.mesh(new Builder().box(0, 0, 0, 0.55, 0.55, 0.001, { unit: true, faces: 'z' }));
    }
    if (w.train.active) {
      const m = M4.trans(4.1, 0.45, w.train.z);
      const key = w.train.faces ? 'trainF' : 'trainN';
      Rr.draw(w.trainBody, m, { tex: TXc('trainBody', () => T.plain('#8a9092', 0.3)), spec: 0.8 });
      Rr.draw(w.trainMesh, m, { tex: TXc(key, () => T.trainSide(w.train.faces)), spec: 0.6, emis: 0.25 });
    }
    if (w.clock.spin || !w.clockTex) w.clockTex = Rr.texFromCanvas(T.clock(w.clock.a), true, w.clockTex);
    Rr.draw(w.clockMesh, M4.trans(...w.clock.pos), { tex: w.clockTex, emis: 0.3 });
  };
}

// ===================== VAGONE =====================
export function buildCar(w, ctx) {
  const { G, floor, black, lightbox, has, TX } = ctx;
  const L = 30, H = 2.35, X = 1.45, zA = -2, zB = L + 2;
  w.L = L; w.H = H; w.targets = {};
  const T_ = w.targets;
  const wallM = () => ({ tex: TX('carWall', T.carWall), uv: 1, spec: 0.5 });
  const seatM = () => ({ tex: TX('seat', T.seat), uv: 1.5, spec: 0.2 });
  const steel = () => ({ tex: TX('steel', () => T.plain('#c8ccd0', 0.15)), spec: 1.6 });
  const tunnel = () => ({ tex: TX('tunnel', T.tunnel), uv: 0.5, spec: 0.1 });
  const darkGlass = () => ({ tex: TX('dglass', () => T.plain('#0a0e12', 0.2)), spec: 2 });
  G('cfloor', () => ({ tex: TX('cfloor', () => T.plain('#5a5650', 0.5)), uv: 1, spec: 0.3 })).box(0, -0.05, (zA + zB) / 2, 2 * X, 0.1, zB - zA, { faces: 'Y' });
  G('cceil', () => ({ tex: TX('cceil', () => T.plain('#d8dcd4', 0.2)), uv: 1, spec: 0.2 })).box(0, H + 0.05, (zA + zB) / 2, 2 * X, 0.1, zB - zA, { faces: 'y' });
  // pareti: parte bassa, finestrini (aperti: si vede la galleria che scorre), parte alta
  const winZ = []; for (let z = zA + 1.5; z < zB - 1; z += 2.5) winZ.push(z);
  for (const sx of [-1, 1]) {
    const f = sx < 0 ? 'X' : 'x', x = sx * X;
    G('cwall', wallM).box(x, 0.45, (zA + zB) / 2, 0.02, 0.9, zB - zA, { faces: f });
    G('cwall', wallM).box(x, (1.75 + H) / 2, (zA + zB) / 2, 0.02, H - 1.75, zB - zA, { faces: f });
    for (let z = zA; z < zB; z += 2.5) G('cwall', wallM).box(x, 1.325, z, 0.02, 0.85, 0.5, { faces: f }); // montanti tra i finestrini
    // galleria fuori dal finestrino
    G('tunnelC', tunnel).box(sx * (X + 1.1), H / 2, (zA + zB) / 2, 0.02, H + 2, zB - zA + 6, { faces: sx < 0 ? 'X' : 'x' });
  }
  // pareti di testa
  G('cwall', wallM).box(0, H / 2, zA, 2 * X, H, 0.02, { faces: 'Z' });
  // parete di fondo con il passaggio verso l'uscita (buio dietro)
  G('cwall', wallM).box(-(X + 0.6) / 2, H / 2, zB, X - 0.6, H, 0.02, { faces: 'z' }).box((X + 0.6) / 2, H / 2, zB, X - 0.6, H, 0.02, { faces: 'z' }).box(0, (H + 2.05) / 2, zB, 1.2, H - 2.05, 0.02, { faces: 'z' });
  G('black', black).box(0, H / 2, zB + 1.4, 1.4, H, 0.02, { faces: 'z' });
  G('cfloor', () => ({ tex: TX('cfloor', () => T.plain('#5a5650', 0.5)), uv: 1, spec: 0.3 })).box(0, -0.05, zB + 0.7, 1.2, 0.1, 1.4, { faces: 'Y' });
  // separazioni tra le carrozze (porte d'intercomunicazione aperte)
  for (const z of [10, 20]) {
    G('cwall', wallM).box(-0.95, H / 2, z, 1.0, H, 0.08); G('cwall', wallM).box(0.95, H / 2, z, 1.0, H, 0.08);
    G('cwall', wallM).box(0, H - 0.2, z, 0.9, 0.4, 0.08);
  }
  // sedili lunghi lungo le pareti
  const seatZ = [[zA + 0.3, 9.6], [10.4, 19.6], [20.4, zB - 0.3]];
  for (const sx of [-1, 1]) for (const [a, b] of seatZ) {
    const zc = (a + b) / 2, len = b - a;
    G('seat', seatM).box(sx * (X - 0.27), 0.42, zc, 0.5, 0.1, len);
    G('seat', seatM).box(sx * (X - 0.05), 0.75, zc, 0.08, 0.6, len, { faces: sx < 0 ? 'X' : 'x' });
    G('seatb', () => ({ tex: TX('seatb', () => T.plain('#2a2c30', 0.3)) })).box(sx * (X - 0.27), 0.2, zc, 0.46, 0.36, len, { faces: sx < 0 ? 'X' : 'x' });
  }
  // pali e corrimano con maniglie
  for (let z = zA + 2; z < zB - 1; z += 3.3) for (const sx of [-1, 1]) G('pole', steel).box(sx * 0.82, H / 2, z, 0.04, H, 0.04);
  for (const sx of [-1, 1]) { G('pole', steel).box(sx * 0.82, 1.95, (zA + zB) / 2, 0.035, 0.035, zB - zA); for (let z = zA + 0.6; z < zB; z += 0.8) G('strap', () => ({ tex: TX('strap', () => T.plain('#e8e8e0', 0.2)) })).box(sx * 0.82, 1.8, z, 0.02, 0.22, 0.1); }
  // luci a soffitto (due file)
  ceilingLights(w, ctx, [-0.55, 0.55], H, zA + 1.2, zB - 1, 4, [1.0, 1.0, 0.95]);
  w.lights.forEach(l => { if (l.base < 1.5) { l.base *= 0.45; l.i = l.base; } });
  // pubblicità sopra i finestrini e mappa della linea
  for (let z = 2; z < L; z += 6) lightbox('carAd' + (z % 12 ? 'a' : 'b'), () => T.ad(z % 12 ? 'milk' : 'clinic', 'ok', 0), -X, 1.98, z, 1.0, 0.36, -1, 0.3);
  // pubblicità grande sulla porta di separazione (urla se anomalia)
  {
    const key = has('posterScream') ? 'adScreamC' : 'adClinicC';
    const m = M4.mul(M4.trans(-0.95, 1.4, 10 - 0.05), M4.rotY(Math.PI));
    G(key, () => ({ tex: TX(key, () => T.ad('clinic', has('posterScream') ? 'scream' : 'ok', 0)), emis: 0.5 })).box(0, 0, 0, 0.95, 0.6, 0.001, { m, unit: true, faces: 'Z' });
    T_.posterScream = [[-0.95, 1.4, 9.95, 0.6]];
  }
  // porte laterali (una si apre se anomalia: vento e galleria)
  w.doors = []; for (let z = 5; z < L; z += 10) w.doors.push(z);
  const openDoor = has('doorOpen') ? w.doors[1 + Math.floor(rnd() * (w.doors.length - 1))] : -99;
  for (const z of w.doors) for (const sx of [-1, 1]) {
    const x = sx * (X - 0.01), f = sx < 0 ? 'X' : 'x';
    if (z === openDoor && sx === 1) {
      G('black', black).box(x + 0.03, 1.0, z, 0.02, 2.0, 1.3, { faces: f });
      w.lights.push({ p: [x - 0.4, 1.4, z], c: [1, 0.7, 0.4], i: 1.2, base: 1.2, ph: 9, z });
      T_.doorOpen = [[x, 1.0, z, 0.9]];
      continue;
    }
    G('cdoor', () => ({ tex: TX('cdoor', () => T.plain('#9aa0a4', 0.3)), spec: 0.8 })).box(x, 1.0, z, 0.03, 2.0, 1.3, { faces: f });
    G('dglass', darkGlass).box(x - sx * 0.02, 1.35, z - 0.33, 0.01, 0.7, 0.45, { faces: f }).box(x - sx * 0.02, 1.35, z + 0.33, 0.01, 0.7, 0.45, { faces: f });
  }
  // volto premuto contro un finestrino, da fuori
  if (has('windowFace')) {
    const z = zA + 2.5 * (4 + Math.floor(rnd() * 6)) + 1.25, sx = rnd() < 0.5 ? -1 : 1; // al centro di un finestrino
    const m = M4.mul(M4.trans(sx * (X + 0.06), 1.35, z), M4.rotY(sx < 0 ? Math.PI / 2 : -Math.PI / 2));
    G('wface', () => ({ tex: TX('wface', () => T.face('x', 'stare')), emis: 0.35 })).box(0, 0, 0, 0.38, 0.42, 0.001, { m, unit: true, faces: 'Z' });
    w.lights.push({ p: [sx * (X - 0.5), 1.4, z], c: [0.8, 0.9, 1.0], i: 0.6, base: 0.6, ph: 3, z });
    T_.windowFace = [[sx * X, 1.35, z, 0.6]];
  }
  // sedile insanguinato
  if (has('seatBlood')) {
    const z = between(12, 18), sx = rnd() < 0.5 ? -1 : 1;
    const bl = () => ({ tex: TX('blood', T.blood), spec: 2 });
    G('sblood', bl).box(sx * (X - 0.27), 0.48, z, 0.5, 0.01, 1.6, { unit: true, faces: 'Y' });
    G('sblood', bl).box(sx * (X - 0.1), 0.85, z, 0.01, 0.7, 1.4, { unit: true, faces: sx < 0 ? 'X' : 'x' });
    G('sblood', bl).box(sx * (X - 0.7), 0.006, z + 0.4, 0.9, 0.01, 1.2, { unit: true, faces: 'Y' });
    T_.seatBlood = [[sx * (X - 0.3), 0.6, z, 0.8]];
  }
  // passeggino abbandonato in mezzo al corridoio
  if (has('stroller')) {
    const z = between(13, 22), c = () => ({ tex: TX('strol', () => T.plain('#5a3a4a', 0.3)) }), m = () => ({ tex: TX('strolm', () => T.plain('#2a2a30', 0.3)) });
    G('strol', c).box(0.2, 0.55, z, 0.5, 0.35, 0.7).box(0.2, 0.85, z - 0.12, 0.52, 0.35, 0.4);
    G('strolm', m).box(0.0, 0.75, z - 0.42, 0.04, 0.6, 0.04).box(0.4, 0.75, z - 0.42, 0.04, 0.6, 0.04);
    for (const ox of [-0.04, 0.44]) for (const oz of [-0.28, 0.28]) G('strolm', m).box(ox, 0.1, z + oz, 0.04, 0.18, 0.18);
    w.lights.push({ p: [0.2, 1.6, z - 1], c: [1, 0.95, 0.85], i: 0.5, base: 0.5, ph: 8, z });
    w.strollerZ = z;
    T_.stroller = [[0.2, 0.6, z, 0.7]];
  }
  // mani di sangue sul vetro della porta
  if (has('handprints')) { const m = M4.mul(M4.trans(-X + 0.03, 1.3, 15), M4.rotY(Math.PI / 2)); G('hands', () => ({ tex: TX('handprints', T.handprints), uv: 1 })).box(0, 0, 0, 1.6, 1.2, 0.001, { m, unit: true, faces: 'Z' }); }
  T_.handprints = [[-X, 1.3, 15, 1.0]];
  // indicatore LED della linea sopra la porta di fondo
  w.led = { msg: has('ledBehind') ? '뒤에 있어 · BEHIND YOU · 뒤에 있어 · BEHIND YOU' : '이번 역은 망각 · NEXT: MANGGAK · 이번 역은 망각 · NEXT: MANGGAK', red: has('ledBehind'), off: 0 };
  w.ledPos = [0, H - 0.25, 20 - 0.06]; w.ledFront = true;
  T_.ledBehind = [[0, H - 0.25, 19.94, 1.3]];
  // luci della galleria che scorrono fuori
  w.tunnelLights = { off: 0 };
  // ingresso / uscita / collisioni
  w.shutterIn = { p: [0, H / 2 - 0.3, zA + 0.04], rot: Math.PI / 2 };
  w.exitDef = { p: [0, H / 2 - 0.3, zB - 0.04], rot: Math.PI / 2, trigger: (x, z) => z > zB - 0.5 };
  w.inside = (x, z, open) => {
    if (w.strollerZ && Math.abs(z - w.strollerZ) < 0.6 && x > -0.2 && x < 0.7) return false;
    for (const pz of [10, 20]) if (Math.abs(z - pz) < 0.2 && Math.abs(x) > 0.4) return false;
    if (x >= -0.85 && x <= 0.85 && z >= zA + 0.3 && z <= zB - 0.35) return true;
    if (open && x >= -0.6 && x <= 0.6 && z > zB - 0.4 && z < zB + 1) return true;
    return false;
  };
  w.pass = { x: 0.35, z0: L - 0.5, z1: -1.6, xmin: -0.55, xmax: 0.55 };
  w.spots = { hang: { x: 0, z0: 12, z1: 17 }, figure: { x: 0, z: zB - 0.8 }, pool: { x: 0, z0: 11, z1: 19 } };
  w.poster = null;
  w.startPos = { x: 0, z: -1.2 };
  w.sway = true;
  w.zoneUpdate = (dt, time) => { w.tunnelLights.off = (w.tunnelLights.off + dt * 22) % 12; };
  w.zoneDraw = () => {
    const Rr = ctx.R;
    if (!w.tlMesh) w.tlMesh = Rr.mesh(new Builder().box(0, 0, 0, 0.02, 0.12, 1.2, {}));
    const tex = ctx.TX('tlight', () => T.glow('#fff0c8'));
    for (const sx of [-1, 1]) for (let z = zA - 6 + (12 - w.tunnelLights.off); z < zB + 6; z += 12) Rr.draw(w.tlMesh, M4.trans(sx * (X + 1.05), 1.5, z), { tex, emis: 1 });
  };
}
