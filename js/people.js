// Passanti: corpi a blocchi animati, oggetti, varianti-anomalia
import { M4, Builder } from './engine.js';
import { T } from './textures.js';

export const PASSENGERS = {
  // l'impiegato è l'unico passante del corridoio: tutte le anomalie-passante sono sue
  worker: { anoms: ['headback', 'smile', 'stare', 'blank', 'black', 'tall', 'longArms', 'glide', 'noHead', 'boyBack', 'lookYou', 'trail', 'briefLeft'] },
  student: { anoms: ['stare', 'humRev', 'blueBag'] },
  grandpa: { anoms: ['glide', 'noOnion', 'limpLeft'] },
  mother: { anoms: ['strollerAlone', 'cry', 'tall'] },
  builder: { anoms: ['helmetOn', 'longArms', 'black'] },
  tourist: { anoms: ['lookYou', 'noStop', 'blank'] },
  boydog: { anoms: ['silentDog', 'dogHeadless', 'boyBack'] },
  cleaner: { anoms: ['trail', 'noHead'] },
  stranger: { anoms: ['dry'] },
  double: { anoms: ['doubleA'] },
};

let R, TX;
const meshCache = {};
export function initPeople(renderer, texFn) { R = renderer; TX = texFn; }
function boxMesh(w, h, d, pivotTop = true) {
  const k = `${w}|${h}|${d}|${pivotTop}`;
  if (!meshCache[k]) meshCache[k] = R.mesh(new Builder().box(0, pivotTop ? -h / 2 : 0, 0, w, h, d, { unit: true }));
  return meshCache[k];
}
function faceMesh() { return meshCache.face || (meshCache.face = R.mesh(new Builder().panel(0, 0, 0, 0.23, 0.25))); }
function cylMesh(r, h) { const k = `c${r}|${h}`; return meshCache[k] || (meshCache[k] = R.mesh(new Builder().cyl(0, -h / 2, 0, r, h, 8))); }
const mat = (color, pattern) => ({ tex: TX('cloth' + color + (pattern || ''), () => T.cloth(color, pattern)) });
const skin = (k) => ({ tex: TX('skin' + k, () => T.plain({ m: '#c9a58a', f: '#d8b39a', o: '#b8957c', k: '#d2ae94' }[k] || '#c9a58a', 0.2)) });

// aspetto di ogni passante
function look(type, an) {
  const L = {
    worker: { skin: 'm', hair: '#15110e', torso: mat('#1d2438', 'suit'), arms: mat('#1d2438'), legs: mat('#1a1f30'), shoes: mat('#0c0c0c'), speed: 1.45 },
    student: { skin: 'f', hair: '#1a1210', longHair: true, torso: mat('#2a3550', 'uniform'), arms: mat('#2a3550'), legs: mat('#3a2a38'), shoes: mat('#e8e8e0'), speed: 1.2, short: 0.93 },
    grandpa: { skin: 'o', hair: '#9a9a96', cap: '#4a4a3a', torso: mat('#6a6658'), arms: mat('#6a6658'), legs: mat('#3e3c36'), shoes: mat('#2a1e14'), speed: 0.85, short: 0.95 },
    mother: { skin: 'f', hair: '#2a1a12', longHair: true, torso: mat('#8a5a6a'), arms: mat('#8a5a6a'), legs: mat('#222428'), shoes: mat('#111'), speed: 1.0 },
    builder: { skin: 'm', hair: '#111', torso: mat('#e06a10', 'vest'), arms: mat('#4a4a44'), legs: mat('#2c3a5a'), shoes: mat('#3a2a1a'), speed: 1.3 },
    tourist: { skin: 'k', hair: '#c8a060', torso: mat('#3e8a6a'), arms: mat('#d8c8a0'), legs: mat('#b0a080'), shoes: mat('#aa4422'), speed: 1.1 },
    boydog: { skin: 'k', hair: '#0e0c0a', torso: mat('#c8c8c0'), arms: mat('#c8c8c0'), legs: mat('#2a3a6a'), shoes: mat('#d8d8d0'), speed: 1.15, short: 0.88 },
    cleaner: { skin: 'o', hair: '#3a302a', torso: mat('#5a8aa8'), arms: mat('#5a8aa8'), legs: mat('#3a5a78'), shoes: mat('#222'), speed: 0.8, short: 0.92 },
    stranger: { skin: 'x', hair: '#000', torso: mat('#0b0b0d'), arms: mat('#0b0b0d'), legs: mat('#0b0b0d'), shoes: mat('#000'), speed: 1.0, hood: '#0b0b0d', tall: 1.05 },
    double: { skin: 'm', hair: '#15110e', torso: mat('#c89a18'), arms: mat('#c89a18'), legs: mat('#24242a'), shoes: mat('#111'), speed: 1.2, hood: '#c89a18' },
  }[type];
  return L;
}

export class Person {
  constructor(type, anomaly = null, opt = {}) {
    this.type = type; this.an = anomaly; this.L = look(type, anomaly);
    this.x = opt.x ?? 1; this.z = opt.z ?? 30; this.yaw = opt.yaw ?? Math.PI; this.phase = Math.random() * 6;
    this.state = opt.corpse ? 'corpse' : 'walk'; this.t = 0; this.deathT = 0; this.melt = 0;
    this.speed = this.L.speed * (anomaly === 'glide' ? 1.0 : 1);
    this.scaleH = (this.L.short || 1) * (anomaly === 'tall' ? 1.32 : 1) * (this.L.tall || 1);
    this.headYaw = 0; this.spasm = 0; this.pose = opt.pose || Math.random();
    let fv = 'ok';
    if (anomaly === 'smile') fv = 'smile'; if (anomaly === 'black') fv = 'black'; if (anomaly === 'blank') fv = 'blank'; if (anomaly === 'stare' || opt.stare) fv = 'stare';
    this.faceTex = TX(`face${this.L.skin}${fv}`, () => T.face(this.L.skin, fv));
    this.faceVar = fv;
    this.breath = 0;
  }
  setFace(fv) { this.faceVar = fv; this.faceTex = TX(`face${this.L.skin}${fv}`, () => T.face(this.L.skin, fv)); }
  // posizione approssimata della testa (per mira e sguardo)
  headPos() { return [this.x, 1.62 * this.scaleH, this.z]; }
  draw(time, cam) {
    const L = this.L, an = this.an, s = this.scaleH;
    const walking = !this.hang && (this.state === 'walk' || this.state === 'attack' || this.state === 'leave');
    let swing = walking ? Math.sin(this.phase) : 0;
    if (this.state === 'stop') swing = 0;
    let legAmp = 0.55, armAmp = 0.45, bob = walking ? Math.abs(Math.cos(this.phase)) * 0.035 : 0;
    if (an === 'glide') { legAmp = 0; armAmp = 0; bob = 0; }
    let root;
    const dark = this.melt > 0;
    if (this.state === 'corpse' || this.state === 'falling') {
      const k = this.state === 'falling' ? Math.min(1, this.deathT / 0.7) : 1;
      const e = k * k;
      root = M4.chain(M4.trans(this.x, 0.13 * e + (this.lift || 0), this.z), M4.rotY(this.yaw), M4.rotX(-Math.PI / 2 * e), M4.scale(s, s, s));
      swing = 0; bob = 0;
    } else {
      const sy = dark ? Math.max(0.02, 1 - this.melt) : 1;
      const jitter = this.spasm > 0 ? (Math.random() - 0.5) * 0.12 * this.spasm : 0;
      root = M4.chain(M4.trans(this.x + jitter, bob + (this.yOff || 0), this.z), M4.rotY(this.yaw + (an === 'boyBack' ? Math.PI : 0)), M4.scale(s, s * sy, s));
      // appeso al soffitto a testa in giù, che dondola piano
      if (this.hang) { swing = 0; bob = 0; root = M4.chain(M4.trans(this.x, this.hang, this.z), M4.rotY(this.yaw), M4.rotX(Math.sin(time * 0.8) * 0.06), M4.rotZ(Math.PI), M4.scale(s, s, s)); }
    }
    const tint = dark ? { color: [0.15, 0.08, 0.08] } : {};
    const part = (m, mesh, material) => R.draw(mesh, m, Object.assign({}, material, tint));
    const corpse = this.state === 'corpse' || this.state === 'falling';
    const pz = this.pose;
    // gambe
    const limpSide = an === 'limpLeft' ? 1 : -1;
    for (const side of [-1, 1]) {
      let a = swing * legAmp * side;
      if (this.type === 'grandpa' && walking && side === limpSide) a *= 0.3;
      if (corpse) a = side * (0.15 + pz * 0.2);
      const hip = M4.chain(root, M4.trans(side * 0.1, 0.93, 0), corpse ? M4.rotZ(a) : M4.rotX(a));
      part(hip, boxMesh(0.15, 0.46, 0.16), L.legs);
      const knee = M4.chain(hip, M4.trans(0, -0.46, 0), M4.rotX(walking ? Math.max(0, -swing * side) * 0.6 : 0));
      part(knee, boxMesh(0.13, 0.42, 0.14), L.legs);
      part(M4.chain(knee, M4.trans(0, -0.42, 0.04)), boxMesh(0.12, 0.06, 0.26), L.shoes);
    }
    // busto
    const torso = M4.chain(root, M4.trans(0, 0.93, 0), M4.rotX(this.type === 'grandpa' ? 0.12 : 0));
    part(M4.chain(torso, M4.trans(0, 0.62, 0)), boxMesh(0.42, 0.62, 0.24), L.torso);
    if (L.hood) part(M4.chain(torso, M4.trans(0, 0.66, -0.02)), boxMesh(0.44, 0.34, 0.27), { tex: TX('cl' + L.hood, () => T.cloth(L.hood)) });
    // braccia
    const armLen = an === 'longArms' ? 2.1 : 1;
    for (const side of [-1, 1]) {
      let a = -swing * armAmp * side, z = 0;
      if (corpse) { a = 0; z = side * (0.6 + pz * 0.9); }
      let fore = 0.15;
      const busy = this.handBusy(side);
      if (busy === 'push') { a = -1.1; fore = 0.3; }
      if (busy === 'hold') { a = -0.5; fore = 1.1; }
      if (busy === 'phone') { a = -0.4; fore = 1.9; }
      if (busy === 'carry') { a = a * 0.3; }
      const sh = M4.chain(torso, M4.trans(side * 0.27, 0.57, 0), M4.rotZ(side * 0.06 + z), M4.rotX(a));
      part(sh, boxMesh(0.11, 0.32 * armLen, 0.12), L.arms);
      const el = M4.chain(sh, M4.trans(0, -0.32 * armLen, 0), M4.rotX(corpse ? 0 : -fore));
      part(el, boxMesh(0.1, 0.29 * armLen, 0.1), L.arms);
      const hand = M4.chain(el, M4.trans(0, -0.29 * armLen, 0));
      part(hand, boxMesh(0.08, 0.1, 0.09), skin(L.skin));
      if (!corpse || this.type === 'worker') this.drawHandProp(side, hand, part, time);
    }
    // testa
    if (an !== 'noHead' || corpse) {
      let hy = this.headYaw + (an === 'headback' ? Math.PI : 0);
      if (this.spasm > 0) hy += (Math.random() - 0.5) * 1.2 * this.spasm;
      const neck = M4.chain(torso, M4.trans(0, 0.64, 0), corpse ? M4.rotY(this.headYaw) : M4.rotY(hy));
      const hd = M4.chain(neck, M4.trans(0, 0.15, 0));
      part(hd, boxMesh(0.24, 0.27, 0.25, false), skin(L.skin));
      R.draw(faceMesh(), M4.chain(hd, M4.trans(0, 0.0, 0.127)), Object.assign({ tex: this.faceTex }, tint));
      // capelli / berretto
      const hairTex = { tex: TX('hair' + L.hair, () => T.plain(L.hair, 0.6)) };
      part(M4.chain(hd, M4.trans(0, 0.15, -0.01)), boxMesh(0.26, 0.06, 0.27, false), hairTex);
      part(M4.chain(hd, M4.trans(0, 0.06, -0.12)), boxMesh(0.26, 0.2, 0.04, false), hairTex);
      if (L.longHair) part(M4.chain(hd, M4.trans(0, -0.06, -0.12)), boxMesh(0.27, 0.34, 0.05, false), hairTex);
      if (L.cap) part(M4.chain(hd, M4.trans(0, 0.17, 0.03)), boxMesh(0.27, 0.06, 0.33, false), { tex: TX('cl' + L.cap, () => T.cloth(L.cap)) });
      if (L.hood) part(M4.chain(hd, M4.trans(0, 0.05, -0.03)), boxMesh(0.3, 0.34, 0.3, false), { tex: TX('cl' + L.hood, () => T.cloth(L.hood)), noCull: false });
      if (this.type === 'student' && !corpse) part(M4.chain(hd, M4.trans(0, 0.04, 0)), boxMesh(0.3, 0.08, 0.08, false), mat('#ddd'));
      if (this.type === 'builder' && an === 'helmetOn') part(M4.chain(hd, M4.trans(0, 0.17, 0)), boxMesh(0.3, 0.12, 0.32, false), mat('#e8c010'));
    }
    // oggetti sul corpo
    if (this.type === 'student') part(M4.chain(torso, M4.trans(0, 0.55, -0.2)), boxMesh(0.34, 0.4, 0.16), mat(an === 'blueBag' ? '#1a3aa0' : '#b01818'));
    if (this.type === 'stranger' && !corpse) this.drawUmbrella(torso, part, time);
  }
  handBusy(side) {
    const t = this.type, an = this.an;
    if (this.state === 'attack') return 'push';
    if (t === 'mother' && an !== 'strollerAlone') return 'push';
    if (t === 'cleaner') return 'push';
    if (t === 'tourist') return 'hold';
    if (t === 'worker' && side === (an === 'briefLeft' ? 1 : -1)) return 'phone';
    if (t === 'worker') return 'carry';
    if (t === 'grandpa' && side === -1) return 'carry';
    if (t === 'builder' && side === 1 && an !== 'helmetOn') return 'carry';
    if (t === 'boydog' && side === 1) return 'hold';
    return null;
  }
  drawHandProp(side, hand, part, time) {
    const t = this.type, an = this.an;
    if (t === 'worker') {
      const briefSide = an === 'briefLeft' ? -1 : 1;
      if (side === briefSide) part(M4.chain(hand, M4.trans(0, -0.08, 0)), boxMesh(0.09, 0.3, 0.42), mat('#4a2e1a'));
      else part(M4.chain(hand, M4.trans(0, 0.02, 0.05)), boxMesh(0.06, 0.11, 0.015), { tex: TX('phonescr', () => T.glow('#a8d8ff')), emis: 0.9 });
    }
    if (t === 'grandpa' && side === -1) {
      part(M4.chain(hand, M4.trans(0, -0.1, 0)), boxMesh(0.24, 0.3, 0.14), mat('#e8e8e0'));
      if (an !== 'noOnion') { part(M4.chain(hand, M4.trans(0.04, 0.05, 0), M4.rotZ(0.2)), boxMesh(0.04, 0.5, 0.04), mat('#3a8a2a')); part(M4.chain(hand, M4.trans(0.0, -0.18, 0), M4.rotZ(0.2)), boxMesh(0.045, 0.14, 0.045), mat('#eeeedd')); }
    }
    if (t === 'builder' && side === 1 && an !== 'helmetOn') part(M4.chain(hand, M4.trans(0, -0.08, 0)), boxMesh(0.28, 0.14, 0.3), mat('#e8c010'));
    if (t === 'tourist' && side === 1) part(M4.chain(hand, M4.trans(-0.13, 0, 0.02), M4.rotX(-0.3)), boxMesh(0.42, 0.3, 0.01), { tex: TX('mapad', () => T.ad('map')) });
    if (t === 'boydog' && side === 1) part(M4.chain(hand, M4.trans(0, -0.05, 0.1), M4.rotX(0.9)), boxMesh(0.015, 0.7, 0.015), mat('#c01010'));
  }
  drawUmbrella(torso, part, time) {
    const m = M4.chain(torso, M4.trans(0.3, 0.1, 0.12), M4.rotZ(0.15));
    part(m, boxMesh(0.06, 0.95, 0.06), mat('#050507'));
    part(M4.chain(m, M4.trans(0, -0.95, 0)), boxMesh(0.03, 0.12, 0.03), mat('#555'));
  }
}

// cane, passeggino, carrello: oggetti che accompagnano
export function drawCompanion(p, time) {
  const t = p.type, an = p.an;
  const fw = [-Math.sin(p.yaw) * -1, -Math.cos(p.yaw) * -1];
  const dirx = Math.sin(p.yaw), dirz = Math.cos(p.yaw);
  const walking = p.state === 'walk' || p.state === 'leave';
  if (t === 'mother' && p.state !== 'corpse' && p.state !== 'falling') {
    const base = M4.chain(M4.trans(p.x + dirx * 0.75, 0, p.z + dirz * 0.75), M4.rotY(p.yaw));
    const m = mat('#2a2a30'), c = mat('#5a3a4a');
    R.draw(boxMesh(0.5, 0.35, 0.7, false), M4.chain(base, M4.trans(0, 0.55, 0)), c);
    R.draw(boxMesh(0.52, 0.35, 0.4, false), M4.chain(base, M4.trans(0, 0.85, -0.12), M4.rotX(-0.3)), c);
    R.draw(boxMesh(0.04, 0.6, 0.04, false), M4.chain(base, M4.trans(-0.22, 0.75, -0.42), M4.rotX(0.4)), m);
    R.draw(boxMesh(0.04, 0.6, 0.04, false), M4.chain(base, M4.trans(0.22, 0.75, -0.42), M4.rotX(0.4)), m);
    for (const sx of [-0.24, 0.24]) for (const sz of [-0.28, 0.28]) R.draw(cylMesh(0.09, 0.05), M4.chain(base, M4.trans(sx, 0.11, sz), M4.rotZ(Math.PI / 2), M4.rotY(walking ? -time * 6 : 0)), m);
  }
  if (t === 'cleaner' && p.state !== 'corpse' && p.state !== 'falling') {
    const base = M4.chain(M4.trans(p.x + dirx * 0.7, 0, p.z + dirz * 0.7), M4.rotY(p.yaw));
    R.draw(boxMesh(0.5, 0.5, 0.6, false), M4.chain(base, M4.trans(0, 0.45, 0)), mat('#d8c020'));
    R.draw(cylMesh(0.16, 0.3), M4.chain(base, M4.trans(0, 0.95, 0.1)), mat('#2a5aa8'));
    R.draw(boxMesh(0.03, 1.2, 0.03, false), M4.chain(base, M4.trans(0.18, 0.95, -0.15), M4.rotX(0.2)), mat('#888'));
  }
  if (t === 'boydog' && p.state !== 'corpse' && p.state !== 'falling') {
    const ph = p.phase * 1.6;
    const base = M4.chain(M4.trans(p.x + dirx * 1.0 + 0.25, 0, p.z + dirz * 1.0), M4.rotY(p.yaw));
    const fur = mat('#d8c8a8');
    R.draw(boxMesh(0.2, 0.18, 0.45, false), M4.chain(base, M4.trans(0, 0.3, 0)), fur);
    if (an !== 'dogHeadless') { R.draw(boxMesh(0.16, 0.16, 0.18, false), M4.chain(base, M4.trans(0, 0.42, 0.28)), fur); R.draw(boxMesh(0.06, 0.06, 0.08, false), M4.chain(base, M4.trans(0, 0.4, 0.4)), mat('#222')); }
    else R.draw(boxMesh(0.12, 0.08, 0.04, false), M4.chain(base, M4.trans(0, 0.36, 0.23)), mat('#6a0808'));
    for (const sx of [-0.07, 0.07]) for (const sz of [-0.16, 0.16]) R.draw(boxMesh(0.05, 0.22, 0.05), M4.chain(base, M4.trans(sx, 0.24, sz), M4.rotX(walking ? Math.sin(ph + sx * 20 + sz * 10) * 0.5 : 0)), fur);
    R.draw(boxMesh(0.04, 0.04, 0.2), M4.chain(base, M4.trans(0, 0.36, -0.22), M4.rotX(-0.8 + Math.sin(time * 12) * 0.3)), fur);
  }
}
