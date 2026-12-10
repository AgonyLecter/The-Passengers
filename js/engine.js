// THE PASSENGERS — motore WebGL2 minimale in stile PS1 (AgonyApp)
export const M4 = {
  ident() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  trans(x, y, z) { const m = M4.ident(); m[12] = x; m[13] = y; m[14] = z; return m; },
  rotY(a) { const m = M4.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; },
  rotX(a) { const m = M4.ident(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; },
  rotZ(a) { const m = M4.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; },
  scale(x, y, z) { const m = M4.ident(); m[0] = x; m[5] = y; m[10] = z; return m; },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m;
  },
  chain(...ms) { let r = ms[0]; for (let i = 1; i < ms.length; i++) r = M4.mul(r, ms[i]); return r; },
  apply(m, x, y, z) {
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  }
};

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
uniform mat4 uProj, uView, uModel; uniform vec2 uSnap;
out vec3 vW; out vec3 vN; out vec2 vUv; out float vDepth;
void main(){
  vec4 w = uModel * vec4(aPos,1.0); vW = w.xyz;
  vN = normalize(mat3(uModel) * aNor); vUv = aUv;
  vec4 v = uView * w; vDepth = -v.z;
  vec4 p = uProj * v;
  p.xy = floor(p.xy / p.w * uSnap + 0.5) / uSnap * p.w; // jitter dei vertici PS1
  gl_Position = p;
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; in vec2 vUv; in float vDepth;
uniform sampler2D uTex; uniform vec3 uColor; uniform float uEmis, uSpec, uUvScale, uAlpha;
uniform vec3 uLP[14]; uniform vec3 uLC[14]; uniform int uNL;
uniform vec3 uCam, uFog, uAmb; uniform float uFogD;
out vec4 o;
void main(){
  vec4 t = texture(uTex, vUv * uUvScale);
  if (t.a < 0.4) discard;
  vec3 base = t.rgb * uColor;
  vec3 n = normalize(vN); vec3 vd = normalize(uCam - vW);
  vec3 acc = uAmb * base;
  for (int i=0;i<14;i++){ if(i>=uNL) break;
    vec3 L = uLP[i]-vW; float d = length(L); L/=d;
    float at = 1.0/(1.0+0.22*d+0.11*d*d);
    float df = max(dot(n,L),0.0);
    float sp = pow(max(dot(n, normalize(L+vd)),0.0), 40.0)*uSpec;
    acc += (base*df + sp) * uLC[i] * at;
  }
  vec3 col = mix(acc, base*1.4, uEmis);
  float f = exp(-vDepth*uFogD);
  f = mix(f, 1.0, uEmis*0.75);
  col = mix(uFog, col, clamp(f,0.0,1.0));
  o = vec4(col, uAlpha);
}`;

const PVS = `#version 300 es
layout(location=0) in vec2 aP; out vec2 vUv;
void main(){ vUv = aP*0.5+0.5; gl_Position = vec4(aP,0.0,1.0); }`;

const PFS = `#version 300 es
precision highp float;
in vec2 vUv; uniform sampler2D uScene; uniform vec2 uRes; uniform float uTime, uFade, uRed, uDist, uNoise, uWhite;
out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
const float bayer[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main(){
  vec2 uv = vUv;
  float wob = sin(uv.y*40.0+uTime*6.0)*0.003*uDist + (h(vec2(floor(uv.y*90.0), floor(uTime*20.0)))-0.5)*0.02*uDist*step(0.92,h(vec2(floor(uTime*8.0),3.0)));
  uv.x += wob;
  float ca = 0.0015 + 0.004*uDist;
  vec3 c;
  c.r = texture(uScene, uv + vec2(ca,0.0)).r;
  c.g = texture(uScene, uv).g;
  c.b = texture(uScene, uv - vec2(ca,0.0)).b;
  // bagliore finto
  vec3 b = vec3(0.0);
  for(int i=0;i<6;i++){ float a = float(i)*1.047; vec2 off = vec2(cos(a),sin(a))*0.012;
    vec3 s = texture(uScene, uv+off).rgb; b += max(s-0.62,0.0); }
  c += b*0.35;
  c = mix(c, vec3(dot(c,vec3(0.3,0.59,0.11)))*vec3(1.0,0.92,0.85), 0.18);
  float v = smoothstep(1.05, 0.25, length(vUv-0.5)*1.25);
  c *= v;
  c += (h(vUv*uRes + uTime*31.0)-0.5)*(0.05+uNoise);
  c = mix(c, vec3(c.r*1.4+0.12, c.g*0.25, c.b*0.25), uRed);
  c = mix(c, vec3(1.0), uWhite);
  // dithering + quantizzazione a 5 bit
  ivec2 pp = ivec2(gl_FragCoord.xy) % 4;
  float d = (bayer[pp.y*4+pp.x]/16.0 - 0.5)/24.0;
  c = floor((c + d) * 24.0 + 0.5) / 24.0;
  c *= (1.0-uFade);
  o = vec4(c,1.0);
}`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const nm = info.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

// Costruttore di geometrie: scatole con UV in metri, unibili in un'unica mesh
export class Builder {
  constructor() { this.v = []; }
  quad(p0, p1, p2, p3, n, uw, vh, unit) {
    const uv = unit ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [uw, 0], [uw, vh], [0, vh]];
    const P = [p0, p1, p2, p3];
    for (const i of [0, 1, 2, 0, 2, 3]) this.v.push(...P[i], ...n, ...uv[i]);
  }
  // scatola: centro x,y,z dimensioni w,h,d; m = matrice opzionale; faces = sottoinsieme
  box(x, y, z, w, h, d, opt = {}) {
    const m = opt.m, unit = opt.unit, faces = opt.faces || 'xXyYzZ';
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const T = (a, b, c) => m ? M4.apply(m, x + a, y + b, z + c) : [x + a, y + b, z + c];
    const N = (a, b, c) => { if (!m) return [a, b, c]; const r = [m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c]; const l = Math.hypot(...r); return r.map(q => q / l); };
    if (faces.includes('Z')) this.quad(T(-hw, -hh, hd), T(hw, -hh, hd), T(hw, hh, hd), T(-hw, hh, hd), N(0, 0, 1), w, h, unit);
    if (faces.includes('z')) this.quad(T(hw, -hh, -hd), T(-hw, -hh, -hd), T(-hw, hh, -hd), T(hw, hh, -hd), N(0, 0, -1), w, h, unit);
    if (faces.includes('X')) this.quad(T(hw, -hh, hd), T(hw, -hh, -hd), T(hw, hh, -hd), T(hw, hh, hd), N(1, 0, 0), d, h, unit);
    if (faces.includes('x')) this.quad(T(-hw, -hh, -hd), T(-hw, -hh, hd), T(-hw, hh, hd), T(-hw, hh, -hd), N(-1, 0, 0), d, h, unit);
    if (faces.includes('Y')) this.quad(T(-hw, hh, hd), T(hw, hh, hd), T(hw, hh, -hd), T(-hw, hh, -hd), N(0, 1, 0), w, d, unit);
    if (faces.includes('y')) this.quad(T(-hw, -hh, -hd), T(hw, -hh, -hd), T(hw, -hh, hd), T(-hw, -hh, hd), N(0, -1, 0), w, d, unit);
    return this;
  }
  // pannello piatto rivolto verso +Z (prima della rotazione), uv 0..1
  panel(x, y, z, w, h, rotY = 0) {
    const m = M4.mul(M4.trans(x, y, z), M4.rotY(rotY));
    return this.box(0, 0, 0, w, h, 0.001, { m, unit: true, faces: 'Z' });
  }
  cyl(x, y, z, r, h, seg = 8, opt = {}) {
    const m = opt.m;
    const T = (a, b, c) => m ? M4.apply(m, x + a, y + b, z + c) : [x + a, y + b, z + c];
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(a0) * r, s0 = Math.sin(a0) * r, c1 = Math.cos(a1) * r, s1 = Math.sin(a1) * r;
      const nm = [(Math.cos(a0) + Math.cos(a1)) / 2, 0, (Math.sin(a0) + Math.sin(a1)) / 2];
      this.quad(T(c0, -h / 2, s0), T(c1, -h / 2, s1), T(c1, h / 2, s1), T(c0, h / 2, s0), nm, 1, 1, true);
      this.v.push(...T(0, h / 2, 0), 0, 1, 0, .5, .5, ...T(c1, h / 2, s1), 0, 1, 0, 1, 1, ...T(c0, h / 2, s0), 0, 1, 0, 0, 1);
    }
    return this;
  }
}

export class Renderer {
  constructor(canvas) {
    this.c = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 non disponibile');
    this.gl = gl;
    this.main = compile(gl, VS, FS);
    this.post = compile(gl, PVS, PFS);
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    this.quadVao = gl.createVertexArray(); gl.bindVertexArray(this.quadVao);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.lights = []; this.fog = [0.01, 0.015, 0.012]; this.fogD = 0.085; this.amb = [0.05, 0.055, 0.05];
    this.fx = { fade: 0, red: 0, dist: 0, noise: 0, white: 0 };
    this.scale = 0.42; this.whiteTex = this.texFromCanvas(Object.assign(document.createElement('canvas'), { width: 2, height: 2 }), true);
    this.resize();
  }
  resize() {
    const gl = this.gl, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.floor(innerWidth * dpr), H = Math.floor(innerHeight * dpr);
    this.c.width = W; this.c.height = H;
    const ih = Math.max(300, Math.floor(H * this.scale)); const iw = Math.floor(ih * W / H);
    this.iw = iw; this.ih = ih;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.fboTex); gl.deleteRenderbuffer(this.rb); }
    this.fboTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, iw, ih, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, iw, ih);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fboTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  texFromCanvas(cv, nearest = true, old) {
    const gl = this.gl, t = old || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return t;
  }
  mesh(builder) {
    const gl = this.gl, data = new Float32Array(builder.v);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    gl.bindVertexArray(null);
    return { vao, buf, count: data.length / 8 };
  }
  free(mesh) { if (!mesh) return; this.gl.deleteVertexArray(mesh.vao); this.gl.deleteBuffer(mesh.buf); }
  begin(cam) {
    const gl = this.gl, u = this.main.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, this.iw, this.ih);
    gl.clearColor(...this.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.useProgram(this.main.p);
    this.proj = M4.persp(cam.fov, this.iw / this.ih, 0.05, 80);
    this.view = M4.chain(M4.rotX(-cam.pitch), M4.rotZ(-(cam.roll || 0)), M4.rotY(-(cam.yaw + Math.PI)), M4.trans(-cam.x, -cam.y, -cam.z));
    gl.uniformMatrix4fv(u.uProj, false, this.proj); gl.uniformMatrix4fv(u.uView, false, this.view);
    gl.uniform2f(u.uSnap, this.iw / 2, this.ih / 2);
    gl.uniform3f(u.uCam, cam.x, cam.y, cam.z);
    gl.uniform3fv(u.uFog, this.fog); gl.uniform1f(u.uFogD, this.fogD); gl.uniform3fv(u.uAmb, this.amb);
    const L = this.lights.slice(0, 14), P = new Float32Array(42), C = new Float32Array(42);
    L.forEach((l, i) => { P.set(l.p, i * 3); C.set(l.c.map(q => q * l.i), i * 3); });
    gl.uniform3fv(u.uLP, P); gl.uniform3fv(u.uLC, C); gl.uniform1i(u.uNL, L.length);
    gl.uniform1i(u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
  }
  viewSpace(on) { // per le mani del giocatore: disegna in spazio camera
    const gl = this.gl;
    gl.uniformMatrix4fv(this.main.u.uView, false, on ? M4.ident() : this.view);
    gl.uniform3f(this.main.u.uCam, 0, 0, 0);
    if (on) gl.clear(gl.DEPTH_BUFFER_BIT);
  }
  draw(mesh, model, mat) {
    const gl = this.gl, u = this.main.u;
    gl.uniformMatrix4fv(u.uModel, false, model || IDENT);
    gl.bindTexture(gl.TEXTURE_2D, mat.tex || this.whiteTex);
    gl.uniform3fv(u.uColor, mat.color || ONE);
    gl.uniform1f(u.uEmis, mat.emis || 0); gl.uniform1f(u.uSpec, mat.spec || 0);
    gl.uniform1f(u.uUvScale, mat.uv || 1); gl.uniform1f(u.uAlpha, 1);
    if (mat.noCull) gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    if (mat.noCull) gl.enable(gl.CULL_FACE);
  }
  end(time) {
    const gl = this.gl, u = this.post.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.c.width, this.c.height);
    gl.disable(gl.DEPTH_TEST); gl.useProgram(this.post.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fboTex); gl.uniform1i(u.uScene, 0);
    gl.uniform2f(u.uRes, this.iw, this.ih); gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uFade, this.fx.fade); gl.uniform1f(u.uRed, this.fx.red); gl.uniform1f(u.uDist, this.fx.dist);
    gl.uniform1f(u.uNoise, this.fx.noise); gl.uniform1f(u.uWhite, this.fx.white);
    gl.bindVertexArray(this.quadVao); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.bindVertexArray(null);
  }
}
const IDENT = M4.ident(); const ONE = new Float32Array([1, 1, 1]);
