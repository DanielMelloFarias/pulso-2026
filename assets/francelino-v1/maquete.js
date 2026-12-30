/* PULSO · Francelino Amaro, versão 1: a maquete.
   A placa é o contorno oficial do município (malha do IBGE). Cada coluna é um local de votação e a altura é o
   número de votos. Tudo o que a cena mostra vem de window.FRANCELINO; o estado da página vem de window.V1 (pagina.js). */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createStage, keys, screenPoint } from "./stage.js";

const F = window.FRANCELINO, V1 = window.V1, M = V1.marcos;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (t) => t * t * (3 - 2 * t);
const rad = THREE.MathUtils.degToRad;

/* ---------- Do mapa para a mesa: quilômetros a partir do meio das escolas. x = leste, z = sul ---------- */
const lat0 = F.escolas.reduce((s, e) => s + e.lat, 0) / F.escolas.length, lng0 = F.escolas.reduce((s, e) => s + e.lng, 0) / F.escolas.length;
const KX = 111.32 * Math.cos(rad(lat0)), KZ = 110.57;
const km = (lng, lat) => [(lng - lng0) * KX, -(lat - lat0) * KZ];

/* Escolas do Centro ficam a 30 ou 40 metros umas das outras. As bases são afastadas até caberem lado a lado,
   sempre do mesmo jeito (sem sorteio); uma linha fina liga cada base ao ponto verdadeiro. */
const FOLGA = 0.262;
const real = F.escolas.map((e) => km(e.lng, e.lat));
const afastada = real.map((p) => [...p]);
for (let n = 0; n < 900; n++) {
  for (let i = 0; i < afastada.length; i++) for (let j = i + 1; j < afastada.length; j++) {
    const a = afastada[i], b = afastada[j]; let dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz);
    if (d >= FOLGA) continue;
    if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
    const f = ((FOLGA - d) / d) * 0.5; a[0] -= dx * f; a[1] -= dz * f; b[0] += dx * f; b[1] += dz * f;
  }
  if (n < 800) afastada.forEach((p, i) => { p[0] += (real[i][0] - p[0]) * 0.012; p[1] += (real[i][1] - p[1]) * 0.012; });
}
const meio = [0, 1].map((k) => { const v = afastada.map((p) => p[k]).sort((a, b) => a - b); return (v[1] + v[v.length - 2]) / 2; });

/* ---------- Câmera: uma pose por momento. s = tamanho na tela de 1 km ---------- */
const POSES = {
  largo: [
    [0, { s: 0.156, az: -24, el: 34, tx: -2.6, tz: -3.4, ox: -0.15, oy: -0.075, u: 0.0168 }], [M.hero, { s: 0.156, az: -24, el: 34, tx: -2.6, tz: -3.4, ox: -0.15, oy: -0.075, u: 0.0168 }],
    [M.a16, { s: 1.5, az: -30, el: 28, tx: meio[0] - 0.1, tz: meio[1] + 0.05, ox: -0.175, oy: -0.17, u: 0.0215 }], [M.m20, { s: 1.5, az: -26, el: 28, tx: meio[0] - 0.1, tz: meio[1] + 0.05, ox: -0.175, oy: -0.17, u: 0.0215 }],
    [M.a20, { s: 1.52, az: -6, el: 28, tx: meio[0] - 0.05, tz: meio[1], ox: -0.175, oy: -0.17, u: 0.0215 }], [M.m24, { s: 1.52, az: -2, el: 28, tx: meio[0] - 0.05, tz: meio[1], ox: -0.175, oy: -0.17, u: 0.0215 }],
    [M.a24, { s: 1.55, az: 14, el: 31, tx: meio[0], tz: meio[1], ox: -0.175, oy: -0.17, u: 0.0215 }], [M.ex, { s: 1.55, az: 18, el: 31, tx: meio[0], tz: meio[1], ox: -0.175, oy: -0.17, u: 0.0215 }],
    [M.explora, { s: 1.24, az: -34, el: 38, tx: meio[0] - 0.02, tz: meio[1], ox: -0.03, oy: -0.125, u: 0.0185 }], [1, { s: 1.24, az: -34, el: 38, tx: meio[0] - 0.02, tz: meio[1], ox: -0.03, oy: -0.125, u: 0.0185 }],
  ],
  alto: [
    [0, { s: 0.087, az: -42, el: 40, tx: -0.9, tz: -3.9, ox: 0, oy: 0.046, u: 0.0105 }], [M.hero, { s: 0.087, az: -42, el: 40, tx: -0.9, tz: -3.9, ox: 0, oy: 0.046, u: 0.0105 }],
    [M.a16, { s: 0.84, az: -52, el: 30, tx: meio[0] - 0.1, tz: meio[1], ox: 0, oy: -0.24, u: 0.0125 }], [M.m20, { s: 0.84, az: -48, el: 30, tx: meio[0] - 0.1, tz: meio[1], ox: 0, oy: -0.24, u: 0.0125 }],
    [M.a20, { s: 0.84, az: -22, el: 30, tx: meio[0] - 0.1, tz: meio[1], ox: 0, oy: -0.24, u: 0.0125 }], [M.m24, { s: 0.84, az: -18, el: 30, tx: meio[0] - 0.1, tz: meio[1], ox: 0, oy: -0.24, u: 0.0125 }],
    [M.a24, { s: 0.8, az: 14, el: 32, tx: meio[0] + 0.05, tz: meio[1], ox: 0, oy: -0.24, u: 0.0125 }], [M.ex, { s: 0.8, az: 18, el: 32, tx: meio[0] + 0.05, tz: meio[1], ox: 0, oy: -0.24, u: 0.0125 }],
    [M.explora, { s: 0.7, az: 20, el: 40, tx: meio[0] + 0.05, tz: meio[1], ox: 0, oy: 0.09, u: 0.0088 }], [1, { s: 0.7, az: 20, el: 40, tx: meio[0] + 0.05, tz: meio[1], ox: 0, oy: 0.09, u: 0.0088 }],
  ],
};
for (const k in POSES) { // cada propriedade vira uma linha de marcos; o tamanho anda em escala logarítmica para o mergulho ser contínuo
  const l = POSES[k], r = {};
  for (const c of ["s", "az", "el", "tx", "tz", "ox", "oy", "u"]) r[c] = l.map(([p, v]) => [p, c === "s" ? Math.log(v[c]) : v[c]]);
  POSES[k] = r;
}

const COR = { azulA: new THREE.Color("#1a559f"), azulB: new THREE.Color("#4a94ee"), ouroA: new THREE.Color("#c9791a"), ouroB: new THREE.Color("#F5B13D"), queda: "#d95926" };
const cols = [], tinta = { uU: { value: 0.0165 } };
let mundo, placaMat, sol, chaoSombra, contato, pequeno = false, espalha = 1, dist = 10, giro = 0, pAnt = 0, exVal = {}, foco = [0, 0], palco;

/* ---------- Peças ---------- */
function contornoQuadrado(raio = 0.3, passos = 5) { // quadrado de meio-lado 1 com quinas arredondadas
  const pts = [];
  for (const [cx, cz, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= passos; i++) {
    const a = rad(a0 + (90 * i) / passos), nx = Math.cos(a), nz = Math.sin(a);
    pts.push([cx * (1 - raio) + nx * raio, cz * (1 - raio) + nz * raio, nx, nz]);
  }
  return pts;
}
function malha(linhas, tampa) { // linhas: [[y, recuo, ny]] de baixo para cima
  const ring = contornoQuadrado(), n = ring.length, pos = [], nor = [], ind = [];
  for (const [y, rec, ny] of linhas) { const h = Math.sqrt(1 - ny * ny); for (const [x, z, nx, nz] of ring) { pos.push(x - nx * rec, y, z - nz * rec); nor.push(nx * h, ny, nz * h); } }
  for (let l = 0; l < linhas.length - 1; l++) for (let i = 0; i < n; i++) { const a = l * n + i, b = l * n + ((i + 1) % n), c = a + n, d = b + n; ind.push(a, c, b, b, c, d); }
  if (tampa) { const [y, rec] = linhas.at(-1), c0 = pos.length / 3; pos.push(0, y, 0); nor.push(0, 1, 0); for (const [x, z, nx, nz] of ring) { pos.push(x - nx * rec, y, z - nz * rec); nor.push(0, 1, 0); } for (let i = 0; i < n; i++) ind.push(c0, c0 + 1 + ((i + 1) % n), c0 + 1 + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ind); return g;
}
const CH = 0.13; // chanfro do topo, em relação ao meio-lado
const chanfro = Array.from({ length: 6 }, (_, i) => { const a = rad((90 * i) / 5); return [CH * Math.sin(a), CH * (1 - Math.cos(a)), Math.min(0.9999, Math.sin(a))]; });

function matColuna() {
  const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.75 });
  m.userData = { uA: { value: COR.azulA.clone() }, uB: { value: COR.azulB.clone() } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, tinta, m.userData);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAlt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlt = (modelMatrix * vec4(position, 1.)).y;");
    // um risco fino a cada 10 votos, como numa régua
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAlt; uniform float uU; uniform vec3 uA, uB;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb = mix(uA, uB, smoothstep(0., 1.25, vAlt));
        float dz = vAlt / (uU * 10.), lw = fwidth(dz), ris = 1. - smoothstep(lw * .4, lw * 1.5, abs(fract(dz + .5) - .5));
        diffuseColor.rgb *= 1. - .34 * ris * step(.5, dz) * (1. - smoothstep(.12, .3, lw));`);
  };
  m.customProgramCacheKey = () => "coluna";
  return m;
}
function matPlaca(cor, grade) {
  const m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.93, envMapIntensity: 0.5 });
  if (!grade) return m;
  m.userData = { uCid: { value: 0 } };
  m.onBeforeCompile = (s) => { // linhas de 5 km e 1 km na vista geral; 1 km e 250 m na cidade. Medidas de latitude e longitude.
    Object.assign(s.uniforms, m.userData);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vKm; varying float vTopo;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvKm = position; vTopo = step(.9, normal.y);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vKm; varying float vTopo; uniform float uCid;
      float reta(vec2 q, float px) { vec2 w = fwidth(q); vec2 d = abs(fract(q + .5) - .5) / max(w, 1e-5); vec2 l = (1. - smoothstep(px - .5, px + .7, d)) * (1. - smoothstep(.18, .5, w)); return max(l.x, l.y); }
      float grao(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float g5 = reta(vKm.xz / 5., .8), g1 = reta(vKm.xz, .7), gq = reta(vKm.xz * 4., .6);
        float gr = max(g5 * mix(.52, .5, uCid), max(g1 * mix(.24, .46, uCid), gq * .2 * uCid)) * vTopo;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .27, .38), gr);
        diffuseColor.rgb *= .985 + .03 * grao(floor(gl_FragCoord.xy));`);
  };
  return m;
}

function montar({ scene, camera, renderer }) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMappingExposure = 0.94;
  const pm = new THREE.PMREMGenerator(renderer), sala = new RoomEnvironment(); scene.environment = pm.fromScene(sala, 0.05).texture; scene.environmentIntensity = 0.42; pm.dispose();
  scene.fog = new THREE.Fog("#efe9dd", 12.6, 23);
  scene.add(new THREE.HemisphereLight("#e3e9f2", "#e6dfd2", 0.5));
  sol = new THREE.DirectionalLight("#fff4e6", 2.75); sol.position.set(-6.4, 8.6, 3.4); sol.castShadow = true;
  sol.shadow.mapSize.setScalar(innerWidth < 800 ? 2048 : 4096); Object.assign(sol.shadow.camera, { left: -6.4, right: 6.4, top: 6, bottom: -5, near: 1, far: 26 });
  sol.shadow.radius = 5; sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.018; scene.add(sol, sol.target);
  const contra = new THREE.DirectionalLight("#bcd8ff", 0.55); contra.position.set(6, 3.5, -7); scene.add(contra);

  // A placa: três folhas iguais empilhadas, com o recorte do município
  mundo = new THREE.Group(); scene.add(mundo);
  const anel = F.geo.features[0].geometry.coordinates[0].map(([x, y]) => km(x, y)), forma = new THREE.Shape(anel.map(([x, z]) => new THREE.Vector2(x, -z)));
  const folha = new THREE.ExtrudeGeometry(forma, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelOffset: -0.07, bevelSegments: 3, curveSegments: 1 });
  folha.rotateX(-Math.PI / 2); folha.translate(0, -0.41, 0);
  placaMat = matPlaca("#efece5", true);
  [placaMat, matPlaca("#d9d1c2"), matPlaca("#ebe6dc")].forEach((m, i) => { const f = new THREE.Mesh(folha, m); f.position.y = -i * 0.5; f.castShadow = i < 3; f.receiveShadow = true; mundo.add(f); });
  chaoSombra = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: "#6b5636", opacity: 0.2 })); chaoSombra.rotation.x = -Math.PI / 2; chaoSombra.receiveShadow = true; scene.add(chaoSombra);
  { // sombra de contato: a silhueta da placa, desfocada, sobre a mesa
    const n = 512, xs = anel.map((p) => p[0]), zs = anel.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), lx = Math.max(...xs) - x0, lz = Math.max(...zs) - z0, folga = 5, q = document.createElement("canvas"); q.width = q.height = n;
    const c = q.getContext("2d"), X = (x) => ((x - x0 + folga) / (lx + folga * 2)) * n, Z = (z) => ((z - z0 + folga) / (lz + folga * 2)) * n;
    for (const [b, a] of [[26, 0.5], [9, 0.55]]) { c.filter = `blur(${b}px)`; c.fillStyle = `rgba(92,70,38,${a})`; c.beginPath(); anel.forEach(([x, z], i) => c[i ? "lineTo" : "moveTo"](X(x), Z(z))); c.fill(); }
    const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace;
    contato = new THREE.Mesh(new THREE.PlaneGeometry(lx + folga * 2, lz + folga * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); contato.position.set(x0 + lx / 2, -1.43, z0 + lz / 2); mundo.add(contato);
  }

  // As colunas
  const corpoG = malha([[0, 0, 0], [1, 0, 0]]), topoG = malha(chanfro, true), caixaG = malha([[0, 0, 0], [1, 0, 0]], true), baseG = malha(chanfro.map(([y, r, n]) => [y * 0.6, r * 0.6, n]), true);
  const arestas = new THREE.BufferGeometry(); { const q = 0.93, P = []; for (const y of [0, 1]) for (let i = 0; i < 4; i++) { const c = [[q, q], [-q, q], [-q, -q], [q, -q]], a = c[i], b = c[(i + 1) % 4]; if (y) P.push(a[0], y, a[1], b[0], y, b[1]); else P.push(a[0], 0, a[1], a[0], 1, a[1]); } arestas.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); }
  const matBase = new THREE.MeshStandardMaterial({ color: "#dad3c6", roughness: 0.9, envMapIntensity: 0.5 });
  const matVidro = new THREE.MeshStandardMaterial({ color: "#f08a63", transparent: true, opacity: 0, roughness: 0.35, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  const matAresta = new THREE.LineBasicMaterial({ color: COR.queda, transparent: true, opacity: 0 });
  const matLinha = new THREE.MeshBasicMaterial({ color: "#0b1d33", transparent: true, opacity: 0, depthWrite: false }), discoG = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), fitaG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  F.escolas.forEach((e, i) => {
    const mat = matColuna(), g = new THREE.Group();
    const corpo = new THREE.Mesh(corpoG, mat), topo = new THREE.Mesh(topoG, mat), base = new THREE.Mesh(baseG, matBase);
    corpo.castShadow = topo.castShadow = base.castShadow = true; corpo.receiveShadow = topo.receiveShadow = base.receiveShadow = true;
    corpo.userData.id = topo.userData.id = base.userData.id = e.id;
    const vidro = new THREE.Mesh(caixaG, matVidro), aresta = new THREE.LineSegments(arestas, matAresta), ponto = new THREE.Mesh(discoG, matLinha), fita = new THREE.Mesh(fitaG, matLinha);
    vidro.renderOrder = 3; aresta.renderOrder = 4; ponto.renderOrder = fita.renderOrder = 2;
    g.add(base, corpo, topo, vidro, aresta); scene.add(g, ponto, fita);
    cols.push({ e, i, g, mat, corpo, topo, base, vidro, aresta, ponto, fita, ouro: 0, alto: 0, v: { 2016: e.h["2016"]?.v ?? 0, 2020: e.h["2020"]?.v ?? 0, 2024: e.votos } });
    exVal[e.id] = e.votos;
  });
  mundo.userData = { matVidro, matAresta, matLinha };
}

/* ---------- A cada quadro ---------- */
const ordem = [...F.escolas].sort((a, b) => a.lng - b.lng).map((e) => e.id); // as colunas sobem de oeste para leste
function posar({ dt, pointer, reduced, scene, camera, width, height }) {
  if (!width) return;
  const p = V1.p, k = (v) => (reduced ? 1 : 1 - Math.exp(-dt * v)), L = pequeno ? POSES.alto : POSES.largo;
  const s = Math.exp(keys(p, L.s)), cid = keys(p, [[M.hero, 0], [M.a16, 1]]), ex = keys(p, [[M.ex, 0], [M.explora, 1]]);

  // Giro: ponteiro, arraste e botões. Rolar a página devolve a vista ao lugar.
  if (!V1.arrasta && Math.abs(p - pAnt) > 0.0004) V1.giro *= Math.exp(-Math.abs(p - pAnt) * 26);
  pAnt = p; giro += (V1.giro - giro) * k(V1.arrasta ? 22 : 7);
  espalha += ((V1.afastadas ? 1 : 0) - espalha) * k(5);
  const abre = lerp(pequeno ? 3.3 : 2.5, 1, suave(clamp(cid * 1.15))), esp = p < M.ex ? 1 : espalha;

  const px = cols.map((c) => { const a = afastada[c.i], r = real[c.i]; return [meio[0] + (lerp(r[0], a[0], esp) - meio[0]) * abre, meio[1] + (lerp(r[1], a[1], esp) - meio[1]) * abre]; });
  const sel = V1.sel && cols.findIndex((c) => c.e.id === V1.sel), alvo = [keys(p, L.tx), keys(p, L.tz)];
  if (sel >= 0 && ex > 0) { foco[0] += ((px[sel][0] - alvo[0]) * 0.22 - foco[0]) * k(3); foco[1] += ((px[sel][1] - alvo[1]) * 0.22 - foco[1]) * k(3); }
  const T = [alvo[0] + foco[0] * ex, alvo[1] + foco[1] * ex];

  mundo.scale.setScalar(s); mundo.position.set(-T[0] * s, 0, -T[1] * s); chaoSombra.position.y = -1.42 * s; chaoSombra.visible = contato.visible = cid < 0.6;
  placaMat.userData.uCid.value = cid;

  const az = rad(keys(p, L.az)) + giro + pointer.x * 0.07, el = rad(keys(p, L.el) + pointer.y * 2.2), D = dist * (pequeno ? 1 : lerp(1, clamp(1250 / width, 1, 1.18), ex));
  camera.position.set(Math.sin(az) * Math.cos(el) * D, Math.sin(el) * D, Math.cos(az) * Math.cos(el) * D); camera.lookAt(0, 0, 0);
  camera.setViewOffset(width, height, keys(p, L.ox) * width, keys(p, L.oy) * height, width, height);
  V1.D = D; scene.fog.near = D + 2.6; scene.fog.far = D + 13; V1.norte = az; V1.kmPx = (s / (2 * D * Math.tan(rad(camera.fov / 2)))) * height;

  // Alturas: a história anda com a rolagem; na exploração vale o ano escolhido
  const U = keys(p, L.u), lado = lerp(pequeno ? 0.032 : 0.045, pequeno ? 0.082 : 0.142, cid) * lerp(0.34, 1, esp);
  tinta.uU.value = U;
  V1.vidro = (V1.vidro ?? 1) + ((V1.ano === "2024" ? 1 : 0) - (V1.vidro ?? 1)) * k(6);
  const vidroA = keys(p, [[M.m24, 0], [M.m24 + 0.02, 1]]) * (p > M.ex ? lerp(1, V1.vidro ?? 1, ex) : 1);
  const { matVidro, matAresta, matLinha } = mundo.userData;
  matVidro.opacity = 0.27 * vidroA; matAresta.opacity = 0.9 * vidroA; matLinha.opacity = 0.62 * suave(clamp((cid - 0.75) * 4));

  for (const c of cols) {
    const d = (ordem.indexOf(c.e.id) / cols.length) * 0.045, id = c.e.id;
    const historia = p < M.m20 ? keys(p, [[M.hero + d * 0.6, c.v[2024]], [M.hero + 0.028 + d, 0], [M.a16 - 0.075 + d, c.v[2016]]])
      : p < M.m24 ? keys(p, [[M.m20 + d * 0.6, c.v[2016]], [M.a20 - 0.03 + d * 0.6, c.v[2020]]])
      : keys(p, [[M.m24 + 0.01 + d * 0.6, c.v[2020]], [M.a24 - 0.03 + d * 0.6, c.v[2024]]]);
    exVal[id] += (c.v[V1.ano] - exVal[id]) * k(5);
    const v = lerp(historia, exVal[id], clamp((p - M.ex) * 40)), h = v * U;
    c.valor = v;
    c.g.position.set((px[c.i][0] - T[0]) * s, 0.002, (px[c.i][1] - T[1]) * s);
    const bh = CH * lado, corpoH = Math.max(0, h - bh);
    c.corpo.visible = corpoH > 0.0005; c.corpo.scale.set(lado, Math.max(corpoH, 1e-4), lado);
    c.topo.visible = h > 0.0008; c.topo.scale.set(lado, h < bh ? h / CH : lado, lado); c.topo.position.y = corpoH;
    c.base.scale.set(lado * 1.22, lado * 1.22, lado * 1.22);
    const v20 = c.v[2020], falta = Math.max(0, v20 - v), ver = vidroA > 0.01 && falta > 0.6;
    c.vidro.visible = c.aresta.visible = ver;
    if (ver) for (const m of [c.vidro, c.aresta]) { m.position.y = h + 0.004; m.scale.set(lado * 0.985, falta * U, lado * 0.985); }
    c.alto = Math.max(h, ver ? v20 * U : 0);
    // Dourado para a escola escolhida
    const on = V1.sel === id && (p > M.ex + 0.02 || V1.escolheu) && cid > 0.9 ? 1 : 0;
    c.ouro += (on - c.ouro) * k(8); c.mat.userData.uA.value.copy(COR.azulA).lerp(COR.ouroA, c.ouro); c.mat.userData.uB.value.copy(COR.azulB).lerp(COR.ouroB, c.ouro);
    // Linha até o ponto verdadeiro
    const rx = (real[c.i][0] - T[0]) * s, rz = (real[c.i][1] - T[1]) * s, dx = rx - c.g.position.x, dz = rz - c.g.position.z, comp = Math.hypot(dx, dz);
    c.ponto.visible = cid > 0.75; c.ponto.position.set(rx, 0.006, rz); c.ponto.scale.setScalar(pequeno ? 0.016 : 0.02);
    c.fita.visible = c.ponto.visible && comp > lado * 0.6; c.fita.position.set((rx + c.g.position.x) / 2, 0.005, (rz + c.g.position.z) / 2); c.fita.rotation.y = -Math.atan2(dz, dx); c.fita.scale.set(comp, 1, pequeno ? 0.007 : 0.008);
  }
  camera.updateMatrixWorld(); rotular(camera, width, height, k(9));
}

/* ---------- Rótulos em HTML sobre as colunas ---------- */
const caixa = document.querySelector(".rotulos"), rot = {}, vetor = new THREE.Vector3();
for (const e of F.escolas) { const d = document.createElement("div"); d.className = "rot"; d.innerHTML = "<b></b><span></span>"; caixa.append(d); rot[e.id] = { d, b: d.firstChild, s: d.lastChild, w: 0, h: 0, txt: "", on: false }; }
document.fonts?.ready.then(() => Object.values(rot).forEach((r) => (r.txt = "")));
function rotular(camera, width, height, passo) {
  const quer = V1.rotulos(pequeno), usados = [];
  for (const id in rot) {
    const r = rot[id], q = quer.find((x) => x.id === id); r.q = q;
    if (q && r.txt !== q.v + q.t) { r.txt = q.v + q.t; r.b.textContent = q.v; r.s.textContent = q.t; r.d.classList.toggle("sel", !!q.sel); r.w = r.d.offsetWidth; r.h = r.d.offsetHeight; }
    if (q) r.d.classList.toggle("sel", !!q.sel);
  }
  const lado = cols[0].topo.scale.x, tela3 = { camera, width, height };
  const vultos = !quer.length ? [] : cols.filter((c) => c.alto > 0.02).map((c) => { // retângulo que cada coluna ocupa na tela
    const a = screenPoint(tela3, vetor.copy(c.g.position).setY(c.alto)), x = a.x, y = a.y, b = screenPoint(tela3, vetor.copy(c.g.position)), l = (lado * 1.3 * height) / (2 * V1.D * Math.tan(rad(camera.fov / 2)));
    return { x0: x - l, x1: x + l, y0: y - l * 0.62, y1: b.y };
  });
  const bate = (a, b, f = 4) => a.x1 + f > b.x0 && a.x0 - f < b.x1 && a.y1 + f > b.y0 && a.y0 - f < b.y1;
  const hastes = [];
  for (const q of quer) {
    const r = rot[q.id], c = cols.find((x) => x.e.id === q.id), pt = screenPoint(tela3, vetor.copy(c.g.position).setY(c.alto + 0.02)), pe = pt.y - 4;
    let bom = null;
    for (const dx of [0, -0.34, 0.34]) { // centrado na coluna; se não couber, encosta para um dos lados
      const x = clamp(pt.x + dx * r.w, r.w / 2 + 10, width - r.w / 2 - 10); if (Math.abs(pt.x - x) > r.w / 2 - 8) continue;
      let y = pe - 12, cx; const obst = vultos.concat(usados);
      for (let n = 0; n < 12; n++) { cx = { x0: x - r.w / 2, x1: x + r.w / 2, y0: y - r.h, y1: y }; const o = obst.filter((v) => bate(cx, v)); if (!o.length) break; y = Math.min(...o.map((v) => v.y0)) - 7; }
      const haste = { x0: pt.x - 1, x1: pt.x + 1, y0: y, y1: pe };
      if (y - r.h < V1.topoLivre || usados.some((u) => bate(cx, u, 2) || bate(haste, u, 3)) || hastes.some((u) => bate(cx, u, 3)) || V1.ocupa(cx)) continue;
      const custo = pe - y + (dx ? 14 : 0); if (!bom || custo < bom.custo) bom = { x, y, cx, haste, custo };
    }
    r.on = !!bom; if (!bom) { r.vis = false; continue; }
    usados.push(bom.cx); hastes.push(bom.haste);
    r.y = r.vis ? r.y + (bom.y - r.y) * passo : bom.y; r.dx = r.vis ? r.dx + (pt.x - bom.x - r.dx) * passo : pt.x - bom.x; r.vis = true;
    r.d.style.transform = `translate(${(pt.x - r.dx).toFixed(1)}px,${r.y.toFixed(1)}px) translate(-50%,-100%)`; r.d.style.setProperty("--haste", `${Math.max(0, pe - r.y).toFixed(1)}px`); r.d.style.setProperty("--dx", `${r.dx.toFixed(1)}px`);
  }
  for (const id in rot) rot[id].d.classList.toggle("on", !!rot[id].q && rot[id].on);
}

/* ---------- Palco e toque ---------- */
const tela = document.getElementById("tela"), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
/* Sem WebGL a página já fica em modo de leitura; testar antes evita que o three.js encha o console de erros. */
const temWebGL = (() => { try { const g = document.createElement("canvas").getContext("webgl2"); g?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; } catch { return false; } })();
if (!temWebGL) { document.documentElement.classList.remove("is-3d"); document.documentElement.classList.add("no-3d"); }
palco = temWebGL && await createStage(THREE, { canvas: tela, fov: 26, near: 1, far: 60, toneMapping: THREE.NeutralToneMapping, maxRatio: innerWidth < 800 ? 2 : 1.75, setup: montar, frame: posar, resize: ({ width, height }) => { pequeno = V1.estreito.matches; dist = 10 / (pequeno ? (height < 760 ? clamp(height / 780, 0.7) : 1) : clamp(width / height / 1.52, 0.55)); } });
if (palco) {
  V1.aoMudar.push(() => palco.redraw());
  const acha = (e) => {
    const b = tela.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); ray.setFromCamera(ndc, palco.camera);
    return ray.intersectObjects(cols.flatMap((c) => [c.corpo, c.topo, c.base].filter((m) => m.visible)), false)[0]?.object.userData.id;
  };
  let d = null;
  tela.addEventListener("pointerdown", (e) => { if (e.button) return; d = { x: e.clientX, y: e.clientY, g: V1.giro, mov: false }; });
  addEventListener("pointermove", (e) => {
    if (!d) { if (e.target === tela && e.pointerType !== "touch" && V1.p > M.a16 - 0.02) { const id = acha(e) || null; if (id !== V1.passa) { V1.passa = id; tela.style.cursor = id ? "pointer" : "grab"; } } else if (V1.passa) V1.passa = null; return; }
    if (Math.abs(e.clientX - d.x) > 6) { d.mov = V1.arrasta = true; tela.classList.add("pega"); }
    if (d.mov) { V1.giro = d.g - (e.clientX - d.x) * (pequeno ? 0.008 : 0.0042); palco.redraw(); }
  }, { passive: true });
  const solta = (e) => { if (!d) return; const foi = d.mov; d = null; V1.arrasta = false; tela.classList.remove("pega"); if (!foi && e.type === "pointerup" && e.target === tela && V1.p > M.a16 - 0.03) { const id = acha(e); if (id) V1.escolhe(id); } };
  addEventListener("pointerup", solta); addEventListener("pointercancel", solta);
}
