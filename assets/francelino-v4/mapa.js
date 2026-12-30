/* PULSO · versão 4 · o mapa 2D de União dos Palmares. Desenho em SVG, sem biblioteca e sem mapa de terceiros.
   criaMapa(caixa, { titulo, folga, veu, tapa, detalhe, aoEscolher }) devolve { mostra(estado), cabe(id, quadro), raio(v), cor(p), aoMedir }.
   Tamanho da bolinha = votos; cor do bairro = % dos válidos nas escolas que ficam nele. */
/* 2012 por escola não está nos dados gerais: vem do arquivo do mapa (TSE, votação por seção) e entra aqui, só nesta página. */
(() => {
  const F = window.FRANCELINO, P12 = window.UNIAO_MAPA.posicao["2012"];
  F.escolas.forEach((e) => { const h = P12[e.id]; e.h["2012"] = h ? { v: h.v, val: h.val, p: (h.v / h.val) * 100 } : null; });
  F.anos = ["2012", ...F.anos];
  const soma = Object.values(P12).reduce((s, h) => s + h.v, 0); if (soma !== F.votos["2012"]) console.error("2012 não bate", soma, F.votos["2012"]);
})();
window.criaMapa = (caixa, op) => {
  const F = window.FRANCELINO, M = { ...window.UNIAO_MAPA, bairros: window.UNIAO_MAPA.bairros.map((b) => ({ ...b })) }, o = M.origem, { N } = F.f, NS = "http://www.w3.org/2000/svg";
  const no = (n, a = {}, pai) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); pai?.append(e); return e; };
  const div = (c, t, pai) => { const e = document.createElement("div"); e.className = c; if (t) e.textContent = t; pai?.append(e); return e; };
  const curto = (s) => s.replace(/^(Grupo Escolar|Creche Municipal) /, "").replace(" Duarte de Barros", "").replace(" Augusta dos Santos", " Augusta").replace("Dr. Mário Gomes de Barros", "Dr. Mário Gomes");
  const fim = (e) => ({ id: e.id, nome: e.nome, x: (e.lng - o.lng) * o.kx, y: -(e.lat - o.lat) * o.ky, max: Math.max(...F.anos.map((a) => e.h[a]?.v ?? 0)) });
  const E = F.escolas.map(fim), porId = Object.fromEntries(E.map((e) => [e.id, e])), MAIOR = Math.max(...E.map((e) => e.max));
  const QUADRO = { cidade: { x0: -2080, x1: 2360, y0: -1430, y1: 1470 }, centro: { x0: -1880, x1: -900, y0: -330, y1: 800 } };

  /* % dos válidos por bairro e ano: soma dos votos sobre a soma dos válidos das escolas que ficam ali */
  const pct = {}; let topo = 0;
  for (const a of F.anos) { pct[a] = {}; for (const b of M.bairros) { let v = 0, t = 0; F.escolas.forEach((e) => { if (M.escola[e.id] === b.n && e.h[a]) { v += e.h[a].v; t += e.h[a].val; } }); if (t) topo = Math.max(topo, (pct[a][b.n] = (v / t) * 100)); } }
  const TOM = [[249, 240, 216], [240, 197, 108], [212, 134, 34]], cor = (p) => { const t = Math.min(1, p / topo) * 2, i = Math.min(1, Math.floor(t)); return `rgb(${TOM[i].map((c, k) => Math.round(c + (TOM[i + 1][k] - c) * (t - i)))})`; };

  const base = no("svg", { class: "mp", "aria-hidden": "true" }, caixa), terra = no("g", { class: "terra" }, base), nomes = div("nomes", "", caixa);
  if (op.veu) div("veu", "", caixa);
  const svg = no("svg", { class: "mp", role: "img", "aria-label": op.titulo }, caixa);
  no("path", { class: "agua", d: M.traco.agua }, terra); no("path", { class: "rio", d: M.traco.rio }, terra);
  const formas = Object.fromEntries(M.bairros.map((b) => [b.n, no("path", { class: "bairro", d: b.d }, terra)]));
  no("path", { class: "rua", d: M.traco.rua }, terra); no("path", { class: "via", d: M.traco.via }, terra); no("path", { class: "trilho", d: M.traco.trilho }, terra);
  const realce = no("path", { class: "realce" }, terra), guias = no("g", { class: "guias" }, svg), puxa = no("g", { class: "puxa" }, svg), ligas = no("g", { class: "ligas" }, svg), bolas = no("g", { class: "bolas" }, svg);
  const etiquetas = div("etiquetas", "", caixa); nomes.setAttribute("aria-hidden", "true"); etiquetas.setAttribute("aria-hidden", "true");
  for (const b of M.bairros) b.el = div("nb", b.n, nomes);
  const rio = div("nb nrio", op.veu ? "" : "Rio Mundaú", nomes), setas = no("g", { class: "aponta" }, base);
  for (const e of [...E].sort((a, b) => b.max - a.max)) { e.guia = no("line", {}, guias); e.pino = no("circle", { r: 2.6, class: "pino" }, guias); e.g = no("g", { class: "bola" }, bolas); e.c = no("circle", { r: 1 }, e.g); e.t = no("text", { dy: ".35em" }, e.g); }

  let W = 0, H = 0, k = 1, dx = 0, dy = 0, rMax = 30, est = { ano: null, sel: null, passa: null, quadro: "cidade", rotula: [] }, numeros = [];
  let LIM = 8.8, letra = 12; const raio = (v) => (v > 0 ? Math.max(4.5, rMax * Math.sqrt(v / MAIOR)) : 4.5), px = (x, y) => [x * k + dx, y * k + dy];

  /* Cada bolinha nasce no lugar da escola e só se afasta o necessário para não cobrir a vizinha.
     O cálculo usa o maior tamanho de cada escola: assim ela fica no mesmo ponto em todos os anos. */
  function arruma() {
    const f = op.folga(W, H, est.quadro), q = QUADRO[est.quadro], bw = q.x1 - q.x0, bh = q.y1 - q.y0, lw = W - f.l - f.r, lh = H - f.t - f.b;
    k = Math.min(lw / bw, lh / bh); dx = f.l + (lw - bw * k) / 2 - q.x0 * k; dy = f.t + (lh - bh * k) * (est.quadro === "cidade" ? f.alto ?? 0.5 : 0.5) - q.y0 * k;
    const grande = innerWidth >= 1700; letra = grande ? 14 : innerWidth > 860 ? 13 : 12; LIM = letra * 0.735; rMax = Math.max(op.veu && W < 560 ? 20.4 : 23, Math.min(grande ? 46 : 38, Math.sqrt(lw * lh) / 19)) * (est.quadro === "centro" ? 1.25 : 1);
    for (const e of E) { [e.ax, e.ay] = px(e.x, e.y); e.bx = e.ax; e.by = e.ay; e.rm = raio(e.max) + (W < 560 ? 1.2 : 2); }
    const relaxa = (voltas) => { for (let n = 0; n < voltas; n++) {
      for (const e of E) { e.bx += (e.ax - e.bx) * 0.035; e.by += (e.ay - e.by) * 0.035; }
      for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
        const a = E[i], b = E[j]; let ux = b.bx - a.bx, uy = b.by - a.by, d = Math.hypot(ux, uy); if (d < 0.01) { ux = 1; uy = 0.4; d = 1; }
        const s = a.rm + b.rm - d; if (s <= 0) continue; const pa = b.rm / (a.rm + b.rm); a.bx -= (ux / d) * s * pa; a.by -= (uy / d) * s * pa; b.bx += (ux / d) * s * (1 - pa); b.by += (uy / d) * s * (1 - pa);
      }
      if (est.quadro === "cidade") for (const e of E) e.bx = Math.max(e.rm + 2, Math.min(W - e.rm - 2, e.bx));
    } };
    // duas vizinhas que se empurraram para o lado errado trocam de lugar
    const ate = (a, b) => Math.hypot(a.bx - b.ax, a.by - b.ay); relaxa(420);
    for (let t = 0, trocou = true; t < 6 && trocou; t++) { trocou = false; for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const a = E[i], b = E[j]; if (ate(a, a) + ate(b, b) > ate(a, b) + ate(b, a) + 3) { [a.bx, a.by, b.bx, b.by] = [b.bx, b.by, a.bx, a.by]; trocou = true; } } if (trocou) relaxa(160); }
    terra.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${k.toFixed(5)})`;
    // no quadro do Centro, bolinha que ficaria cortada na borda não entra
    for (const e of E) e.oculta = est.quadro === "centro" && (e.bx - e.rm < 1 || e.bx + e.rm > W - 1 || e.by - e.rm < 1 || e.by + e.rm > H - 1);
    for (const e of E) {
      e.g.style.transform = `translate(${e.bx.toFixed(1)}px, ${e.by.toFixed(1)}px)`;
      const longe = Math.hypot(e.bx - e.ax, e.by - e.ay) > 5; e.pino.style.transform = `translate(${e.ax.toFixed(1)}px, ${e.ay.toFixed(1)}px)`; e.longe = longe;
      e.guia.setAttribute("x1", e.ax); e.guia.setAttribute("y1", e.ay); e.guia.setAttribute("x2", e.bx); e.guia.setAttribute("y2", e.by);
    }
    caixa.dataset.quadro = est.quadro; api.aoMedir?.(k, rMax); batiza();
  }
  const caixaDe = (x, y, w, h) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 }), cruza = (a, b, m = 0) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + m) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + m);
  const discos = () => E.map((e) => caixaDe(e.bx, e.by, e.rm * 1.8, e.rm * 1.8));

  // o que a página põe por cima do mapa: legenda, botões, barra dos anos
  const coberto = () => { const o = caixa.getBoundingClientRect(); return (op.tapa ?? []).flatMap((el) => { const r = el.getBoundingClientRect(); return r.width && r.top < o.bottom && r.bottom > o.top ? [{ x0: r.left - o.left - 5, x1: r.right - o.left + 5, y0: r.top - o.top - 5, y1: r.bottom - o.top + 5 }] : []; }); };

  /* Bairro com escola tem nome dentro dele ou, sem lugar limpo, ao lado e com um traço curto. Nome nunca cai sobre outro bairro que tenha escola,
     e traço não cruza nome nem outro traço: na dúvida, o nome não aparece. Os bairros sem escola só levam nome onde ele cabe. */
  const texto = (el) => { const r = document.createRange(); r.selectNodeContents(el); const l = [...r.getClientRects()]; return l.length ? [Math.max(...l.map((x) => x.right)) - Math.min(...l.map((x) => x.left)), Math.max(...l.map((x) => x.bottom)) - Math.min(...l.map((x) => x.top))] : [0, 0]; };
  const lado = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), encontra = (p, q, r, s) => lado(p, q, r) * lado(p, q, s) < 0 && lado(r, s, p) * lado(r, s, q) < 0;
  const comEscola = new Set(Object.values(M.escola)), ESCOLAS = M.bairros.filter((b) => comEscola.has(b.n));
  function batiza() {
    const oc = [...discos(), ...coberto(), ...E.filter((e) => e.longe).map((e) => caixaDe(e.ax, e.ay, 7, 7))], nomesJa = [], riscos = [], f = op.folga(W, H, est.quadro), justo = W < 560, esq = f.l * (op.veu && !justo ? 1 : 0.86) + 4; setas.replaceChildren();
    const livre = (c) => c.x0 >= esq && c.x1 <= W - 4 && c.y0 >= (op.veu ? 62 : 4) && c.y1 <= H - (op.veu ? f.piso + 12 : 4) && !oc.some((q) => cruza(c, q) > 0);
    const cantos = (c) => [[c.x0 + 3, c.y0 + 3], [c.x1 - 3, c.y0 + 3], [c.x0 + 3, c.y1 - 3], [c.x1 - 3, c.y1 - 3]], inteiro = (b, c) => cantos(c).every((p) => dentro(b, ...p)), emOutro = (b, c) => M.bairros.some((o) => o !== b && [...cantos(c), [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2]].some((p) => dentro(o, ...p)));
    const alheio = (b, c) => { const y = (c.y0 + c.y1) / 2, x = (c.x0 + c.x1) / 2, ps = [[x, y], [c.x0 + 3, y], [c.x1 - 3, y], [x, c.y0 + 2], [x, c.y1 - 2], [(c.x0 + x) / 2, y], [(c.x1 + x) / 2, y]]; return ESCOLAS.some((o) => o !== b && ps.some((p) => dentro(o, ...p))); };
    // o traço vai do nome até a beira do bairro; vence o mais curto que não passe por bolinha
    const puxa = (b, pontos, w, h, lim) => {
      let m = null; for (const [ax, ay] of pontos) for (let r = 24; r < lim.raio; r += 12) for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10, c = caixaDe(ax + Math.cos(a) * (r + w * 0.4), ay + Math.sin(a) * r, w, h); if (!livre(c) || (m && r * 0.3 > m.custo)) continue;
        const x = Math.min(c.x1 - 6, Math.max(c.x0 + 6, ax)), y = Math.min(c.y1, Math.max(c.y0, ay)); let fx = ax, fy = ay, bate = 0, fere = 0;
        for (let n = 0; n <= 14; n++) { const tx = x + ((ax - x) * n) / 14, ty = y + ((ay - y) * n) / 14; if (dentro(b, tx, ty)) { const q = Math.min(1, (n + 0.7) / 14); fx = x + (ax - x) * q; fy = y + (ay - y) * q; break; } if (n && oc.some((q) => tx > q.x0 && tx < q.x1 && ty > q.y0 && ty < q.y1)) bate++; if (n && ESCOLAS.some((o) => o !== b && dentro(o, tx, ty))) fere++; }
        const longo = Math.hypot(fx - x, fy - y), custo = longo + bate * 24 + fere * 10 + r * 0.3 + (emOutro(b, c) ? 60 : 0); if ((m && custo >= m.custo) || longo > lim.longo || fere > lim.fere || bate > lim.bate) continue;
        if (riscos.some((q) => encontra([x, y], [fx, fy], ...q)) || nomesJa.some((q) => [0.25, 0.5, 0.75, 1].some((t) => { const tx = x + (fx - x) * t, ty = y + (fy - y) * t; return tx > q.x0 && tx < q.x1 && ty > q.y0 && ty < q.y1; })) || riscos.some(([p, q]) => [0.2, 0.4, 0.6, 0.8].some((t) => { const tx = p[0] + (q[0] - p[0]) * t, ty = p[1] + (q[1] - p[1]) * t; return tx > c.x0 && tx < c.x1 && ty > c.y0 && ty < c.y1; })) || alheio(b, c)) continue;
        m = { custo, c, x, y, fx, fy };
      }
      if (m && Math.hypot(m.fx - m.x, m.fy - m.y) > 11) { b.linha = [m.x, m.y, m.fx, m.fy]; riscos.push([[m.x, m.y], [m.fx, m.fy]]); b.risco = no("g", {}, setas); no("line", { x1: m.x, y1: m.y, x2: m.fx, y2: m.fy }, b.risco); no("circle", { cx: m.fx, cy: m.fy, r: 2 }, b.risco); }
      return m && m.c;
    };
    const assenta = (b, ok) => { b.cx = ok; b.el.classList.toggle("some", !ok); if (ok) { oc.push(ok); nomesJa.push(ok); b.el.style.transform = `translate(${((ok.x0 + ok.x1) / 2).toFixed(1)}px, ${((ok.y0 + ok.y1) / 2).toFixed(1)}px) translate(-50%, -50%)`; } };
    for (const b of [...M.bairros].sort((a, b) => comEscola.has(b.n) - comEscola.has(a.n) || b.end - a.end)) {
      const [cx, cy] = px(...b.c), [tw, th] = texto(b.el), w = tw + 6, h = th + 2, tem = comEscola.has(b.n), s = Math.max(1, k / 0.2); let ok = null; b.risco = null; b.linha = null;
      for (const nivel of tem ? [1, 0] : justo ? [] : [0]) { const serve = (c) => livre(c) && (nivel ? inteiro(b, c) : dentro(b, (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2)) && !alheio(b, c); if (ok) break;
      for (const [ox, oy] of [[0, 0], [0, -14], [0, 16], [0, -30], [0, 32], [-28, 0], [30, 0], [-34, -24], [34, -24], [-34, 26], [34, 26], [0, -48], [0, 50], [-62, 0], [62, 0], [-60, 44], [60, 44], [-70, -44], [70, -44], [0, 74], [0, -74], [0, 100], [-80, 90], [80, -90]]) { const c = caixaDe(cx + ox * s, cy + oy * s, w, h); if (serve(c)) { ok = c; break; } }
        if (!ok && tem) { const g = []; for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) { const p = px(b.bb[0] + ((b.bb[1] - b.bb[0]) * i) / 14, b.bb[2] + ((b.bb[3] - b.bb[2]) * j) / 14); g.push([Math.hypot(p[0] - cx, p[1] - cy), p]); } for (const [, p] of g.sort((x, y) => x[0] - y[0])) { const c = caixaDe(...p, w, h); if (serve(c)) { ok = c; break; } } }
      }
      if (!ok && tem && cx > esq && cx < W && cy > 0 && cy < H) ok = puxa(b, [[cx, cy]], w, h, justo ? { longo: 34, fere: 0, bate: 0, raio: 170 } : { longo: 100, fere: 3, bate: 99, raio: 170 });
      assenta(b, ok); b.el.classList.toggle("com", tem);
    }
    // Segunda chance, só no mapa por escola: com zoom, o centro do bairro costuma cair fora do quadro, então o traço parte da área que está à vista
    if (!op.veu) for (const b of ESCOLAS) if (!b.cx) {
      const vis = []; for (let i = 1; i < 18; i++) for (let j = 1; j < 18; j++) { const p = px(b.bb[0] + ((b.bb[1] - b.bb[0]) * i) / 18, b.bb[2] + ((b.bb[3] - b.bb[2]) * j) / 18); if (p[0] > 8 && p[0] < W - 8 && p[1] > 8 && p[1] < H - 8 && dentro(b, ...p)) vis.push(p); }
      if (vis.length < 3) continue; const mx = vis.reduce((t, p) => t + p[0], 0) / vis.length, my = vis.reduce((t, p) => t + p[1], 0) / vis.length; vis.sort((p, q) => Math.hypot(p[0] - mx, p[1] - my) - Math.hypot(q[0] - mx, q[1] - my));
      const [tw, th] = texto(b.el); assenta(b, puxa(b, [0, 0.25, 0.5, 0.75, 0.98].map((t) => vis[Math.floor(t * (vis.length - 1))]), tw + 6, th + 2, justo ? { longo: 78, fere: 3, bate: 0, raio: 150 } : { longo: 130, fere: 5, bate: 0, raio: 200 }));
    }
    const [rx, ry] = px(-1905, -620); rio.style.transform = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px) translate(-50%, -50%) rotate(76deg)`; rio.classList.toggle("some", rx < 20 || justo); rio.cx = caixaDe(rx, ry, 34, 78);
  }
  // contorno lido uma vez como lista de pontos: perguntar ao SVG a cada tentativa travava o celular na abertura
  for (const b of M.bairros) b.anel = b.d.split("M").filter(Boolean).map((t) => { const n = t.match(/-?\d+(\.\d+)?/g).map(Number), r = [[n[0], n[1]]]; for (let i = 2; i < n.length; i += 2) { const u = r[r.length - 1]; r.push([u[0] + n[i], u[1] + n[i + 1]]); } return r; });
  for (const b of M.bairros) { const p = b.anel.flat(), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); b.bb = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; }
  const dentro = (b, tx, ty) => { const x = (tx - dx) / k, y = (ty - dy) / k; if (x < b.bb[0] || x > b.bb[1] || y < b.bb[2] || y > b.bb[3]) return false; let d = false; for (const r of b.anel) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };

  function pinta() {
    const a = est.ano, com = Object.fromEntries(F.escolas.map((e) => [e.id, a && !porId[e.id].oculta ? e.h[a] : null]));
    // a escola escolhida que não teve urna no ano continua no mapa, com a bolinha vazada
    if (op.detalhe && a && est.sel && !com[est.sel] && !porId[est.sel].oculta) com[est.sel] = { v: 0, oca: true };
    for (const b of M.bairros) { const p = a ? pct[a][b.n] : undefined; formas[b.n].style.fill = p === undefined ? "" : cor(p); b.el.classList.toggle("on", !!est.sel && M.escola[est.sel] === b.n); b.el.classList.toggle("com", p !== undefined); }
    const s = est.passa || est.sel; realce.setAttribute("d", s ? M.bairros.find((b) => b.n === M.escola[s]).d : ""); realce.classList.toggle("on", !!s);
    for (const e of E) e.r = com[e.id] ? raio(com[e.id].v) : 0.01;
    // o traço até o lugar exato só aparece quando o ponto está à vista e nenhuma outra bolinha fica no caminho
    const vao = (e, b) => Math.hypot(e.ax - b.bx, e.ay - b.by) - b.r;
    for (const e of E) e.liga = !!com[e.id] && e.longe && !E.some((b) => com[b.id] && (vao(e, b) < 4 || (b !== e && vao(e, b) < vao(e, e) + 2))) && !corta(e, e.ax, e.ay, com);
    for (const a of E) for (const b of E) if (a !== b && a.liga && b.liga && encontra([a.ax, a.ay], [a.bx, a.by], [b.ax, b.ay], [b.bx, b.by])) a.liga = b.liga = false;
    // bolinha pequena leva o número ao lado; sem lugar encostado, ele se afasta um pouco e um traço azul o liga à bolinha
    const tampas = coberto(), fixos = [...tampas, ...M.bairros.flatMap((b) => (b.cx && comEscola.has(b.n) ? [b.cx] : []))], ocup = [...fixos]; let semNumero = 0; numeros = [];
    for (const e of E) if (e.liga) for (let i = 0; i < 8; i++) ocup.push(caixaDe(e.ax + ((e.bx - e.ax) * i) / 7, e.ay + ((e.by - e.ay) * i) / 7, 6, 6));
    for (const b of M.bairros) if (b.cx && b.linha) for (let i = 0; i < 9; i++) ocup.push(caixaDe(b.linha[0] + ((b.linha[2] - b.linha[0]) * i) / 8, b.linha[1] + ((b.linha[3] - b.linha[1]) * i) / 8, 6, 6));
    for (const e of [...E].sort((a, b) => a.r - b.r)) {
      const h = com[e.id]; e.n = null; e.fio = null; if (!h || h.oca || e.r >= LIM || e.bx < 0 || e.bx > W || e.by < 0 || e.by > H) continue;
      { const w = `${h.v}`.length * letra * 0.62 + 2; for (const vizinha of [8, 4, 1.5]) for (const [ux, uy] of e.n ? [] : [[0, 1], [0, -1], [1, 0], [-1, 0], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) { const x = ux * (e.r + 2.5 + w / 2), y = uy * (e.r + 2 + letra / 2), c = caixaDe(e.bx + x, e.by + y, w, letra); if (c.x0 > 2 && c.x1 < W - 2 && !E.some((b) => b !== e && com[b.id] && bate(c, b.bx, b.by, b.r + vizinha) > 0) && !ocup.some((q) => cruza(c, q) > 0) && !numeros.some((q) => cruza(c, q, vizinha - 1.5) > 0)) { e.n = [x, y]; c.e = e; numeros.push(c); break; } } }
      if (!e.n) {
        // primeiro sem cruzar nada; se não der, passa por cima de traço; em último caso, de nome de bairro
        const w = `${h.v}`.length * letra * 0.62 + 2; let m = null;
        for (const evita of [ocup, fixos, tampas, []]) for (const g of m ? [] : [6, 11, 17, 24, 32, 42, 54, 68]) for (let i = 0; i < 24; i++) {
          const ux = Math.cos((i * Math.PI) / 12), uy = Math.sin((i * Math.PI) / 12), x = ux * (e.r + g + w / 2), y = uy * (e.r + g + 5), c = caixaDe(e.bx + x, e.by + y, w, letra); if (c.x0 < 3 || c.x1 > W - 3 || c.y0 < 3 || c.y1 > H - 3 || (m && g >= m.custo)) continue;
          if (E.some((b) => b !== e && com[b.id] && bate(c, b.bx, b.by, b.r + (evita.length ? 2 : 0)) > 0) || [...evita, ...numeros].some((q) => cruza(c, q) > 0) || corta(e, e.bx + x, e.by + y, com, evita.length ? 1 : -2) || fura(e, e.bx + x, e.by + y, [...evita, ...numeros])) continue;
          m = { custo: g, x, y, c };
        }
        if (m) { e.n = [m.x, m.y]; m.c.e = e; numeros.push(m.c); const l = Math.hypot(m.x, m.y), s = l - Math.min((w / 2 + 1) / Math.abs(m.x / l || 1e-6), 7 / Math.abs(m.y / l || 1e-6)); if (s > e.r + 2) e.fio = [m.x / l, m.y / l, s]; }
      }
      if (!e.n) semNumero = Math.max(semNumero, h.v);
    }
    ligas.replaceChildren(); for (const e of E) if (e.n && e.fio) { const [ux, uy, s] = e.fio; e.fioEl = no("line", { x1: e.bx + ux * e.r, y1: e.by + uy * e.r, x2: e.bx + ux * s, y2: e.by + uy * s }, ligas); } else e.fioEl = null;
    caixa.dataset.semNumero = semNumero;
    for (const e of E) {
      const h = com[e.id], r = e.r; e.g.classList.toggle("vazia", !h); e.g.classList.toggle("oca", !!h?.oca); e.g.classList.toggle("sel", e.id === est.sel); e.g.classList.toggle("passa", e.id === est.passa && e.id !== est.sel);
      e.c.style.transform = `scale(${r.toFixed(2)})`; const fora = !!e.n; e.g.classList.toggle("fora", fora); e.t.setAttribute("x", fora ? e.n[0] : 0); e.t.setAttribute("y", fora ? e.n[1] : 0);
      if (h) e.t.textContent = h.oca ? "" : N(h.v); e.t.style.opacity = h && (fora || r >= LIM) ? 1 : 0; e.t.style.fontSize = `${Math.max(letra, Math.min(letra * 1.5, r * 0.62)).toFixed(1)}px`;
      const g = e.liga; e.guia.style.opacity = g ? 1 : 0; e.pino.style.opacity = g ? 1 : 0;
    }
    if (est.sel) bolas.append(porId[est.sel].g); if (est.passa) bolas.append(porId[est.passa].g);
    rotula(com);
  }
  // o traço da etiqueta passaria por cima de outra bolinha?
  const corta = (e, x, y, com, f = 1) => E.filter((b) => { if (b === e || !com[b.id]) return false; const vx = x - e.bx, vy = y - e.by, t = Math.max(0, Math.min(1, ((b.bx - e.bx) * vx + (b.by - e.by) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(e.bx + vx * t - b.bx, e.by + vy * t - b.by) < b.r + f; }).length;
  const passa = (x1, y1, x2, y2, q) => { let a = 0, b = 1; for (const [p, r] of [[x1 - x2, x1 - q.x0], [x2 - x1, q.x1 - x1], [y1 - y2, y1 - q.y0], [y2 - y1, q.y1 - y1]]) { if (!p) { if (r < 0) return false; continue; } const t = r / p; if (p < 0) a = Math.max(a, t); else b = Math.min(b, t); } return a < b; };
  const fura = (e, x, y, caixas) => { const d = Math.hypot(x - e.bx, y - e.by) || 1, t = Math.min(1, (e.r + 1) / d), x1 = e.bx + (x - e.bx) * t, y1 = e.by + (y - e.by) * t; return caixas.some((q) => passa(x1, y1, x, y, q)); };
  const bate = (c, x, y, r) => Math.max(0, r - Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.y0 - y, 0, y - c.y1))), um = (v) => Math.max(-1, Math.min(1, v * 1.7));
  /* A etiqueta gira em volta da bolinha, cada vez mais longe, até achar lugar que não cubra bolinha, legenda, nome de bairro nem outra etiqueta.
     A da escola escolhida leva só o nome (os números estão no quadro ao lado) e um traço sempre que não estiver encostada na bolinha dela. */
  function rotula(com) {
    const f = op.folga(W, H, est.quadro), ids = [...new Set([est.passa, op.semEtiqueta?.() ? null : est.sel, ...est.rotula].filter((i) => i && com[i]))], cheio = coberto(), nCob = cheio.length, nome = M.bairros.flatMap((b) => (b.cx && comEscola.has(b.n) ? [b.cx] : [])), riscosB = M.bairros.flatMap((b) => (b.cx && b.linha ? [b.linha] : [])), tracos = [], usados = new Set(), y0 = op.veu ? 58 : 6, y1 = H - (op.veu ? f.piso : 6), x0 = Math.max(8, f.l * 0.9); puxa.replaceChildren();
    for (const id of ids) {
      const e = porId[id]; let q = etiquetas.querySelector(`[data-id="${id}"]`); if (!q) { q = div("etq", "", etiquetas); q.dataset.id = id; }
      const det = op.detalhe && (id === est.sel || id === est.passa), conta = det && (id === est.passa || com[id].oca); q.innerHTML = e.r < LIM && !e.n && !det ? `<b>${N(com[id].v)}</b> ` : ""; q.append(curto(e.nome)); const bairro = M.bairros.find((b) => b.n === M.escola[id]); if (conta && !bairro.cx) { const l = document.createElement("small"); l.textContent = bairro.n; q.append(l); } if (conta) { const l = document.createElement("small"); l.innerHTML = op.detalhe(id, est.ano); q.append(l); } q.classList.toggle("sel", id === est.sel); usados.add(id);
      q.classList.remove("linha"); let w = q.offsetWidth, h = q.offsetHeight, m = null, melhor = null;
      const prova = (cx, cy, d, i) => {
        const c = caixaDe(cx, cy, w + 4, h + 4), fora = Math.max(0, x0 - c.x0) + Math.max(0, c.x1 - W + 8) + Math.max(0, y0 - c.y0) + Math.max(0, c.y1 - y1); if (det && fora > 0.5) return;
        const toca = E.reduce((s, b) => s + (com[b.id] ? bate(c, b.bx, b.by, b.r + 2) : 0), 0) + cheio.reduce((s, b) => s + cruza(c, b), 0), lx = Math.min(c.x1 - 12, Math.max(c.x0 + 12, e.bx)), ly = Math.min(c.y1 - 4, Math.max(c.y0 + 4, e.by));
        const vao = Math.hypot(lx - e.bx, ly - e.by) - e.r, solta = vao > 13, cortes = solta ? corta(e, lx, ly, com) : 0, junto = E.some((b) => b !== e && com[b.id] && bate(c, b.bx, b.by, b.r + 7) > 0), confunde = junto && (solta || det);
        const furou = solta && (fura(e, lx, ly, nome) || fura(e, lx, ly, det ? numeros : numeros.filter((n) => n.e !== e))), risca = riscosB.some((l) => passa(...l, c)), comprida = !det && vao > (W < 560 ? 70 : 170);
        const total = fora * 400 + toca * 300 + nome.reduce((s, b) => s + cruza(c, b), 0) * (det ? 0.8 : id === est.rotula[0] ? 0.02 : 2) + numeros.reduce((s, b) => s + cruza(c, b), 0) * 3 + (det ? cortes * 140 + (furou ? 90 : 0) + (confunde ? 90 : 0) + (risca ? 60 : 0) : (cortes ? 700 : 0) + (furou ? 420 : 0) + (confunde ? 420 : 0) + (risca ? 260 : 0)) + d * 3 + i;
        if (!m || total < m.total) m = { total, c, lx, ly, toca, ruim: toca > 0.5 || fora > 2 || cortes > 0 || (id !== est.rotula[0] && (confunde || furou || comprida)) };
      };
      const procura = () => {
      for (const d of det ? [5, 9, 14, 20, 28, 38, 50, 64, 80, 100, 128] : [6, 16, 30, 48, 70, 96, 128]) for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 12); prova(e.bx + Math.cos(a) * (e.r + d) + (um(Math.cos(a)) * w) / 2, e.by + Math.sin(a) * (e.r + d) + (um(Math.sin(a)) * h) / 2, d, i); }
      // sem lugar limpo em volta, a etiqueta da escolhida procura no mapa inteiro o ponto mais perto
      if (det && (!m || m.ruim)) for (let cx = x0 + w / 2 + 2; cx <= W - 10 - w / 2; cx += 10) for (let cy = y0 + h / 2 + 2; cy <= y1 - 2 - h / 2; cy += 9) prova(cx, cy, Math.hypot(Math.max(0, Math.abs(cx - e.bx) - w / 2), Math.max(0, Math.abs(cy - e.by) - h / 2)) - e.r, 0);
      }; procura();
      // cobriu alguma bolinha: tenta de novo com o texto numa linha só, mais larga e mais baixa
      if (det && (!m || m.toca > 0.5) && q.querySelector(".quebra")) { melhor = m; const [w0, h0] = [w, h]; q.classList.add("linha"); w = q.offsetWidth; h = q.offsetHeight; m = null; procura(); if (melhor && (!m || m.total > melhor.total)) { m = melhor; w = w0; h = h0; q.classList.remove("linha"); } }
      if (!m) { q.remove(); usados.delete(id); continue; }
      // etiqueta de apoio sem lugar limpo não aparece; a da escola escolhida, sempre
      if (m.ruim && id !== est.sel && id !== est.passa) { q.remove(); usados.delete(id); continue; }
      const { lx, ly } = m, ld = Math.hypot(lx - e.bx, ly - e.by);
      if (ld > e.r + (det ? 7 : 13)) for (const classe of det ? ["halo", "forte"] : [""]) no("line", { class: classe, x1: e.bx + ((lx - e.bx) / ld) * (e.r + 1), y1: e.by + ((ly - e.by) / ld) * (e.r + 1), x2: lx, y2: ly }, puxa);
      if (det && ld > e.r + 7) tracos.push([e.bx, e.by, lx, ly]);
      cheio.push(m.c); q.style.transform = `translate(${m.c.x0 + 2}px, ${m.c.y0 + 2}px)`;
      requestAnimationFrame(() => q.classList.add("viva"));
    }
    etiquetas.querySelectorAll(".etq").forEach((q) => { if (!usados.has(q.dataset.id)) q.remove(); });
    const etqs = cheio.slice(nCob); for (const b of [...M.bairros, rio]) { const c = !!b.cx && (etqs.some((q) => cruza(q, b.cx, -1) > 0 || (b.linha && passa(...b.linha, q))) || tracos.some((t) => passa(...t, b.cx)) || numeros.some((n) => cruza(n, b.cx, -3) > 0)); (b.el ?? b).classList.toggle("cede", c); b.risco?.classList.toggle("cede", c); }
    for (const n of numeros) if (etqs.some((q) => cruza(q, n, -2) > 0)) { n.e.t.style.opacity = 0; if (n.e.fioEl) n.e.fioEl.style.opacity = 0; }
  }

  const perto = (ev) => { if (!est.ano) return null; const b = caixa.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top, a = F.porId; let m = null, dm = 1e9; for (const e of E) { if (!a[e.id].h[est.ano] || e.oculta) continue; const d = Math.hypot(x - e.bx, y - e.by) - e.r; if (d < dm) { dm = d; m = e; } } return dm < (ev.pointerType === "touch" ? 16 : 5) ? m.id : null; };
  if (op.aoEscolher) {
    caixa.addEventListener("pointermove", (ev) => { if (ev.pointerType === "touch") return; const id = perto(ev); caixa.style.cursor = id ? "pointer" : ""; if (id !== est.passa) { est.passa = id; pinta(); } });
    caixa.addEventListener("pointerleave", () => { if (est.passa) { est.passa = null; pinta(); } });
    caixa.addEventListener("click", (ev) => { const id = perto(ev); if (id) op.aoEscolher(id, est.ano); });
  }
  const api = {
    raio, cor, topo, pct, // no enquadramento em que o mapa já está, vale o que se vê na tela
    cabe: (id, q) => { const e = porId[id], r = QUADRO[q]; if (W && est.quadro === q) return !e.oculta && e.by > 52; return e.x > r.x0 && e.x < r.x1 && e.y > r.y0 && e.y < r.y1; },
    mostra(n) { const q = est.quadro; Object.assign(est, n); if (!W) return; if (est.quadro !== q) arruma(); pinta(); },
    refaz() { if (W) { arruma(); pinta(); } },
  };
  // op.adia: o mapa que está longe da tela só se desenha quando a pessoa chega perto
  let longe = !!op.adia;
  const mede = () => {
    if (longe) return; const w = caixa.clientWidth, h = caixa.clientHeight; if (!w || !h || (w === W && Math.abs(h - H) < 1)) return; W = w; H = h; for (const s of [base, svg]) s.setAttribute("viewBox", `0 0 ${W} ${H}`);
    caixa.classList.add("parado"); arruma(); pinta(); requestAnimationFrame(() => requestAnimationFrame(() => caixa.classList.remove("parado")));
  };
  new ResizeObserver(mede).observe(caixa);
  if (longe) { const io = new IntersectionObserver((v) => { if (v.some((x) => x.isIntersecting)) { io.disconnect(); longe = false; mede(); } }, { rootMargin: "1400px 0px" }); io.observe(caixa); }
  document.fonts?.ready.then(() => api.refaz());
  return api;
};
