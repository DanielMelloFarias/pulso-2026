/* PULSO · museu da Câmara: a caminhada. Lê window.CAMARA (camara-CIDADE-dados.js), monta uma parada por eleição e o plenário no fim.
   A rolagem vira um só valor, u; dele saem câmera e legendas. Com movimento reduzido (do aparelho ou pelo botão), a câmera não anda: troca de lugar. */
const C = window.CAMARA, P = C.pessoas, X = C.textos, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const raiz = document.documentElement, andar = $('#caminhada'), palco = $('#palco'), tela = $('#tela'), folha = $('#folha');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), num = (n) => n.toLocaleString('pt-BR'), lista = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a.at(-1);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), suave = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mqRetrato = matchMedia('(max-width:819px), (orientation:portrait) and (max-width:1100px)'), mqCalmo = matchMedia('(prefers-reduced-motion: reduce)');
let parado = mqCalmo.matches; const calmo = () => parado;

/* ---------- dados: os mesmos da planta da Câmara ---------- */
const PL = Object.fromEntries(C.plenarios.map((p) => [p.ano, p])), ANOS = C.plenarios.map((p) => p.ano), ULT = ANOS.at(-1), CARGOS = ['Presidência', 'Vice-presidência', '1ª secretaria', '2ª secretaria'], PAPEIS = ['Presidência', 'Relatoria', 'Integrante'];
const titulo = (a) => PL[a].rot ?? `Eleição de ${a}`, nomes = (a) => PL[a].rot ? `${PL[a].rot}, os nomes` : `Pessoas eleitas em ${a}`; // rot: Câmara conhecida por documento, sem lista da eleição
const lugar = (ano, i) => PL[ano]?.l.find((x) => x.i === i), foto = (f) => f ? `${C.fotos}${f}.webp` : null, iniciais = (n) => { const w = n.replace(/^(Dr|Dona)\.? /, '').split(' ').filter((x) => /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(x)); return w[0][0] + (w.length > 1 ? w.at(-1)[0] : ''); };
const hoje = (() => { const d = new Date(); return d.getFullYear() + d.getMonth() / 12 + d.getDate() / 372; })(), mesasDe = (ano) => C.mesas.filter((m) => m.leg === ano), mesaAtual = mesasDe(ULT).find((m) => hoje >= m.ini && hoje < m.fim) ?? mesasDe(ULT)[0] ?? null, proxima = mesasDe(ULT).find((m) => m.ini > hoje);
const presidiram = (ano) => [...new Set(mesasDe(ano).map((m) => m.mesa[0]).filter(Boolean))], minusc = (s) => s[0].toLowerCase() + s.slice(1), M = X.museu ?? {};
const link = (f, t) => Array.isArray(f) ? lista(f.map((k) => link(k))) : `<a href="${esc(C.fontes[f].u)}" target="_blank" rel="noopener">${esc(t ?? C.fontes[f].n)}</a>`;
const quadro = (ano, x) => ({ i: x.i, nome: P[x.i].n, foto: foto(x.f), iniciais: iniciais(P[x.i].n), corte: C.cortes?.[x.f] });
const salaDe = (ano) => (M.salas ?? [ANOS]).findIndex((s) => s.includes(ano));
const grupos = ANOS.map((ano) => { const pr = presidiram(ano), de = (i) => lista(mesasDe(ano).filter((m) => m.mesa[0] === i).map((m) => minusc(m.rot))); return { ano, sala: salaDe(ano), antes: [...(M.soltos?.[ano] ?? []).map(({ i, linha }) => ({ ...quadro(ano, { i }), linha, grande: true })), ...(X.saltos[ano] ? [{ vao: `Entre ${X.saltos[ano]}`, grande: true }] : [])],
  grandes: pr.map((i) => ({ ...quadro(ano, lugar(ano, i)), linha: `Presidência, ${de(i)}`, grande: true })), pequenos: PL[ano].l.filter((x) => !pr.includes(x.i)).map((x) => quadro(ano, x)) }; });
const naMesa = mesaAtual?.mesa ?? [], ORDEM = [2, 0, 1, 3], plenario = { ano: ULT, titulo: mesaAtual ? `Mesa de ${mesaAtual.rot}` : 'Mesa Diretora', mesa: ORDEM.map((c) => ({ cargo: CARGOS[c], ...(naMesa[c] ? quadro(ULT, lugar(ULT, naMesa[c])) : {}) })), cadeiras: PL[ULT].l.filter((x) => !naMesa.includes(x.i)).map((x) => quadro(ULT, x)) };

/* ---------- textos de cada parada ---------- */
const frase = (ano) => {
  const k = ANOS.indexOf(ano), ant = ANOS[k - 1], l = PL[ano].l; if (X.saltos[ano] || k === 0) return `${l.length} cadeiras. ${k === 0 ? (X.primeira ?? 'Primeira eleição municipal com lista localizada.') : `Entre ${X.saltos[ano]}, nenhuma lista pública foi localizada.`}`;
  const fic = l.filter((x) => lugar(ant, x.i)).length, vol = l.filter((x) => !lugar(ant, x.i) && ANOS.slice(0, k).some((a) => lugar(a, x.i))).length, nov = l.length - fic - vol, pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  return `${l.length} cadeiras. De ${ant} para ${ano}, ${lista([fic ? pl(fic, 'pessoa continuou', 'pessoas continuaram') : 'ninguém continuou', vol ? pl(vol, 'voltou depois de um tempo fora', 'voltaram depois de um tempo fora') : '', nov ? pl(nov, 'chegou pela primeira vez', 'chegaram pela primeira vez') : ''].filter(Boolean))}.`;
};
const semFoto = ANOS.filter((a) => !PL[a].l.some((x) => x.f)), retratos = (l, ano) => `<ul class="retratos">${l.map((x) => `<li><button type="button" data-p="${x.i}" data-ano="${ano}">${cara(x)}<span>${esc(P[x.i].n)}</span></button></li>`).join('')}</ul>`;
const cara = (x, c = 'cara') => `<span class="${c}" aria-hidden="true">${x?.f ? `<img src="${foto(x.f)}" width="161" height="225" alt="" loading="lazy"${C.cortes?.[x.f] ? ` style="scale:${C.cortes[x.f]};transform-origin:100% 0"` : ''}>` : iniciais(P[x.i].n)}</span>`;
const naPresidencia = (ano) => { const M = mesasDe(ano), ja = [...new Set(M.filter((m) => m.ini <= hoje).map((m) => m.mesa[0]))], vem = M.find((m) => m.ini > hoje), n = (i) => esc(P[i].n); return [ja.length ? `Na presidência: ${lista(ja.map(n))}.` : '', vem ? `A partir de ${Math.floor(vem.ini)}: ${n(vem.mesa[0])}.` : ''].filter(Boolean).join(' '); }; // quem ainda vai tomar posse aparece com o ano
$('#legendas').innerHTML = ANOS.map((ano) => { const pr = presidiram(ano); return `<article class="legenda quadros" id="a${ano}"><div><h2>${titulo(ano)}</h2><p>${frase(ano)}</p><p class="papel">${esc(M.presidencia?.[ano] ?? '') || (pr.length ? naPresidencia(ano) : 'Presidência: sem registro público.')}</p>${M.notas?.[ano] ? `<p class="dica">${esc(M.notas[ano])}</p>` : ''}${ano === semFoto[0] && semFoto.length < ANOS.length ? '<p class="dica">As fotos oficiais de candidatura começam em 2004. Antes disso, os quadros trazem as iniciais.</p>' : ''}<button type="button" class="botao" data-lista="${ano}">Ver as ${PL[ano].l.length} pessoas</button></div></article>`; }).join('')
  + `<article class="legenda plenario" id="plenario"><div><h2>O plenário</h2><p>As ${PL[ULT].l.length} cadeiras, com as pessoas eleitas em ${ULT} e a Mesa ao fundo. Toque num retrato para ver quem é e a trajetória na Casa.</p><p class="dica">Os lugares são ilustrativos. Trocas durante o mandato não aparecem.</p><button type="button" class="botao" data-lista="${ULT}">Ver as ${PL[ULT].l.length} pessoas</button></div></article>`
  + `<article class="legenda plenario mesa" id="mesa"><div><h2>${plenario.titulo}</h2>${mesaAtual ? `<ul class="cargos">${CARGOS.map((c, k) => `<li><span>${c}</span>${naMesa[k] ? `<button type="button" data-p="${naMesa[k]}" data-ano="${ULT}">${esc(P[naMesa[k]].n)}</button>` : '<i>Sem registro</i>'}</li>`).join('')}</ul>` : '<p>Nenhum registro público localizado.</p>'}${proxima ? `<p class="dica">A Mesa de ${proxima.rot} toma posse em 1º de janeiro de ${proxima.ini}, com ${esc(P[proxima.mesa[0]].n)} na presidência.</p>` : ''}<a class="botao" href="${C.pagina}">Ver a planta da Câmara</a></div></article>`;
$('#passos').innerHTML = [['0', 'Entrada'], ...ANOS.map((a, k) => [k + 1, a]), [`${ANOS.length + 1},${ANOS.length + 2}`, 'Plenário']].map(([p, t]) => `<a href="#${p === '0' ? 'caminhada' : /\d{4}/.test(t) ? `a${t}` : 'plenario'}" data-vai="${String(p).split(',')[0]}" data-p="${p}">${t}</a>`).join('');

/* ---------- paradas: [chega, sai], em telas de rolagem; o tamanho segue a largura de cada parede ---------- */
const legendas = $$('.legenda', palco), passos = $$('#passos a'), NP = legendas.length; let PARADAS = legendas.map((_, i) => [i * 1.6, i * 1.6 + .5]), FIM = PARADAS.at(-1)[1], PONTOS = [];
const topo = () => andar.getBoundingClientRect().top + scrollY, curso = () => andar.offsetHeight - palco.offsetHeight, uDaRolagem = () => clamp((scrollY - topo()) / curso()) * FIM, chega = (i) => i === 0 ? 0 : PARADAS[i][i > ANOS.length ? 1 : 0];
let atual = -1, trocando = 0;
const rola = (i, modo) => scrollTo({ top: topo() + (chega(i) / FIM) * curso(), behavior: modo });
function vaiPara(i) { i = clamp(i, 0, NP - 1); fecha(); solta(); if (raiz.classList.contains('no-3d')) return void legendas[i].scrollIntoView({ behavior: calmo() ? 'instant' : 'smooth' }); if (!calmo() && Math.abs(i - atual) <= 1) return rola(i, 'smooth'); escurece(() => { rola(i, 'instant'); u = uDaRolagem(); }); }
// as setas param em cada trecho da parede, para nenhum quadro ficar sem ser visto; os anos levam direto ao começo de cada eleição
let rumo = null, ate = 0; const solta = (e) => { if (/^(Arrow(Left|Right)|Enter|Tab|Shift)$/.test(e?.key) || (e && e.type !== 'wheel' && e.target.closest?.('.passos'))) return; rumo = null; }; ['wheel', 'touchstart', 'keydown', 'scrollend'].forEach((e) => addEventListener(e, solta, { passive: true }));
function anda(d) { const de = rumo != null && performance.now() < ate ? rumo : calmo() ? u : uDaRolagem(), p = d > 0 ? PONTOS.find((q) => q > de + .12) : PONTOS.findLast((q) => q < de - .12); if (p == null) return; fecha(); rumo = p; ate = performance.now() + 1400; const vai = (modo) => scrollTo({ top: topo() + (p / FIM) * curso(), behavior: modo }); calmo() ? escurece(() => { vai('instant'); u = p; }) : vai('smooth'); }
function escurece(f) { clearTimeout(trocando); palco.classList.add('troca'); trocando = setTimeout(() => { f(); acorda(); requestAnimationFrame(() => requestAnimationFrame(() => palco.classList.remove('troca'))); }, 260); } // salto longo: a sala apaga, muda e acende
function legendar(v) {
  let melhor = 0, dist = 1e9; PARADAS.forEach(([a, b], i) => {
    const o = Math.min(i ? suave(a - .3, a - .02, v) : 1, i === NP - 1 ? 1 : 1 - suave(b + .02, b + .3, v)), el = legendas[i], s = o.toFixed(3);
    if (el._o !== s) { el._o = s; el.style.opacity = s; el.classList.toggle('viva', o > .5); el.style.visibility = +s ? 'visible' : 'hidden'; } const d = v < a ? a - v : v > b ? v - b : 0; if (d < dist) { dist = d; melhor = i; } });
  if (melhor !== atual) { atual = melhor; passos.forEach((p) => { const on = p.dataset.p.split(',').includes(String(melhor)); on ? p.setAttribute('aria-current', 'step') : p.removeAttribute('aria-current'); if (on) { const c = p.parentElement; c.scrollTo({ left: p.offsetLeft - (c.clientWidth - p.offsetWidth) / 2, behavior: calmo() ? 'instant' : 'smooth' }); } }); $('#antes').disabled = melhor === 0; $('#depois').disabled = melhor === NP - 1; }
  palco.style.setProperty('--lendo', legendas[0]._o);
}
$('#antes').onclick = () => anda(-1); $('#depois').onclick = () => anda(1);
const chave = $('#calmo'); const marcaCalmo = () => chave.setAttribute('aria-pressed', parado); marcaCalmo(); chave.onclick = () => { parado = !parado; marcaCalmo(); acorda(); }; mqCalmo.addEventListener('change', () => { parado = mqCalmo.matches; marcaCalmo(); acorda(); });

/* ---------- ficha lateral ---------- */
let aberto = null, voltaFoco = null, cena = null;
const vitorias = (l) => { const n = l.filter((a) => !PL[a].rot).length; return [n ? n === 1 ? 'Eleição vencida' : `${n} eleições vencidas` : '', ...l.filter((a) => PL[a].rot).map((a) => PL[a].rot)].filter(Boolean).join(' e '); };
const historia = (i) => ({ anos: ANOS.filter((a) => lugar(a, i)), mesas: C.mesas.filter((m) => m.mesa.includes(i)).map((m) => ({ rot: m.rot, c: m.mesa.indexOf(i), futura: m.ini > hoje, ini: m.ini })), com: C.comissoes.flatMap((c) => C.salas.filter((s) => c.salas[s.id]?.includes(i)).map((s) => { const p = c.salas[s.id].indexOf(i); return { rot: c.rot, s: s.c, p, papel: c.papeis?.[s.id]?.[p] ?? PAPEIS[Math.min(p, 2)] }; })), semData: C.galeria.filter((g) => g.id === i && g.ficha) });
function mostraFolha(titulo, corpo, rotulo) { const nova = folha.hidden; folha.innerHTML = `<header><h3 tabindex="-1">${titulo}</h3><button class="fecha" type="button" data-fecha aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header><div class="rolo" tabindex="0" role="region" aria-label="${esc(rotulo)}">${corpo}</div>`; folha.setAttribute('aria-label', rotulo); folha.hidden = false; if (nova) folha.offsetWidth; folha.classList.add('aberta'); palco.classList.add('com-folha'); $('h3', folha).focus({ preventScroll: true }); }
function abreLista(ano) {
  voltaFoco ||= document.activeElement; aberto = { ano, y: scrollY }; cena?.realca(-1); if (foco && !foco.volta) soltar();
  const pr = presidiram(ano), l = [...PL[ano].l].sort((a, b) => pr.includes(b.i) - pr.includes(a.i)), cargos = (i) => mesasDe(ano).filter((m) => m.mesa.includes(i)).map((m) => `${CARGOS[m.mesa.indexOf(i)]} (${minusc(m.rot)})`), ordem = pr.length || l[0].v;
  mostraFolha(nomes(ano), `${ordem ? `<p class="nota-tab">${pr.length ? `Primeiro, quem presidiu a Casa${l[0].v ? '; depois, por votos' : ''}.` : 'Por votos.'}</p>` : ''}<ul class="lista pessoas">${l.map((x) => `<li><button type="button" data-p="${x.i}" data-ano="${ano}">${cara(x)}<span>${esc(P[x.i].n)}<small>${[x.p, ...cargos(x.i)].filter(Boolean).map(esc).join('<br>')}</small></span>${x.v ? `<b>${num(x.v)}<small>votos</small></b>` : ''}</button></li>`).join('')}</ul><p class="nota-tab">Fonte: ${link(PL[ano].fonte)}${X.plenario?.[ano]?.lista ?? ''}. ${X.plenario?.[ano]?.nota ?? ''}</p>`, nomes(ano));
}
function abrePessoa(i, ano) {
  voltaFoco ||= document.activeElement; aberto = { ano, i, y: scrollY }; const x = lugar(ano, i) ?? { i }, h = historia(i), L = PL[ano].l, k = L.indexOf(x), viz = (d) => L[(k + d + L.length) % L.length].i;
  const bloco = (t, l) => l.length ? `<div><dt>${t}</dt>${l.map((y) => `<dd>${y}</dd>`).join('')}</div>` : '', ate = (m, meio) => `<b>${meio === true ? minusc(m.rot) : m.rot}</b>${m.futura ? `, com posse em 1º de janeiro de ${m.ini}` : ''}`;
  mostraFolha(esc(P[i].n), `<div class="fi">${cara(x, 'fi-foto')}<div>${P[i].c ? `<p class="fi-c">${esc(P[i].c)}</p>` : ''}${k < 0 ? '' : `<p class="fi-v">${x.v ? `<b>${num(x.v)}</b> votos em ${ano}, pelo ${esc(x.p)}` : x.p ? `Cadeira de ${ano}, pelo ${esc(x.p)}` : `Na Câmara em ${ano}`}</p>`}</div></div>
    <dl>${h.anos.length ? `<div><dt>${vitorias(h.anos)}</dt><dd class="anos-l">${h.anos.map((a) => `<button type="button" data-p="${i}" data-ano="${a}" data-anda${a === ano ? ' aria-current="true"' : ''} aria-label="Ver em ${a}">${a}</button>`).join('')}</dd></div>` : ''}${bloco('Presidência da Câmara', [...h.mesas.filter((m) => !m.c).map((m) => ate(m)), ...h.semData.map((g) => g.ficha)])}${bloco('Outros cargos na Mesa', h.mesas.filter((m) => m.c).map((m) => `${CARGOS[m.c]}, ${ate(m, true)}`))}${bloco('Comissões', h.com.map((c) => `${c.s}, <b>${c.rot}</b>${c.p < 2 ? ` <span class="nq">(${c.papel.toLowerCase()})</span>` : ''}`))}${!h.mesas.length && !h.com.length && !h.semData.length ? '<div><dt>Mesa e comissões</dt><dd>Sem registro público localizado.</dd></div>' : ''}</dl>
    ${k < 0 ? '' : `<div class="par"><button type="button" data-p="${viz(-1)}" data-ano="${ano}">Anterior</button><button type="button" data-p="${viz(1)}" data-ano="${ano}">Próxima</button></div><button type="button" class="texto" data-lista="${ano}">Todas as pessoas de ${ano}</button>`}`, P[i].n);
  if (!cena) return; const noFim = atual > ANOS.length && ano === ULT, q = cena.quadros.findIndex((q, j) => q.i === i && q.ano === ano && (noFim ? j >= cena.inicioSala : j < cena.inicioSala)); cena.realca(q); focar(noFim ? poseSala() : poseQuadro(cena.quadros[q]));
}
function fecha() { if (!aberto) return; aberto = null; folha.classList.remove('aberta'); palco.classList.remove('com-folha'); setTimeout(() => { if (!aberto) folha.hidden = true; }, 320); soltar(); cena?.realca(-1); if (folha.contains(document.activeElement)) (voltaFoco?.isConnected && voltaFoco !== document.body ? voltaFoco : tela).focus({ preventScroll: true }); voltaFoco = null; }
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-vai],[data-fecha],[data-lista],[data-p]'); if (!t) return;
  if (t.dataset.vai != null) { e.preventDefault(); vaiPara(+t.dataset.vai); } else if (t.dataset.fecha != null) fecha(); else if (t.dataset.lista) abreLista(+t.dataset.lista);
  else { const ano = +t.dataset.ano, i = t.dataset.p, k = ANOS.indexOf(ano) + 1; if (t.dataset.anda != null && k !== atual && cena) { const v = voltaFoco; fecha(); solta(); voltaFoco = v; escurece(() => { rola(k, 'instant'); u = uDaRolagem(); legendar(u); foco = null; abrePessoa(i, ano); foco.t = 1; }); } else abrePessoa(i, ano); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') fecha(); else if (!aberto && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.altKey && !e.ctrlKey && !e.metaKey && andar.getBoundingClientRect().bottom > innerHeight * .5) { e.preventDefault(); anda(e.key === 'ArrowRight' ? 1 : -1); } });
addEventListener('scroll', () => { if (aberto && Math.abs(scrollY - aberto.y) > 90 && !palco.classList.contains('troca')) fecha(); }, { passive: true });
legendas.forEach((el, i) => el.addEventListener('focusin', () => { if (!raiz.classList.contains('no-3d') && i !== atual) vaiPara(i); }));

/* ---------- câmera: no corredor só o avanço muda; giro, altura e zoom são os mesmos em todas as paredes ---------- */
const CANAIS = ['s', 'r', 'y', 'yaw', 'tp', 'fov', 'sx', 'sy']; let chaves = [], incl = {}, foco = null, geom = null, AND = null;
function montaCaminho() {
  const c = cena, { RC, RG } = geom, v = mqRetrato.matches, asp = c.tam.w / c.tam.h, k = [], K = (u, o) => { const { alvo, ...q } = o; k.push({ u, sx: 0, sy: 0, ...q, ...(alvo ? c.mira(q.s, q.r, q.y, alvo) : {}) }); };
  // no celular a câmera se afasta até ano e quadros caberem entre o topo e a legenda mais alta
  const vao = (l) => { const h = c.tam.h, base = Math.min(...l.map((el) => el.offsetTop)) - 58; return { f: (base - 62) / h, meio: .5 - (62 + base) / 2 / h }; }, gr = (t) => (Math.atan(t) * 360) / Math.PI, livre = v && vao(legendas.slice(1, -2)), livreM = v && vao(legendas.slice(-1)), livreP = v && vao(legendas.slice(-2, -1));
  AND = v ? { r: 21.35, y: 1.78, yaw: 1.42, tp: .0, fov: clamp(gr(3.72 / Math.max(.2, livre.f) / 2 / (geom.R - 21.35)), 66, 104), sx: 0, sy: clamp(livre.meio, .12, .36) } : { r: RG, y: 1.86, yaw: 1.22, tp: .025, fov: clamp(gr(.8864 / asp), 53, 62), sx: .33, sy: 0 };
  const D = geom.R - AND.r, vista = 2 * D * Math.tan((AND.fov * Math.PI) / 360) * asp * (v ? .94 : .56), s = (x) => c.diante(x, AND.r, AND.yaw), ini = (g) => Math.min(g.x0 + vista / 2 - (v ? .28 : .1), (g.x0 + g.x1) / 2), sai = (g) => c.naTela({ s: s(ini(g)), ...AND }, g.x1) < .95 ? ini(g) : Math.max(g.x1 - vista / 2 + .1, (g.x0 + g.x1) / 2), L = c.L, f = c.fim;
  // tempo de cada parada e de cada passagem, pela distância a andar
  let u = .3; const ps = [[0, u]], pan = v ? 3 : 3.9, pas = v ? 5 : 6.4; c.G.forEach((g, i) => { const a = u + (i ? Math.max(.8, (s(ini(g)) - s(sai(c.G[i - 1]))) / pas) : 1.7), b = a + .42 + (sai(g) - ini(g)) / pan; ps.push([a, b]); u = b; }); { const a = u + (v ? 1.15 : 1.7); ps.push([a, a + .65], [a + 1.6, a + 2.1]); } PARADAS = ps; FIM = ps.at(-1)[1];
  if (v) { K(0, { s: -10.2, r: RC, y: 1.6, yaw: 0, tp: .02, fov: 56, sy: .42 }); K(.3, { s: -9.8, r: RC, y: 1.6, yaw: 0, tp: .02, fov: 56, sy: .42 }); } else { K(0, { s: -8.8, r: RC + 1.1, y: 1.6, yaw: 0, tp: .06, fov: 46, sx: .36, sy: -.08 }); K(.3, { s: -8.3, r: RC + 1, y: 1.6, yaw: 0, tp: .06, fov: 46, sx: .36, sy: -.08 }); }
  K(ps[1][0] - 1.0, { s: -.4, r: v ? RC : 22.6, y: 1.75, yaw: .12, tp: 0, fov: v ? 64 : 53, sx: v ? 0 : .14, sy: v ? .16 : 0 });
  c.G.forEach((g, i) => { const [a, b] = ps[i + 1]; K(a, { s: s(ini(g)), ...AND }); K(b, { s: s(sai(g)) + .01, ...AND }); });
  const [a, b] = ps[NP - 2], [d, e] = ps[NP - 1];
  if (v) { const S = { r: RC, y: 4.5, alvo: c.naSala(0, 1.4, -9), fov: clamp(gr(Math.max(c.abre(-1) / .94 / asp, .41 / Math.max(.2, livreP.f))), 62, 100), sy: clamp(livreP.meio, .12, .4) }; K(a - .75, { s: L - 3.2, r: RC, y: 2.1, yaw: .1, tp: 0, fov: 66, sy: .2 }); K(a - .35, { s: L - .5, r: RC, y: 2.8, alvo: c.naSala(0, 1.6, -9), fov: 70, sy: .24 }); K(a, { s: L + 1, ...S }); K(b, { s: L + 1.2, ...S }); const M = { r: RC, y: 5.8, alvo: c.naSala(0, 3.1, -12.3), fov: clamp(gr(Math.max(4.6 / Math.max(.2, livreM.f), 5.75 / asp) / 2 / 8.6), 48, 92), sy: clamp(livreM.meio, .16, .36) }; K(d, { s: L + 4.3, ...M }); K(e, { s: L + 4.5, ...M }); }
  else { K(a - .55, { s: L - 3, r: RC, y: 2.2, yaw: .12, tp: 0, fov: 56, sx: .16 }); const S = { r: RC, y: 3.25, alvo: c.naSala(0, 1.9, -9), fov: clamp((Math.atan(c.abre(2) / .6 / asp) * 360) / Math.PI, 50, 78), sx: .35 }; K(a, { s: L - 2.3, ...S }); K(b, { s: L - 2, ...S }); K(d, { s: L + 6, r: RC, y: 4.7, alvo: c.naSala(0, 3.57 + Math.max(0, 1.6 - asp) * 1.2, -12.3), fov: clamp(gr(.756 / asp), 52, 64), sx: .35 }); K(e, { s: L + 6.3, r: RC, y: 4.7, alvo: c.naSala(0, 3.57 + Math.max(0, 1.6 - asp) * 1.2, -12.3), fov: clamp(gr(.756 / asp), 52, 64), sx: .35 }); }
  // sem movimento: pontos fixos, tantos quantos a parede pedir
  PONTOS = ps.flatMap(([a, b], i) => { const g = c.G[i - 1], n = g ? Math.max(0, Math.ceil((sai(g) - ini(g)) / (vista * .8))) : 0; return i === 0 ? [0] : i > c.G.length ? [b] : Array.from({ length: n + 1 }, (_, j) => a + ((b - a) * j) / Math.max(1, n)); });
  k.sort((p, q) => p.u - q.u); chaves = k; andar.style.setProperty('--telas', FIM.toFixed(3));
  for (const ch of CANAIS) { const n = k.length, h = [], d = [], t = (incl[ch] = new Float64Array(n)); for (let i = 0; i < n - 1; i++) { h[i] = k[i + 1].u - k[i].u; d[i] = (k[i + 1][ch] - k[i][ch]) / h[i]; } t[0] = d[0]; t[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) t[i] = 0; else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; t[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } } } // cúbica monótona
  // quem presidiu fora das eleições com lista também ganha parada, entre uma parede e outra
  c.G.forEach((g, i) => { const l = i && (asp < 1.5 || M.soltos?.[g.ano]) ? g.q.filter((q) => q.x < g.x0) : []; if (!l.length || (l.every((q) => q.vao) && [sai(c.G[i - 1]), ini(g)].some((x) => l.every((q) => c.naTela({ s: s(x), ...AND }, q.x - .61) > (v ? -.97 : -.3) && c.naTela({ s: s(x), ...AND }, q.x + .61) < .97)))) return; const alvo = s((l[0].x + l.at(-1).x) / 2), o = {}; let x = ps[i][1], y = ps[i + 1][0]; for (let j = 0; j < 24; j++) { const m = (x + y) / 2; poseEm(m, o).s < alvo ? x = m : y = m; } PONTOS.push(x); }); PONTOS.sort((p, q) => p - q);
}
function poseEm(v, o) { let i = 0; const n = chaves.length; while (i < n - 2 && v > chaves[i + 1].u) i++; const A = chaves[i], B = chaves[i + 1], h = B.u - A.u, t = clamp((v - A.u) / h), t2 = t * t, t3 = t2 * t; for (const c of CANAIS) o[c] = (2 * t3 - 3 * t2 + 1) * A[c] + (t3 - 2 * t2 + t) * h * incl[c][i] + (3 * t2 - 2 * t3) * B[c] + (t3 - t2) * h * incl[c][i + 1]; return o; }
const poseQuadro = (q) => { const v = mqRetrato.matches; return { ...AND, s: cena.diante(q.x, AND.r, AND.yaw), sx: v ? 0 : -.3, sy: v ? .46 : 0 }; }, poseSala = () => mqRetrato.matches ? { ...base, sy: .5 } : { ...base, sx: -.28 };
function focar(p) { foco = { de: { ...pose }, para: p, t: 0, volta: false }; acorda(); }
function soltar() { if (foco && !foco.volta) { foco = { de: { ...pose }, para: null, t: 0, volta: true }; acorda(); } }

/* ---------- laço: só desenha quando algo mudou ---------- */
const pose = {}, base = {}; let u = 0, antes = 0, visivel = true, quadroId = 0, sujo = 0;
function passo(agora) {
  quadroId = 0; if (!visivel || document.hidden || !cena) return; const bruto = agora - antes; antes = agora; const dt = Math.min(bruto / 1000, .05); let alvo = uDaRolagem();
  if (calmo() && !palco.classList.contains('troca')) { const p = PONTOS.reduce((m, q) => Math.abs(q - alvo) < Math.abs(m - alvo) ? q : m, 0); if (Math.abs(p - u) > .01) { escurece(() => { const q = uDaRolagem(); u = PONTOS.reduce((m, r) => Math.abs(r - q) < Math.abs(m - q) ? r : m, 0); }); } alvo = u; } else if (calmo()) alvo = u;
  const du = alvo - u; u = Math.abs(du) < 2e-4 ? alvo : u + du * (1 - Math.exp(-dt * 3.6)); if (Math.abs(du) > 2e-4 || foco) sujo = 3; if (sujo > 0) cena.vigia(bruto);
  legendar(u); poseEm(u, base);
  if (foco) { foco.t = calmo() ? 1 : Math.min(1, foco.t + dt / 1.1); const e = foco.t * foco.t * (3 - 2 * foco.t), B = foco.para || base; for (const c of CANAIS) pose[c] = foco.de[c] + (B[c] - foco.de[c]) * e; if (foco.t >= 1) { if (foco.volta) foco = null; else foco.de = { ...B }; } } else Object.assign(pose, base);
  cena.desenha(pose); const segue = foco && foco.t < 1; if (segue || sujo-- > 0) quadroId = requestAnimationFrame(passo);
}
function acorda() { sujo = 3; if (cena && !quadroId && visivel && !document.hidden) { antes = performance.now(); quadroId = requestAnimationFrame(passo); } }

/* ---------- liga a cena ---------- */
function temWebGL() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } }
function semCena() { cena = null; raiz.classList.remove('is-3d', 'pronta'); raiz.classList.add('no-3d'); fecha(); legendas.forEach((el, i) => { el.style.visibility = ''; const ano = i === NP - 2 ? ULT : ANOS[i - 1]; if (ano && i < NP - 1 && !$('.retratos', el)) el.insertAdjacentHTML('beforeend', retratos(PL[ano].l, ano)); }); }
async function liga() {
  if (!temWebGL()) return semCena();
  try {
    geom = await import('./cena.js'); const c = await geom.criaCena({ canvas: tela, grupos, plenario, retrato: mqRetrato.matches, leve: mqRetrato.matches || (navigator.hardwareConcurrency || 8) <= 4 });
    cena = c; montaCaminho(); u = uDaRolagem(); poseEm(u, base); Object.assign(pose, base); await c.aquece(pose);
    tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(quadroId); semCena(); }); new IntersectionObserver(([e]) => { visivel = e.isIntersecting; acorda(); }).observe(palco); document.addEventListener('visibilitychange', acorda); addEventListener('scroll', acorda, { passive: true });
    new ResizeObserver(() => { const i = atual, f = clamp((u - PARADAS[i][0]) / (PARADAS[i][1] - PARADAS[i][0])), velho = FIM; c.mede(); montaCaminho(); if (Math.abs(FIM - velho) > .5) { const v = i ? PARADAS[i][0] + f * (PARADAS[i][1] - PARADAS[i][0]) : u; scrollTo({ top: topo() + (v / FIM) * curso(), behavior: 'instant' }); u = v; } if (aberto?.i && foco) foco.para = atual > ANOS.length ? poseSala() : poseQuadro(c.quadros.find((q) => q.i === aberto.i && q.ano === aberto.ano)); acorda(); }).observe(palco);
    const onde = (e) => { const b = tela.getBoundingClientRect(); return c.pega(e.clientX - b.left, e.clientY - b.top); }; if (matchMedia('(hover:hover) and (pointer:fine)').matches) tela.addEventListener('pointermove', (e) => { const q = onde(e); tela.style.cursor = q >= 0 ? 'pointer' : ''; if (!aberto && q !== tela._q) { tela._q = q; c.realca(q); acorda(); } });
    tela.addEventListener('click', (e) => { const q = onde(e); if (q >= 0) { const { i, ano } = c.quadros[q]; abrePessoa(i, ano); } else fecha(); });
    raiz.classList.add('is-3d'); window.museu = { get PARADAS() { return PARADAS; }, get PONTOS() { return PONTOS; }, get FIM() { return FIM; }, vaiPara, cena: c, get pose() { return { ...pose }; }, get u() { return u; }, get atual() { return atual; }, vai(v) { scrollTo({ top: topo() + (v / FIM) * curso(), behavior: 'instant' }); u = v; acorda(); }, fotosProntas: false };
    antes = performance.now(); quadroId = requestAnimationFrame(passo); requestAnimationFrame(() => requestAnimationFrame(() => { raiz.classList.add('pronta'); setTimeout(() => raiz.classList.add('assentou'), 900); }));
    c.fotos(c.diante(0, geom.RG, 1.2) + Math.max(0, pose.s) * (geom.R / geom.RC)).then(() => { window.museu.fotosProntas = true; acorda(); }); const pinga = setInterval(() => { acorda(); if (window.museu.fotosProntas) clearInterval(pinga); }, 120);
  } catch (e) { console.warn('O museu em 3D não abriu:', e); semCena(); }
}
legendar(uDaRolagem()); addEventListener('scroll', () => { if (!cena && !raiz.classList.contains('no-3d')) legendar(uDaRolagem()); }, { passive: true }); 
// a página lê e desenha o cartaz primeiro; a cena só começa a baixar depois
const comeca = () => (window.requestIdleCallback ? requestIdleCallback(liga, { timeout: 700 }) : setTimeout(liga, 60)); document.readyState === 'complete' ? comeca() : addEventListener('load', comeca, { once: true });
