// Texture procedurali: metropolitana coreana, cartelli, pubblicità inventate, volti
const KR = '"Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
let seed = 1337;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function grime(g, w, h, amt = 0.25, streaks = true) {
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 40 * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
  if (streaks) for (let i = 0; i < 18 * amt * 4; i++) {
    const x = rnd() * w, y = rnd() * h * 0.6, l = rnd() * h * 0.6;
    const gr = g.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(0.3, `rgba(50,40,25,${0.15 * amt + 0.05})`); gr.addColorStop(1, 'rgba(40,30,20,0)');
    g.fillStyle = gr; g.fillRect(x, y, 1 + rnd() * 3, l);
  }
}
function text(g, s, x, y, size, color, weight = 700, align = 'center', font = KR) {
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
}

export const T = {
  trainSide(faces) { // fianco del treno: argento, fascia verde, finestrini (256x128 = 10 m x 3 m)
    const [c, g] = cv(256, 128);
    g.fillStyle = '#9aa0a2'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#0d7a3e'; g.fillRect(0, 86, 256, 10); g.fillStyle = '#d8dcd8'; g.fillRect(0, 96, 256, 3);
    for (let i = 0; i < 4; i++) {
      const x = 12 + i * 62; g.fillStyle = '#20282c'; g.fillRect(x, 26, 44, 40);
      g.fillStyle = 'rgba(255,250,220,0.35)'; g.fillRect(x, 26, 44, 40);
      if (faces) { // volti pallidi premuti sul vetro
        for (let f = 0; f < 3; f++) { const fx = x + 4 + f * 13, fy = 36 + (f % 2) * 6; g.fillStyle = '#d8d0c4'; g.fillRect(fx, fy, 11, 14); g.fillStyle = '#000'; g.fillRect(fx + 2, fy + 4, 3, 3); g.fillRect(fx + 7, fy + 4, 3, 3); g.fillRect(fx + 3, fy + 10, 5, 2); }
      } else if (rnd() < 0.5) { g.fillStyle = '#3a3a40'; g.fillRect(x + 14 + rnd() * 10, 44, 12, 22); g.fillRect(x + 17 + rnd() * 6, 34, 8, 9); }
    }
    g.fillStyle = '#6a7072'; g.fillRect(0, 0, 3, 128); g.fillRect(253, 0, 3, 128);
    grime(g, 256, 128, 0.3, false); return c;
  },
  clock(ang) { // orologio da banchina: ang = [ore, minuti] in radianti
    const [c, g] = cv(96, 96);
    g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 96, 96);
    g.fillStyle = '#f2eee2'; g.beginPath(); g.arc(48, 48, 42, 0, 7); g.fill();
    g.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillRect(48 + Math.sin(a) * 36 - 2, 48 - Math.cos(a) * 36 - 2, 4, 4); }
    const hand = (a, len, w, col) => { g.save(); g.translate(48, 48); g.rotate(a); g.fillStyle = col; g.fillRect(-w / 2, -len, w, len + 6); g.restore(); };
    hand(ang[0], 22, 5, '#111'); hand(ang[1], 34, 3, '#111'); g.fillStyle = '#a01010'; g.beginPath(); g.arc(48, 48, 4, 0, 7); g.fill();
    return c;
  },
  tunnel() { // cemento scuro della galleria
    const [c, g] = cv(64, 64); g.fillStyle = '#2a2a28'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#222220'; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2);
    grime(g, 64, 64, 1.0); return c;
  },
  seat() { // sedile imbottito blu della metropolitana
    const [c, g] = cv(64, 32); g.fillStyle = '#2a4a8a'; g.fillRect(0, 0, 64, 32);
    g.fillStyle = '#1e3a70'; for (let x = 0; x < 64; x += 9) g.fillRect(x, 0, 1, 32);
    grime(g, 64, 32, 0.4, false); return c;
  },
  carWall() { // pannello interno del vagone
    const [c, g] = cv(64, 64); g.fillStyle = '#c8ccc4'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#b4b8b0'; g.fillRect(0, 62, 64, 2); grime(g, 64, 64, 0.3, false); return c;
  },
  handprints() { // piastrelle del muro coperte di mani insanguinate (256x192)
    const [c, g] = cv(256, 192);
    const wt = T.wallTile(); for (let x = 0; x < 256; x += 128) for (let y = 0; y < 192; y += 128) g.drawImage(wt, x, y, 128, 128);
    const hand = (x, y, sc, rot) => {
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.fillStyle = `rgba(${110 + rnd() * 50},4,4,${0.75 + rnd() * 0.25})`;
      g.beginPath(); g.ellipse(0, 0, 11, 13, 0, 0, 7); g.fill();
      [[-9, -16, -0.4], [-3, -21, -0.1], [3, -21, 0.1], [9, -17, 0.35], [14, -2, 1.1]].forEach(([fx, fy, a]) => { g.save(); g.translate(fx, fy); g.rotate(a); g.fillRect(-2.5, -9, 5, 14); g.restore(); });
      g.fillRect(-3, 8, 6, 14 + rnd() * 30); // colatura
      g.restore();
    };
    for (let i = 0; i < 22; i++) hand(20 + rnd() * 216, 20 + rnd() * 130, 0.8 + rnd() * 0.7, (rnd() - 0.5) * 1.2);
    return c;
  },
  shutter(label) { // serranda metallica a lamelle con cartello
    const [c, g] = cv(128, 192);
    for (let y = 0; y < 192; y += 8) { g.fillStyle = y % 16 ? '#5a5e5c' : '#6c706e'; g.fillRect(0, y, 128, 8); g.fillStyle = '#3a3c3b'; g.fillRect(0, y + 7, 128, 1); }
    g.fillStyle = '#a01810'; g.fillRect(14, 70, 100, 44); g.fillStyle = '#f2ecd8'; g.fillRect(17, 73, 94, 38);
    text(g, '출입금지', 64, 85, 15, '#a01810', 900); text(g, label, 64, 102, 11, '#111', 800, 'center', 'sans-serif');
    grime(g, 128, 192, 0.5); return c;
  },
  rules(title, lines) { // cartello giallo con le regole, appeso nel corridoio (256x320)
    const [c, g] = cv(256, 320);
    g.fillStyle = '#f2c21b'; g.fillRect(0, 0, 256, 320);
    g.fillStyle = '#111'; g.fillRect(0, 0, 256, 54);
    text(g, '안내', 128, 18, 18, '#f2c21b', 900); text(g, title, 128, 40, 13, '#f2c21b', 800, 'center', 'sans-serif');
    let y = 78;
    const wrap = s => { const out = []; let cur = ''; g.font = '700 15px sans-serif'; for (const w of s.split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > 206 && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; };
    lines.forEach((s, i) => {
      text(g, String(i + 1), 18, y, 16, '#111', 900, 'center', 'sans-serif');
      for (const r of wrap(s)) { text(g, r, 34, y, 15, '#111', 700, 'left', 'sans-serif'); y += 19; }
      y += 9;
    });
    grime(g, 256, 320, 0.3, false); return c;
  },
  wallTile() { // 1m x 1m, piastrelle 12.5cm
    const [c, g] = cv(128, 128);
    g.fillStyle = '#4a4f47'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = 175 + rnd() * 25 | 0; g.fillStyle = `rgb(${v},${v + 3},${v - 8})`;
      if (rnd() < 0.03) g.fillStyle = '#8e8f80';
      g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x * 16 + 2, y * 16 + 2, 12, 2);
    }
    grime(g, 128, 128, 0.6); return c;
  },
  wallUpper() {
    const [c, g] = cv(128, 128);
    g.fillStyle = '#6c6f6a'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#4c4f4b'; g.fillRect(0, 0, 128, 3); g.fillRect(0, 0, 3, 128);
    for (let i = 0; i < 6; i++) { g.fillStyle = '#3b3d3a'; g.fillRect(10 + i * 20, 10, 2, 2); }
    grime(g, 128, 128, 0.5); return c;
  },
  floor() { // 1.2m: 2x2 lastre di granito
    const [c, g] = cv(128, 128);
    g.fillStyle = '#5b5852'; g.fillRect(0, 0, 128, 128);
    const id = g.getImageData(0, 0, 128, 128), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const r = rnd(); const v = r < 0.08 ? 40 : r > 0.95 ? 150 : 85 + rnd() * 25; d[i] = v; d[i + 1] = v - 2; d[i + 2] = v - 6; }
    g.putImageData(id, 0, 0);
    g.fillStyle = '#2a2826'; g.fillRect(0, 0, 128, 2); g.fillRect(0, 63, 128, 2); g.fillRect(0, 0, 2, 128); g.fillRect(63, 0, 2, 128);
    for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(20,15,10,${0.1 + rnd() * 0.2})`; g.beginPath(); g.ellipse(rnd() * 128, rnd() * 128, 5 + rnd() * 20, 3 + rnd() * 10, rnd() * 3, 0, 7); g.fill(); }
    return c;
  },
  tactile(red) { // pavimentazione tattile gialla (o rossa: anomalia)
    const [c, g] = cv(64, 64);
    g.fillStyle = red ? '#7a1010' : '#b8941a'; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 4; x++) { g.fillStyle = red ? '#9c1a14' : '#d8b233'; g.fillRect(4 + x * 15, 2, 8, 60); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(12 + x * 15, 2, 2, 60); }
    grime(g, 64, 64, 0.8, false); return c;
  },
  ceiling() {
    const [c, g] = cv(64, 64);
    g.fillStyle = '#3c3f3d'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = '#242624'; g.fillRect(x * 8 + 3, y * 8 + 3, 2, 2); }
    g.fillStyle = '#222'; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64);
    grime(g, 64, 64, 0.5, false); return c;
  },
  stripe(station) { // fascia verde linea 2 con testo
    const [c, g] = cv(512, 64);
    g.fillStyle = '#0d7a3e'; g.fillRect(0, 0, 512, 64);
    g.fillStyle = '#e8e8e0'; g.fillRect(0, 0, 512, 4); g.fillRect(0, 60, 512, 4);
    text(g, '2', 30, 32, 30, '#0d7a3e', 900); g.fillStyle = '#e8e8e0'; g.beginPath(); g.arc(30, 32, 18, 0, 7); g.fill(); text(g, '2', 30, 33, 26, '#0d7a3e', 900);
    text(g, station.kr, 140, 26, 26, '#f0f0e8', 700); text(g, station.en, 140, 48, 14, '#cfe8d8', 500, 'center', 'sans-serif');
    text(g, '시청 City Hall  ◀', 330, 32, 16, '#f0f0e8', 500); text(g, '▶  을지로 Euljiro', 460, 32, 16, '#f0f0e8', 500);
    grime(g, 512, 64, 0.3, false); return c;
  },
  exitSign(n, v = 'ok') { // cartello giallo sospeso, fronte
    const [c, g] = cv(256, 96);
    g.fillStyle = v === 'red' ? '#a01810' : '#f2c21b'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#111'; g.fillRect(6, 6, 84, 84);
    if (v === 'back') {
      text(g, '되돌아가', 48, 40, 18, '#f2c21b', 900); text(g, '↩', 48, 66, 26, '#f2c21b');
      text(g, '되돌아가 되돌아가', 172, 34, 18, '#111', 900); text(g, 'TURN BACK TURN BACK', 172, 64, 15, '#111', 800, 'center', 'sans-serif');
    } else {
      text(g, String(n), 48, 50, 62, v === 'red' ? '#ff4030' : '#f2c21b', 900, 'center', 'Arial Black, sans-serif');
      text(g, `${n}번 출구`, 168, 34, 28, '#111', 900); text(g, `Exit ${n}  →`, 168, 68, 24, '#111', 800, 'center', 'sans-serif');
    }
    grime(g, 256, 96, 0.35, false);
    if (v === 'drip') { g.fillStyle = '#7a0606'; g.fillRect(0, 0, 256, 10); for (let i = 0; i < 26; i++) { const x = rnd() * 256; g.fillStyle = rnd() < 0.5 ? '#6a0404' : '#8a0808'; g.fillRect(x, 0, 3 + rnd() * 5, 30 + rnd() * 66); } }
    if (v === 'upside') { const [c2, g2] = cv(256, 96); g2.translate(256, 96); g2.rotate(Math.PI); g2.drawImage(c, 0, 0); return c2; }
    return c;
  },
  glow(color = '#f4f8f0') { const [c, g] = cv(8, 8); g.fillStyle = color; g.fillRect(0, 0, 8, 8); return c; },
  plain(color, noise = 0.3) { const [c, g] = cv(32, 32); g.fillStyle = color; g.fillRect(0, 0, 32, 32); grime(g, 32, 32, noise, false); return c; },
  stationSign(station) {
    const [c, g] = cv(256, 128);
    g.fillStyle = '#efefe8'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#0d7a3e'; g.fillRect(0, 96, 256, 32);
    text(g, station.kr, 128, 40, 46, '#111', 900); text(g, station.en, 128, 78, 18, '#333', 600, 'center', 'sans-serif');
    text(g, '◀ 시청        을지로 ▶', 128, 112, 15, '#fff', 600);
    grime(g, 256, 128, 0.35); return c;
  },
  face(kind = 'm', v = 'ok') { // volto 64x64 su testa cubica
    const [c, g] = cv(64, 64);
    const skins = { m: '#c9a58a', f: '#d8b39a', o: '#b8957c', k: '#d2ae94', x: '#9a9a98' };
    g.fillStyle = skins[kind] || skins.m; g.fillRect(0, 0, 64, 64);
    grime(g, 64, 64, 0.25, false);
    if (v === 'blank') { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(14, 30, 36, 2); return c; }
    const ey = 28;
    if (v === 'dead') { g.fillStyle = '#3a2420'; g.fillRect(16, ey + 2, 10, 2); g.fillRect(38, ey + 2, 10, 2); g.fillStyle = '#5a0a0a'; g.fillRect(24, 48, 16, 3); g.fillRect(30, 50, 4, 14); g.fillStyle = 'rgba(80,0,0,0.5)'; g.fillRect(40, 10, 8, 12); return c; }
    if (v === 'black') { g.fillStyle = '#000'; g.fillRect(14, ey - 3, 12, 9); g.fillRect(38, ey - 3, 12, 9); g.fillStyle = '#300'; g.fillRect(16, ey + 6, 3, 18); g.fillRect(44, ey + 6, 3, 14); }
    else {
      g.fillStyle = '#eee'; g.fillRect(16, ey, 10, 5); g.fillRect(38, ey, 10, 5);
      g.fillStyle = '#1a1210'; g.fillRect(v === 'stare' ? 19 : 20, ey, 4, 5); g.fillRect(v === 'stare' ? 41 : 42, ey, 4, 5);
      g.fillStyle = '#3a2a20'; g.fillRect(15, ey - 5, 12, 2); g.fillRect(37, ey - 5, 12, 2);
    }
    g.fillStyle = 'rgba(80,40,30,0.5)'; g.fillRect(30, 34, 4, 8);
    if (v === 'smile') { g.fillStyle = '#2a0808'; g.fillRect(6, 46, 52, 6); g.fillStyle = '#ddd'; for (let i = 0; i < 12; i++) g.fillRect(7 + i * 4, 46, 3, 2); }
    else { g.fillStyle = '#6a3a32'; g.fillRect(24, 48, 16, 3); }
    if (kind === 'o') { g.fillStyle = 'rgba(60,40,30,0.4)'; g.fillRect(14, 22, 36, 1); g.fillRect(18, 40, 6, 1); g.fillRect(40, 40, 6, 1); }
    return c;
  },
  hairTop(color) { return T.plain(color, 0.5); },
  blood() {
    const [c, g] = cv(128, 128);
    g.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${70 + rnd() * 40 | 0},4,4,1)`; g.beginPath(); g.ellipse(64 + (rnd() - 0.5) * 50, 64 + (rnd() - 0.5) * 50, 10 + rnd() * 26, 8 + rnd() * 20, rnd() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 30; i++) { g.fillStyle = '#4a0303'; g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 1 + rnd() * 3, 0, 7); g.fill(); }
    return c;
  },
  door(v = 'ok') {
    const [c, g] = cv(128, 256);
    g.fillStyle = '#5d625f'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#4a4e4b'; g.fillRect(8, 8, 112, 240);
    g.fillStyle = '#e8e4d0'; g.fillRect(24, 40, 80, 40);
    text(g, '관계자외', 64, 52, 13, '#a01010', 900); text(g, '출입금지', 64, 68, 13, '#a01010', 900);
    text(g, 'STAFF ONLY', 64, 94, 11, '#ddd', 700, 'center', 'sans-serif');
    const kx = v === 'knob' ? 64 : 104; g.fillStyle = '#9a9a90'; g.fillRect(kx - 6, 128, 12, 6); g.fillRect(kx - 3, 124, 6, 14);
    grime(g, 128, 256, 0.6); return c;
  },
  cabinet(kind) {
    const [c, g] = cv(64, 96);
    if (kind === 'fire') { g.fillStyle = '#b01a12'; g.fillRect(0, 0, 64, 96); g.fillStyle = '#dcdcd0'; g.fillRect(6, 6, 52, 22); text(g, '소화기', 32, 13, 11, '#b01a12', 900); text(g, 'FIRE', 32, 23, 9, '#b01a12', 900, 'center', 'sans-serif'); g.fillStyle = '#222'; g.fillRect(8, 34, 48, 56); g.fillStyle = '#c2160e'; g.fillRect(22, 44, 20, 42); }
    else { g.fillStyle = '#1d5a8a'; g.fillRect(0, 0, 64, 96); g.fillStyle = '#e8e8e0'; g.fillRect(6, 6, 52, 22); text(g, '방독면', 32, 13, 11, '#1d5a8a', 900); text(g, 'GAS MASK', 32, 23, 8, '#1d5a8a', 900, 'center', 'sans-serif'); g.fillStyle = '#9fb6c4'; g.fillRect(8, 34, 48, 56); g.fillStyle = '#222'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(20 + i * 12, 60, 5, 0, 7); g.fill(); } }
    grime(g, 64, 96, 0.5); return c;
  },
  vending(v = 'ok') {
    const [c, g] = cv(128, 256);
    g.fillStyle = '#1b3a6b'; g.fillRect(0, 0, 128, 256);
    text(g, '달빛음료', 64, 18, 16, '#fff', 900); text(g, 'MOONLIGHT DRINKS', 64, 34, 9, '#9ec3ff', 700, 'center', 'sans-serif');
    g.fillStyle = '#0a0f1a'; g.fillRect(8, 44, 112, 150);
    const cols = ['#e33', '#3a3', '#fc3', '#39f', '#f8f', '#fff', '#f80', '#7cf'];
    for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) {
      g.fillStyle = v === 'red' ? '#900' : cols[(r * 3 + k) % 8]; g.fillRect(14 + k * 18, 52 + r * 28, 12, 22);
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(15 + k * 18, 54 + r * 28, 2, 18);
    }
    if (v === 'face') { g.fillStyle = '#d8b39a'; g.fillRect(50, 108, 24, 26); g.fillStyle = '#000'; g.fillRect(54, 116, 5, 4); g.fillRect(64, 116, 5, 4); }
    g.fillStyle = '#111'; g.fillRect(20, 206, 88, 30); g.fillStyle = '#3f3'; g.fillRect(96, 200, 10, 4);
    return c;
  },
  ad(kind, v = 'ok', extra) { // pubblicità inventate, 256x160
    const [c, g] = cv(256, 160);
    if (kind === 'clinic') {
      g.fillStyle = '#f3ece6'; g.fillRect(0, 0, 256, 160);
      g.fillStyle = '#e8c9b8'; g.beginPath(); g.ellipse(70, 88, 42, 56, 0, 0, 7); g.fill();
      if (v === 'eyes') { g.fillStyle = '#000'; g.fillRect(50, 70, 12, 8); g.fillRect(80, 70, 12, 8); g.fillStyle = '#fff'; g.fillRect(54 + extra, 72, 3, 3); g.fillRect(84 + extra, 72, 3, 3); }
      else if (v === 'scream') { g.fillStyle = '#000'; g.fillRect(52, 70, 10, 6); g.fillRect(80, 70, 10, 6); g.beginPath(); g.ellipse(70, 115, 14, 22, 0, 0, 7); g.fill(); }
      else { g.fillStyle = '#9b7a6a'; g.fillRect(52, 72, 10, 3); g.fillRect(80, 72, 10, 3); g.fillRect(62, 112, 18, 3); }
      g.strokeStyle = '#c03050'; g.setLineDash([4, 4]); g.lineWidth = 2; g.beginPath(); g.ellipse(70, 88, 50, 64, 0, 0, 7); g.stroke(); g.setLineDash([]);
      text(g, '새얼굴', 182, 46, 34, '#c03050', 900); text(g, '성형외과', 182, 82, 22, '#333', 800);
      text(g, 'NEW FACE CLINIC', 182, 108, 12, '#555', 700, 'center', 'sans-serif');
      text(g, v === 'scream' ? '돌려줘 · GIVE IT BACK' : '당신도 새로워질 수 있습니다', 182, 136, v === 'scream' ? 12 : 10, v === 'scream' ? '#a00' : '#666', 700);
    } else if (kind === 'missing') {
      g.fillStyle = '#efe9d6'; g.fillRect(0, 0, 256, 160);
      text(g, '실종', 64, 30, 34, '#b01010', 900); text(g, 'MISSING', 64, 58, 16, '#b01010', 900, 'center', 'sans-serif');
      g.fillStyle = '#777'; g.fillRect(20, 72, 88, 80);
      if (v === 'you') { g.fillStyle = '#d8a820'; g.fillRect(36, 120, 56, 32); g.fillStyle = '#c9a58a'; g.fillRect(46, 84, 36, 38); g.fillStyle = '#000'; g.fillRect(52, 98, 6, 5); g.fillRect(70, 98, 6, 5); }
      else { g.fillStyle = '#3a3a48'; g.fillRect(36, 120, 56, 32); g.fillStyle = '#c9a58a'; g.fillRect(46, 84, 36, 38); g.fillStyle = '#222'; g.fillRect(52, 98, 6, 4); g.fillRect(70, 98, 6, 4); g.fillRect(46, 80, 36, 8); }
      text(g, v === 'you' ? '당신 · YOU' : '김민준 (34)', 186, 34, 16, '#222', 800);
      text(g, v === 'you' ? '마지막 목격: 이 통로' : '마지막 목격: 망각역', 186, 64, 12, '#333', 600);
      text(g, v === 'you' ? 'Last seen: this corridor' : 'Last seen: Manggak Stn.', 186, 84, 10, '#555', 600, 'center', 'sans-serif');
      text(g, '☎ 112', 186, 118, 22, '#b01010', 900);
    } else if (kind === 'milk') {
      const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#0d1b3a'); gr.addColorStop(1, '#2a4a8a'); g.fillStyle = gr; g.fillRect(0, 0, 256, 160);
      g.fillStyle = '#f4f0d8'; g.beginPath(); g.arc(200, 50, 30, 0, 7); g.fill(); g.fillStyle = '#0d1b3a'; g.beginPath(); g.arc(212, 42, 26, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.fillRect(40, 50, 44, 90); g.fillStyle = '#3a6ad8'; g.fillRect(40, 80, 44, 30);
      text(g, '달빛우유', 150, 110, 26, '#fff', 900); text(g, 'MOONLIGHT MILK', 150, 136, 11, '#bcd', 700, 'center', 'sans-serif');
      if (v === 'corridor') { // il poster mostra il corridoio con una figura
        g.fillStyle = '#111'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#556'; g.beginPath(); g.moveTo(0, 0); g.lineTo(108, 70); g.lineTo(148, 70); g.lineTo(256, 0); g.fill();
        g.fillStyle = '#334'; g.beginPath(); g.moveTo(0, 160); g.lineTo(108, 90); g.lineTo(148, 90); g.lineTo(256, 160); g.fill();
        g.fillStyle = '#000'; g.fillRect(108, 70, 40, 20); g.fillStyle = '#d8a820'; g.fillRect(123, 74, 10, 16); g.fillStyle = '#c9a58a'; g.fillRect(125, 70, 6, 5);
        text(g, '여기 있다 · HERE', 128, 140, 14, '#a00', 900);
      }
    } else if (kind === 'map') {
      g.fillStyle = '#f6f6f0'; g.fillRect(0, 0, 256, 160);
      text(g, '노선도 · ROUTE MAP', 128, 14, 11, '#333', 800);
      const lines = ['#0052a4', '#0d7a3e', '#ef7c1c', '#00a5de', '#996cac'];
      lines.forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(10, 40 + i * 24); for (let x = 10; x < 250; x += 30) g.lineTo(x, 40 + i * 24 + Math.sin(x * 0.03 + i) * 14); g.stroke(); });
      g.fillStyle = v === 'all8' ? '#a00' : '#000'; for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(20 + (i * 47) % 230, 34 + (i * 31) % 120, 3, 0, 7); g.fill(); }
      if (v === 'all8') text(g, '8 8 8 8 8 8 8 8', 128, 150, 14, '#a00', 900, 'center', 'sans-serif');
      else { g.fillStyle = '#e33'; g.beginPath(); g.arc(128, 88, 6, 0, 7); g.fill(); text(g, '현재 위치 You are here', 128, 150, 10, '#e33', 800); }
    }
    grime(g, 256, 160, 0.4); return c;
  },
  led(msg, off = 0, red) {
    const [c, g] = cv(256, 32);
    g.fillStyle = '#060402'; g.fillRect(0, 0, 256, 32);
    g.font = `700 20px ${KR}`; g.fillStyle = red ? '#ff2a10' : '#ff9a1a'; g.textBaseline = 'middle';
    const w = g.measureText(msg).width + 80; const x = 256 - (off % (w + 256));
    g.fillText(msg, x, 17);
    g.fillStyle = 'rgba(0,0,0,0.55)'; for (let i = 0; i < 256; i += 3) g.fillRect(i, 0, 1, 32); for (let i = 0; i < 32; i += 3) g.fillRect(0, i, 256, 1);
    return c;
  },
  cloth(color, pattern) {
    const [c, g] = cv(32, 32); g.fillStyle = color; g.fillRect(0, 0, 32, 32);
    if (pattern === 'vest') { g.fillStyle = '#e8f0e0'; g.fillRect(0, 12, 32, 4); g.fillRect(0, 22, 32, 4); }
    if (pattern === 'suit') { g.fillStyle = '#ddd'; g.fillRect(13, 0, 6, 32); g.fillStyle = '#1b2f6a'; g.fillRect(15, 2, 2, 22); }
    if (pattern === 'uniform') { g.fillStyle = '#eee'; g.fillRect(12, 0, 8, 10); g.fillStyle = '#7a1020'; g.fillRect(14, 4, 4, 10); }
    grime(g, 32, 32, 0.35, false); return c;
  },
  phoneScreen(name) { const [c, g] = cv(32, 64); g.fillStyle = '#9ef'; g.fillRect(0, 0, 32, 64); text(g, '☎', 16, 20, 16, '#003'); text(g, name, 16, 44, 7, '#003', 800, 'center', 'sans-serif'); return c; },
  stairs() { const [c, g] = cv(64, 64); g.fillStyle = '#77736a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d8b233'; g.fillRect(0, 0, 64, 6); grime(g, 64, 64, 0.5, false); return c; },
};
