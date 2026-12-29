/* PULSO · versão 2 · o corredor.
   Um anel de corredor (como na Ghost Gallery): parede de fora à direita, parede de dentro à esquerda.
   A câmera anda por um só valor, s (metros de caminhada): s < 0 é o lado de fora, 0..L é o corredor, > L é a sala.
   Medidas em metros. Espaço ilustrativo: não reproduz nenhum prédio real. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const R = 18, RIN = 12.2, H = 5, RC = 15.1;
export const PORTA = [0, -0.62, -1.62, -2.62, -3.62]; // ângulo de cada portal
export const L = -PORTA[4] * RC;
const VAO = [13.3, 16.9, 3.7]; // abertura dos portais: raio de dentro, raio de fora, altura
const SALA = { d: 6.2, raio: 7, h: 6.6, fundo: 10.6 };  // plenário: centro, raio, altura, parede do fundo
export const VAZIO = .4;                                // da última coluna de quadros até o portal, em ângulo
const LIN = 20, COL = 33, PASSO = 0.115;                // painel: 20 lâmpadas por coluna, uma por voto
const COR = { noite: '#06111D', parede: '#2d4570', escuro: '#0B1D33', latao: '#c8a86b', ouro: '#F5B13D', creme: '#f3e7cd' };
const PARTIDO = { MDB: '#41688f', PDT: '#8d4f3b', PSB: '#54786a', PP: '#6b6690', PL: '#dc9c33' };

const T = (a) => new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)); // para a frente
const N = (a) => new THREE.Vector3(Math.cos(a), 0, Math.sin(a));  // para fora do anel
const UP = new THREE.Vector3(0, 1, 0);
const polar = (a, r, y = 0) => new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
const baseFora = (a, r, y) => new THREE.Matrix4().makeBasis(T(a).negate(), UP, N(a).negate()).setPosition(polar(a, r, y)); // na parede de fora, olhando para dentro
const baseDentro = (a, r, y) => new THREE.Matrix4().makeBasis(T(a), UP, N(a)).setPosition(polar(a, r, y));                  // na parede de dentro, olhando para fora
const basePortal = (a) => new THREE.Matrix4().makeBasis(N(a), UP, T(a).negate());                                            // x = raio, +z = de onde se vem

/* ---------- um único material: luz quente calculada ponto a ponto, sem sombra projetada ---------- */
const VERT = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec3 vC;
void main(){
  mat4 m = modelMatrix; vC = vec3(1.);
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
  #endif
  vec4 w = m * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(m) * normal); vU = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */`
#define NL ${'${NL}'}
uniform vec4 uLp[NL]; uniform vec3 uLc[NL];
uniform vec3 uCor, uEmi, uNevoa; uniform float uEspec, uEspelho, uCove, uOp;
#ifdef MAPA
uniform sampler2D uMapa;
#endif
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec3 vC;
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float junta(float x, float passo, float larg){ float d = abs(fract(x / passo + .5) - .5) * passo; float w = fwidth(x); return 1. - smoothstep(larg, larg + w * 1.5, d) * 1.; }
void main(){
  float lado = vW.y < 0. ? -1. : 1.;
  vec3 P = vec3(vW.x, abs(vW.y), vW.z), n = normalize(vN); n.y *= lado;
  if (!gl_FrontFacing) n = -n;
  vec3 cam = vec3(cameraPosition.x, cameraPosition.y * lado, cameraPosition.z), V = normalize(cam - P);
  vec3 alb = uCor * vC; float a = uOp, esp = uEspec;
  #ifdef MAPA
    vec4 tx = texture2D(uMapa, vU);
    #ifdef LETRA
      a *= tx.a;
    #else
      alb *= tx.rgb;
    #endif
  #endif
  #ifdef PAREDE
    alb *= .9 + .2 * ruido(vU * vec2(1.4, .8)) ;
    alb *= .97 + .06 * ruido(vU * 60.);
    float jt = junta(vU.x, 1.5, .006); alb *= 1. - .5 * jt;
    float rod = smoothstep(.17, .16, P.y); alb *= mix(1., .45, rod);
  #endif
  #ifdef PISO
    alb *= .8 + .4 * ruido(vU * vec2(2.2, 2.2)); alb *= .94 + .12 * ruido(vU * 26.);
    float jp = max(junta(vU.x, 1.25, .004), junta(vU.y, 1.45, .004)); alb *= 1. - .55 * jp;
  #endif
  vec3 s = vec3(.030, .045, .066) * (.75 + .5 * n.y);
  vec3 e = vec3(0.);
  for (int i = 0; i < NL; i++){
    vec3 d = uLp[i].xyz - P; float r2 = dot(d, d), ra = uLp[i].w; float w = max(0., 1. - r2 / (ra * ra)); w *= w;
    vec3 l = d / sqrt(r2 + 1e-4); float nl = max(dot(n, l), 0.);
    s += uLc[i] * nl * w / (r2 + .3);
    #ifdef BRILHO
      e += uLc[i] * pow(max(dot(n, normalize(l + V)), 0.), 38.) * w / (r2 * .35 + .6);
    #endif
  }
  #ifdef FRESTA
    // luz que sai pela porta: o raio parte de dentro, atravessa o vão e só então toca o chão
    vec3 F0 = vec3(15.1, 3.3, -3.4); float k = (0. - F0.z) / (P.z - F0.z); vec3 X = F0 + (P - F0) * k; float m = .05 + P.z * .035;
    float vao = smoothstep(${VAO[0].toFixed(2)} - m, ${VAO[0].toFixed(2)} + m, X.x) * smoothstep(${VAO[1].toFixed(2)} + m, ${VAO[1].toFixed(2)} - m, X.x) * smoothstep(${VAO[2].toFixed(2)} + m, ${VAO[2].toFixed(2)} - m, X.y) * step(0., P.z);
    vec3 dF = F0 - P; s += vec3(1., .72, .38) * vao * 190. * max(normalize(dF).y, 0.) / (dot(dF, dF) + .3);
  #endif
  s += vec3(1., .74, .42) * uCove * (exp(-abs(P.y - ${(H - .22).toFixed(2)}) * 3.2) * .55 + exp(-P.y * 7.) * .12);
  vec3 c = alb * s + e * esp + uEmi * vC;
  #ifdef PISO
    float fr = pow(1. - max(dot(V, n), 0.), 3.); a = 1. - mix(.16, .62, fr);
  #endif
  float dist = length(cameraPosition - vW); float nv = 1. - exp(-pow(dist * .034, 1.6));
  c = mix(c, uNevoa, nv);
  if (uEspelho > .5) c *= exp(-P.y * .28);
  c = 1. - exp(-c * 1.5);
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (h21(gl_FragCoord.xy) - .5) / 200.;
}`;

const LAMP_V = /* glsl */`
attribute vec2 aPos; attribute float aOrd; attribute float aTipo; uniform float uTam; varying vec2 vP; varying float vO; varying float vT; varying vec3 vW;
void main(){ vP = position.xy * 2.; vO = aOrd; vT = aTipo; vec4 w = modelMatrix * vec4(aPos + position.xy * uTam, 0., 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// tipo 0: voto (acende em ordem) · 1: apagada (votos a menos que na eleição anterior) · 2: contorno (votos que faltaram)
const LAMP_F = /* glsl */`
uniform float uCheio, uFalta, uTempo, uEspelho, uQ, uHalo; varying vec2 vP; varying float vO; varying float vT; varying vec3 vW;
float h11(float x){ return fract(sin(x * 91.17) * 4375.5); }
void main(){
  float r = length(vP) * uQ, w = fwidth(r) * .8 + .012;
  float nuc = 1. - smoothstep(.30 - w, .30 + w, r), aro = 1. - smoothstep(.035, .035 + w * 1.6, abs(r - .335));
  float dentro = 1. - smoothstep(.36 - w, .36 + w, r);
  vec3 c = vec3(0.); float a = 0.;
  float liga = vT < .5 ? smoothstep(vO, vO + .03, uCheio * 1.03) : 0.;
  float v = .9 + .1 * sin(uTempo * (.5 + h11(vO)) + vO * 400.) ;
  vec3 vidro = vec3(.012, .026, .044), latao = vec3(.42, .30, .14);
  c = vidro * nuc + latao * aro * .30; a = dentro;
  if (vT < .5) {
    vec3 luz = mix(vec3(.95, .44, .11), vec3(2.2, 1.5, .66), 1. - smoothstep(.02, .27, r));
    c = mix(c, luz * nuc * v + latao * aro, liga); c += vec3(1., .5, .13) * exp(-r * r * 4.2) * uHalo * liga * v;
  } else if (vT > 1.5) {
    float ch = smoothstep(vO, vO + .06, uFalta * 1.06);
    c = vidro * nuc * .8 + latao * aro * .16 + vec3(.74, .46, .15) * aro * ch + vec3(1., .55, .16) * exp(-pow(abs(r - .335), 2.) * 30.) * .035 * ch;
  }
  float dist = length(cameraPosition - vW), nv = 1. - exp(-pow(dist * .03, 1.6)); c *= 1. - nv; 
  if (uEspelho > .5) c *= exp(-abs(vW.y) * .28);
  c = 1. - exp(-c * 1.5);
  float borda = 1. - smoothstep(uQ * .8, uQ, length(vP) * uQ); c *= borda;
  gl_FragColor = vec4(c, a * borda);
  #include <colorspace_fragment>
}`;

/* ---------- peças ---------- */
function arcoParede(r, a0, a1, h, paraDentro, y0 = 0, seg = 40) {
  const p = [], n = [], u = [], ix = [], s = paraDentro ? -1 : 1;
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg, c = Math.cos(a), z = Math.sin(a);
    for (const y of [y0, h]) { p.push(r * c, y, r * z); n.push(s * c, 0, s * z); u.push(-a * r, y); }
    if (i < seg) { const k = i * 2; paraDentro ? ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) : ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  return geo(p, n, u, ix);
}
function arcoPlano(r0, r1, a0, a1, y, cima, seg = 40, esc = RC) {
  const p = [], n = [], u = [], ix = [], ny = cima ? 1 : -1;
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg;
    for (const r of [r0, r1]) { p.push(r * Math.cos(a), y, r * Math.sin(a)); n.push(0, ny, 0); u.push(-a * esc, r); }
    if (i < seg) { const k = i * 2; cima ? ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) : ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  return geo(p, n, u, ix);
}
function geo(p, n, u, ix) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  return g;
}
function caixa(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) + p.getZ(i), p.getY(i));
  return g;
}
const junto = (lista) => mergeGeometries(lista.map((g) => (g.index ? g : g)), false);

export async function criaCena({ canvas, F, leve, reduzido }) {
  await Promise.all(['600 80px "Cormorant Garamond"', '500 80px "Cormorant Garamond"', '600 80px "Cormorant Algarismos"', '500 80px "Cormorant Algarismos"', '500 24px Inter', '600 24px Inter'].map((f) => document.fonts.load(f, 'Aã0123')));
  const NL = leve ? 9 : 14;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.autoClear = false;
  renderer.setClearColor(COR.noite, 1);
  const cena = new THREE.Scene(), raiz = new THREE.Group(); cena.add(raiz);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.08, 90);

  const uLuz = { uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) } };
  const uEspelho = { value: 0 }, uTempo = { value: 0 };
  const mat = ({ cor = '#ffffff', emi = '#000000', emiK = 0, espec = 0, cove = 0, op = 1, mapa = null, def = {}, ...resto } = {}) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG.replace('${NL}', NL), defines: { ...def, ...(espec ? { BRILHO: 1 } : {}), ...(mapa ? { MAPA: 1 } : {}) },
    uniforms: { ...uLuz, uEspelho, uCor: { value: new THREE.Color(cor) }, uEmi: { value: new THREE.Color(emi).multiplyScalar(emiK) }, uNevoa: { value: new THREE.Color('#0a1a2b') }, uEspec: { value: espec }, uCove: { value: cove }, uOp: { value: op }, ...(mapa ? { uMapa: { value: mapa } } : {}) }, ...resto,
  });
  const M = {
    parede: mat({ cor: COR.parede, cove: 1, def: { PAREDE: 1 } }),
    fachada: mat({ cor: '#2b426b', def: { PAREDE: 1 } }),
    piso: mat({ cor: '#323b48', espec: .22, transparent: true, def: { PISO: 1 } }),
    pisoFora: mat({ cor: '#5a5142', espec: .2, transparent: true, def: { PISO: 1, FRESTA: 1 } }),
    teto: mat({ cor: '#1f3252', cove: .5 }),
    portal: mat({ cor: '#273d63', cove: .6 }),
    quadroFundo: mat({ cor: '#071524' }),
    latao: mat({ cor: COR.latao, espec: 1.3, emi: '#c8a86b', emiK: .05 }),
    fio: mat({ cor: '#000000', emi: '#ffc877', emiK: 2.4 }),
    fioSuave: mat({ cor: '#000000', emi: '#ffc877', emiK: .9 }),
    movel: mat({ cor: '#16314b', espec: .22 }),
    cadeira: mat({ cor: '#ffffff', espec: .16 }),
  };
  const poe = (g, m, pai = raiz, matriz) => { const o = new THREE.Mesh(g, m); if (matriz) { o.matrixAutoUpdate = false; o.matrix.copy(matriz); } o.frustumCulled = false; pai.add(o); return o; };

  /* ---------- luzes: só posição e cor; o brilho de algumas acompanha a caminhada ---------- */
  const luzes = [];
  const luz = (p, k, raio, cor = [1, .72, .40]) => { const o = { p, k, raio, cor, f: 1 }; luzes.push(o); return o; };

  /* ---------- textos na parede ---------- */
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function letra(txt, fonte, px, alt, tracking = 0) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `${fonte.replace('PX', px + 'px')}`; if (tracking) x.letterSpacing = tracking + 'px';
    const w = Math.ceil(x.measureText(txt).width) + px * .3; c.width = w; c.height = Math.ceil(px * 1.25);
    const y = c.getContext('2d'); y.font = fonte.replace('PX', px + 'px'); if (tracking) y.letterSpacing = tracking + 'px'; y.fillStyle = '#fff'; y.textBaseline = 'alphabetic'; y.fillText(txt, px * .15, px * .95);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    const m = mat({ cor: '#e6cf9c', emi: '#e1c98f', emiK: .34, mapa: t, def: { LETRA: 1 }, transparent: true, depthWrite: false });
    return { g: new THREE.PlaneGeometry((alt * c.width) / c.height, alt), m };
  }

  /* ---------- lâmpadas: uma por voto ---------- */
  function lampadas(pos, tipos, ordens, passo, pai, matriz, halo = .3) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), Q = 1.15; g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 2)); g.setAttribute('aTipo', new THREE.InstancedBufferAttribute(new Float32Array(tipos), 1)); g.setAttribute('aOrd', new THREE.InstancedBufferAttribute(new Float32Array(ordens), 1)); g.instanceCount = tipos.length;
    const m = new THREE.ShaderMaterial({ vertexShader: LAMP_V, fragmentShader: LAMP_F, uniforms: { uCheio: { value: 0 }, uFalta: { value: 0 }, uTempo, uEspelho, uTam: { value: passo * Q * 2 }, uQ: { value: Q }, uHalo: { value: halo } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    return poe(g, m, pai, matriz);
  }
  const sombraTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(2,7,13,.75)'); g.addColorStop(1, 'rgba(2,7,13,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const mSombra = new THREE.MeshBasicMaterial({ map: sombraTex, transparent: true, depthWrite: false });

  /* ---------- portais ---------- */
  function portal(a, altura, pai, { x0 = RIN - .25, x1 = R + .25, m = M.portal, esp = .2 } = {}) {
    const b = basePortal(a), [v0, v1, vh] = VAO;
    poe(junto([caixa(x0, v0, 0, altura, -esp, esp), caixa(v1, x1, 0, altura, -esp, esp), caixa(v0, v1, vh, altura, -esp, esp)]), m, pai, b);
    const e = .035, z = esp + .012, f = [];
    for (const s of [z, -z]) f.push(caixa(v0 - e, v0, 0, vh + e, s - .012, s + .012), caixa(v1, v1 + e, 0, vh + e, s - .012, s + .012), caixa(v0, v1, vh, vh + e, s - .012, s + .012));
    poe(junto(f), M.fio, pai, b);
    return b;
  }

  /* ---------- quadros das escolas: a obra é um girassol com um ponto por voto ---------- */
  const CW = leve ? 330 : 440, CH = CW * 1.25, FW = .8, FH = 1;
  function pintaQuadro(x, ox, oy, w, r, ano) {
    const k = w / 440, v = r.h[ano].v; x.save(); x.translate(ox, oy); x.scale(k, k); x.beginPath(); x.rect(0, 0, 440, 550); x.clip();
    x.fillStyle = '#efe4cc'; x.fillRect(0, 0, 440, 550);
    const g = x.createLinearGradient(0, 0, 0, 550); g.addColorStop(0, 'rgba(255,250,235,.55)'); g.addColorStop(1, 'rgba(190,160,105,.18)'); x.fillStyle = g; x.fillRect(0, 0, 440, 550);
    x.strokeStyle = 'rgba(11,29,51,.28)'; x.lineWidth = 1.5; x.strokeRect(22, 22, 396, 506);
    x.fillStyle = '#12304f'; const GA = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < v; i++) { const rr = 15.2 * Math.sqrt(i + .5), t = i * GA; x.beginPath(); x.arc(220 + rr * Math.cos(t), 196 + rr * Math.sin(t), 5.6, 0, 7); x.fill(); }
    x.fillStyle = '#0B1D33'; x.textBaseline = 'alphabetic'; x.font = '600 104px "Cormorant Algarismos", "Cormorant Garamond"'; x.fillText(String(v), 38, 446); const lw = x.measureText(String(v)).width;
    x.font = '500 19px Inter'; x.fillStyle = 'rgba(11,29,51,.72)'; x.fillText(v === 1 ? 'voto' : 'votos', 38 + lw + 10, 444); x.textAlign = 'right'; x.fillText(ano, 402, 444); x.textAlign = 'left';
    x.font = '600 20px Inter'; x.fillStyle = '#0B1D33'; let lin = '', y = 480; const pal = r.nome.split(' '), out = []; for (const p of pal) { if (x.measureText(lin + p).width > 362 && lin) { out.push(lin.trim()); lin = ''; } lin += p + ' '; } out.push(lin.trim()); out.slice(0, 2).forEach((t) => { x.fillText(t, 38, y); y += 26; });
    x.restore();
  }
  const quadros = []; // {id, ano, a, y, sala}
  function quadrosDoAno(ano, i, pai) {
    const lista = F.escolas.filter((r) => r.h[ano]).sort((p, q) => q.h[ano].v - p.h[ano].v), cols = Math.ceil(lista.length / 3), passo = .09;
    const c = document.createElement('canvas'), px = 5, py = 4; c.width = CW * px; c.height = CH * py; const x = c.getContext('2d');
    const pos = [], nor = [], uvs = [], ix = [], mold = [], som = [], bar = [], inicio = quadros.length, fim = PORTA[i + 1] + VAZIO;
    lista.forEach((r, k) => {
      // a mais forte primeiro: coluna mais perto do portal, de cima para baixo
      const cx = k % px, cy = Math.floor(k / px), a = fim + Math.floor(k / 3) * passo, y = [3.3, 2.14, .98][k % 3];
      pintaQuadro(x, cx * CW, cy * CH, CW, r, ano);
      const b = baseDentro(a, RIN + .10, y), v = new THREE.Vector3(), nn = N(a), o = pos.length / 3;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set((sx * FW) / 2, (sy * FH) / 2, 0).applyMatrix4(b); pos.push(v.x, v.y, v.z); nor.push(nn.x, 0, nn.z); uvs.push((cx + (sx + 1) / 2) / px, 1 - (cy + (1 - sy) / 2) / py); }
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
      const b2 = baseDentro(a, RIN + .05, y), m = .03; mold.push(caixa(-FW / 2 - m, FW / 2 + m, -FH / 2 - m, FH / 2 + m, -.05, .04).applyMatrix4(b2));
      bar.push(caixa(-.2, .2, FH / 2 + .1, FH / 2 + .125, .12, .16).applyMatrix4(b2), caixa(-.008, .008, FH / 2 + .1, FH / 2 + .115, 0, .14).applyMatrix4(b2));
      som.push(new THREE.PlaneGeometry(FW * 1.5, FH * 1.45).translate(.03, -.07, .004).applyMatrix4(baseDentro(a, RIN + .012, y)));
      quadros.push({ id: r.id, ano, a, y, sala: i });
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    poe(junto(som), mSombra, pai); poe(junto(mold), M.latao, pai); poe(junto(bar), M.fioSuave, pai);
    const malha = poe(geo(pos, nor, uvs, ix), mat({ mapa: t, emi: '#efe4cc', emiK: .015 }), pai); malha.userData = { tipo: 'quadro', inicio };
    for (let q = 0; q < 3; q++) luz(polar(fim + .03 + q * .19, RIN + 1.7, 4.4), 5.2, 6.2);
    return malha;
  }

  /* ---------- as quatro salas do corredor ---------- */
  const salas = [], paineis = [], alvos = [];
  F.eleicoes.forEach((e, i) => {
    const g = new THREE.Group(); raiz.add(g); salas.push(g);
    const a0 = PORTA[i], a1 = PORTA[i + 1], sg = i ? 34 : 22;
    poe(arcoParede(R, a1, a0, H, true, 0, sg), M.parede, g); poe(arcoParede(RIN, a1, a0, H, false, 0, sg), M.parede, g);
    poe(arcoPlano(RIN, R, a1, a0, 0, true, sg), M.piso, g).renderOrder = 2; poe(arcoPlano(RIN, R, a1, a0, H, false, sg), M.teto, g);
    poe(junto([arcoParede(R - .05, a1, a0, H - .2, true, H - .235, sg), arcoParede(RIN + .05, a1, a0, H - .2, false, H - .235, sg)]), M.fio, g);
    poe(junto([arcoParede(R - .02, a1, a0, .182, true, .168, sg), arcoParede(RIN + .02, a1, a0, .182, false, .168, sg)]), M.fioSuave, g);
    // painel: mesmo tamanho nas quatro eleições, para comparar de olho
    const ab = i ? a0 - .42 : a0 - .345, BW = COL * PASSO + .3, BH = LIN * PASSO + .3, b = baseFora(ab, R - .19, 1.86), m = .035;
    poe(new THREE.PlaneGeometry(BW * 1.28, BH * 1.3), mSombra, g, baseFora(ab, R - .15, 1.8));
    poe(caixa(-BW / 2, BW / 2, -BH / 2, BH / 2, -.1, 0), M.quadroFundo, g, b);
    poe(junto([caixa(-BW / 2 - m, BW / 2 + m, BH / 2, BH / 2 + m, -.12, .04), caixa(-BW / 2 - m, BW / 2 + m, -BH / 2 - m, -BH / 2, -.12, .04), caixa(-BW / 2 - m, -BW / 2, -BH / 2, BH / 2, -.12, .04), caixa(BW / 2, BW / 2 + m, -BH / 2, BH / 2, -.12, .04), caixa(-1.3, 1.3, BH / 2 + .22, BH / 2 + .26, .3, .36), caixa(-.9, -.885, BH / 2 + .1, BH / 2 + .24, 0, .32), caixa(.885, .9, BH / 2 + .1, BH / 2 + .24, 0, .32)]), M.latao, g, b);
    const antes = i ? F.eleicoes[i - 1].votos : 0, total = Math.max(e.votos, antes), pos = [], tp = [], or = [];
    for (let k = 0; k < total; k++) { const c = Math.floor(k / LIN), l = k % LIN; pos.push((c - (COL - 1) / 2) * PASSO, ((LIN - 1) / 2 - l) * PASSO); tp.push(k < e.votos ? 0 : 1); or.push(k / total); }
    const lam = lampadas(pos, tp, or, PASSO, g, baseFora(ab, R - .2, 1.86)); lam.renderOrder = 3;
    const an = letra(e.ano, '600 PX "Cormorant Algarismos", "Cormorant Garamond"', 240, 1.25, 6); poe(an.g, an.m, g, baseFora(ab, R - .06, 4.07)).renderOrder = 3;
    const brilho = luz(polar(ab, R - 1.7, 1.9), 0, 8.5, [1, .66, .30]);
    luz(polar(ab - .045, R - .75, 4.5), 3.2, 5.5); luz(polar(ab + .045, R - .75, 4.5), 3.2, 5.5);
    luz(polar(a1 + .16, RC + .4, 4.3), 4.6, 7);
    if (i < 3) { // o ano da próxima sala, sobre o portal
      const pb = portal(a1, H, g), t = letra(F.eleicoes[i + 1].ano, '500 PX "Cormorant Algarismos", "Cormorant Garamond"', 200, .95, 8), mm = pb.clone().multiply(new THREE.Matrix4().makeTranslation(RC, 4.28, .215)); poe(t.g, t.m, g, mm).renderOrder = 3;
    }
    paineis.push({ a: ab, y: 1.86, lam, brilho, votos: e.votos });
    if (i) { const q = quadrosDoAno(e.ano, i, g); alvos.push(q); }
  });

  /* ---------- lado de fora ---------- */
  const fora = new THREE.Group(); raiz.add(fora);
  portal(0, 10, fora, { x0: -11, x1: 48, m: M.fachada, esp: .25 });
  { const g = new THREE.PlaneGeometry(60, 26); g.rotateX(-Math.PI / 2); g.translate(18.5, 0, 13); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); poe(g, M.pisoFora, fora).renderOrder = 2; }
  luz(new THREE.Vector3(7.6, 6.8, 1.5), 21, 10); luz(new THREE.Vector3(11.2, 6.8, 1.5), 13, 10); luz(new THREE.Vector3(20.5, 6.6, 1.5), 4.5, 8);
  luz(new THREE.Vector3(15.1, 3.9, -1.4), 5, 7);

  /* ---------- a sala das 15 cadeiras ---------- */
  const sala = new THREE.Group(); sala.matrixAutoUpdate = false; sala.matrix.copy(basePortal(PORTA[4]).multiply(new THREE.Matrix4().makeTranslation(RC, 0, 0))); raiz.add(sala);
  const naSala = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(sala.matrix);
  const gPortal = new THREE.Group(); raiz.add(gPortal);
  { const pb = portal(PORTA[4], SALA.h, gPortal, { x0: RIN - .3, x1: R + .3 }), t = letra(`${F.eleitos.length} cadeiras`, '500 PX "Cormorant Algarismos", "Cormorant Garamond"', 160, .78, 2); poe(t.g, t.m, gPortal, pb.clone().multiply(new THREE.Matrix4().makeTranslation(RC, 4.28, .215))).renderOrder = 3; }
  const lamSala = (() => {
    const gC = (g) => g.translate(0, 0, -SALA.d), meia = Math.atan2(3.25, SALA.d), HS = SALA.h;
    // parede redonda (o eixo +z da sala aponta para o portal; ali fica a abertura)
    poe(gC(arcoParede(SALA.raio, Math.PI / 2 + meia, Math.PI * 2.5 - meia, HS, true, 0, 72)), M.fachada, sala);
    { const g = new THREE.CircleGeometry(SALA.raio + .2, 72); g.rotateX(-Math.PI / 2); gC(g); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); poe(g, M.piso, sala).renderOrder = 2; }
    { const g = new THREE.CircleGeometry(SALA.raio + .2, 72); g.rotateX(Math.PI / 2); gC(g).translate(0, HS, 0); poe(g, M.teto, sala); }
    poe(gC(arcoParede(SALA.raio - .05, Math.PI / 2 + meia, Math.PI * 2.5 - meia, HS - .2, true, HS - .235, 72)), M.fio, sala);
    const zf = -SALA.fundo, lw = Math.sqrt(SALA.raio ** 2 - (SALA.fundo - SALA.d) ** 2) + .1;
    poe(caixa(-lw, lw, 0, HS, zf - .2, zf), M.fachada, sala);

    // a luneta: 794 lâmpadas em meia-lua. As primeiras são os votos de 2024; o contorno é o que faltou
    const alvo = F.conta.alvo, meu = F.votos[2024], fil = 16, r0 = .98, dr = .15, base = 2.42, raios = Array.from({ length: fil }, (_, i) => r0 + i * dr), soma = raios.reduce((s, r) => s + r, 0);
    const qt = raios.map((r) => Math.round((alvo * r) / soma)); let dif = alvo - qt.reduce((s, q) => s + q, 0); for (let i = fil - 1; dif; i = (i || fil) - 1) { qt[i] += Math.sign(dif); dif -= Math.sign(dif); }
    const pts = []; raios.forEach((r, i) => { for (let j = 0; j < qt[i]; j++) { const f = (j + .5) / qt[i], t = Math.PI * (1 - f); pts.push([f, r * Math.cos(t), r * Math.sin(t)]); } });
    pts.sort((p, q) => p[0] - q[0]);
    const ro = r0 + (fil - 1) * dr + .22, ri = r0 - .22, fundo = new THREE.Shape(); fundo.absarc(0, 0, ro, 0, Math.PI, false); fundo.absarc(0, 0, ri, Math.PI, 0, true);
    poe(new THREE.ShapeGeometry(fundo, 64), M.quadroFundo, sala, new THREE.Matrix4().makeTranslation(0, base, zf + .05));
    const arcoL = (r, e) => new THREE.TorusGeometry(r, e, 8, 90, Math.PI);
    poe(junto([arcoL(ro, .045), arcoL(ri, .03), caixa(-ro, -ri, -.05, 0, -.04, .05), caixa(ri, ro, -.05, 0, -.04, .05)]), M.latao, sala, new THREE.Matrix4().makeTranslation(0, base, zf + .06));
    const lam = lampadas(pts.flatMap((p) => [p[1], p[2]]), pts.map((_, i) => (i < meu ? 0 : 2)), pts.map((_, i) => (i < meu ? i / meu : (i - meu) / (alvo - meu))), .138, sala, new THREE.Matrix4().makeTranslation(0, base, zf + .075), .2); lam.renderOrder = 3;
    luz(naSala(-2.6, 6.1, zf + .9), 4, 7); luz(naSala(2.6, 6.1, zf + .9), 3, 7);
    return lam;
  })();
  const brilhoSala = luz(naSala(-1.3, 3.7, -SALA.fundo + 1.6), 0, 9, [1, .66, .30]), brilhoFalta = luz(naSala(1.6, 3.7, -SALA.fundo + 1.6), 0, 8, [1, .74, .36]);

  // cadeiras: 8 atrás, 7 na frente; a do PL fica no meio da fileira da frente, com luz própria
  const cz = -5.55, FILA = [{ r: 3.75, y: .42, de: 8 }, { r: 2.45, y: .0, de: 7 }];
  const porP = (p) => F.eleitos.filter((e) => e.partido === p), maior = F.cadeiras[0].partido, segundo = F.cadeiras[1].partido, resto = F.eleitos.filter((e) => ![maior, segundo, F.partido].includes(e.partido));
  const ordem = [...porP(maior).map((e) => [e, 0]), ...[...porP(segundo), ...porP(F.partido), ...resto].map((e) => [e, 1])];
  const gCad = (() => {
    const rb = (w, h, d, x, y, z, rx = 0) => { const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * .34); if (rx) g.rotateX(rx); return g.translate(x, y, z); };
    return mergeGeometries([rb(.6, .17, .56, 0, .5, .02), rb(.62, .82, .15, 0, .95, -.27, -.13), rb(.11, .3, .52, -.35, .62, 0), rb(.11, .3, .52, .35, .62, 0), rb(.2, .4, .2, 0, .22, 0), rb(.56, .06, .5, 0, .05, 0)]);
  })();
  const cadeiras = new THREE.InstancedMesh(gCad, M.cadeira, ordem.length); cadeiras.frustumCulled = false; sala.add(cadeiras); cadeiras.userData = { tipo: 'cadeira' };
  const lugares = [], sombras = [], corBase = [];
  { const n = [0, 0], q = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1);
    ordem.forEach(([p, f], i) => {
      const { r, y, de } = FILA[f], ab = f ? .30 : .20, t = Math.PI - ab - ((Math.PI - 2 * ab) * n[f]++) / (de - 1), x = r * Math.cos(t), z = cz - r * Math.sin(t);
      q.setFromAxisAngle(UP, Math.atan2(-x, cz - z)); cadeiras.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, e));
      const c = new THREE.Color(PARTIDO[p.partido] || '#7d8ea3'); if (!p.eu && p.partido !== F.partido) c.multiplyScalar(.8); corBase.push(c); cadeiras.setColorAt(i, c);
      sombras.push(new THREE.PlaneGeometry(1.25, 1.1).rotateX(-Math.PI / 2).translate(x, y + .012, z)); lugares.push({ p, x, y, z, fila: f });
    });
    const s = poe(junto(sombras), mSombra, sala); s.renderOrder = 3; }
  { // degrau e bancadas em arco
    const arco = (g) => g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, cz)), a0 = Math.PI + .06, a1 = Math.PI * 2 - .06, solido = (r0, r1, y0, y1) => [arcoParede(r0, a0, a1, y1, true, y0, 48), arcoParede(r1, a0, a1, y1, false, y0, 48), arcoPlano(r0, r1, a0, a1, y1, true, 48)];
    poe(arco(junto(solido(3.02, 4.45, 0, .42))), mat({ cor: '#132c44', side: THREE.DoubleSide }), sala);
    poe(arco(junto([...solido(3.02, 3.14, .42, 1.02), ...solido(1.68, 1.8, 0, .6)])), mat({ cor: '#24425f', espec: .2, side: THREE.DoubleSide }), sala);
    poe(arco(junto([...solido(3.0, 3.2, 1.02, 1.05), ...solido(1.66, 1.86, .6, .63)])), mat({ cor: COR.latao, espec: 1, emi: '#c8a86b', emiK: .08, side: THREE.DoubleSide }), sala);
  }
  const iPL = lugares.findIndex((l) => l.p.partido === F.partido), lPL = lugares[iPL];
  luz(naSala(lPL.x * .85, 3.1, lPL.z + .5), 8, 3.4, [1, .78, .42]); luz(naSala(0, 5.6, cz + .6), 15, 9.5, [1, .8, .56]); luz(naSala(-3.6, 4.6, cz), 5, 6); luz(naSala(3.6, 4.6, cz), 5, 6);
  const feixe = (() => { // feixe de luz sobre a cadeira do PL
    const g = new THREE.CylinderGeometry(.2, .72, 3.7, 40, 1, true).translate(lPL.x, 2.15, lPL.z), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 1 } },
      vertexShader: 'varying vec2 vU; varying vec3 vN2; varying vec3 vV; void main(){ vU = uv; vec4 p = modelViewMatrix * vec4(position,1.); vN2 = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float uK; varying vec2 vU; varying vec3 vN2; varying vec3 vV; void main(){ float f = pow(abs(dot(normalize(vN2), normalize(vV))), 2.2); float y = smoothstep(0., .35, vU.y) * (1. - smoothstep(.55, 1., vU.y)); gl_FragColor = vec4(vec3(1.,.74,.36) * f * (.05 + .10 * y) * uK, 1.); }' });
    const o = poe(g, m, sala); o.renderOrder = 4; return o; })();
  alvos.push(cadeiras);

  /* quadro em alta resolução, só para a escola aberta */
  const hiC = document.createElement('canvas'); hiC.width = 880; hiC.height = 1100; const hiT = new THREE.CanvasTexture(hiC); hiT.colorSpace = THREE.SRGBColorSpace; hiT.anisotropy = aniso;
  const hi = poe(new THREE.PlaneGeometry(FW, FH), mat({ mapa: hiT, emi: '#efe4cc', emiK: .02 }), raiz); hi.matrixAutoUpdate = false; hi.visible = false;

  /* ---------- câmera ---------- */
  const olho = new THREE.Vector3(), dir = new THREE.Vector3();
  function posicao(s, r, y, saida) {
    const a = s < 0 ? 0 : s > L ? PORTA[4] : -s / RC, adv = s < 0 ? s : s > L ? s - L : 0;
    const sa = Math.sin(a), ca = Math.cos(a); saida.set(r * ca + sa * adv, y, r * sa - ca * adv); return a;
  }
  function aplica(p, px, py) {
    const a = posicao(p.s, p.r, p.y, olho), yaw = p.yaw + px * (p.s < -.5 ? 0 : .035), sa = Math.sin(a), ca = Math.cos(a);
    olho.x += ca * px * .16; olho.z += sa * px * .16; olho.y -= py * .06;
    dir.set(Math.cos(yaw) * sa + Math.sin(yaw) * ca, p.tp, -Math.cos(yaw) * ca + Math.sin(yaw) * sa);
    camera.position.copy(olho); camera.up.copy(UP); camera.lookAt(olho.x + dir.x, olho.y + dir.y, olho.z + dir.z);
    camera.fov = p.fov; camera.aspect = tam.w / tam.h; camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -p.sx; camera.projectionMatrix.elements[9] = -p.sy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
  }
  // para onde virar para olhar um ponto
  function mira(s, r, y, alvo) { const o = new THREE.Vector3(), a = posicao(s, r, y, o), v = alvo.clone().sub(o), f = v.dot(T(a)), n = v.dot(N(a)); return { yaw: Math.atan2(n, f), tp: v.y / Math.hypot(f, n) }; }

  /* ---------- tamanho e nitidez ---------- */
  const tam = { w: 1, h: 1 }; let ratio = Math.min(devicePixelRatio || 1, leve ? 1.8 : 1.75), reflexo = true;
  function mede() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; tam.w = w; tam.h = h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); }
  let lento = 0, vistos = 0;
  function vigia(ms) { if (++vistos < 40 || ms > 250) return; lento = ms > 23 ? lento + 1 : Math.max(0, lento - .5); if (lento > 30) { lento = 0; vistos = 0; if (ratio > .8) { ratio = Math.max(.8, ratio * .8); mede(); } else reflexo = false; } }

  /* ---------- desenho ---------- */
  const v4 = new THREE.Vector3();
  function escolheLuzes() {
    for (const l of luzes) { l.d = v4.copy(l.p).sub(camera.position).lengthSq(); // atrás da câmera pesa menos
      v4.normalize(); l.o = l.d * (v4.dot(dir) < -.2 ? 2.2 : 1) - (l.k * l.f > 6 ? 12 : 0); }
    const on = luzes.filter((l) => l.k * l.f > .01).sort((a, b) => a.o - b.o);
    for (let i = 0; i < NL; i++) { const l = on[i], P = uLuz.uLp.value[i], C = uLuz.uLc.value[i]; if (!l) { C.set(0, 0, 0); continue; } const f = l.k * l.f * (1 - THREE.MathUtils.smoothstep(Math.sqrt(l.d), 17, 24)); P.set(l.p.x, l.p.y, l.p.z, l.raio); C.set(l.cor[0] * f, l.cor[1] * f, l.cor[2] * f); }
  }
  function desenha(p, { cheios, luneta, falta, tempo = 0, px = 0, py = 0 }) {
    aplica(p, px, py); uTempo.value = reduzido() ? 0 : tempo;
    paineis.forEach((q, i) => { q.lam.material.uniforms.uCheio.value = cheios[i]; q.brilho.k = 9.5 * (q.votos / F.votos[2016]) * cheios[i]; });
    feixe.material.uniforms.uK.value = 1 - luneta * .75; lamSala.material.uniforms.uCheio.value = luneta; lamSala.material.uniforms.uFalta.value = falta; brilhoSala.k = 4.2 * luneta; brilhoFalta.k = 1.4 * falta;
    const at = p.s < 0 ? -1 : p.s > L ? 4 : PORTA.findIndex((a, i) => i < 4 && -p.s / RC > PORTA[i + 1]);
    salas.forEach((g, i) => (g.visible = i === at || i === at + 1 || (i === at - 1 && p.s > 0))); fora.visible = p.s < 3; sala.visible = gPortal.visible = at >= 3;
    escolheLuzes();
    renderer.clear();
    if (reflexo) { uEspelho.value = 1; raiz.scale.y = -1; for (const m of [M.piso, M.pisoFora]) m.visible = false; renderer.render(cena, camera); renderer.clearDepth(); }
    uEspelho.value = 0; raiz.scale.y = 1; for (const m of [M.piso, M.pisoFora]) m.visible = true; renderer.render(cena, camera);
  }

  /* ---------- apontar e abrir ---------- */
  const raio = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pega(x, y) {
    ndc.set((x / tam.w) * 2 - 1, 1 - (y / tam.h) * 2); raio.setFromCamera(ndc, camera); raio.far = 14;
    for (const o of alvos) { let q = o, ok = true; while (q) { ok &&= q.visible; q = q.parent; } o.userData.ok = ok; }
    const h = raio.intersectObjects(alvos.filter((o) => o.userData.ok), false)[0]; if (!h) return null;
    return h.object.userData.tipo === 'quadro' ? { quadro: h.object.userData.inicio + Math.floor(h.faceIndex / 2) } : { cadeira: h.instanceId };
  }
  function realca(i) { corBase.forEach((c, k) => cadeiras.setColorAt(k, k === i ? c.clone().lerp(new THREE.Color('#fff2d2'), .45).multiplyScalar(1.5) : c)); cadeiras.instanceColor.needsUpdate = true; }
  function abreQuadro(i) {
    if (i == null) { hi.visible = false; return; }
    const q = quadros[i]; pintaQuadro(hiC.getContext('2d'), 0, 0, 880, F.porId[q.id], q.ano); hiT.needsUpdate = true; hi.matrix.copy(baseDentro(q.a, RIN + .104, q.y)); hi.visible = true;
  }
  const naTela = (v) => { const q = v.clone().project(camera); return { x: ((q.x + 1) / 2) * tam.w, y: ((1 - q.y) / 2) * tam.h, frente: q.z < 1 }; };
  const grupos = F.cadeiras.map(({ partido, n }) => { const ls = lugares.filter((l) => l.p.partido === partido), m = (k) => ls.reduce((s, l) => s + l[k], 0) / ls.length, r = ls.length > 1 ? ls[Math.floor((ls.length - 1) / 2)] : ls[0]; return { partido, n, p: naSala(partido === maior ? m('x') * .5 : ls.length > 1 ? m('x') : r.x, (ls[0].fila ? 1.62 : 2.06), ls.length > 1 ? (ls[0].fila ? m('z') : Math.min(...ls.map((l) => l.z))) : r.z) }; });

  mede();
  return { THREE, renderer, camera, tam, mede, vigia, desenha, pega, realca, abreQuadro, mira, naTela, naSala, polar, quadros, lugares, grupos, paineis, lamSala, PARTIDO, get ratio() { return ratio; },
    async aquece(p, e) { salas.forEach((g) => (g.visible = true)); fora.visible = sala.visible = gPortal.visible = true; aplica(p, 0, 0); try { await renderer.compileAsync(cena, camera); } catch { /* compila no primeiro desenho */ } desenha(p, e); } };
}
