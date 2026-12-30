/* PULSO · versão 4 · o mapa 2D de União dos Palmares. Desenho em SVG, sem biblioteca e sem mapa de terceiros.
   criaMapa(caixa, { titulo, folga, veu, tapa, aoEscolher }) devolve { mostra(estado), cabe(id, quadro), raio(v), cor(p), aoMedir }.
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
  const curto = (s) => s.replace(/^(Educandário|Grupo Escolar|Creche Municipal) /, "").replace(" Duarte de Barros", "").replace(" Augusta dos Santos", "").replace("Dr. Mário Gomes de Barros", "Dr. Mário Gomes");
  const fim = (e) => ({ id: e.id, nome: e.nome, x: (e.lng - o.lng) * o.kx, y: -(e.lat - o.lat) * o.ky, max: Math.max(...F.anos.map((a) => e.h[a]?.v ?? 0)) });
  const E = F.escolas.map(fim), porId = Object.fromEntries(E.map((e) => [e.id, e])), MAIOR = Math.max(...E.map((e) => e.max));
  const QUADRO = { cidade: { x0: -2020, x1: 2240, y0: -1380, y1: 1060 }, centro: { x0: -1880, x1: -900, y0: -330, y1: 800 } };

  /* % dos válidos por bairro e ano: soma dos votos sobre a soma dos válidos das escolas que ficam ali */
  const pct = {}; let topo = 0;
  for (const a of F.anos) { pct[a] = {}; for (const b of M.bairros) { let v = 0, t = 0; F.escolas.forEach((e) => { if (M.escola[e.id] === b.n && e.h[a]) { v += e.h[a].v; t += e.h[a].val; } }); if (t) topo = Math.max(topo, (pct[a][b.n] = (v / t) * 100)); } }
  const TOM = [[246, 233, 203], [242, 205, 131], [226, 158, 52]], cor = (p) => { const t = Math.min(1, p / topo) * 2, i = Math.min(1, Math.floor(t)); return `rgb(${TOM[i].map((c, k) => Math.round(c + (TOM[i + 1][k] - c) * (t - i)))})`; };

  const base = no("svg", { class: "mp", "aria-hidden": "true" }, caixa), terra = no("g", { class: "terra" }, base), nomes = div("nomes", "", caixa);
  if (op.veu) div("veu", "", caixa);
  const svg = no("svg", { class: "mp", role: "img", "aria-label": op.titulo }, caixa);
  no("path", { class: "agua", d: M.traco.agua }, terra); no("path", { class: "rio", d: M.traco.rio }, terra);
  const formas = Object.fromEntries(M.bairros.map((b) => [b.n, no("path", { class: "bairro", d: b.d }, terra)]));
  no("path", { class: "rua", d: M.traco.rua }, terra); no("path", { class: "via", d: M.traco.via }, terra); no("path", { class: "trilho", d: M.traco.trilho }, terra);
  const realce = no("path", { class: "realce" }, terra), guias = no("g", { class: "guias" }, svg), puxa = no("g", { class: "puxa" }, svg), bolas = no("g", { class: "bolas" }, svg);
  const etiquetas = div("etiquetas", "", caixa); nomes.setAttribute("aria-hidden", "true"); etiquetas.setAttribute("aria-hidden", "true");
  for (const b of M.bairros) b.el = div("nb", b.n, nomes);
  const rio = div("nb nrio", op.veu ? "" : "Rio Mundaú", nomes), setas = no("g", { class: "aponta" }, base);
  for (const e of [...E].sort((a, b) => b.max - a.max)) { e.guia = no("line", {}, guias); e.pino = no("circle", { r: 2.6, class: "pino" }, guias); e.g = no("g", { class: "bola" }, bolas); e.c = no("circle", { r: 1 }, e.g); e.t = no("text", { dy: ".35em" }, e.g); }

  let W = 0, H = 0, k = 1, dx = 0, dy = 0, rMax = 30, est = { ano: null, sel: null, passa: null, quadro: "cidade", rotula: [] };
  const raio = (v) => (v > 0 ? Math.max(4.5, rMax * Math.sqrt(v / MAIOR)) : 4.5), px = (x, y) => [x * k + dx, y * k + dy];

  /* Cada bolinha nasce no lugar da escola e só se afasta o necessário para não cobrir a vizinha.
     O cálculo usa o maior tamanho de cada escola: assim ela fica no mesmo ponto em todos os anos. */
  function arruma() {
    const f = op.folga(W, H), q = QUADRO[est.quadro], bw = q.x1 - q.x0, bh = q.y1 - q.y0, lw = W - f.l - f.r, lh = H - f.t - f.b;
    k = Math.min(lw / bw, lh / bh); dx = f.l + (lw - bw * k) / 2 - q.x0 * k; dy = f.t + (lh - bh * k) / 2 - q.y0 * k;
    rMax = Math.max(21, Math.min(38, Math.sqrt(lw * lh) / 19)) * (est.quadro === "centro" ? 1.25 : 1);
    for (const e of E) { [e.ax, e.ay] = px(e.x, e.y); e.bx = e.ax; e.by = e.ay; e.rm = raio(e.max) + 2; }
    for (let n = 0; n < 420; n++) {
      for (const e of E) { e.bx += (e.ax - e.bx) * 0.035; e.by += (e.ay - e.by) * 0.035; }
      for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
        const a = E[i], b = E[j]; let ux = b.bx - a.bx, uy = b.by - a.by, d = Math.hypot(ux, uy); if (d < 0.01) { ux = 1; uy = 0.4; d = 1; }
        const s = a.rm + b.rm - d; if (s <= 0) continue; const pa = b.rm / (a.rm + b.rm); a.bx -= (ux / d) * s * pa; a.by -= (uy / d) * s * pa; b.bx += (ux / d) * s * (1 - pa); b.by += (uy / d) * s * (1 - pa);
      }
    }
    terra.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${k.toFixed(5)})`;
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

  /* Bairro com escola sempre tem nome: dentro dele ou, sem lugar limpo, ao lado e com um traço. Os outros, só onde cabe. */
  function batiza() {
    const oc = [...discos(), ...coberto()], f = op.folga(W, H), com = new Set(Object.values(M.escola)), esq = f.l * 0.86 + 4; setas.replaceChildren();
    const livre = (c) => c.x0 >= esq && c.x1 <= W - 4 && c.y0 >= (op.veu ? 62 : 4) && c.y1 <= H - (op.veu ? f.piso + 26 : 4) && !oc.some((q) => cruza(c, q) > 0);
    for (const b of [...M.bairros].sort((a, b) => com.has(b.n) - com.has(a.n) || b.end - a.end)) {
      const [cx, cy] = px(...b.c), w = b.el.offsetWidth + 6, h = b.el.offsetHeight + 2, tem = com.has(b.n), s = Math.max(1, k / 0.2); let ok = null;
      if (tem || W >= 560) for (const [ox, oy] of [[0, 0], [0, -14], [0, 16], [0, -30], [0, 32], [-28, 0], [30, 0], [-34, -24], [34, -24], [-34, 26], [34, 26], [0, -48], [0, 50], [-62, 0], [62, 0], [-60, 44], [60, 44], [-70, -44], [70, -44], [0, 74], [0, -74], [0, 100], [-80, 90], [80, -90]]) { const c = caixaDe(cx + ox * s, cy + oy * s, w, h); if (livre(c) && dentro(b, (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2)) { ok = c; break; } }
      if (!ok && tem && cx > esq && cx < W && cy > 0 && cy < H) {
        // o traço vai do nome até a beira do bairro; vence o mais curto que não passe por bolinha nem por outro nome
        let m = null; for (let r = 24; r < 170; r += 12) for (let i = 0; i < 20; i++) {
          const a = (i * Math.PI) / 10, c = caixaDe(cx + Math.cos(a) * (r + w * 0.4), cy + Math.sin(a) * r, w, h); if (!livre(c) || (m && r * 0.3 > m.custo)) continue;
          const x = Math.min(c.x1 - 6, Math.max(c.x0 + 6, cx)), y = Math.min(c.y1, Math.max(c.y0, cy)); let fx = cx, fy = cy, bate = 0;
          for (let n = 0; n <= 14; n++) { const tx = x + ((cx - x) * n) / 14, ty = y + ((cy - y) * n) / 14; if (dentro(b, tx, ty)) { const q = Math.min(1, (n + 0.7) / 14); fx = x + (cx - x) * q; fy = y + (cy - y) * q; break; } if (n && oc.some((q) => tx > q.x0 && tx < q.x1 && ty > q.y0 && ty < q.y1)) bate++; }
          const longo = Math.hypot(fx - x, fy - y), custo = longo + bate * 24 + r * 0.3; if (!m || custo < m.custo) m = { custo, longo, c, x, y, fx, fy };
        }
        // no mapa da história em tela estreita, nome longe demais do bairro mais atrapalha que ajuda
        if (m && !(op.veu && W < 560 && m.longo > 44)) { ok = m.c; no("line", { x1: m.x, y1: m.y, x2: m.fx, y2: m.fy }, setas); no("circle", { cx: m.fx, cy: m.fy, r: 2 }, setas); }
      }
      b.cx = ok; b.el.classList.toggle("some", !ok); b.el.classList.toggle("com", tem);
      if (ok) { oc.push(ok); b.el.style.transform = `translate(${((ok.x0 + ok.x1) / 2).toFixed(1)}px, ${((ok.y0 + ok.y1) / 2).toFixed(1)}px) translate(-50%, -50%)`; }
    }
    const [rx, ry] = px(-1905, -620); rio.style.transform = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px) translate(-50%, -50%) rotate(76deg)`; rio.classList.toggle("some", rx < 20 || W < 560);
  }
  // contorno lido uma vez como lista de pontos: perguntar ao SVG a cada tentativa travava o celular na abertura
  for (const b of M.bairros) b.anel = b.d.split("M").filter(Boolean).map((t) => { const n = t.match(/-?\d+(\.\d+)?/g).map(Number), r = [[n[0], n[1]]]; for (let i = 2; i < n.length; i += 2) { const u = r[r.length - 1]; r.push([u[0] + n[i], u[1] + n[i + 1]]); } return r; });
  const dentro = (b, tx, ty) => { const x = (tx - dx) / k, y = (ty - dy) / k; let d = false; for (const r of b.anel) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };

  function pinta() {
    const a = est.ano, com = Object.fromEntries(F.escolas.map((e) => [e.id, a ? e.h[a] : null]));
    for (const b of M.bairros) { const p = a ? pct[a][b.n] : undefined; formas[b.n].style.fill = p === undefined ? "" : cor(p); b.el.classList.toggle("on", !!est.sel && M.escola[est.sel] === b.n); }
    const s = est.passa || est.sel; realce.setAttribute("d", s ? M.bairros.find((b) => b.n === M.escola[s]).d : ""); realce.classList.toggle("on", !!s);
    for (const e of E) {
      const h = com[e.id], r = h ? raio(h.v) : 0.01; e.r = r; e.g.classList.toggle("vazia", !h); e.g.classList.toggle("sel", e.id === est.sel); e.g.classList.toggle("passa", e.id === est.passa && e.id !== est.sel);
      e.c.style.transform = `scale(${r.toFixed(2)})`; const fora = !!h && r < 8.5 && est.quadro === "centro"; e.g.classList.toggle("fora", fora); e.t.setAttribute("y", fora ? r + 9 : 0);
      if (h) e.t.textContent = N(h.v); e.t.style.opacity = h && (fora || r >= 8.5) ? 1 : 0; e.t.style.fontSize = `${Math.max(fora ? 12 : 10, Math.min(18, r * 0.62)).toFixed(1)}px`;
      const g = h && e.longe; e.guia.style.opacity = g ? 1 : 0; e.pino.style.opacity = g ? 1 : 0;
    }
    if (est.sel) bolas.append(porId[est.sel].g); if (est.passa) bolas.append(porId[est.passa].g);
    rotula(com);
  }
  // o traço da etiqueta passaria por cima de outra bolinha?
  const corta = (e, x, y, com) => E.some((b) => { if (b === e || !com[b.id]) return false; const vx = x - e.bx, vy = y - e.by, t = Math.max(0, Math.min(1, ((b.bx - e.bx) * vx + (b.by - e.by) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(e.bx + vx * t - b.bx, e.by + vy * t - b.by) < b.r + 1; });
  const bate = (c, x, y, r) => Math.max(0, r - Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.y0 - y, 0, y - c.y1))), um = (v) => Math.max(-1, Math.min(1, v * 1.7));
  /* A etiqueta gira em volta da bolinha, cada vez mais longe, até achar lugar que não cubra bolinha, legenda, nome de bairro nem outra etiqueta */
  function rotula(com) {
    const f = op.folga(W, H), ids = [...new Set([est.passa, est.sel, ...est.rotula].filter((i) => i && com[i]))], cheio = coberto(), nome = M.bairros.flatMap((b) => (b.cx && b.el.classList.contains("com") ? [b.cx] : [])), usados = new Set(), y0 = op.veu ? 58 : 6, y1 = H - (op.veu ? f.piso : 6), x0 = Math.max(8, f.l * 0.9); puxa.replaceChildren();
    for (const id of ids) {
      const e = porId[id]; let q = etiquetas.querySelector(`[data-id="${id}"]`); if (!q) { q = div("etq", "", etiquetas); q.dataset.id = id; }
      q.innerHTML = e.r < 8.5 ? `<b>${N(com[id].v)}</b> ` : ""; q.append(curto(e.nome)); q.classList.toggle("sel", id === est.sel); usados.add(id);
      const w = q.offsetWidth, h = q.offsetHeight; let m = null;
      for (const d of [6, 16, 30, 48, 70, 96, 128]) for (let i = 0; i < 24; i++) {
        const a = -Math.PI / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 12), cx = e.bx + Math.cos(a) * (e.r + d) + (um(Math.cos(a)) * w) / 2, cy = e.by + Math.sin(a) * (e.r + d) + (um(Math.sin(a)) * h) / 2, c = caixaDe(cx, cy, w + 4, h + 4);
        const fora = Math.max(0, x0 - c.x0) + Math.max(0, c.x1 - W + 8) + Math.max(0, y0 - c.y0) + Math.max(0, c.y1 - y1), toca = E.reduce((s, b) => s + (com[b.id] ? bate(c, b.bx, b.by, b.r + 2) : 0), 0) + cheio.reduce((s, b) => s + cruza(c, b), 0), lx = Math.min(c.x1 - 12, Math.max(c.x0 + 12, e.bx)), ly = Math.min(c.y1 - 4, Math.max(c.y0 + 4, e.by));
        const total = fora * 400 + toca * 300 + nome.reduce((s, b) => s + cruza(c, b), 0) * 2 + (corta(e, lx, ly, com) ? 700 : 0) + d * 3 + i; if (!m || total < m.total) m = { total, c, lx, ly, ruim: toca > 0.5 || fora > 2 };
      }
      // etiqueta de apoio sem lugar limpo não aparece; a da escola escolhida, sempre
      if (m.ruim && id !== est.sel && id !== est.passa) { q.remove(); usados.delete(id); continue; }
      const { lx, ly } = m, ld = Math.hypot(lx - e.bx, ly - e.by);
      if (ld > e.r + 13) no("line", { x1: e.bx + ((lx - e.bx) / ld) * (e.r + 1), y1: e.by + ((ly - e.by) / ld) * (e.r + 1), x2: lx, y2: ly }, puxa);
      cheio.push(m.c); q.style.transform = `translate(${m.c.x0 + 2}px, ${m.c.y0 + 2}px)`;
      requestAnimationFrame(() => q.classList.add("viva"));
    }
    etiquetas.querySelectorAll(".etq").forEach((q) => { if (!usados.has(q.dataset.id)) q.remove(); });
    for (const b of M.bairros) b.el.classList.toggle("cede", !!b.cx && cheio.some((c) => cruza(c, b.cx, -4) > 0));
  }

  const perto = (ev) => { if (!est.ano) return null; const b = caixa.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top, a = F.porId; let m = null, dm = 1e9; for (const e of E) { if (!a[e.id].h[est.ano]) continue; const d = Math.hypot(x - e.bx, y - e.by) - e.r; if (d < dm) { dm = d; m = e; } } return dm < (ev.pointerType === "touch" ? 16 : 5) ? m.id : null; };
  if (op.aoEscolher) {
    caixa.addEventListener("pointermove", (ev) => { if (ev.pointerType === "touch") return; const id = perto(ev); caixa.style.cursor = id ? "pointer" : ""; if (id !== est.passa) { est.passa = id; pinta(); } });
    caixa.addEventListener("pointerleave", () => { if (est.passa) { est.passa = null; pinta(); } });
    caixa.addEventListener("click", (ev) => { const id = perto(ev); if (id) op.aoEscolher(id, est.ano); });
  }
  const api = {
    raio, cor, topo, pct, cabe: (id, q) => { const e = porId[id], r = QUADRO[q]; return e.x > r.x0 && e.x < r.x1 && e.y > r.y0 && e.y < r.y1; },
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
