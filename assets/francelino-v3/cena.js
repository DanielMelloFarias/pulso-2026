/* PULSO · versão 3 · a história: quem é cada fio, o que cada cena mostra e o texto que a acompanha.
   Todos os números vêm de window.FRANCELINO. */
import { criarFios } from "./fios.js";

const F = window.FRANCELINO, { N, P, S } = F.f, esc = window.PULSO.esc;
const raiz = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const menos = matchMedia("(prefers-reduced-motion: reduce)"), limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const V = F.votos, C = F.conta;

/* ---------- 1. Os fios: quem existe em cada cena ---------- */
const sorteio = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = sorteio(22), embaralha = (v) => { for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v; };
const BASE = Math.max(V[2016], V[2020]), TOTAL = BASE + C.falta;            // fios azuis + os dourados que faltaram
const CENAS = ["abertura", "2012", "2016", "2020", "2024", "falta", "anel", "painel"];
const QTD = [V[2024], V[2012], V[2016], V[2020], V[2024], V[2024], C.alvo, C.alvo];

// Linhas da árvore: escolas pela votação de 2020; a escola que ganhou urna em 2024 fica logo abaixo da que cedeu
const v20 = (r) => r.h["2020"]?.v ?? null, origem = {};
for (const g of F.variacao) for (const id of g.ids.slice(1)) origem[id] = g.ids[0];
const linhas = [];
for (const r of F.escolas.filter((r) => v20(r) !== null).sort((a, b) => v20(b) - v20(a))) { linhas.push(r); for (const id in origem) if (origem[id] === r.id) linhas.push(F.porId[id]); }

const em20 = {}, em24 = {}, sobra = {}; let prox = 0;
for (const r of linhas) { const n = v20(r) ?? 0; em20[r.id] = Array.from({ length: n }, () => prox++); }
for (const r of linhas) { const fica = embaralha([...em20[r.id]]); em24[r.id] = fica.splice(0, r.votos); sobra[r.id] = fica; }
for (const r of linhas) while (em24[r.id].length < r.votos) { // urna nova, ou escola que cresceu: recebe fios que saíram de outra
  const de = sobra[origem[r.id]]?.length ? origem[r.id] : linhas.map((q) => q.id).sort((a, b) => sobra[b].length - sobra[a].length)[0]; em24[r.id].push(sobra[de].pop());
}
const mask = new Uint16Array(TOTAL), liga = (ids, cena) => ids.forEach((i) => (mask[i] |= 1 << cena)), faixa = (n) => Array.from({ length: n }, (_, i) => i);
const vivos24 = linhas.flatMap((r) => em24[r.id]), dourados = faixa(C.falta).map((i) => BASE + i);
liga(vivos24, 0); liga(embaralha([...vivos24]).slice(0, V[2012]), 1); liga(faixa(V[2016]), 2); liga(faixa(V[2020]), 3); liga(vivos24, 4); liga(vivos24, 5); liga([...vivos24, ...dourados], 6); liga([...vivos24, ...dourados], 7);
const conta = (cena) => mask.reduce((s, m) => s + ((m >> cena) & 1), 0);

const s0 = new Float32Array(TOTAL * 4), s1 = new Float32Array(TOTAL * 4), ramos = new Float32Array(TOTAL * 4), k = new Float32Array(TOTAL * 4);
for (let i = 0; i < TOTAL * 4; i++) { s0[i] = rnd(); s1[i] = rnd(); }
for (let i = 0; i < TOTAL; i++) k.set([mask[i], 0, i >= BASE ? 1 : 0, rnd()], i * 4);
[...vivos24, ...dourados].forEach((i, o) => { k[i * 4 + 1] = (o + 0.5) / C.alvo; if (i >= BASE) k[i * 4 + 3] = (i - BASE) / C.falta; });
const sorteRamo = Object.fromEntries(linhas.map((r) => [r.id, rnd()]));

/* ---------- 2. Composição por formato de tela ---------- */
let retrato = false, y20 = {}, y24 = {};
function arrumaRamos() {
  const R = retrato ? { a20: [0.365, 0.93], a24: [0.095, 0.665], g: 0.0165 } : canvas.clientHeight < 480 ? { a20: [0.16, 0.85], a24: [0.16, 0.85], g: 0.03 } : { a20: [0.125, 0.925], a24: [0.125, 0.925], g: 0.0235 };
  const com20 = linhas.filter((r) => v20(r) !== null), kv = (R.a20[1] - R.a20[0] - R.g * com20.length) / V[2020];   // altura de um voto, igual nos dois anos
  const poe = (lista, val, [a, b], ids, y, col) => {
    const g = (b - a - kv * lista.reduce((s, r) => s + val(r), 0)) / lista.length; let c = a;
    for (const r of lista) { const n = val(r); c += g / 2; y[r.id] = c + (n * kv) / 2; ids[r.id].forEach((i, j) => { ramos[i * 4 + col] = c + (j + 0.5) * kv; ramos[i * 4 + col + 2] = sorteRamo[r.id]; }); c += n * kv + g / 2; }
  };
  poe(com20, v20, R.a20, em20, y20, 0); poe(linhas, (r) => r.votos, R.a24, em24, y24, 1);
}
const compor = () => retrato ? {
  uLeque: [1.1, 0.165, 1.7, 2.35],
  uC1a: [-0.12, 0.20, 0.42, 0.10], uC1b: [0.34, 0.56, 1.14, 0.40], uC1r: [0.16, 0.07, 0.2, 0.7],
  uC2a: [-0.2, 0.98, 0.3, 0.80], uC2b: [0.56, 0.60, 1.2, 0.46], uC2r: [0.46, 0.11, 0.42, 0.95],
  uG1: [-0.12, 0.62, 0.6, 0.45], uG2: [-0.12, 0.30, 0.36, 0.45],
  uAn: [0.5, 0.40, 0.52, 0.15], uIr: [0.5, 0.3, 0.26, 1.0], uGo: [1.3, -0.02, 0.95, 0.3],
} : {
  uLeque: [1.06, 0.5, 2.05, 5.0],
  uC1a: [-0.08, 0.30, 0.24, 0.34], uC1b: [0.46, 0.98, 1.08, 0.66], uC1r: [0.30, 0.10, 0.36, 0.7],
  uC2a: [-0.06, 0.84, 0.28, 0.66], uC2b: [0.52, 0.40, 1.08, 0.12], uC2r: [0.66, 0.16, 0.72, 0.95],
  uG1: [-0.06, 0.84, 0.72, 0.645], uG2: [-0.06, 0.24, 0.36, 0.645],
  uAn: [0.5, 0.515, 1.13, 0.27], uIr: [0.5, 0.36, 0.55, 2.2], uGo: [1.2, -0.1, 0.92, 0.16],
};

/* ---------- 3. Rolagem → tempo da história ---------- */
function trilha(q) { // curva monótona por todos os pontos (Fritsch–Carlson), sem passar do valor
  const n = q.length, x = q.map((c) => c[0]), y = q.map((c) => c[1]), d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) continue; const a = x[i] - x[i - 1], b = x[i + 1] - x[i]; m[i] = (3 * (a + b)) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); }
  return (p) => { if (p <= x[0]) return y[0]; if (p >= x[n - 1]) return y[n - 1]; let i = 0; while (p > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (p - x[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h * m[i + 1]; };
}
const REPOUSO = [0.18, 0.5, 0.5, 0.62, 0.72, 0.42, 0.6, 0.2], PASSO = 0.78; // em telas
const marcos = []; const pontos = []; { let c = 0; REPOUSO.forEach((r, i) => { pontos.push([c, i], [c + r, i + (i < 7 ? 1e-4 : 0)]); marcos.push(i ? c + r * 0.45 : 0); c += r + PASSO; }); }
const TELAS = pontos[pontos.length - 1][0], linear = (p) => { if (p <= 0) return 0; for (let i = 1; i < pontos.length; i++) if (p <= pontos[i][0]) { const [a, x] = pontos[i - 1], [b, y] = pontos[i]; return x + ((y - x) * (p - a)) / (b - a); } return 7; };

const avanco = trilha([[0, 0], [0.5, 1.7], [1, 0.15], [1.5, 1.1], [2, 0.25], [2.5, 1.35], [3, 0], [4, 0], [4.5, 1.2], [5, 0], [5.5, -0.25], [6, 0], [7, 0.9]]);
const giro = trilha([[0, 0], [0.5, 0.2], [1, 0.05], [2, -0.1], [2.5, 0.14], [3, 0], [4, 0], [4.5, -0.22], [5, 0.05], [6, -0.03], [7, 0]]);
const expo = trilha([[0, 0.95], [1, 0.80], [2, 0.50], [3, 0.72], [4, 0.92], [5, 0.80], [6, 0.70], [7, 0.62]]);
const larg = trilha([[0, 1.5], [1, 1.45], [2, 1.35], [3, 1.15], [4, 1.35], [5, 1.35], [6, 1.3], [7, 1.5]]);
const ponto = trilha([[0, 1.05], [2, 0.9], [3, 0.62], [4, 0.75], [5, 0.7], [7, 0.7]]);
const pontasA = trilha([[0, 0], [2, 0], [4, 0], [5, 1], [7, 1]]), pontasB = trilha([[0, 1], [1, 0.2], [2, 0.2], [3, 0.35], [4, 0.35], [5, 1], [7, 1]]);
const luzX = trilha([[0, 0.86], [1, 0.4], [2, 0.6], [3, 0.55], [4, 0.55], [5, 0.5], [7, 0.5]]), luzY = trilha([[0, 0.5], [1, 0.4], [2, 0.5], [3, 0.4], [4, 0.6], [5, 0.49], [7, 0.62]]);

/* ---------- 4. Texto das cenas ---------- */
const E = Object.fromEntries(F.eleicoes.map((e) => [e.ano, e])), f20 = F.forte.h["2020"].v, com20 = F.escolas.filter((r) => v20(r) !== null).length;
const TXT = {
  2012: ["2012", V[2012], "votos na cidade", `${E[2012].posicao}º mais votado. ${F.notas.porEscola2012}`],
  2016: ["2016", V[2016], "votos, a maior votação", `${E[2016].posicao}º mais votado para uma Câmara de ${F.eleitos.length} cadeiras. Ficou de fora pela conta dos partidos.`],
  2020: ["2020", V[2020], "votos, a base se repetiu", `De novo o ${E[2020].posicao}º mais votado. Cada ramo é uma das ${com20} escolas com urna, e a grossura é a votação dele ali.`],
  2024: ["2024", V[2024], `votos, ${N(V[2020] - V[2024])} a menos`, `${esc(F.forte.nome)} deu ${N(F.forte.votos)}, depois de ${N(f20)} em 2020, e é a escola mais forte.`],
  falta: ["A conta da cadeira", V[2024], `dos ${N(C.alvo)} que a vaga pedia`, `O ${F.partido} fez uma cadeira, que ficou com ${esc(C.dono.nome)}: ${N(C.dono.votos)} votos.`],
  anel: ["Em dourado", C.falta, "votos fechavam a conta", `${N(C.dono.votos)} − ${N(V[2024])} + 1, com os votos e as regras de 2024.`],
};
for (const [id, [olho, n, t, p]] of Object.entries(TXT)) $(`#c-${id}`).innerHTML = `<p class="olho">${olho}</p><h2><span class="n"><span class="so-leitor">${N(n)}</span><span class="vis" aria-hidden="true">${N(n)}</span></span> <span class="t">${t}</span></h2><p class="curta">${p}</p>`;
$("#papel").textContent = F.papel;
$("#abre-n").textContent = `Cada fio de luz é um voto. Aqui estão os ${N(V[2024])} de 2024.`;

const rot = $("#rotulos"), etiq = linhas.map((r) => { const d = document.createElement("div"); d.className = "rot" + (v20(r) === null ? " nova" : ""); d.innerHTML = `<b></b><span>${esc(r.nome)}</span>`; rot.append(d); return { r, d, b: $("b", d), v: null }; });

/* Números "embaralham" por um instante ao entrar; o texto real continua no documento */
function embaralhaNumero(el) {
  if (menos.matches) return; const real = el.previousElementSibling.textContent, t0 = performance.now(); clearInterval(el._t);
  el._t = setInterval(() => { const p = (performance.now() - t0) / 420; if (p >= 1) { clearInterval(el._t); el.textContent = real; return; }
    el.innerHTML = [...real].map((c, i) => (i / real.length < p || !/\d/.test(c) ? c : `<i>${Math.floor(Math.random() * 10)}</i>`)).join(""); }, 34);
}

/* ---------- 5. Montagem ---------- */
const palco = $("#palco"), trilho = $("#trilho"), canvas = $("#fios"), blocos = CENAS.slice(0, 7).map((c) => $(`#c-${c}`)), painel = $("#painel"), cartao = $("#cartao");
const nav = $$("#marcos a"), cont = $("#cont"), contN = $("#cont b"), contT = $("#cont span");
CENAS.forEach((c, i) => { const m = i < 7 && document.getElementById(c); if (m) m.style.setProperty("--em", marcos[i].toFixed(3)); });
trilho.style.setProperty("--telas", (TELAS + 1).toFixed(3));

let motor = null;
try { motor = new URLSearchParams(location.search).has("sem3d") ? null : criarFios(canvas, { instancias: { n: TOTAL, s0, s1, ramos, k }, reduzido: () => menos.matches }); }
catch (e) { console.warn("Fios de luz desligados:", e.message); motor = null; }
const semLuz = () => { raiz.classList.remove("com-luz"); raiz.classList.add("sem-luz"); motor = null; blocos.forEach((b) => b.removeAttribute("style")); cartao.style.transform = ""; };

let comp = null, sS = null, t0 = null, ant = 0, rodando = false, px = 0, py = 0, tx = 0, ty = 0, visto = -1, lentos = 0, quadros = 0, relogio = 0, fila = 0, pausa = 0;
function medir() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; retrato = w <= h; motor.medir(w, h); arrumaRamos(); motor.ramos(ramos); comp = { ...compor(), uParte: V[2024] / C.alvo }; }

function quadroGL(tau, t, intro, forca) {
  const a = Math.min(6, Math.floor(tau + 1e-6)), f = limita(tau - a), foco = 6 - avanco(tau) * 0.82, m = retrato;
  return motor.desenha({ a, f, t, intro, larg: larg(tau) * (m ? 0.82 : 1), dof: 1.15 + 2.2 * Math.sin(Math.PI * f), exp: expo(tau) * (m ? 0.86 : 1), ponto: ponto(tau) * (m ? 0.8 : 1), expPonto: 0.85, pontas: [pontasA(tau), pontasB(tau)],
    cam: [avanco(tau) * (m ? 0.6 : 1), giro(tau) + px * 0.05, py * 0.03, foco], luz: [m ? 0.6 : luzX(tau), m ? 0.62 : luzY(tau), 2.4, 0.9], comp }, forca);
}
const suave = (x) => { x = limita(x); return x * x * (3 - 2 * x); };
function textos(tau) {
  blocos.forEach((b, i) => {
    const d = tau - i, ent = i ? suave((d + 0.24) / 0.2) : 1, sai = 1 - suave((d - 0.1) / 0.24), o = ent * sai;
    b.style.opacity = o.toFixed(3);   // sem visibility: o leitor de tela continua lendo todas as cenas b.style.setProperty("--dy", (menos.matches ? 0 : (1 - ent) * 34 - (1 - sai) * 46).toFixed(1) + "px");
  });
  const perto = Math.round(tau);
  if (perto !== visto) { if (visto >= 0 && Math.abs(tau - perto) < 0.45) { const n = blocos[perto] && $(".vis", blocos[perto]); if (n) embaralhaNumero(n); } visto = perto; nav.forEach((l) => (l.dataset.c.split(" ").includes(CENAS[perto]) ? l.setAttribute("aria-current", "step") : l.removeAttribute("aria-current"))); }
  // rótulos das escolas acompanham a ponta de cada ramo
  const o20 = suave((tau - 2.72) / 0.22), o24 = 1 - suave((tau - 4.12) / 0.2), on = o20 * o24; rot.style.opacity = on.toFixed(3); rot.style.visibility = on < 0.01 ? "hidden" : "visible";
  if (on > 0.01) { const f = suave(tau - 3), H = canvas.clientHeight, x = canvas.clientWidth * (retrato ? 0.45 : 0.645) + (retrato ? 9 : 18);
    for (const e of etiq) { const nova = v20(e.r) === null, y = nova ? y24[e.r.id] : y20[e.r.id] + (y24[e.r.id] - y20[e.r.id]) * f, val = f > 0.5 ? e.r.votos : v20(e.r) ?? "";
      e.d.style.transform = `translate(${x.toFixed(1)}px, ${(y * H).toFixed(1)}px) translateY(-50%)`; if (nova) e.d.style.opacity = suave((f - 0.6) / 0.35).toFixed(2); if (e.v !== val) { e.b.textContent = val; e.v = val; } } }
  // contador: só com a cena parada, quando a quantidade na tela é exata
  const parado = 1 - suave((Math.abs(tau - perto) - 0.1) / 0.18); cont.style.opacity = perto > 6 ? 0 : parado.toFixed(2); if (contN.dataset.c !== CENAS[perto]) { contN.dataset.c = CENAS[perto]; contN.textContent = N(QTD[perto]); contT.textContent = "fios, um por voto"; }
}
function subida() { // o painel sobe inclinado e endireita ao chegar
  if (menos.matches || !motor) { cartao.style.transform = ""; return; }
  const q = suave((innerHeight - 80 - painel.getBoundingClientRect().top) / (innerHeight * 0.8)); cartao.style.transform = q >= 1 ? "" : `perspective(1800px) rotateX(${((1 - q) * 20).toFixed(2)}deg) scale(${(0.93 + 0.07 * q).toFixed(3)})`;
}
const alvoS = () => limita((-trilho.getBoundingClientRect().top / Math.max(1, trilho.offsetHeight - palco.offsetHeight)) * TELAS, 0, TELAS);
function passo(agora) {
  if (!motor) { rodando = false; return; }
  const ms = ant ? agora - ant : 16; ant = agora; const dt = Math.min(ms, 50); if (!menos.matches) relogio += dt / 1000;
  const alvo = alvoS(); sS = sS === null || menos.matches ? alvo : alvo + (sS - alvo) * Math.exp(-dt / 140);
  px += (tx - px) * (1 - Math.exp(-dt / 500)); py += (ty - py) * (1 - Math.exp(-dt / 500));
  let tau = linear(sS); if (menos.matches) tau = Math.round(tau);
  if (t0 === null) t0 = agora > 1300 ? agora - 9e3 : agora;   // se o quadro de espera já apareceu, os fios não crescem de novo
  const intro = menos.matches ? 1 : 1 - Math.pow(1 - limita((agora - t0 - 120) / 2300), 2.4);
  let feito = false; try { feito = quadroGL(tau, 20 + relogio, intro); } catch (e) { console.warn("Fios de luz desligados:", e.message); semLuz(); rodando = false; return; }
  textos(tau); subida();
  if (feito && !raiz.classList.contains("com-luz")) raiz.classList.add("com-luz");
  if (!feito && !raiz.classList.contains("com-luz")) t0 = null;                      // ainda compilando: o quadro de espera cobre
  if (feito && fila < 7 && agora > pausa && motor.pronto(fila)) { fila++; pausa = agora + (motor.paralelo ? 0 : 900); if (fila === 7) window.PULSO_V3.tudo = agora; }   // as outras passagens, uma de cada vez
  if (fila === 7 && ++quadros > 50 && ms < 250) { lentos = ms > 24 ? lentos + 1 : Math.max(0, lentos - 0.5); if (lentos > 28) { lentos = 0; quadros = 0; motor.piora(); } }
  const b = palco.getBoundingClientRect(); rodando = b.bottom > -40 && !document.hidden && !(menos.matches && feito && alvo === ultimo); ultimo = alvo;
  if (rodando) requestAnimationFrame(passo); else ant = 0;
}
let ultimo = -1; const acorda = () => { if (!rodando && motor) { rodando = true; ultimo = -1; ant = 0; requestAnimationFrame(passo); } };

if (motor) {
  medir(); new ResizeObserver(() => { if (motor) { medir(); acorda(); } }).observe(canvas);
  addEventListener("scroll", acorda, { passive: true }); document.addEventListener("visibilitychange", acorda); menos.addEventListener("change", acorda);
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); const no = rodando && blocos[Math.min(6, Math.max(0, visto))]; semLuz(); if (no) no.scrollIntoView({ block: "start", behavior: "instant" }); });
  acorda();
} else semLuz();

/* Conferência e captura dos quadros de espera: PULSO_V3.fios() e PULSO_V3.quadro(cena) */
window.PULSO_V3 = { fios: () => Object.fromEntries(CENAS.map((c, i) => [c, conta(i)])), telas: TELAS + 1, marcos,
  quadro: (c, tempo = 21, tipo = "image/webp", q = 0.8, intro = 1) => { px = py = 0; quadroGL(c, tempo, intro, true); return canvas.toDataURL(tipo, q); } };
