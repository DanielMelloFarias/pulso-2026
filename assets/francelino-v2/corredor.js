/* PULSO · versão 2 · a caminhada: rolagem, legendas, quadros abertos e lista das escolas.
   A posição da rolagem vira um só valor, u; dele saem câmera, luzes e textos. Voltar para cima desfaz tudo. */
const F = window.FRANCELINO, { N, P, S } = F.f, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const raizHtml = document.documentElement, andar = $('#caminhada'), palco = $('#palco'), tela = $('#tela'), folha = $('#folha');
const mqRetrato = matchMedia('(max-width:819px), (orientation:portrait) and (max-width:1100px)'), mqCalmo = matchMedia('(prefers-reduced-motion: reduce)');
const calmo = () => mqCalmo.matches, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), suave = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* paradas: [chega, sai], em telas de rolagem */
const PARADAS = [[0, .35], [1.3, 1.95], [2.85, 3.5], [4.35, 5.35], [6.2, 6.85], [7.7, 8.7], [9.55, 10.2], [11.05, 12.05], [13.1, 13.9], [14.8, 16], [16.9, 17.3]];
const FIM = PARADAS.at(-1)[1], meio = (i) => (i === 0 ? 0 : i === PARADAS.length - 1 ? FIM : (PARADAS[i][0] + PARADAS[i][1]) / 2);
andar.style.setProperty('--telas', FIM);
const legendas = $$('.legenda', palco), passos = $$('.passos a', palco);
const topo = () => andar.getBoundingClientRect().top + scrollY, curso = () => andar.offsetHeight - palco.offsetHeight;
const uDaRolagem = () => clamp((scrollY - topo()) / curso()) * FIM;
const vaiPara = (i, modo) => scrollTo({ top: topo() + (meio(i) / FIM) * curso(), behavior: modo || (calmo() ? 'instant' : 'smooth') });

/* ---------- legendas e barra de passos ---------- */
let paradaAtual = -1;
function legendar(u) {
  let melhor = 0, dist = 1e9;
  PARADAS.forEach(([a, b], i) => {
    const o = Math.min(i ? suave(a - .34, a - .02, u) : 1, i === PARADAS.length - 1 ? 1 : 1 - suave(b + .02, b + .34, u)), el = legendas[i], v = o.toFixed(3);
    if (el._o !== v) { el._o = v; el.style.opacity = v; el.style.transform = calmo() ? '' : `translate3d(0,${((u < a ? 1 - o : o - 1) * 26).toFixed(1)}px,0)`; el.classList.toggle('viva', o > .5); }
    const d = u < a ? a - u : u > b ? u - b : 0; if (d < dist) { dist = d; melhor = i; }
  });
  if (melhor !== paradaAtual) { paradaAtual = melhor; passos.forEach((p) => { const de = p.dataset.p.split(',').map(Number); p.toggleAttribute('aria-current', de.includes(melhor)); if (de.includes(melhor)) p.setAttribute('aria-current', 'step'); }); }
  palco.style.setProperty('--lendo', Math.max(...legendas.map((l) => +l._o)).toFixed(3)); palco.style.setProperty('--andou', (u / FIM).toFixed(4));
}
document.addEventListener('click', (e) => { const a = e.target.closest('[data-vai]'); if (!a || raizHtml.classList.contains('no-3d')) return; e.preventDefault(); fecha(); vaiPara(+a.dataset.vai); });
// quem anda pelo teclado chega à parada junto com o foco
legendas.forEach((el, i) => el.addEventListener('focusin', () => { if (!raizHtml.classList.contains('no-3d') && Math.abs(uDaRolagem() - meio(i)) > .75) vaiPara(i); }));

/* ---------- painel lateral: lista das escolas, uma escola, os eleitos ---------- */
let aberto = null, voltaFoco = null, cena = null;
const pct = (v) => P(v), ordinal = (n) => `${n}º`;
function mostraFolha(html, rotulo) { const k = html.indexOf('</h3>') + 5; folha.innerHTML = `<header>${html.slice(0, k)}<button class="fecha" type="button" data-fecha aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header><div class="rolo">${html.slice(k)}</div>`; folha.setAttribute('aria-label', rotulo); folha.hidden = false; requestAnimationFrame(() => { folha.classList.add('aberta'); palco.classList.add('com-folha'); $('h3', folha)?.focus({ preventScroll: true }); }); }
function listaEscolas(ano) {
  voltaFoco ||= document.activeElement; aberto = { tipo: 'lista', ano, y: scrollY };
  const l = [...F.escolas].sort((a, b) => (b.h[ano]?.v ?? -1) - (a.h[ano]?.v ?? -1));
  mostraFolha(`<h3 tabindex="-1">Votos por escola em ${ano}</h3><ul class="lista">${l.map((r) => `<li>${r.h[ano] ? `<button type="button" data-escola="${r.id}" data-ano="${ano}"><span>${PULSO.esc(r.nome)}</span><b>${N(r.h[ano].v)}</b></button>` : `<p><span>${PULSO.esc(r.nome)}</span><small>sem urna em ${ano}</small></p>`}</li>`).join('')}</ul>`, `Votos por escola em ${ano}`);
}
function abreEscola(id, ano) {
  voltaFoco ||= document.activeElement; const r = F.porId[id], ordem = F.escolas.filter((q) => q.h[ano]).sort((a, b) => b.h[ano].v - a.h[ano].v), k = ordem.indexOf(r), ant = ordem[(k - 1 + ordem.length) % ordem.length], prox = ordem[(k + 1) % ordem.length], max = Math.max(...F.anos.map((a) => r.h[a]?.v || 0), 1);
  aberto = { tipo: 'escola', id, ano, y: scrollY };
  mostraFolha(`<h3 tabindex="-1">${PULSO.esc(r.nome)}</h3><p class="bairro">${PULSO.esc(r.bairro)}</p>
    <table class="anos"><caption class="so-leitor">Votos de ${F.nome} nesta escola</caption><thead class="so-leitor"><tr><th>Ano</th><th>Votos</th><th>% dos válidos</th></tr></thead><tbody>${F.anos.map((a) => `<tr${a === ano ? ' class="este"' : ''}><th scope="row">${a}</th>${r.h[a] ? `<td><b>${N(r.h[a].v)}</b><i style="--v:${r.h[a].v / max}"></i></td><td>${pct(r.h[a].p)}</td>` : '<td colspan="2" class="nada">sem urna</td>'}</tr>`).join('')}</tbody></table>
    <p class="nota-tab">Porcentagem dos votos válidos para vereador na escola.</p>
    <p>Em 2024 ficou em <strong>${ordinal(r.pos)}</strong> lugar aqui. Quem liderou foi ${PULSO.esc(r.lider.nome)} (${r.lider.partido}), com ${N(r.lider.votos)} votos.</p>
    <div class="par"><button type="button" data-escola="${ant.id}" data-ano="${ano}">Anterior</button><button type="button" data-escola="${prox.id}" data-ano="${ano}">Próxima</button></div>
    <button type="button" class="texto" data-lista="${ano}">Todas as escolas de ${ano}</button>`, r.nome);
  if (cena) { const i = cena.quadros.findIndex((q) => q.id === id && q.ano === ano); cena.abreQuadro(i); focar(poseQuadro(cena.quadros[i])); }
}
function listaEleitos(nr) {
  voltaFoco ||= document.activeElement; aberto = { tipo: 'eleitos', y: scrollY };
  mostraFolha(`<h3 tabindex="-1">Os ${F.eleitos.length} eleitos em 2024</h3><ul class="lista eleitos">${F.eleitos.map((e) => `<li><button type="button" data-cadeira="${e.nr}"${e.nr === nr ? ' aria-pressed="true"' : ''}><i class="p-${e.partido}"></i><span>${PULSO.esc(e.nome)} <small>${e.partido}</small></span><b>${N(e.votos)}</b></button></li>`).join('')}</ul><p class="nota-tab">Eleitos em 2024 segundo o TSE.</p>`, 'Eleitos em 2024');
  if (cena) { const v = mqRetrato.matches; focar({ ...base, sx: v ? 0 : -.29, sy: v ? .44 : 0, fov: base.fov + 4 }); }
  if (nr) { sentar(nr); $('[aria-pressed]', folha)?.scrollIntoView({ block: 'center' }); }
}
let sentado = -1;
function sentar(nr) { if (!cena) return; sentado = nr ? cena.lugares.findIndex((l) => l.p.nr === nr) : -1; cena.realca(sentado); const e = sentado < 0 ? null : cena.lugares[sentado].p; etiqueta.hidden = !e; if (e) etiqueta.innerHTML = `<b>${PULSO.esc(e.nome)}</b> ${e.partido}, ${N(e.votos)} votos`; }
function fecha() {
  if (!aberto) return; aberto = null; folha.classList.remove('aberta'); palco.classList.remove('com-folha'); setTimeout(() => { if (!aberto) folha.hidden = true; }, 320); soltar(); sentar(null);
  if (folha.contains(document.activeElement)) (voltaFoco && voltaFoco !== document.body ? voltaFoco : tela).focus({ preventScroll: true }); voltaFoco = null;
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-fecha],[data-escola],[data-lista],[data-eleitos],[data-cadeira]'); if (!t) return;
  if (t.dataset.fecha != null) fecha(); else if (t.dataset.escola) abreEscola(t.dataset.escola, t.dataset.ano); else if (t.dataset.lista) { soltar(); listaEscolas(t.dataset.lista); } else if (t.dataset.cadeira) { $$('[aria-pressed]', folha).forEach((b) => b.removeAttribute('aria-pressed')); t.setAttribute('aria-pressed', 'true'); sentar(t.dataset.cadeira); } else listaEleitos();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') fecha(); });
addEventListener('scroll', () => { if (aberto && Math.abs(scrollY - aberto.y) > 90) fecha(); }, { passive: true });

/* ---------- câmera ---------- */
const CANAIS = ['s', 'r', 'y', 'yaw', 'tp', 'fov', 'sx', 'sy'], etiqueta = $('#etiqueta'), rotulos = $('#rotulos');
let chaves = [], incl = {}, foco = null, geom = null;
function montaCaminho(c, m) {
  const { polar, mira, naSala } = c, { R, RIN, RC, PORTA, L } = m, v = mqRetrato.matches, k = [];
  const K = (u, o) => { const { alvo, ...q } = o; k.push({ u, sx: 0, sy: 0, ...q, ...(alvo ? mira(q.s, q.r, q.y, alvo) : {}) }); };
  const portal = (i) => -PORTA[i] * RC;
  // lado de fora
  if (v) { K(0, { s: -9.4, r: RC, y: 1.6, yaw: 0, tp: .02, fov: 56, sy: .42 }); K(.35, { s: -8.8, r: RC, y: 1.6, yaw: 0, tp: .02, fov: 56, sy: .42 }); }
  else { K(0, { s: -8.4, r: RC - 1.2, y: 1.55, yaw: .03, tp: .05, fov: 44, sx: .36, sy: -.1 }); K(.35, { s: -7.7, r: RC - 1.05, y: 1.55, yaw: .03, tp: .05, fov: 44, sx: .35, sy: -.1 }); }
  K(.85, { s: -.6, r: RC, y: 1.65, yaw: -.02, tp: 0, fov: v ? 66 : 54 });
  for (let i = 0; i < 4; i++) {
    const ab = c.paineis[i].a, sb = -ab * RC, [a, b] = PARADAS[i ? i * 2 : 1], alvo = polar(ab, R - .19, v ? 2.35 : 2.28);
    if (i) K(a - .5, { s: portal(i) - .2, r: RC, y: 1.68, yaw: -.1, tp: .01, fov: v ? 66 : 56 });
    const e = v ? { r: 12.95, y: 1.7, fov: 71, sy: .3 } : { r: 13.25, y: 1.72, fov: 50, sx: .34 };
    K(a, { s: sb - (v ? 3.1 : 2.5), ...e, alvo }); K(b, { s: sb - (v ? 2.5 : 1.7), ...e, alvo });
    if (!i) continue;
    const [f, g] = PARADAS[i * 2 + 1], fim = PORTA[i + 1] + m.VAZIO, w = v ? { r: 17.1, y: 1.9, fov: 66, sy: .3 } : { r: 16.9, y: 1.9, fov: 50, sx: .13 };
    K(f, { s: -(fim + (v ? .34 : .285)) * RC, ...w, alvo: polar(fim + (v ? .15 : -.036), RIN + .1, 2.12) }); K(g, { s: -(fim + (v ? .25 : .14)) * RC, ...w, alvo: polar(fim + (v ? .03 : -.036), RIN + .1, 2.12) });
  }
  // a sala
  const [a8, b8] = PARADAS[8], [a9, b9] = PARADAS[9], [a10, b10] = PARADAS[10], pl = c.lugares.find((l) => l.p.partido === F.partido);
  K(a8 - .5, { s: L - (v ? 2.6 : 1.6), r: RC, y: 1.9, yaw: -.04, tp: 0, fov: v ? 66 : 56 });
  if (v) { K(a8, { s: L - 1.5, r: RC, y: 3, alvo: naSala(0, 1.2, -7), fov: 77, sy: .24 }); K(b8, { s: L - 1, r: RC, y: 3, alvo: naSala(0, 1.2, -7), fov: 76, sy: .24 }); K(a9, { s: L + 1.4, r: RC, y: 2.2, alvo: naSala(0, 3.7, -10.6), fov: 72, sy: .24 }); K(b9, { s: L + 2.3, r: RC, y: 2.1, alvo: naSala(0, 3.7, -10.6), fov: 72, sy: .24 }); }
  else { K(a8, { s: L - .3, r: RC - .3, y: 2.95, alvo: naSala(0, 1.75, -7), fov: 60, sx: .37 }); K(b8, { s: L + .2, r: RC - .2, y: 2.95, alvo: naSala(0, 1.8, -7), fov: 59, sx: .37 }); K(a9, { s: L + 2.0, r: RC, y: 2.0, alvo: naSala(0, 3.75, -10.6), fov: 48, sx: .34 }); K(b9, { s: L + 2.8, r: RC, y: 1.9, alvo: naSala(0, 3.75, -10.6), fov: 49, sx: .34 }); }
  K(a10, { s: L - pl.z - (v ? 4.3 : 4.1), r: RC + pl.x + (v ? .5 : 1.2), y: v ? 1.5 : 1.7, alvo: naSala(pl.x, v ? 1.9 : 1.75, pl.z), fov: v ? 64 : 50, sx: v ? 0 : .34, sy: v ? .3 : -.2 });
  K(b10, { s: L - pl.z - (v ? 4 : 3.7), r: RC + pl.x + (v ? .45 : 1.1), y: v ? 1.5 : 1.7, alvo: naSala(pl.x, v ? 1.9 : 1.75, pl.z), fov: v ? 64 : 50, sx: v ? 0 : .34, sy: v ? .3 : -.2 });
  k.sort((p, q) => p.u - q.u); chaves = k;
  // cúbica monótona: para onde os valores param e não passa do ponto entre as paradas
  for (const ch of CANAIS) { const n = k.length, h = [], d = [], t = (incl[ch] = new Float64Array(n)); for (let i = 0; i < n - 1; i++) { h[i] = k[i + 1].u - k[i].u; d[i] = (k[i + 1][ch] - k[i][ch]) / h[i]; } t[0] = d[0]; t[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) t[i] = 0; else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; t[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } } }
}
function poseEm(u, o) {
  let i = 0; const n = chaves.length; while (i < n - 2 && u > chaves[i + 1].u) i++; const A = chaves[i], B = chaves[i + 1], h = B.u - A.u, t = clamp((u - A.u) / h), t2 = t * t, t3 = t2 * t;
  for (const c of CANAIS) o[c] = (2 * t3 - 3 * t2 + 1) * A[c] + (t3 - 2 * t2 + t) * h * incl[c][i] + (3 * t2 - 2 * t3) * B[c] + (t3 - t2) * h * incl[c][i + 1]; return o;
}
function poseQuadro(q) { const v = mqRetrato.matches, s = -q.a * geom.RC, r = geom.RIN + (v ? 2.35 : 2.25); return { s: s - .28, r, y: q.y + .02, fov: v ? 66 : 42, sx: v ? 0 : -.26, sy: v ? .49 : 0, ...cena.mira(s - .28, r, q.y + .02, cena.polar(q.a, geom.RIN + .1, q.y)) }; }
function focar(p) { foco = { de: { ...pose }, para: p, t: 0, volta: false }; }
function soltar() { cena?.abreQuadro(null); if (foco && !foco.volta) foco = { de: { ...pose }, para: null, t: 0, volta: true }; }

/* ---------- laço ---------- */
const pose = {}, base = {}, estado = { cheios: [1, 0, 0, 0], luneta: 0, falta: 0, tempo: 0, px: 0, py: 0 }, rato = { x: 0, y: 0 };
let u = 0, antes = 0, visivel = true, quieto = 0, ultimo = 0, quadro = 0;
function passo(agora) {
  quadro = 0; if (!visivel || document.hidden) return; quadro = requestAnimationFrame(passo);
  const bruto = agora - antes; antes = agora; const dt = Math.min(bruto / 1000, .05); let alvo = uDaRolagem();
  if (calmo()) { const i = PARADAS.reduce((m, _, k) => (Math.abs(meio(k) - alvo) < Math.abs(meio(m) - alvo) ? k : m), 0); alvo = i === 9 ? PARADAS[9][1] : meio(i); }
  const du = alvo - u; u = calmo() || Math.abs(du) < 1e-4 ? alvo : u + du * (1 - Math.exp(-dt * 5.5));
  const kx = rato.x - estado.px, ky = rato.y - estado.py; if (!calmo()) { const e = 1 - Math.exp(-dt * 3); estado.px += kx * e; estado.py += ky * e; }
  quieto = Math.abs(du) > 1e-4 || Math.abs(kx) + Math.abs(ky) > .01 || foco ? 0 : quieto + dt;
  if (quieto > 1.2 && agora - ultimo < (calmo() ? 400 : 48)) return; // parado: só o brilho das lâmpadas, em ritmo baixo
  if (!quieto) cena.vigia(bruto); ultimo = agora; estado.tempo = agora / 1000;
  legendar(u); poseEm(u, base);
  if (foco) { foco.t = calmo() ? 1 : Math.min(1, foco.t + dt / .95); const e = 1 - Math.pow(1 - foco.t, 3.4), B = foco.para || base; for (const c of CANAIS) pose[c] = foco.de[c] + (B[c] - foco.de[c]) * e; if (foco.volta && foco.t >= 1) foco = null; } else Object.assign(pose, base);
  for (let i = 0; i < 4; i++) { const a = PARADAS[i ? i * 2 : 1][0]; estado.cheios[i] = i ? suave(a - .62, a + .2, u) : 1; } // a primeira sala já está acesa: é a luz que sai pela porta
  estado.luneta = suave(PARADAS[9][0] - .8, PARADAS[9][0] - .05, u); estado.falta = suave(PARADAS[9][0] - .1, PARADAS[9][0] + .55, u);
  cena.desenha(pose, estado); poeRotulos();
}
const acorda = () => { if (cena && !quadro && visivel && !document.hidden) { antes = performance.now(); quieto = 0; quadro = requestAnimationFrame(passo); } };
let nosRotulos = [];
function poeRotulos() {
  const [a, b] = PARADAS[8], o = aberto ? 0 : Math.min(suave(a - .22, a, u), 1 - suave(b, b + .2, u)); rotulos.style.opacity = o; rotulos.style.visibility = o ? 'visible' : 'hidden';
  if (o) nosRotulos.forEach((r) => { const q = cena.naTela(r.p); r.el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`; });
  if (sentado >= 0) { const l = cena.lugares[sentado], q = cena.naTela(cena.naSala(l.x, l.y + 1.5, l.z)), w = etiqueta.offsetWidth / 2 + 12, dir = cena.tam.w - (aberto && !mqRetrato.matches ? folha.offsetWidth : 0); etiqueta.style.transform = `translate(${clamp(q.x, w, dir - w).toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`; if (u < PARADAS[8][0] - .4 || u > FIM) sentar(null); }
}

/* ---------- liga a cena ---------- */
function temWebGL() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } }
function semCena() { raizHtml.classList.remove('is-3d', 'pronta'); raizHtml.classList.add('no-3d'); fecha(); $$('img[data-src]', palco).forEach((i) => { i.src = i.dataset.src; }); }
async function liga() {
  if (!temWebGL()) return semCena();
  try {
    const m = await import('./cena.js'); geom = m; const c = await m.criaCena({ canvas: tela, F, leve: mqRetrato.matches || (navigator.hardwareConcurrency || 8) <= 4, reduzido: calmo });
    cena = c; montaCaminho(c, m); u = uDaRolagem(); poseEm(u, base); Object.assign(pose, base); await c.aquece(pose, estado);
    rotulos.innerHTML = c.grupos.map((g) => `<span class="p-${g.partido}"><b>${g.n}</b> ${g.partido}</span>`).join(''); nosRotulos = c.grupos.map((g, i) => ({ el: rotulos.children[i], p: g.p }));
    tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cena = null; cancelAnimationFrame(quadro); semCena(); });
    new IntersectionObserver(([e]) => { visivel = e.isIntersecting; acorda(); }).observe(palco); document.addEventListener('visibilitychange', acorda);
    new ResizeObserver(() => { c.mede(); montaCaminho(c, m); if (aberto?.tipo === 'escola') foco = { ...foco, para: poseQuadro(c.quadros.find((q) => q.id === aberto.id && q.ano === aberto.ano)) }; acorda(); }).observe(palco);
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) palco.addEventListener('pointermove', (e) => { const b = palco.getBoundingClientRect(); rato.x = ((e.clientX - b.left) / b.width) * 2 - 1; rato.y = ((e.clientY - b.top) / b.height) * 2 - 1; if (e.target !== tela) return void (tela.style.cursor = ''); const p = cena?.pega(e.clientX - b.left, e.clientY - b.top); tela.style.cursor = p ? 'pointer' : ''; if (aberto?.tipo === 'eleitos') return; const n = p?.cadeira ?? -1; if (n !== sentado) sentar(n >= 0 ? cena.lugares[n].p.nr : null); });
    tela.addEventListener('click', (e) => { const b = tela.getBoundingClientRect(), p = cena?.pega(e.clientX - b.left, e.clientY - b.top); if (p?.quadro != null) { const q = cena.quadros[p.quadro]; abreEscola(q.id, q.ano); } else if (p?.cadeira != null) { const nr = cena.lugares[p.cadeira].p.nr; mqRetrato.matches ? sentar(nr) : listaEleitos(nr); } else { fecha(); sentar(null); } });
    raizHtml.classList.add('is-3d'); window.corredor = { PARADAS, meio, vaiPara, cena: c, get pose() { return { ...pose }; }, get u() { return u; } };
    antes = performance.now(); quadro = requestAnimationFrame(passo); requestAnimationFrame(() => requestAnimationFrame(() => raizHtml.classList.add('pronta')));
  } catch (e) { console.warn('Cena 3D não abriu:', e); semCena(); }
}
legendar(uDaRolagem()); addEventListener('scroll', () => { if (!cena && !raizHtml.classList.contains('no-3d')) legendar(uDaRolagem()); }, { passive: true });
liga();
