/* PULSO · museu da Câmara: um corredor em anel com os quadros de quem se elegeu, em ordem de eleição, e o plenário no fim.
   Serve a qualquer cidade: recebe os grupos já prontos (uma eleição por grupo) e não sabe de quem são.
   Feito para ser calmo: os quadros ficam só na parede de fora, a câmera desliza ao lado dela e só o avanço (s) muda no corredor.
   s em metros de caminhada: s < 0 é o lado de fora, 0..fim é o corredor, depois é o plenário.
   Espaço ilustrativo: não reproduz nenhum prédio real. Parte das peças veio do corredor da versão 2. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const R = 26, RIN = 20.2, H = 4.8, RC = 23.1, RG = 21.2;   // parede de fora, de dentro, altura, eixo do corredor, por onde se anda diante dos quadros
const VAO = { r0: 20.8, r1: 25.4, hs: 3, hc: 1.05 }, VC = (VAO.r0 + VAO.r1) / 2, VL = (VAO.r1 - VAO.r0) / 2; // arco entre as salas
const SALA = { cz: -7.6, raio: 8, h: 6.6, fundo: 13.4 };           // plenário
export const FW = .78, FH = 1.18, GW = 1.22, GH = 1.9;            // quadro pequeno e quadro de quem presidiu
const FS = 1.3, PASSO = .92, YA = 2.27, YB = .985, YG = 1.63;
const COR = { noite: '#06111D', parede: '#2d4570', latao: '#c8a86b' };

const T = (a) => new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)); // para a frente
const N = (a) => new THREE.Vector3(Math.cos(a), 0, Math.sin(a));  // para a parede dos quadros, à esquerda de quem anda
const UP = new THREE.Vector3(0, 1, 0);
const polar = (a, r, y = 0) => new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
const naParede = (a, r, y) => new THREE.Matrix4().makeBasis(T(a), UP, N(a).negate()).setPosition(polar(a, r, y)); // x para a direita de quem olha
const basePortal = (a) => new THREE.Matrix4().makeBasis(N(a).negate(), UP, T(a).negate());                         // x = -raio, +z = de onde se vem

/* onde fica cada quadro na parede, em metros a partir da entrada */
export function distribui(grupos, retrato) {
  let x = 7.4; const arcos = [], G = grupos.map((g, k) => {
    if (k && g.sala !== grupos[k - 1].sala) { x += 1.5; arcos.push(x / R); x += 1.5; } else if (k) x += retrato ? 1.7 : 2.2;
    const q = []; for (const v of g.antes) { q.push({ ...v, ano: g.ano, x: x + GW / 2, y: YG }); x += GW + (retrato ? .34 : .8); } if (g.antes.length) x += retrato ? 1.16 : .7;
    const x0 = x; g.grandes.forEach((p) => { q.push({ ...p, ano: g.ano, x: x + GW / 2, y: YG }); x += GW + .36; }); if (g.grandes.length) x += .1;
    g.pequenos.forEach((p, j) => q.push({ ...p, ano: g.ano, x: x + FW / 2 + Math.floor(j / 2) * PASSO, y: j % 2 ? YB : YA })); x += Math.ceil(g.pequenos.length / 2) * PASSO - (PASSO - FW);
    return { ano: g.ano, q, x0, x1: x };
  });
  return { G, arcos, fim: (x + (retrato ? 2.6 : 4.6)) / R };
}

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
uniform vec3 uCor, uEmi, uNevoa; uniform float uEspec, uEspelho, uCove, uOp, uClaro;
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
    vec3 F0 = vec3(${RC}, 3.3, 3.4); float k = (0. - F0.z) / (P.z - F0.z); vec3 X = F0 + (P - F0) * k; float m = .05 - P.z * .035;
    float xx = (X.x - ${VC.toFixed(3)}) / ${VL.toFixed(3)}, topo = ${VAO.hs.toFixed(2)} + ${VAO.hc.toFixed(2)} * sqrt(max(0., 1. - xx * xx));
    float vao = smoothstep(1. + m * .4, 1. - m * .4, abs(xx)) * smoothstep(topo + m, topo - m, X.y) * step(P.z, 0.);
    vec3 dF = F0 - P; s += vec3(1., .72, .38) * vao * 190. * max(normalize(dF).y, 0.) / (dot(dF, dF) + .3);
  #endif
  s += vec3(1., .74, .42) * uCove * (exp(-abs(P.y - ${(H - .22).toFixed(2)}) * 3.2) * .55 + exp(-P.y * 7.) * .12);
  #ifdef FOTO
    // retrato: a luz da sala só clareia ou escurece; a cor da foto fica como é
    vec3 c = alb * mix(.40, 1., smoothstep(.0, .95, dot(s, vec3(.34, .46, .2)) * uClaro));
  #else
    vec3 c = alb * s + e * esp + uEmi * vC;
  #endif
  #ifdef PISO
    float fr = pow(1. - max(dot(V, n), 0.), 3.); a = 1. - mix(.16, .62, fr);
  #endif
  float dist = length(cameraPosition - vW); float nv = 1. - exp(-pow(dist * .034, 1.6));
  #ifdef FOTO
    c = mix(c, 1. - exp(-uNevoa * 1.5), nv);
  #else
    c = mix(c, uNevoa, nv);
  #endif
  if (uEspelho > .5) c *= exp(-P.y * .28);
  #ifndef FOTO
    c = 1. - exp(-c * 1.5);
  #endif
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (h21(gl_FragCoord.xy) - .5) / 200.;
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
const junto = (lista) => mergeGeometries(lista, false);
/* contorno do arco: jamba, meia elipse, jamba; "e" afasta para fora */
function arcoPts(e = 0, n = 28) { const p = [[-VC - VL - e, 0]]; for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n); p.push([-VC + (VL + e) * Math.cos(t), VAO.hs + (VAO.hc + e) * Math.sin(t)]); } p.push([-VC + VL + e, 0]); return p.map(([x, y]) => new THREE.Vector2(x, y)); }

export async function criaCena({ canvas, grupos, plenario, leve, retrato }) {
  await Promise.all(['600 80px "Cormorant Garamond"', '600 80px "Cormorant Algarismos"', '500 24px Inter'].map((f) => document.fonts.load(f, 'Aã0123')));
  const NL = leve ? 9 : 14, { G, arcos, fim } = distribui(grupos, retrato), L = fim * RC;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.autoClear = false; renderer.setClearColor(COR.noite, 1);
  const cena = new THREE.Scene(), raiz = new THREE.Group(); cena.add(raiz);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.08, 90);

  const uLuz = { uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) } }, uEspelho = { value: 0 };
  const mat = ({ cor = '#ffffff', emi = '#000000', emiK = 0, espec = 0, cove = 0, op = 1, claro = 1, mapa = null, def = {}, ...resto } = {}) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG.replace('${NL}', NL), defines: { ...def, ...(espec ? { BRILHO: 1 } : {}), ...(mapa ? { MAPA: 1 } : {}) },
    uniforms: { ...uLuz, uEspelho, uCor: { value: new THREE.Color(cor) }, uEmi: { value: new THREE.Color(emi).multiplyScalar(emiK) }, uNevoa: { value: new THREE.Color('#0a1a2b') }, uEspec: { value: espec }, uCove: { value: cove }, uOp: { value: op }, uClaro: { value: claro }, ...(mapa ? { uMapa: { value: mapa } } : {}) }, ...resto,
  });
  const M = {
    parede: mat({ cor: COR.parede, cove: 1, def: { PAREDE: 1 } }), fachada: mat({ cor: '#2b426b', def: { PAREDE: 1 } }),
    piso: mat({ cor: '#323b48', espec: .22, transparent: true, def: { PISO: 1 } }), pisoFora: mat({ cor: '#5a5142', espec: .2, transparent: true, def: { PISO: 1, FRESTA: 1 } }),
    teto: mat({ cor: '#1f3252', cove: .5 }), portal: mat({ cor: '#273d63', cove: .6 }), fundo: mat({ cor: '#071524' }),
    latao: mat({ cor: COR.latao, espec: 1.3, emi: '#c8a86b', emiK: .05 }), fio: mat({ cor: '#000000', emi: '#ffc877', emiK: 2.4 }), fioSuave: mat({ cor: '#000000', emi: '#ffc877', emiK: .9 }),
    movel: mat({ cor: '#24425f', espec: .2 }), estrado: mat({ cor: '#132c44' }), couro: mat({ cor: '#6b4a2c', espec: .25 }), cadeira: mat({ cor: '#ffffff', espec: .16 }), vidro: mat({ cor: '#000000', emi: '#f2b765', emiK: .42, side: THREE.DoubleSide }),
  };
  const poe = (g, m, pai = raiz, matriz) => { const o = new THREE.Mesh(g, m); if (matriz) { o.matrixAutoUpdate = false; o.matrix.copy(matriz); } pai.add(o); return o; };
  const luzes = [], luz = (p, k, raio, cor = [1, .74, .44]) => { const o = { p, k, raio, cor }; luzes.push(o); return o; };

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), textura = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const SERIFA = '"Cormorant Algarismos", "Cormorant Garamond"';
  function letra(txt, px, alt, tracking = 0) { // latão em relevo na parede
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = `600 ${px}px ${SERIFA}`; x.font = f; if (tracking) x.letterSpacing = tracking + 'px';
    c.width = Math.ceil(x.measureText(txt).width) + px * .3; c.height = Math.ceil(px * 1.25);
    const y = c.getContext('2d'); y.font = f; if (tracking) y.letterSpacing = tracking + 'px'; y.fillStyle = '#fff'; y.textBaseline = 'alphabetic'; y.fillText(txt, px * .15, px * .95);
    const w = (alt * c.width) / c.height; return { g: new THREE.PlaneGeometry(w, alt), m: mat({ cor: '#e6cf9c', emi: '#e1c98f', emiK: .34, mapa: textura(c), def: { LETRA: 1 }, transparent: true, depthWrite: false }), w };
  }
  const mSombra = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(2,7,13,.75)'); g.addColorStop(1, 'rgba(2,7,13,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }); })();

  /* ---------- arcos ---------- */
  function arco(a, altura, pai, { x0 = -R - .25, x1 = -RIN + .25, m = M.portal, esp = .2 } = {}) {
    const b = basePortal(a), s = new THREE.Shape([new THREE.Vector2(x0, 0), ...arcoPts(), new THREE.Vector2(x1, 0), new THREE.Vector2(x1, altura), new THREE.Vector2(x0, altura)]);
    poe(new THREE.ExtrudeGeometry(s, { depth: esp * 2, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -esp), m, pai, b);
    const f = new THREE.Shape([...arcoPts(.035), ...arcoPts().reverse()]), g = (z) => new THREE.ExtrudeGeometry(f, { depth: .024, bevelEnabled: false }).translate(0, 0, z - .012);
    poe(junto([g(esp + .012), g(-esp - .012)]), M.fio, pai, b); return b;
  }

  /* ---------- quadros: paspatur creme, foto oficial como veio do TSE, nome embaixo ---------- */
  const K = leve ? 300 : 400; // pontos por metro de quadro
  function pinta(x, ox, oy, larg, alt, q, foto) {
    const w = larg * 400, h = alt * 400, grande = larg > 1, m = grande ? 34 : 26, fw = w - 2 * m, fh = fw * (225 / 161), cx = w / 2;
    x.save(); x.translate(ox, oy); x.scale(K / 400, K / 400); x.beginPath(); x.rect(0, 0, w, h); x.clip();
    x.fillStyle = q.vao ? '#0d2036' : '#efe4cc'; x.fillRect(0, 0, w, h);
    const texto = (t, y, f, cor) => { x.font = f; x.fillStyle = cor; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(t, cx, y); };
    const quebra = (t, f, max) => { x.font = f; const L = []; let l = ''; for (const p of t.replace(/ (d[aeo]s?|e) /g, ' $1\u00a0').split(' ')) { if (l && x.measureText(l + ' ' + p).width > max) { L.push(l); l = p; } else l = l ? l + ' ' + p : p; } L.push(l); return L; };
    if (q.vao) { const f = `600 62px ${SERIFA}`, L = quebra(q.vao, f, w - 70); L.forEach((l, i) => texto(l, h * .42 + i * 66, f, '#d9c08a')); quebra('Nenhuma lista pública localizada', '500 27px Inter', w - 90).forEach((l, i) => texto(l, h * .42 + L.length * 66 + 8 + i * 36, '500 27px Inter', '#c3cfdd')); x.restore(); return; }
    x.fillStyle = '#e4d5b3'; x.fillRect(m, m, fw, fh); x.imageSmoothingQuality = 'high';
    if (foto) { const c = q.corte ?? 1, d = fw * (c - 1); x.save(); x.beginPath(); x.rect(m, m, fw, fh); x.clip(); x.drawImage(foto, m - d, m, fw * c, fh * c); x.restore(); }
    else if (!q.foto) { x.font = `600 ${grande ? 210 : 132}px ${SERIFA}`; x.fillStyle = '#744a06'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(q.iniciais, cx, m + fh * .52); }
    x.strokeStyle = 'rgba(11,29,51,.25)'; x.lineWidth = 1.5; x.strokeRect(m, m, fw, fh);
    if (q.mudo) return void x.restore();
    const base = m + fh, sobra = h - base; let px = grande ? 58 : q.sala ? 64 : 44, f = () => `600 ${px}px ${SERIFA}`, L = quebra(q.nome, f(), w - 22); while ((L.length > 2 || L.some((l) => x.measureText(l).width > w - 18)) && px > 28) { px -= 2; L = quebra(q.nome, f(), w - 22); }
    if (!grande && L.length > 1) { px = Math.min(px, q.sala ? 56 : 38); L = quebra(q.nome, f(), w - 22); }
    if (grande) { const u = ((t, f) => { if (!t) return []; let L = quebra(t, f, w - 50); if (L.length > 1) { const n = L.length, eq = (x.measureText(t).width / n) * 1.16; const B = quebra(t, f, eq); if (B.length === n) L = B; } return L; })(q.linha, '500 25px Inter'), cabe = () => L.length * px * .95 + u.length * 32; while (cabe() > sobra - 26 && px > 34) px -= 2; const total = cabe(); let y = base + (sobra - total) / 2 + px * .74; L.forEach((l) => { texto(l, y, f(), '#0b1d33'); y += px * .95; }); y += -px * .95 + 40; u.forEach((l) => { texto(l, y, '500 25px Inter', '#5a4214'); y += 32; }); }
    else L.forEach((l, i) => texto(l, base + sobra / 2 + px * .3 + (i - (L.length - 1) / 2) * px * .88, f(), '#0b1d33'));
    x.restore();
  }
  const alvos = [], quadros = [], pendentes = [];
  function malha(lista, larg, alt, pai, matriz, { moldura = .028, sombra = true, lampada = false } = {}) {
    const col = Math.min(lista.length, larg > 1 ? 3 : 5), lin = Math.ceil(lista.length / col), cw = Math.round(larg * K), ch = Math.round(alt * K), c = document.createElement('canvas'); c.width = cw * col; c.height = ch * lin;
    const x = c.getContext('2d'), pos = [], nor = [], uv = [], ix = [], mol = [], som = [], bar = [], v = new THREE.Vector3(), cel = (k) => [(k % col) * cw, Math.floor(k / col) * ch], inicio = quadros.length;
    lista.forEach((q, k) => {
      const b = matriz(q, k), [ox, oy] = cel(k), nn = new THREE.Vector3(0, 0, 1).transformDirection(b), o = pos.length / 3, w = larg / 2, h = alt / 2, d = moldura; pinta(x, ox, oy, larg, alt, q, null);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(sx * w, sy * h, .05).applyMatrix4(b); pos.push(v.x, v.y, v.z); nor.push(nn.x, nn.y, nn.z); uv.push((ox + ((sx + 1) / 2) * cw) / c.width, 1 - (oy + ((1 - sy) / 2) * ch) / c.height); }
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
      mol.push(...[caixa(-w - d, w + d, h, h + d, -.02, .085), caixa(-w - d, w + d, -h - d, -h, -.02, .085), caixa(-w - d, -w, -h, h, -.02, .085), caixa(w, w + d, -h, h, -.02, .085)].map((g) => g.applyMatrix4(b)));
      if (lampada) bar.push(caixa(-w * .5, w * .5, h + .15, h + .18, .16, .2).applyMatrix4(b), caixa(-.01, .01, h + .15, h + .165, -.02, .18).applyMatrix4(b));
      if (sombra) som.push(new THREE.PlaneGeometry(larg * 1.45, alt * 1.36).translate(.03, -.08, -.03).applyMatrix4(b));
      quadros.push({ ...q, matriz: b, larg, alt });
    });
    const t = textura(c); if (som.length) poe(junto(som), mSombra, pai).renderOrder = 1; poe(junto(mol), M.latao, pai); if (bar.length) poe(junto(bar), M.fioSuave, pai);
    const o = poe(geo(pos, nor, uv, ix), mat({ mapa: t, claro: larg > 1 ? 1.15 : 1.05, def: { FOTO: 1 } }), pai); o.userData = { inicio }; alvos.push(o);
    pendentes.push({ x: lista[0].x ?? 1e4, async carrega() { // as fotos entram depois do primeiro desenho, uma parede por vez
      const f = await Promise.all(lista.map((q) => !q.foto ? null : new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = q.foto; })));
      if (f.some(Boolean)) { lista.forEach((q, k) => { if (f[k]) pinta(x, ...cel(k), larg, alt, q, f[k]); }); t.needsUpdate = true; }
    } });
  }

  /* ---------- o corredor ---------- */
  const cortes = [0, ...arcos, fim], salas = cortes.slice(1).map((a1, i) => {
    const g = new THREE.Group(), a0 = cortes[i], sg = Math.max(12, Math.ceil((a1 - a0) * 34)); raiz.add(g);
    poe(arcoParede(R, a0, a1, H, true, 0, sg), M.parede, g); poe(arcoParede(RIN, a0, a1, H, false, 0, sg), M.parede, g);
    poe(arcoPlano(RIN, R, a0, a1, 0, true, sg), M.piso, g).renderOrder = 2; poe(arcoPlano(RIN, R, a0, a1, H, false, sg), M.teto, g);
    poe(junto([arcoParede(R - .05, a0, a1, H - .2, true, H - .235, sg), arcoParede(RIN + .05, a0, a1, H - .2, false, H - .235, sg)]), M.fio, g);
    poe(junto([arcoParede(R - .02, a0, a1, .182, true, .168, sg), arcoParede(RIN + .02, a0, a1, .182, false, .168, sg)]), M.fioSuave, g);
    if (i < arcos.length) arco(a1, H, g);
    return { g, a0, a1 };
  });
  const bancos = [], respira = () => new Promise((ok) => setTimeout(ok)); // uma parede por vez: a página segue respondendo enquanto a cena é montada
  await respira();
  const anos = [];
  for (const e of G) {
    const { g } = salas.find((s) => e.x0 / R > s.a0 && e.x0 / R < s.a1), base = (q) => naParede(q.x / R, R - .06, q.y), gr = e.q.filter((q) => q.grande), pq = e.q.filter((q) => !q.grande);
    if (gr.length) malha(gr, GW, GH, g, base, { moldura: .05, lampada: true }); if (pq.length) malha(pq, FW, FH, g, base);
    const alt = retrato ? .84 : .9, an = letra(String(e.ano), 260, alt, 6); poe(an.g, an.m, g, naParede((e.x0 + an.w / 2 - alt * .14) / R, R - .05, retrato ? 3.36 : 3.44)).renderOrder = 3; anos.push({ op: an.m.uniforms.uOp, a: polar(e.x0 / R, R, 3.4), b: polar((e.x0 + an.w - alt * .28) / R, R, 3.4) });
    const ini = Math.min(...e.q.map((q) => q.x)), n = Math.max(2, Math.round((e.x1 - ini + .6) / 1.75)); for (let k = 0; k <= n; k++) luz(polar((ini - .3 + ((e.x1 - ini + .3) * k) / n) / R, R - 1.75, 4.15), 6.4, 6.6);
    const ab = (e.x0 + e.x1) / 2 / R, bm = naParede(ab, R - 2.1, 0); bancos.push([g, bm]);
    await respira();
  }
  { const rb = (w, h, d, x, y, z) => new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * .3).translate(x, y, z), por = new Map(); // bancos baixos, abaixo da linha dos quadros
    for (const [g, m] of bancos) { const p = por.get(g) ?? [[], [], []]; p[0].push(rb(1.9, .1, .46, 0, .42, 0).applyMatrix4(m)); p[1].push(caixa(-.8, -.74, 0, .38, -.18, .18).applyMatrix4(m), caixa(.74, .8, 0, .38, -.18, .18).applyMatrix4(m)); p[2].push(new THREE.PlaneGeometry(2.5, .9).rotateX(-Math.PI / 2).translate(0, .012, 0).applyMatrix4(m)); por.set(g, p); }
    for (const [g, [a, b, c]] of por) { poe(junto(a), M.couro, g); poe(junto(b), M.latao, g); poe(junto(c), mSombra, g).renderOrder = 3; } }

  /* ---------- lado de fora ---------- */
  const fora = new THREE.Group(); raiz.add(fora); arco(0, 10, fora, { x0: -58, x1: 4, m: M.fachada, esp: .25 });
  { const g = new THREE.PlaneGeometry(70, 30); g.rotateX(-Math.PI / 2); g.translate(26, 0, -15); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); poe(g, M.pisoFora, fora).renderOrder = 2; }
  luz(new THREE.Vector3(30.6, 6.8, -1.5), 21, 10); luz(new THREE.Vector3(27, 6.8, -1.5), 13, 10); luz(new THREE.Vector3(17.6, 6.6, -1.5), 6, 8); luz(new THREE.Vector3(RC, 3.9, 1.4), 5, 7); luz(new THREE.Vector3(24.4, 4.1, 4.6), 4.5, 7);

  /* ---------- o plenário: quem está na Mesa ao fundo, as outras cadeiras em arco. Os lugares são ilustrativos ---------- */
  await respira();
  const sala = new THREE.Group(); sala.matrixAutoUpdate = false; sala.matrix.copy(basePortal(fim).multiply(new THREE.Matrix4().makeTranslation(-RC, 0, 0))); raiz.add(sala);
  const naSala = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(sala.matrix), abre = (z) => Math.max(...lugares.filter((l) => !l.mesa).map((l) => (Math.abs(l.x) + .46) / (z - l.z))), gPortal = new THREE.Group(); raiz.add(gPortal);
  { const pb = arco(fim, SALA.h, gPortal), t = letra('Plenário', 160, .5, 2); poe(t.g, t.m, gPortal, pb.clone().multiply(new THREE.Matrix4().makeTranslation(-RC, 4.4, .215))).renderOrder = 3; luz(polar(fim - 1.5 / RC, RC, 4.3), 5, 7); }
  const lugares = [], sombras = [], corBase = [], cargos = [], cz = -4.9;
  { const HS = SALA.h, gC = (g) => g.translate(0, 0, SALA.cz), meia = Math.atan2(2.75, -SALA.cz), zf = -SALA.fundo, lw = Math.sqrt(SALA.raio ** 2 - (SALA.fundo + SALA.cz) ** 2) + .1;
    poe(gC(arcoParede(SALA.raio, Math.PI / 2 + meia, Math.PI * 2.5 - meia, HS, true, 0, 80)), M.fachada, sala);
    for (const cima of [true, false]) { const g = new THREE.CircleGeometry(SALA.raio + .2, 80); g.rotateX(cima ? -Math.PI / 2 : Math.PI / 2); gC(g); if (!cima) g.translate(0, HS, 0); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); const o = poe(g, cima ? M.piso : M.teto, sala); if (cima) o.renderOrder = 2; }
    poe(gC(arcoParede(SALA.raio - .05, Math.PI / 2 + meia, Math.PI * 2.5 - meia, HS - .2, true, HS - .235, 80)), M.fio, sala);
    poe(caixa(-lw, lw, 0, HS, zf - .2, zf), M.fachada, sala);
    poe(junto([caixa(-4.6, 4.6, 0, .49, -13.4, -10), caixa(-4.4, 4.4, .49, .97, -13.4, -10.4), caixa(-4.2, 4.2, .97, 1.45, -13.4, -10.8)]), M.estrado, sala);
    poe(junto([caixa(-4.6, 4.6, .47, .495, -10.02, -9.985), caixa(-4.4, 4.4, .95, .975, -10.42, -10.385), caixa(-4.2, 4.2, 1.43, 1.455, -10.82, -10.785)]), M.latao, sala);
    // luneta de vidro sobre a Mesa
    const y0 = retrato ? 4.86 : 4.6, r = retrato ? 1 : 1.22, lun = new THREE.Shape(); lun.absarc(0, 0, r, 0, Math.PI, false); const mm = new THREE.Matrix4().makeTranslation(0, y0, zf + .03); poe(new THREE.ShapeGeometry(lun, 48), M.vidro, sala, mm);
    const raios = [1, 2, 3, 4].map((k) => caixa(.42, r, -.016, .016, 0, .05).applyMatrix4(new THREE.Matrix4().makeRotationZ((Math.PI * k) / 5))), aro = (q, e) => new THREE.TorusGeometry(q, e, 8, 60, Math.PI);
    poe(junto([...raios.map((g) => g.toNonIndexed()), aro(r, .05).toNonIndexed(), aro(.42, .025).toNonIndexed(), caixa(-r - .05, r + .05, -.05, 0, -.02, .06).toNonIndexed()]), M.latao, sala, mm); luz(naSala(0, 5.2, zf + 1.5), 3.2, 6);
    const rot = letra(plenario.titulo, 150, .46, 1); poe(rot.g, rot.m, sala, new THREE.Matrix4().makeTranslation(0, retrato ? 4.46 : 4.18, zf + .03)).renderOrder = 3;
    // mesa comprida, com o cargo de cada lugar na frente
    poe(junto([caixa(-3.15, 3.15, 1.45, 2.13, -11.5, -11.16)]), M.movel, sala); poe(junto([caixa(-3.2, 3.2, 2.13, 2.17, -11.56, -11.1), caixa(-3.15, 3.15, 1.45, 1.48, -11.17, -11.13)]), M.latao, sala);
    plenario.mesa.forEach((q, k) => { const x = (k - 1.5) * 1.34; lugares.push({ q, x, y: 1.45, z: -12.3, mesa: true, giro: 0 }); if (retrato) return; const t = letra(q.cargo, 110, .21, 1), o = poe(t.g, t.m, sala, new THREE.Matrix4().makeTranslation(x, 1.9, -11.135)); o.renderOrder = 3; cargos.push(o); });
    const rest = plenario.cadeiras, um = rest.length <= 8, atras = um ? rest.length : Math.ceil(rest.length * .55), fila = (l, raio, y, ab) => l.forEach((q, k) => { const t = Math.PI - ab - ((Math.PI - 2 * ab) * k) / Math.max(1, l.length - 1), x = raio * Math.cos(t), z = cz - raio * Math.sin(t); lugares.push({ q, x, y, z, giro: Math.atan2(-x, 6 - z) }); });
    if (retrato) { // celular em pé: arquibancada estreita, com quatro cadeiras no máximo por fila, para caber todo mundo
      const F = []; for (let i = 0; i < rest.length;) { const m = F.length % 2 ? 3 : 4; F.push(rest.slice(i, i + m)); i += m; }
      const n = F.length, alt = [0, .4, .98, 1.75, 2.6], z0 = n > 2 ? -6 : -6.4, deg = [], fio = [];
      F.forEach((l, j) => { const r = n - 1 - j, z = z0 - 1.5 * r; l.forEach((q, k) => lugares.push({ q, x: (k - (l.length - 1) / 2) * .98, y: alt[r], z, giro: 0 })); if (alt[r]) { deg.push(caixa(-2.1, 2.1, 0, alt[r], z - .75, z + .75)); fio.push(caixa(-2.1, 2.1, alt[r] - .025, alt[r], z + .75, z + .775)); } });
      if (deg.length) { poe(junto(deg), M.estrado, sala); poe(junto(fio), M.latao, sala); }
    } else if (um) fila(rest, 4, 0, .16); else {
      fila(rest.slice(0, atras), 4.45, .5, .36); // a fila da frente ocupa os vãos da de trás, vistos da porta, para não cobrir nomes
      const O = lugares.filter((l) => !l.mesa).map((l) => l.x / (2.2 - l.z)), meios = O.slice(1).map((v, k) => (v + O[k]) / 2), f = rest.slice(atras), s = (meios.length - f.length) / 2;
      if (s >= 0 && Number.isInteger(s)) f.forEach((q, k) => { let t = Math.PI - .1; while (t > .1 && (2.95 * Math.cos(t)) / (2.2 - cz + 2.95 * Math.sin(t)) < meios[s + k]) t -= .005; const x = 2.95 * Math.cos(t), z = cz - 2.95 * Math.sin(t); lugares.push({ q, x, y: 0, z, giro: Math.atan2(-x, 6 - z) }); }); else fila(f, 2.95, 0, .42);
    }
    if (!um && !retrato) { const at = (g) => g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, cz)), a0 = Math.PI + .02, a1 = Math.PI * 2 - .02; poe(at(junto([arcoParede(3.72, a0, a1, .5, true, 0, 48), arcoParede(5.05, a0, a1, .5, false, 0, 48), arcoPlano(3.72, 5.05, a0, a1, .5, true, 48)])), mat({ cor: '#132c44', side: THREE.DoubleSide }), sala); poe(at(arcoParede(3.7, a0, a1, .5, true, .47, 48)), mat({ cor: COR.latao, espec: 1, emi: '#c8a86b', emiK: .08, side: THREE.DoubleSide }), sala); }
  }
  await respira();
  const gCad = (() => { const rb = (w, h, d, x, y, z, rx = 0) => { const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * .34); if (rx) g.rotateX(rx); return g.translate(x, y, z); }; return mergeGeometries([rb(.66, .17, .56, 0, .5, .02), rb(.7, .92, .15, 0, .98, -.27, -.1), rb(.11, .3, .52, -.38, .62, 0), rb(.11, .3, .52, .38, .62, 0), rb(.2, .4, .2, 0, .22, 0), rb(.56, .06, .5, 0, .05, 0)]); })();
  const cadeiras = new THREE.InstancedMesh(gCad, M.cadeira, lugares.length); cadeiras.frustumCulled = false; sala.add(cadeiras); cadeiras.userData = { cadeira: true }; alvos.push(cadeiras);
  lugares.forEach((l, i) => { l.m = new THREE.Matrix4().compose(new THREE.Vector3(l.x, l.y, l.z), new THREE.Quaternion().setFromAxisAngle(UP, l.giro), new THREE.Vector3(1, 1, 1)); cadeiras.setMatrixAt(i, l.m); const c = new THREE.Color(l.mesa ? '#6b4a2c' : '#2f5480'); corBase.push(c); cadeiras.setColorAt(i, c); sombras.push(new THREE.PlaneGeometry(1.3, 1.15).rotateX(-Math.PI / 2).translate(l.x, l.y + .012, l.z)); });
  poe(junto(sombras), mSombra, sala).renderOrder = 3;
  const inicioSala = quadros.length, comGente = lugares.filter((l) => l.q.nome); // um retrato em cada cadeira
  comGente.sort((a, b) => !!b.mesa - !!a.mesa); { const nm = comGente.filter((l) => l.mesa), nc = comGente.filter((l) => !l.mesa), por = (l, y, z) => l.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, z)), esc = (m, k) => m.multiply(new THREE.Matrix4().makeScale(k, k, k));
    if (nm.length) malha(nm.map((l) => ({ ...l.q, ano: plenario.ano, sala: true })), FW, FS, sala, (_, k) => esc(por(nm[k], retrato ? 1.6 : 1.5, -.12), retrato ? 1.3 : 1.12), { sombra: false }); malha(nc.map((l) => ({ ...l.q, ano: plenario.ano, sala: true, mudo: retrato })), FW, retrato ? 1.04 : FS, sala, (_, k) => esc(por(nc[k], retrato ? 1.26 : 1.34, -.1), retrato ? 1.02 : .92), { sombra: false }); }
  luz(naSala(0, 5.8, -3.6), 26, 11, [1, .82, .6]); luz(naSala(-4.4, 4.8, -4.6), 13, 8); luz(naSala(4.4, 4.8, -4.6), 13, 8); luz(naSala(-2, 4.7, -9.4), 13, 7); luz(naSala(2, 4.7, -9.4), 13, 7);

  await respira();
  /* ---------- realce do quadro escolhido: um filete de luz em volta da moldura ---------- */
  const filete = poe(junto([caixa(-.5, .5, .5, .512, 0, .01), caixa(-.5, .5, -.512, -.5, 0, .01), caixa(-.512, -.5, -.512, .512, 0, .01), caixa(.5, .512, -.512, .512, 0, .01)]), mat({ cor: '#000000', emi: '#ffd48a', emiK: 3 }), raiz); filete.matrixAutoUpdate = false; filete.visible = false; filete.frustumCulled = false;
  function realca(i) { const q = quadros[i]; filete.visible = !!q; if (q) { filete.matrix.copy(q.matriz).multiply(new THREE.Matrix4().makeTranslation(0, 0, .09)).multiply(new THREE.Matrix4().makeScale(q.larg + .13, q.alt + .13, 1)); if (i >= inicioSala) filete.matrix.premultiply(sala.matrix); } }

  /* ---------- câmera ---------- */
  const olho = new THREE.Vector3(), dir = new THREE.Vector3(), tam = { w: 1, h: 1 };
  function posicao(s, r, y, saida) { const a = Math.max(0, Math.min(fim, s / RC)), adv = s < 0 ? s : s > L ? s - L : 0; saida.copy(polar(a, r, y)).addScaledVector(T(a), adv); return a; }
  function aplica(p) {
    const a = posicao(p.s, p.r, p.y, olho); dir.copy(T(a)).multiplyScalar(Math.cos(p.yaw)).addScaledVector(N(a), Math.sin(p.yaw)); dir.y = p.tp;
    camera.position.copy(olho); camera.up.copy(UP); camera.lookAt(olho.x + dir.x, olho.y + dir.y, olho.z + dir.z);
    camera.fov = p.fov; camera.aspect = tam.w / tam.h; camera.updateProjectionMatrix(); camera.projectionMatrix.elements[8] = -p.sx; camera.projectionMatrix.elements[9] = -p.sy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld(); return a;
  }
  const mira = (s, r, y, alvo) => { const o = new THREE.Vector3(), a = posicao(s, r, y, o), v = alvo.clone().sub(o), f = v.dot(T(a)), n = v.dot(N(a)); return { yaw: Math.atan2(n, f), tp: v.y / Math.hypot(f, n) }; };
  const naTela = (p, x) => { aplica(p); return polar(x / R, R, 1.6).project(camera).x; }; // de -1 a 1, onde o ponto x da parede cai na tela
  // onde parar para que o ponto x da parede fique no eixo do olhar
  const diante = (x, r, yaw) => { const sn = Math.sin(yaw), d = -r * sn + Math.sqrt(r * r * sn * sn + R * R - r * r); return (x / R - Math.atan2(d * Math.cos(yaw), r + d * sn)) * RC; };

  /* ---------- tamanho, nitidez e desenho ---------- */
  let ratio = Math.min(devicePixelRatio || 1, leve ? 1.8 : 1.75), reflexo = true, lento = 0, vistos = 0;
  function mede() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; tam.w = w; tam.h = h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); }
  function vigia(ms) { if (++vistos < 40 || ms > 250) return; lento = ms > 23 ? lento + 1 : Math.max(0, lento - .5); if (lento > 30) { lento = 0; vistos = 0; if (ratio > .8) { ratio = Math.max(.8, ratio * .8); mede(); } else reflexo = false; } }
  const v4 = new THREE.Vector3(), sua = THREE.MathUtils.smoothstep, xTela = (p) => { v4.copy(p).applyMatrix4(camera.matrixWorldInverse); return v4.z > -.1 ? 9 : v4.applyMatrix4(camera.projectionMatrix).x; };
  function ajustaAnos(p) { // diante da parede, o ano some antes de ficar cortado pela borda, pela legenda ou pela ficha
    const k = sua(p.yaw, .5, .95), e = -.955 + .655 * sua(p.sx, 0, .3), g = .035 + .065 * sua(p.sx, 0, .3), d = 1 - .62 * sua(-p.sx, 0, .28); for (const n of anos) { const x = xTela(n.a), y = xTela(n.b); n.op.value = 1 - k * (1 - sua(x, e - g, e) * (1 - sua(y, d - .06, d))); }
  }
  function escolheLuzes() {
    for (const l of luzes) { l.d = v4.copy(l.p).sub(camera.position).lengthSq(); v4.normalize(); l.o = l.d * (v4.dot(dir) < -.2 ? 2.2 : 1); }
    const on = luzes.slice().sort((a, b) => a.o - b.o);
    for (let i = 0; i < NL; i++) { const l = on[i], P = uLuz.uLp.value[i], C = uLuz.uLc.value[i]; if (!l) { C.set(0, 0, 0); continue; } const f = l.k * (1 - THREE.MathUtils.smoothstep(Math.sqrt(l.d), 17, 24)); P.set(l.p.x, l.p.y, l.p.z, l.raio); C.set(l.cor[0] * f, l.cor[1] * f, l.cor[2] * f); }
  }
  function desenha(p) {
    const a = aplica(p); for (const s of salas) s.g.visible = s.a1 > a - .5 && s.a0 < a + 1.05; fora.visible = p.s < 6; sala.visible = gPortal.visible = a > fim - 1.05; const c = THREE.MathUtils.smoothstep(p.s, L + 1.4, L + 3.2); cargos.forEach((o) => { o.visible = c > 0; o.material.uniforms.uOp.value = c; }); escolheLuzes(); ajustaAnos(p); renderer.clear();
    if (reflexo) { uEspelho.value = 1; raiz.scale.y = -1; M.piso.visible = M.pisoFora.visible = false; renderer.render(cena, camera); renderer.clearDepth(); }
    uEspelho.value = 0; raiz.scale.y = 1; M.piso.visible = M.pisoFora.visible = true; renderer.render(cena, camera);
  }

  /* ---------- apontar ---------- */
  const raio = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pega(x, y) { // devolve o índice do quadro sob o ponteiro
    ndc.set((x / tam.w) * 2 - 1, 1 - (y / tam.h) * 2); raio.setFromCamera(ndc, camera); raio.far = 18;
    const h = raio.intersectObjects(alvos.filter((o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }), false)[0]; if (!h) return -1;
    if (h.object.userData.cadeira) { const l = lugares[h.instanceId]; return l.q.nome ? inicioSala + comGente.indexOf(l) : -1; }
    const i = h.object.userData.inicio + Math.floor(h.faceIndex / 2); return quadros[i].vao ? -1 : i;
  }

  mede();
  return { G, fim, L, tam, quadros, inicioSala, mede, vigia, desenha, pega, realca, mira, diante, naTela, naSala, abre, mundoSala: sala.matrix, renderer, camera,
    async fotos(x) { pendentes.sort((a, b) => Math.abs(b.x - x) - Math.abs(a.x - x)); while (pendentes.length) { await pendentes.pop().carrega(); await new Promise((ok) => setTimeout(ok, 30)); } },
    async aquece(p) { for (const s of salas) s.g.visible = true; fora.visible = sala.visible = gPortal.visible = true; aplica(p); try { await renderer.compileAsync(cena, camera); } catch { /* compila no primeiro desenho */ } desenha(p); } };
}
