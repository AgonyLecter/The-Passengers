// Il sottopasso: geometria della metropolitana coreana e anomalie d'ambiente
import { M4, Builder } from './engine.js';
import { T, rnd } from './textures.js';
import { buildPlatform, buildCar } from './zones.js';

export const STATION = { kr: '망각', en: 'Manggak' };
export const ENV_ANOMS = ['signWrong', 'signUpside', 'signBack', 'signDrip', 'lightOff', 'lightRed', 'lightSync', 'doorAjar', 'doorKnob', 'doorKnock', 'doorExtra',
  'posterEyes', 'posterScream', 'posterCorridor', 'missingYou', 'long', 'lowCeil', 'camTrack', 'tactileRed', 'ledBehind', 'vendRed', 'vendFace', 'mapEights', 'stepEcho'];
export const CORPSE_ANOMS = ['cMoved', 'cEyes', 'cYou', 'cMissing', 'cExtra', 'cPhone', 'cLine', 'cBreath'];
export const HARD = ['doorKnob', 'mapEights', 'vendFace', 'lightOff', 'stepEcho', 'cMoved', 'cMissing', 'cBreath', 'signWrong', 'tactileRed'];

export class World {
  constructor(R, TX) { this.R = R; this.TX = TX; this.batches = []; this.lights = []; this.dyn = {}; }
  build(cfg) {
    const R = this.R, TX = this.TX;
    for (const b of this.batches) R.free(b.mesh);
    this.batches = []; this.cfg = cfg; this.blackout = false;
    const groups = new Map();
    const G = (key, matf) => { if (!groups.has(key)) groups.set(key, { mat: matf(), b: new Builder() }); return groups.get(key).b; };
    const A = new Set(cfg.anoms || []); const has = k => A.has(k); this.A = A;
    const L = has('long') ? 42 : 30; const H = has('lowCeil') ? 2.3 : 3.0;
    this.L = L; this.H = H;
    const W = 2;
    const tile = () => ({ tex: TX('wallTile', T.wallTile), uv: 1, spec: 0.5 });
    const upper = () => ({ tex: TX('wallUpper', T.wallUpper), uv: 0.8, spec: 0.1 });
    const floor = () => ({ tex: TX('floor', T.floor), uv: 1 / 1.2, spec: 0.9 });
    const ceil = () => ({ tex: TX('ceil', T.ceiling), uv: 1, spec: 0 });
    const black = () => ({ tex: TX('black', () => T.plain('#020202', 0)), color: [0, 0, 0] });
    const base = () => ({ tex: TX('baseb', () => T.plain('#1e1f1c', 0.4)), uv: 1 });
    const lowH = Math.min(2.2, H - 0.5);
    const lightbox = (key, fn, x, y, z, w, h, side, emis = 0.55) => {
      const m = M4.mul(M4.trans(x, y, z), M4.rotY(side > 0 ? -Math.PI / 2 : Math.PI / 2));
      G(key, () => ({ tex: TX(key, fn), emis, spec: 0.6 })).box(0, 0, 0.06, w, h, 0.001, { m, unit: true, faces: 'Z' });
      G('lbframe', () => ({ tex: TX('lbf', () => T.plain('#9a9c98', 0.3)), spec: 0.7 })).box(0, 0, 0.03, w + 0.1, h + 0.1, 0.06, { m, faces: 'xXyY' });
    };
    // zone diverse dal corridoio
    this.env = cfg.env || 'corridor';
    this.zoneUpdate = this.zoneDraw = this.dynTargets = null; this.train = null; this.sway = false; this.led = null; this.camPos = null; this.dyn = {};
    if (this.env !== 'corridor') {
      const ctx = { G, tile, upper, floor, ceil, black, base, lightbox, has, cfg, TX, R };
      if (this.env === 'platform') buildPlatform(this, ctx); else buildCar(this, ctx);
      if (cfg.night) this.lights.forEach(l => { l.base *= 0.55; l.i = l.base; });
      if (this.led) { this.ledMesh = this.ledMesh || R.mesh(new Builder().box(0, 0, 0, 2.6, 0.32, 0.001, { unit: true, faces: 'z' })); this.ledTex = R.texFromCanvas(T.led(this.led.msg, 0, this.led.red), true, this.ledTex); }
      for (const [k, g] of groups) this.batches.push({ mat: g.mat, mesh: R.mesh(g.b) });
      this.bloodMesh = this.bloodMesh || R.mesh(new Builder().box(0, 0, 0, 1.6, 0.001, 1.6, { unit: true, faces: 'Y' }));
      return;
    }
    // pareta con aperture: segmenti lungo z
    const wall = (x, z0, z1, face) => {
      if (z1 <= z0) return; const len = z1 - z0, zc = (z0 + z1) / 2, f = face;
      G('tile', tile).box(x, lowH / 2, zc, 0.02, lowH, len, { faces: f });
      G('upper', upper).box(x, lowH + 0.25 + (H - lowH - 0.25) / 2, zc, 0.02, H - lowH - 0.25, len, { faces: f });
      G('base', base).box(x + (f === 'X' ? 0.03 : -0.03), 0.06, zc, 0.06, 0.12, len, { faces: f + 'Y' });
      // fascia verde con testo, pannelli da 4m
      for (let z = z0; z < z1 - 0.01; z += 4) {
        const w = Math.min(4, z1 - z);
        const m = M4.mul(M4.trans(x + (f === 'X' ? 0.012 : -0.012), lowH + 0.125, z + w / 2), M4.rotY(f === 'X' ? Math.PI / 2 : -Math.PI / 2));
        G('stripe', () => ({ tex: TX('stripe', () => T.stripe(STATION)), spec: 0.3 })).box(0, 0, 0, w, 0.25, 0.001, { m, unit: true, faces: 'Z' });
      }
    };
    // corridoio principale
    const zA = -3, zB = L + 3;
    wall(-W, zA, -2.6, 'X'); wall(-W, -0.6, zB, 'X');       // sinistra (apertura d'ingresso)
    wall(W, zA, L + 0.6, 'x'); wall(W, L + 2.6, zB, 'x');   // destra (apertura d'uscita)
    G('floor', floor).box(0, -0.05, (zA + zB) / 2, 2 * W, 0.1, zB - zA, { faces: 'Y' });
    G('tactile', () => ({ tex: TX(has('tactileRed') ? 'tactR' : 'tact', () => T.tactile(has('tactileRed'))), uv: 2.5, spec: 0.3 })).box(-0.9, 0.003, (zA + zB) / 2, 0.32, 0.006, zB - zA, { faces: 'Y' });
    G('ceil', ceil).box(0, H + 0.05, (zA + zB) / 2, 2 * W, 0.1, zB - zA, { faces: 'y' });
    // parete di fondo all'inizio
    G('tile', tile).box(0, lowH / 2, zA, 2 * W, lowH, 0.02, { faces: 'Z' }); G('upper', upper).box(0, (H + lowH) / 2, zA, 2 * W, H - lowH, 0.02, { faces: 'Z' });
    // fondo: muro o scale finali
    if (!cfg.final) {
      G('tile', tile).box(0, lowH / 2, zB, 2 * W, lowH, 0.02, { faces: 'z' }); G('upper', upper).box(0, (H + lowH) / 2, zB, 2 * W, H - lowH, 0.02, { faces: 'z' });
    } else {
      // scalinata verso la luce
      const st = () => ({ tex: TX('stairs', T.stairs), uv: 1, spec: 0.2 });
      for (let i = 0; i < 16; i++) { G('stairs', st).box(0, 0.09 + i * 0.18, zB + 0.15 + i * 0.3, 2 * W, 0.18, 0.3, { faces: 'YZ' }); }
      G('stairs', st).box(0, 2.88, zB + 6.2, 2 * W, 0.02, 2.6, { faces: 'Y' });
      G('tile', tile).box(-W, 3.5, zB + 3.7, 0.02, 7, 7.4, { faces: 'X' }); G('tile', tile).box(W, 3.5, zB + 3.7, 0.02, 7, 7.4, { faces: 'x' });
      G('ceil', ceil).box(0, 6.25, zB + 3.7, 2 * W, 0.1, 7.4, { faces: 'y' });
      G('upper', upper).box(0, 4.65, zB + 0.01, 2 * W, 3.3, 0.02, { faces: 'z' });
      G('sky', () => ({ tex: TX('sky', () => T.glow('#fff8ee')), emis: 1 })).box(0, 4.6, zB + 7.4, 2 * W, 3.4, 0.02, { faces: 'z' });
    }
    // corridoi laterali (curve): bui
    const stub = (sx, z0, z1) => {
      const xs = sx * W, xe = sx * (W + 6);
      const xc = (xs + xe) / 2;
      G('floor', floor).box(xc, -0.05, (z0 + z1) / 2, 6, 0.1, z1 - z0, { faces: 'Y' });
      G('ceil', ceil).box(xc, H + 0.05, (z0 + z1) / 2, 6, 0.1, z1 - z0, { faces: 'y' });
      G('tile', tile).box(xc, lowH / 2, z0, 6, lowH, 0.02, { faces: 'Z' }); G('upper', upper).box(xc, (H + lowH) / 2, z0, 6, H - lowH, 0.02, { faces: 'Z' });
      G('tile', tile).box(xc, lowH / 2, z1, 6, lowH, 0.02, { faces: 'z' }); G('upper', upper).box(xc, (H + lowH) / 2, z1, 6, H - lowH, 0.02, { faces: 'z' });
      G('black', black).box(xe, H / 2, (z0 + z1) / 2, 0.02, H, z1 - z0, { faces: sx > 0 ? 'x' : 'X' });
    };
    stub(-1, -2.6, -0.6); stub(1, L + 0.6, L + 2.6);
    // luci a soffitto
    this.lights = []; this.fixtures = [];
    const nL = Math.floor(L / 4) + 1;
    for (let i = 0; i < nL; i++) {
      const z = 1 + i * 4; if (z > L + 1) break;
      this.lights.push({ p: [0, H - 0.25, z], c: [0.8, 1.0, 0.85], i: 1.0, base: 1.0, ph: rnd() * 10, z });
      this.fixtures.push(z);
    }
    this.lights.push({ p: [-4, H - 0.4, -1.6], c: [0.7, 0.85, 0.75], i: 0.5, base: 0.5, ph: 3, z: -1.6 });
    this.lights.push({ p: [4, H - 0.4, L + 1.6], c: [0.7, 0.85, 0.75], i: 0.5, base: 0.5, ph: 5, z: L + 1.6 });
    if (cfg.final) this.lights.push({ p: [0, 4.6, zB + 5.5], c: [1, 0.95, 0.85], i: 5, base: 5, ph: 0, z: zB + 5.5 });
    this.offIdx = has('lightOff') ? 2 + Math.floor(rnd() * (nL - 3)) : -1;
    this.redIdx = has('lightRed') ? 2 + Math.floor(rnd() * (nL - 3)) : -1;
    this.fixtures.forEach((z, i) => {
      const off = i === this.offIdx;
      const key = off ? 'fixOff' : i === this.redIdx ? 'fixRed' : 'fix';
      G(key, () => ({ tex: TX(key, () => T.glow(off ? '#202422' : i === this.redIdx ? '#ff2a1a' : '#f0fff4')), emis: off ? 0 : 1 })).box(0, H - 0.03, z, 0.22, 0.05, 1.6, { faces: 'y' });
      G('fixframe', () => ({ tex: TX('fixf', () => T.plain('#888c88', 0.2)) })).box(0, H - 0.015, z, 0.34, 0.03, 1.8, { faces: 'y' });
    });
    this.lights.forEach((l, i) => { if (i === this.offIdx) { l.base = 0; l.i = 0; } if (i === this.redIdx) { l.c = [1, 0.1, 0.06]; l.base = 1.8; } });
    if (cfg.night) this.lights.forEach(l => { l.base *= 0.55; l.c = [l.c[0], l.c[1] * 0.9, l.c[2] * 0.95]; });
    // cartelli d'uscita sospesi
    const n = cfg.loop;
    let sv = 'ok', sn = n;
    if (has('signWrong')) { sn = (n + 3 + Math.floor(rnd() * 4)) % 9; if (sn === n) sn = (n + 5) % 9; }
    if (has('signUpside')) sv = 'upside'; if (has('signBack')) sv = 'back'; if (has('signDrip')) sv = 'drip';
    if (cfg.final) sn = 8;
    const sign = (z, v, num, front) => {
      const key = `sign${num}${v}`; const mt = () => ({ tex: TX(key, () => T.exitSign(num, v)), emis: 0.75 });
      G(key, mt).box(0, H - 0.55, z, 2.1, 0.62, 0.001, { unit: true, faces: front ? 'z' : 'Z' });
      G('signbox', () => ({ tex: TX('sbx', () => T.plain('#2a2a26', 0.3)) })).box(0, H - 0.55, z + (front ? 0.04 : -0.04), 2.14, 0.66, 0.07, { faces: 'xXyY' });
      G('signrod', () => ({ tex: TX('rod', () => T.plain('#444', 0.2)) })).box(-0.8, H - 0.12, z, 0.03, 0.3, 0.03).box(0.8, H - 0.12, z, 0.03, 0.3, 0.03);
    };
    sign(3.5, sv, sn, true); sign(L - 5, has('signWrong') || has('signUpside') || has('signBack') || has('signDrip') ? 'ok' : 'ok', cfg.final ? 8 : n, true);
    // insegne a parete
    // poster con occhi: aggiornato a ogni frame
    this.dyn.eyes = has('posterEyes');
    lightbox(has('posterEyes') ? 'adEyes' : has('posterScream') ? 'adScream' : 'adClinic',
      () => T.ad('clinic', has('posterEyes') ? 'eyes' : has('posterScream') ? 'scream' : 'ok', 0), -W, 1.4, 5, 1.9, 1.2, -1);
    lightbox(has('posterCorridor') ? 'adMilkC' : 'adMilk', () => T.ad('milk', has('posterCorridor') ? 'corridor' : 'ok'), -W, 1.4, 24, 1.9, 1.2, -1);
    lightbox(has('mapEights') ? 'adMap8' : 'adMap', () => T.ad('map', has('mapEights') ? 'all8' : 'ok'), W, 1.4, 12, 1.9, 1.2, 1);
    lightbox('stSign', () => T.stationSign(STATION), W, 1.55, 27.5, 1.5, 0.75, 1, 0.65);
    // cartello delle regole, subito a destra dell'ingresso
    if (cfg.rules) lightbox('rules_' + cfg.rules.key, () => T.rules(cfg.rules.title, cfg.rules.lines), W, 1.5, 2.4, 1.12, 1.4, 1, 0.5);
    // manifesto scomparso (carta, non illuminato)
    {
      const key = has('missingYou') ? 'missYou' : 'miss';
      const m = M4.mul(M4.trans(-W + 0.015, 1.5, 19), M4.rotY(Math.PI / 2));
      G(key, () => ({ tex: TX(key, () => T.ad('missing', has('missingYou') ? 'you' : 'ok')) })).box(0, 0, 0, 0.8, 0.5, 0.001, { m, unit: true, faces: 'Z' });
    }
    // porte
    const door = (x, z, side, v) => {
      const key = v === 'knob' ? 'doorK' : 'door';
      const rot = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      if (v === 'ajar') {
        G('black', black).box(x + side * 0.01, 1.05, z, 0.01, 2.1, 1.0, { faces: side > 0 ? 'x' : 'X' });
        const hinge = M4.chain(M4.trans(x - side * 0.02, 1.05, z - 0.5), M4.rotY(rot + side * 1.1), M4.trans(0.5, 0, 0));
        this.lights.push({ p: [x - side * 0.5, 1.5, z], c: [1, 0.1, 0.06], i: 1.6, base: 1.6, ph: 2, z }); // luce rossa dalla porta
        G(key, () => ({ tex: TX(key, () => T.door(v)), spec: 0.4 })).box(0, 0, 0, 1.0, 2.1, 0.05, { m: hinge, unit: true });
      } else {
        const m = M4.mul(M4.trans(x - side * 0.03, 1.05, z), M4.rotY(rot));
        G(key, () => ({ tex: TX(key, () => T.door(v)), spec: 0.4 })).box(0, 0, 0, 1.0, 2.1, 0.04, { m, unit: true, faces: 'Z' });
      }
      G('lbframe', () => ({ tex: TX('lbf', () => T.plain('#9a9c98', 0.3)) })).box(x - side * 0.03, 2.15, z, 0.07, 0.08, 1.12);
    };
    door(-W, 10, -1, has('doorAjar') ? 'ajar' : has('doorKnob') ? 'knob' : 'ok');
    door(W, 21, 1, 'ok');
    if (has('doorExtra')) door(W, 24.5, 1, 'ok');
    this.doorPos = [-W + 0.2, 1.2, 10];
    // armadietti
    const cab = (kind, x, z, side) => { const m = M4.mul(M4.trans(x - side * 0.08, 1.0, z), M4.rotY(side > 0 ? -Math.PI / 2 : Math.PI / 2)); G('cab' + kind, () => ({ tex: TX('cab' + kind, () => T.cabinet(kind)), spec: 0.5 })).box(0, 0, 0, 0.52, 0.78, 0.16, { m, unit: true }); };
    cab('fire', -W, 15, -1); cab('mask', W, 17, 1);
    // distributore
    {
      const v = has('vendRed') ? 'red' : has('vendFace') ? 'face' : 'ok';
      const m = M4.mul(M4.trans(W - 0.38, 0.95, 6.5), M4.rotY(-Math.PI / 2));
      G('vend' + v, () => ({ tex: TX('vend' + v, () => T.vending(v)), emis: 0.45, spec: 0.6 })).box(0, 0, 0.36, 0.9, 1.9, 0.001, { m, unit: true, faces: 'Z' });
      G('vendbody', () => ({ tex: TX('vbody', () => T.plain('#1b3a6b', 0.3)), spec: 0.5 })).box(0, 0, 0, 0.92, 1.92, 0.72, { m, faces: 'xXYz' });
      this.lights.push({ p: [W - 1.2, 1.2, 6.5], c: v === 'red' ? [1, 0.08, 0.06] : [0.4, 0.55, 1.0], i: v === 'red' ? 1.3 : 0.35, base: v === 'red' ? 1.3 : 0.35, ph: 1, z: 6.5 });
    }
    // tabellone LED sul muro di fondo
    this.led = { msg: has('ledBehind') ? '뒤에 있어 · BEHIND YOU · 뒤에 있어 · BEHIND YOU' : `망각역 · ${cfg.final ? 8 : n}번 출구 이용 바랍니다 · PLEASE USE EXIT ${cfg.final ? 8 : n} · 열차가 들어오고 있습니다`, red: has('ledBehind'), off: 0 };
    this.ledMesh = this.ledMesh || R.mesh(new Builder().box(0, 0, 0, 2.6, 0.32, 0.001, { unit: true, faces: 'z' }));
    this.ledTex = R.texFromCanvas(T.led(this.led.msg, 0, this.led.red), true, this.ledTex);
    G('ledframe', () => ({ tex: TX('ledf', () => T.plain('#111', 0.2)) })).box(0, H - 0.6, cfg.final ? L - 9 : zB - 0.06, 2.7, 0.42, 0.08, { faces: cfg.final ? 'zxXyY' : 'xXyY' });
    this.ledZ = cfg.final ? L - 9 - 0.05 : zB - 0.11; this.ledPos = [0, H - 0.6, this.ledZ];
    // telecamera
    this.camPos = [-W + 0.25, H - 0.25, L - 1];
    this.camMesh = this.camMesh || R.mesh(new Builder().box(0, 0, 0.12, 0.14, 0.12, 0.3, {}).box(0, 0.1, 0, 0.04, 0.12, 0.04));
    this.camRed = has('camTrack');
    // binari visivi: corrimano
    G('rail', () => ({ tex: TX('rail', () => T.plain('#b8bab4', 0.15)), spec: 1 })).box(-W + 0.06, 0.9, L / 2, 0.04, 0.04, L - 2).box(W - 0.06, 0.9, L / 2 + 6, 0.04, 0.04, L - 14);
    // impronte di mani insanguinate sul muro
    if (has('handprints')) {
      const m = M4.mul(M4.trans(-W + 0.012, 1.25, 8), M4.rotY(Math.PI / 2));
      G('hands', () => ({ tex: TX('handprints', T.handprints), uv: 1 })).box(0, 0, 0, 2.0, 1.5, 0.001, { m, unit: true, faces: 'Z' });
    }
    // serrande: quella d'ingresso sempre chiusa, quella d'uscita si alza a fine giro
    this.shutterIn = { p: [-W + 0.04, H / 2, -1.6], rot: 0 };
    this.exitDef = { p: [W - 0.04, H / 2, L + 1.6], rot: 0, trigger: (x, z) => x > 2.8 };
    this.inside = (x, z, open, final) => {
      if (x > 1.1 && z > 5.95 && z < 7.05) return false; // distributore
      if (x >= -1.72 && x <= 1.72 && z >= -2.7 && z <= L + 2.7) return true;
      if (open && !final && x >= 1.5 && x <= 7.6 && z >= L + 0.9 && z <= L + 2.3) return true;
      if (final && x >= -1.72 && x <= 1.72 && z >= L + 2.5 && z <= L + 10.2) return true;
      return false;
    };
    this.pass = { x: 0.7, z0: L - 0.3, z1: -2.3, xmin: -1.4, xmax: 1.4 };
    this.spots = { hang: { x: 0.35, z0: 13, z1: 20 }, figure: { x: -0.5, z: L - 1.2 }, pool: { x: -0.25, z0: 11, z1: 19 } };
    this.poster = { x: 2, z: 2.4 };
    this.startPos = { x: 0, z: 0.2 };
    // dove si trova ogni anomalia (per la fotocamera)
    const T_ = this.targets = {};
    const fz = i => this.fixtures[i];
    T_.signUpside = T_.signBack = T_.signDrip = T_.signWrong = [[0, H - 0.55, 3.5, 1.1]];
    if (this.redIdx >= 0) T_.lightRed = [[0, H - 0.1, fz(this.redIdx), 1.0]];
    if (this.offIdx >= 0) T_.lightOff = [[0, H - 0.1, fz(this.offIdx), 1.0]];
    T_.doorAjar = [[-W + 0.2, 1.05, 10, 0.9]];
    T_.posterScream = T_.posterEyes = [[-W, 1.4, 5, 1.0]];
    T_.vendRed = T_.vendFace = [[W - 0.4, 1.0, 6.5, 1.0]];
    T_.ledBehind = [[0, H - 0.6, this.ledZ, 1.3]];
    T_.handprints = [[-W, 1.25, 8, 1.1]];
    for (const [k, g] of groups) this.batches.push({ mat: g.mat, mesh: R.mesh(g.b) });
    this.bloodMesh = this.bloodMesh || R.mesh(new Builder().box(0, 0, 0, 1.6, 0.001, 1.6, { unit: true, faces: 'Y' }));
  }
  update(dt, time, player, steps) {
    const A = this.A;
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      let f = 1;
      if (Math.sin(time * 0.7 + l.ph * 7) > 0.985) f = Math.random() < 0.5 ? 0.25 : 1; // sfarfallio raro
      if (this.cfg.dread) f *= 0.85 + Math.sin(time * 13 + i) * 0.1;
      l.i = l.base * f * (this.blackout ? 0.04 : 1);
    }
    // LED
    if (this.led) {
      this.led.off += dt * 55;
      this.ledAcc = (this.ledAcc || 0) + dt;
      if (this.ledAcc > 0.08) { this.ledAcc = 0; this.R.texFromCanvas(T.led(this.led.msg, this.led.off, this.led.red), true, this.ledTex); }
    }
    if (this.zoneUpdate) this.zoneUpdate(dt, time, player);
    // occhi del poster
    if (this.dyn.eyes) {
      const off = Math.max(-3, Math.min(3, Math.round((player.z - 5) * 0.6)));
      if (off !== this.eyeOff) { this.eyeOff = off; this.TX.update('adEyes', T.ad('clinic', 'eyes', off)); }
    }
    this.player = player;
  }
  draw(time) {
    const R = this.R;
    for (const b of this.batches) R.draw(b.mesh, null, b.mat);
    if (this.led) R.draw(this.ledMesh, M4.trans(...this.ledPos), { tex: this.ledTex, emis: 1 });
    if (this.zoneDraw) this.zoneDraw(time);
    if (!this.camPos) return;
    // telecamera di sorveglianza
    const p = this.player || { x: 0, z: 0 };
    let yaw = 0.6;
    if (this.camRed) yaw = Math.atan2(p.x - this.camPos[0], p.z - this.camPos[2]);
    else yaw = Math.PI + 0.35;
    const m = M4.chain(M4.trans(...this.camPos), M4.rotY(yaw), M4.rotX(0.35));
    R.draw(this.camMesh, m, { tex: this.TX('cam', () => T.plain('#d8d8d0', 0.2)), spec: 0.5 });
    if (this.camRed) R.draw(this.camLed || (this.camLed = R.mesh(new Builder().box(0.05, 0.03, 0.28, 0.03, 0.03, 0.02))), m, { tex: this.TX('red', () => T.glow('#ff1010')), emis: 1 });
  }
}
