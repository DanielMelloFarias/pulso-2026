/* PULSO · Câmara virtual, igual para toda cidade. Tudo que aparece vem de window.CAMARA (camara-CIDADE-dados.js); os lugares no plenário são ilustrativos. */
(() => {
  const C = window.CAMARA, P = C.pessoas, X = C.textos, $ = (id) => document.getElementById(id), N = (n) => n.toLocaleString("pt-BR"), calmo = matchMedia("(prefers-reduced-motion: reduce)"), estreito = matchMedia("(max-width: 960px)");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const PL = Object.fromEntries(C.plenarios.map((p) => [p.ano, p])), ANOS = C.plenarios.map((p) => p.ano), titulo = (a) => PL[a].rot ?? `Eleição de ${a}`, CARGOS = ["Presidência", "Vice-presidência", "1ª secretaria", "2ª secretaria"], minusc = (s) => s[0].toLowerCase() + s.slice(1), CURTOS = ["Presidência", "Vice", "1ª secretaria", "2ª secretaria"], PAPEIS = ["Presidência", "Relatoria", "Integrante"];
  const lugar = (ano, i) => PL[ano]?.l.find((x) => x.i === i), iniciais = (n) => { const w = n.replace(/^(Dr|Dona)\.? /, "").split(" ").filter((x) => /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(x)); return w[0][0] + (w.length > 1 ? w.at(-1)[0] : ""); };
  const img = (f, preguica = true) => `<img src="${C.fotos}${f}.webp" width="161" height="225" alt=""${preguica ? ' loading="lazy"' : ""}>`, cara = (i, ano) => { const f = lugar(ano, i)?.f; return `<span class="cara" aria-hidden="true">${f ? img(f) : iniciais(P[i].n)}</span>`; };
  const link = (f, texto) => {
    if (!Array.isArray(f)) return `<a href="${esc(C.fontes[f].u)}" target="_blank" rel="noopener">${esc(texto ?? C.fontes[f].n)}</a>`;
    const casa = (k) => C.fontes[k].n.split(", ")[0]; // da mesma origem, a partir da segunda só a data
    return lista(f.map((k, j) => link(k, j && casa(k) === casa(f[0]) ? C.fontes[k].n.slice(casa(k).length + 2) : undefined)));
  }, lista = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " e " + a.at(-1);
  // a Mesa que vale na data de hoje; nos mandatos passados, a primeira conhecida
  const hoje = (() => { const d = new Date(); return d.getFullYear() + d.getMonth() / 12 + d.getDate() / 372; })(), mesasDe = (ano) => C.mesas.filter((m) => m.leg === ano), mesaPadrao = (ano) => mesasDe(ano).find((m) => hoje >= m.ini && hoje < m.fim) ?? mesasDe(ano)[0] ?? null;

  /* ---------- lugares: a Mesa no alto, as cadeiras em arcos voltados para ela ---------- */
  const ORDEM = [2, 0, 1, 3]; // 1ª secretaria, presidência, vice, 2ª secretaria
  const assentos = (n, W, amplo) => {
    if (!amplo) {
      const q = Math.ceil(n / 4), por = Array.from({ length: q }, (_, k) => Math.floor(n / q) + (k < n % q ? 1 : 0)), arco = [], c = Math.min(154, (W - 14) / 4), alto = n < 10 ? 134 : n < 12 ? 124 : 114;
      por.forEach((m, r) => { for (let k = 0; k < m; k++) { const x = W / 2 + (k - (m - 1) / 2) * c, u = (x - W / 2) / (W / 2); arco.push({ x, y: 204 + r * alto + 16 * (1 - u * u) }); } });
      return { d: 60, w: c - (W > 360 ? 8 : 2), mesa: ORDEM.map((_, k) => ({ x: W / 2 + (k - 1.5) * c, y: 52 })), arco, H: 204 + q * alto + 12, cy: 178 };
    }
    const fora = n < 7 ? n : Math.round(n * 0.66), dentro = n - fora, cy = 198, junto = W < 860, rx = W / 2 - (junto ? (fora > 7 ? 75 : 82) : 88), f = junto ? 0.62 : 0.56, ry = fora > 7 ? Math.min(292, W * 0.348) : Math.min(278, W * 0.33), arco = [], fila = (m, a, b, g0) => { for (let k = 0; k < m; k++) { const g = (180 - g0 - (m === 1 ? 90 - g0 : (k * (180 - 2 * g0)) / (m - 1))) * Math.PI / 180; arco.push({ x: W / 2 + Math.cos(g) * a, y: cy + Math.sin(g) * b }); } };
    fila(fora, rx, ry, fora > 7 ? 1 : 4); if (dentro) fila(dentro, rx * f, ry * 0.42, dentro > 4 ? 6 : dentro > 2 ? 14 : 40);
    return { d: Math.min(78, W * 0.09), w: fora > 7 ? (W < 900 ? 108 : 112) : 128, mesa: ORDEM.map((_, k) => ({ x: W / 2 + (k - 1.5) * Math.min(138, W * 0.17), y: 62 })), arco, H: cy + ry + 110, cy, rx, ry, f };
  };

  /* ---------- 1. planta ---------- */
  const casa = $("casa"), atual = PL[ANOS.at(-1)], mAtual = mesaPadrao(atual.ano), nPres = new Set(C.galeria.filter((g) => !g.vago).map((g) => g.id ?? C.mesas[g.mesa].mesa[0])).size;
  const RETRATOS = C.mesas.map((m) => lugar(m.leg, m.mesa[0])?.f).filter(Boolean).reverse();
  // as comissões e o arquivo dividem as duas laterais; quanto mais salas, mais baixa cada uma
  const LADOS = (() => { const ids = [...C.salas.map((s) => s.id), "arq"], m = Math.ceil(ids.length / 2); return [ids.slice(0, m), ids.slice(m)]; })(), muitas = C.salas.length > 5, ha = muitas ? 64 : 73, HA = 391 + ha * LADOS[0].length;
  const PLANTA = {
    larga: { W: 1040, H: 710, gal: [8, 8, 1024, 112], pl: [262, 120, 516, 250, 262], ...Object.fromEntries(LADOS.flatMap((l, c) => l.map((k, j) => [k, [c ? 778 : 8, 120 + (582 / l.length) * j, 254, 582 / l.length]]))) },
    alta: { W: 390, H: HA, gal: [5, 5, 380, 76], pl: [5, 81, 380, 118, 176], ...Object.fromEntries(LADOS.flatMap((l, c) => l.map((k, j) => [k, [c ? 195 : 5, 386 + ((HA - 391) / l.length) * j, 190, (HA - 391) / l.length]]))) },
  };
  const desenha = () => {
    const alta = estreito.matches, G = PLANTA[alta ? "alta" : "larga"], { W, H } = G, r = (k, c) => { const [x, y, w, h] = G[k]; return `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"/>`; }, [px, py, pw, ph, pr] = G.pl, cx = px + pw / 2;
    const apse = `M${px} ${py}H${px + pw}V${py + ph}A${pw / 2} ${pr} 0 0 1 ${px} ${py + ph}Z`, salas = C.salas.map((s) => s.id);
    // porta: um vão na parede e a folha aberta
    const porta = (x, y, vert, s) => { const t = alta ? 24 : 42; return vert ? `<path class="p-vao" d="M${x} ${y}v${t}"/><path class="p-folha" d="M${x} ${y}h${s * t}A${t} ${t} 0 0 ${s > 0 ? 1 : 0} ${x} ${y + t}"/>` : `<path class="p-vao" d="M${x} ${y}h${t}"/><path class="p-folha" d="M${x} ${y}v${s * t}A${t} ${t} 0 0 ${s > 0 ? 0 : 1} ${x + t} ${y}"/>`; };
    const mesinha = (k) => { const [x, y, w, h] = G[k], esq = x < cx, bx = !alta && h < 150, dx = bx ? 46 : 58, tx = alta ? x + w - 24 : esq ? x + dx : x + w - dx, ty = alta ? y + h - 17 : y + h - (bx ? 29 : 36), a = alta ? 6 : bx ? 11 : 17, b = alta ? 3.6 : bx ? 5.5 : 8; return `<circle class="p-movel" cx="${tx}" cy="${ty}" r="${a}"/>` + [-90, 30, 150].map((g) => `<circle class="p-cad" cx="${(tx + Math.cos(g * Math.PI / 180) * (a + b + (alta ? 1.6 : 4))).toFixed(1)}" cy="${(ty + Math.sin(g * Math.PI / 180) * (a + b + (alta ? 1.6 : 4))).toFixed(1)}" r="${b}"/>`).join(""); };
    const [gx, gy, gw, gh] = G.gal, retratos = RETRATOS.slice(0, alta ? 6 : 12), a0 = alta ? 19 : 38, h0 = alta ? 26.5 : 53, passo = alta ? 27 : 55, x0 = gx + gw - (alta ? 10 : 22) - passo * (retratos.length - 1) - a0, quadros = retratos.map((f, k) => { const x = x0 + k * passo, y = gy + (alta ? 31 : 36); return `<path class="p-luz" d="M${x + a0 / 2} ${gy + 6}l${a0 * 0.8} ${y - gy + h0}h${-a0 * 1.6}z"/><image href="${C.fotos}${f}.webp" x="${x}" y="${y}" width="${a0}" height="${h0}"/><rect class="p-quadro" x="${x}" y="${y}" width="${a0}" height="${h0}"/>`; }).join("");
    const [ax, ay, aw, ah] = G.arq, est = Array.from({ length: alta ? 3 : 4 }, (_, k) => alta ? `<rect class="p-movel" x="${ax + aw - 46 + k * 13}" y="${ay + ah - 36}" width="8" height="27"/>` : `<rect class="p-movel" x="${ax + 70 + k * 46}" y="${ay + ah - (ah < 150 ? 58 : 88)}" width="20" height="${ah < 150 ? 44 : 64}"/><path d="M${ax + 70 + k * 46} ${ay + ah - (ah < 150 ? 47 : 72)}h20m-20 ${ah < 150 ? 11 : 16}h20m-20 ${ah < 150 ? 11 : 16}h20" stroke="#9a7836" stroke-width="1.2"/>`).join("");
    const arcos = [0.5, 0.87].map((f) => `<path class="p-arco" d="M${cx - pw / 2 * f} ${py + ph * 0.72}A${pw / 2 * f} ${(ph * 0.28 + pr) * f} 0 0 0 ${cx + pw / 2 * f} ${py + ph * 0.72}"/>`).join("");
    const L = mAtual.mesa, resto = atual.l.filter((x) => !L.includes(x.i));
    const lug = (() => { const topo = py + (alta ? 32 : 48), dm = alta ? 54 : 74, base = py + ph * (alta ? 0.62 : 0.5), rx = pw / 2 - (alta ? 34 : 46), ry = pr + ph * (alta ? 0.38 : 0.5) - (alta ? 34 : 46), F = [], fila = (m, a, b, g0) => { for (let j = 0; j < m; j++) { const g = (180 - g0 - (m === 1 ? 90 - g0 : (j * (180 - 2 * g0)) / (m - 1))) * Math.PI / 180; F.push([cx + Math.cos(g) * a, base + Math.sin(g) * b]); } }, fora = Math.min(7, resto.length); fila(fora, rx, ry, 6); fila(resto.length - fora, rx * (alta ? 0.6 : 0.55), ry * (alta ? 0.6 : 0.62), alta ? 14 : 20); return { mesa: ORDEM.map((c, j) => [cx + (j - 1.5) * dm, topo]), F }; })();
    const p100 = ([x, y]) => `left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%`, foto = (i, pos, c = "") => `<span class="p-cara${c}" style="${p100(pos)}">${img(lugar(atual.ano, i).f, false)}</span>`, area = (x, y, w, h) => `left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%`;
    const svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect class="p-hall" x="${gx}" y="${gy}" width="${gw}" height="${H - 2 * gy}"/>${r("gal", "p-piso f-gal")}${[...salas, "arq"].map((s) => r(s, `p-piso f-${s}`)).join("")}<path class="p-plen" d="${apse}"/>${arcos}
      <path class="p-movel" d="M${cx - (alta ? 118 : 160)} ${py + (alta ? 54 : 84)}q${alta ? 118 : 160} ${alta ? 14 : 22} ${alta ? 236 : 320} 0v${alta ? 8 : 12}q${alta ? -118 : -160} ${alta ? 14 : 22} ${alta ? -236 : -320} 0z"/>${quadros}${salas.map(mesinha).join("")}${est}
      <path class="p-muro" d="M${gx} ${gy}h${gw}v${H - 2 * gy}h${-gw}z"/>${r("gal", "p-muro")}<path class="p-muro" d="${apse}"/>${[...salas, "arq"].map((s) => r(s, "p-muro")).join("")}
      ${alta ? `<path class="p-vao" d="M${cx - 12} ${py}h24"/>` : `<path class="p-vao" d="M${cx - 21} ${py}h42"/>`}${alta ? "" : LADOS.flatMap((l, c) => l.map((s) => { const [x, y, w, h] = G[s]; return porta(c ? x : x + w, y + (h < 150 ? h - 56 : h - 66), true, c ? 1 : -1); })).join("") + porta(cx - 21, H - 8, false, -1)}</svg>`;
    const conta = (s) => { const c = C.comissoes.filter((c) => c.salas[s]).length; return muitas ? "" : `${c} ${c === 1 ? "período" : "períodos"} com registro`; }, com = (s, href, b, t) => `<a class="comodo-l" data-s="${s}" href="${href}" style="${area(...G[s])}"><b>${b}</b>${t ? `<span>${t}</span>` : ""}</a>`;
    casa.style.aspectRatio = `${W} / ${H}`; casa.classList.toggle("muitas", muitas);
    casa.innerHTML = svg + com("gal", "#presidentes", "Galeria dos presidentes", alta ? `${nPres} nomes` : `${nPres} nomes, ${X.galeria.anos}`)
      + `<a class="comodo-l meio" href="#plenario" aria-label="Plenário: ${atual.l.length} cadeiras, ${titulo(atual.ano).replace("E", "e")}" style="${area(px, py, pw, ph + pr)}"></a>` + C.salas.map((s) => com(s.id, "#comissoes", s.c, alta ? "" : conta(s.id))).join("") + com("arq", "#arquivo", "Arquivo", alta || muitas ? "" : "O que falta e as fontes")
      + `<span class="p-rot" aria-hidden="true" style="${p100([cx, alta ? py + ph * 0.93 : py + ph * 0.79])}"><b>Plenário</b>Eleição de ${atual.ano}</span>` + ORDEM.map((c, j) => L[c] ? foto(L[c], lug.mesa[j], c ? "" : " pres") : "").join("") + resto.map((x, j) => foto(x.i, lug.F[j])).join("");
  };
  desenha(); estreito.addEventListener("change", desenha);
  casa.addEventListener("pointerover", (e) => { const s = e.target.closest("[data-s]")?.dataset.s; casa.querySelectorAll(".p-piso").forEach((r) => r.classList.toggle("luz", r.classList.contains(`f-${s}`))); }); casa.addEventListener("pointerleave", () => casa.querySelectorAll(".luz").forEach((r) => r.classList.remove("luz")));

  /* ---------- histórico de cada pessoa ---------- */
  const papelDe = (c, s, k) => c.papeis?.[s]?.[k] ?? PAPEIS[Math.min(k, 2)]; // cada comissão pode ter cargos próprios
  const vitorias = (l) => { const n = l.filter((a) => !PL[a].rot).length, f = l.filter((a) => PL[a].rot).map((a) => PL[a].rot); return [n ? n === 1 ? "Eleição vencida" : `${n} eleições vencidas` : "", ...f].filter(Boolean).join(" e "); }; // rot: Câmara conhecida por documento, sem lista da eleição
  const historia = (i) => ({ anos: ANOS.filter((a) => lugar(a, i)), mesas: C.mesas.filter((m) => m.mesa.includes(i)).map((m) => ({ rot: m.rot, c: m.mesa.indexOf(i), futura: m.ini > hoje })), com: C.comissoes.flatMap((c) => C.salas.filter((s) => c.salas[s.id]?.includes(i)).map((s) => ({ rot: c.rot, s: s.c, p: c.salas[s.id].indexOf(i), papel: papelDe(c, s.id, c.salas[s.id].indexOf(i)) }))), semData: C.galeria.filter((g) => g.id === i && g.ficha) });

  /* ---------- 2. plenário ---------- */
  const palco = $("palco"), ficha = $("ficha"), estado = { ano: ANOS.at(-1), mesa: null, sel: null, pos: {} };
  const SALTOS = X.saltos;
  $("regua").innerHTML = ANOS.map((a) => (SALTOS[a] ? `<span class="salto" title="Sem lista pública localizada entre ${SALTOS[a]}"></span>` : "") + `<button type="button" data-ano="${a}">${a}</button>`).join("");
  let pronto = false; // na carga a régua já nasce no lugar; só anima quando a pessoa escolhe
  const centra = (b) => { const c = b.parentElement; if (c.scrollWidth > c.clientWidth) c.scrollTo({ left: b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2, behavior: calmo.matches || !pronto ? "instant" : "smooth" }); };

  const mostraFicha = () => {
    const i = estado.sel, x = lugar(estado.ano, i), h = historia(i), f = x.f, votos = x.v ? `<b>${N(x.v)} votos</b> em ${estado.ano}, pelo ${esc(x.p)}` : x.p ? `Cadeira de ${estado.ano}, pelo ${esc(x.p)}` : `Na Câmara em ${estado.ano}`, aberta = ficha.classList.contains("aberta");
    const bloco = (t, l) => l.length ? `<div><dt>${t}</dt>${l.map((y) => `<dd>${y}</dd>`).join("")}</div>` : "", ate = (m, meio) => `<b>${meio === true ? minusc(m.rot) : m.rot}</b>${m.futura ? ", com posse em 1º de janeiro" : ""}`;
    ficha.innerHTML = `<div class="fi-topo"><span class="fi-foto" aria-hidden="true">${f ? img(f, false) : iniciais(P[i].n)}</span><div><h3>${esc(P[i].n)}</h3>${P[i].c ? `<p class="fi-c">${esc(P[i].c)}</p>` : ""}<p class="fi-v">${votos}</p></div><button type="button" class="fi-abre" aria-expanded="${aberta}">${aberta ? "Fechar" : "Trajetória"}</button></div>
      <dl class="fi-lin"><div><dt>${vitorias(h.anos)}</dt><dd class="anos-l">${h.anos.map((a) => `<button type="button" data-ir="${a}"${a === estado.ano ? ' aria-current="true"' : ""} aria-label="Ver no plenário de ${a}">${a}</button>`).join("")}</dd></div>${bloco("Presidência da Câmara", [...h.mesas.filter((m) => !m.c).map((m) => ate(m)), ...h.semData.map((g) => g.ficha)])}${bloco("Outros cargos na Mesa", h.mesas.filter((m) => m.c).map((m) => `${CARGOS[m.c]}, ${ate(m, true)}`))}${bloco("Comissões", h.com.map((c) => `${c.s}, <b>${c.rot}</b>${c.p < 2 ? ` (${c.papel.toLowerCase()})` : ""}`))}${!h.mesas.length && !h.com.length && !h.semData.length ? `<div><dt>Mesa e comissões</dt><dd>Sem registro público localizado.</dd></div>` : ""}</dl>`;
  };
  ficha.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.ir) { vaiAno(+b.dataset.ir, null, estado.sel); ficha.querySelector("[aria-current]")?.focus({ preventScroll: true }); } else { ficha.classList.toggle("aberta"); mostraFicha(); ficha.querySelector(".fi-abre").focus({ preventScroll: true }); } });

  const escolhe = (i) => { estado.sel = i; palco.querySelectorAll("button.pes").forEach((b) => b.setAttribute("aria-pressed", b.dataset.i === i)); mostraFicha(); };
  const monta = (anima) => {
    const { ano, mesa } = estado, pl = PL[ano], W = palco.clientWidth, amplo = W >= 750, naMesa = mesa ? mesa.mesa : [null, null, null, null], resto = pl.l.filter((x) => !naMesa.includes(x.i)), A = assentos(resto.length, W, amplo), antes = estado.pos, pos = {}, cargo = amplo ? CARGOS : CURTOS;
    palco.style.cssText = `height:${A.H}px;--d:${A.d}px;--w:${A.w}px`;
    const m = 7, H = A.H - 4, sala = amplo ? `M${m} ${m}H${W - m}V${A.cy}C${W - m} ${A.cy + (H - A.cy) * 0.7} ${W / 2 + (W / 2 - m) * 0.7} ${H} ${W / 2} ${H}S${m} ${A.cy + (H - A.cy) * 0.7} ${m} ${A.cy}Z` : `M${m - 4} ${m}H${W - m + 4}V${H - 70}Q${W - m + 4} ${H} ${W - 80} ${H}H80Q${m - 4} ${H} ${m - 4} ${H - 70}Z`, tw = amplo ? Math.min(272, W * 0.32) : W * 0.47, ty = A.mesa[0].y + (amplo ? 102 : 97);
    const guias = amplo ? [A.f, 1].map((f) => `<path class="p-arco" d="M${W / 2 - A.rx * f} ${A.cy}A${A.rx * f} ${A.ry * (f < 1 ? 0.42 : 1)} 0 0 0 ${W / 2 + A.rx * f} ${A.cy}"/>`).join("") : "";
    const el = (x, p, k) => { pos[x.i] = p; return `<button type="button" class="pes${k === 0 ? " pres" : ""}" data-i="${x.i}" aria-pressed="false" style="transform:translate(${p.x.toFixed(1)}px,${(p.y - A.d / 2).toFixed(1)}px)">${cara(x.i, ano)}<span class="nm${/\S{12}/.test(P[x.i].n) ? " longo" : ""}"><span>${esc(P[x.i].n)}</span></span>${k >= 0 ? `<span class="cg">${cargo[k]}</span>` : ""}</button>`; };
    palco.innerHTML = `<svg viewBox="0 0 ${W} ${A.H}" aria-hidden="true"><path class="p-plen" d="${sala}"/>${guias}<path class="p-movel" d="M${W / 2 - tw} ${ty}q${tw} ${amplo ? 20 : 10} ${tw * 2} 0v${amplo ? 12 : 8}q${-tw} ${amplo ? 20 : 10} ${-tw * 2} 0z"/><path class="p-muro" d="${sala}"/></svg>`
      + ORDEM.map((c, k) => naMesa[c] ? el(lugar(ano, naMesa[c]), A.mesa[k], c) : `<span class="pes vaga" style="transform:translate(${A.mesa[k].x}px,${A.mesa[k].y - A.d / 2}px)"><span class="cara" aria-hidden="true"></span><span class="nm">Sem registro</span><span class="cg">${cargo[c]}</span></span>`).join("") + resto.map((x, k) => el(x, A.arco[k])).join("");
    estado.pos = pos;
    if (anima && !calmo.matches) palco.querySelectorAll("button.pes").forEach((b) => { const i = b.dataset.i, p = pos[i], a = antes[i], fim = b.style.transform; b.animate(a ? [{ transform: `translate(${a.x}px,${a.y - A.d / 2}px)` }, { transform: fim }] : [{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], { duration: a ? 850 : 900, easing: "cubic-bezier(.3,0,.1,1)" }); });
  };
  const frase = () => {
    const { ano, mesa } = estado, k = ANOS.indexOf(ano), ant = ANOS[k - 1], l = PL[ano].l;
    if (SALTOS[ano] || k === 0) return `<b>${l.length} cadeiras.</b> ${k === 0 ? X.primeira ?? "Primeira eleição municipal com lista localizada." : `Entre ${SALTOS[ano]}, nenhuma lista pública foi localizada.`}`;
    const fic = l.filter((x) => lugar(ant, x.i)).length, vol = l.filter((x) => !lugar(ant, x.i) && ANOS.slice(0, k).some((a) => lugar(a, x.i))).length, nov = l.length - fic - vol;
    return `<b>${l.length} cadeiras.</b> De ${ant} para ${ano}, ${fic === 1 ? "1 pessoa continuou" : `${fic} pessoas continuaram`}${vol ? `, ${vol} ${vol === 1 ? "voltou" : "voltaram"} depois de um tempo fora` : ""} e ${nov} ${nov === 1 ? "chegou" : "chegaram"} pela primeira vez.`;
  };
  const vaiAno = (ano, mesa, sel, anima = true) => {
    const mudou = ano !== estado.ano; estado.ano = ano; estado.mesa = mesa ?? mesaPadrao(ano); const L = PL[ano].l, pres = estado.mesa?.mesa[0];
    $("regua").querySelectorAll("button").forEach((b) => { const on = +b.dataset.ano === ano; b.setAttribute("aria-pressed", on); if (on) centra(b); });
    const M = mesasDe(ano); $("pl-mesas").parentElement.hidden = M.length < 2; $("pl-mesas").innerHTML = M.map((m) => `<button type="button" data-m="${C.mesas.indexOf(m)}" aria-pressed="${m === estado.mesa}">${m.curto ?? m.rot}</button>`).join("");
    $("pl-frase").innerHTML = frase(); monta(anima); escolhe(sel && lugar(ano, sel) ? sel : pres ?? L[0].i);
    $("pl-nota").innerHTML = `${estado.mesa ? `${/Mesa/.test(estado.mesa.quando) ? esc(estado.mesa.quando) : `${esc(P[pres].n)}: ${esc(estado.mesa.quando[0].toLowerCase() + estado.mesa.quando.slice(1))}`} ${Array.isArray(estado.mesa.fonte) ? "Fontes" : "Fonte"}: ${link(estado.mesa.fonte)}. ` : "Mesa Diretora: nenhum registro público localizado. "}${PL[ano].rot ? "Nomes" : `Pessoas eleitas em ${ano}`}: ${link(PL[ano].fonte)}${X.plenario[ano]?.lista ?? ""}. ${X.plenario[ano]?.nota ?? ""}Os lugares são ilustrativos${PL[ano].l[0].v ? ", por ordem de votação" : ""}, e trocas durante o mandato não aparecem.`;
  };
  $("regua").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) vaiAno(+b.dataset.ano, null, estado.sel); });
  $("pl-mesas").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { vaiAno(estado.ano, C.mesas[b.dataset.m]); $("pl-mesas").querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); } });
  palco.addEventListener("click", (e) => { const b = e.target.closest("button.pes"); if (b) escolhe(b.dataset.i); });
  let larg = 0; new ResizeObserver(() => { if (palco.clientWidth !== larg) { larg = palco.clientWidth; if (estado.sel) { monta(false); escolhe(estado.sel); } } }).observe(palco);
  const abrePlenario = (ano, mesa, sel) => { vaiAno(ano, mesa, sel, false); $("plenario").scrollIntoView({ behavior: calmo.matches ? "instant" : "smooth" }); (palco.querySelector('[aria-pressed="true"]') ?? palco).focus({ preventScroll: true }); };

  /* ---------- 3. galeria dos presidentes ---------- */
  const seta = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, G = C.galeria.map((g) => g.vago ? g : g.mesa === undefined ? { ...g, ano: g.foto } : { ...C.mesas[g.mesa], id: C.mesas[g.mesa].mesa[0], ano: C.mesas[g.mesa].leg, m: g.mesa }).reverse();
  const votos = (v) => v ? `<span class="votos" role="img" aria-label="${v[0]} de ${v[1]} votos">${Array.from({ length: v[1] }, (_, k) => `<i${k < v[0] ? ' class="s"' : ""}></i>`).join("")}</span>` : "";
  $("presidentes").innerHTML = `<div class="mu-cab"><div class="cab"><h2 id="t-presidentes">Galeria dos presidentes</h2><p class="lede">${nPres} nomes com registro público, do mais recente ao mais antigo. Escolha um quadro para abrir o plenário. Espaço vazio é período ainda sem registro.${C.mesas.some((m) => m.votos) ? " Bolinha azul é voto recebido na eleição da Mesa." : ""}</p></div><div class="mu-anda"><button type="button" id="g-ant" aria-label="Quadro anterior">${seta("M15 5l-7 7 7 7")}</button><span id="g-n"></span><button type="button" id="g-prox" aria-label="Próximo quadro">${seta("M9 5l7 7-7 7")}</button></div></div>
    <div class="sala-m" id="sala-m" tabindex="0" role="region" aria-label="Parede da galeria; role para o lado"><div class="parede">${G.map((g) => {
      if (g.vago) return `<div class="vao"><p><b>${g.vago}</b>Sem registro público</p></div>`;
      if (g.m !== undefined && !g.leg) g.m = undefined; // Mesa sem a lista da época: o quadro abre a trajetória da pessoa
      const f = g.ano && lugar(g.ano, g.id)?.f, ob = `<span class="obra">${f ? img(f) : `<i>${iniciais(P[g.id].n)}</i><small>Sem foto pública</small>`}</span>`;
      return `<figure class="peca">${g.m === undefined ? (historia(g.id).anos.length ? `<button type="button" class="moldura" data-i="${g.id}">${ob}<span class="so-leitor">Ver no plenário a trajetória de ${esc(P[g.id].n)}</span></button>` : `<div class="moldura">${ob}</div>`) : `<button type="button" class="moldura" data-m="${g.m}">${ob}<span class="so-leitor">Ver no plenário a Mesa de ${g.rot}, com ${esc(P[g.id].n)} na presidência</span></button>`}<figcaption><b>${g.rot}</b><strong>${esc(P[g.id].n)}</strong><span>${esc(g.quando)}${g.m === undefined && !historia(g.id).anos.length ? " Sem a lista de eleitos da época, este quadro não abre o plenário." : ""}</span>${votos(g.votos)}<span class="fo">${link(g.fonte)}</span></figcaption></figure>`; }).join("")}</div></div>
    <p class="miudo">${X.galeria.nota}</p>`;
  const sala = $("sala-m"), pecas = [...sala.querySelectorAll(".peca")], sobra = () => Math.max(1, sala.scrollWidth - sala.clientWidth); let alvo = null, pausa;
  const vista = (x) => { const n = pecas.length, a = pecas.findIndex((p) => p.offsetLeft >= x - 10), b = pecas.findLastIndex((p) => p.offsetLeft + p.offsetWidth <= x + sala.clientWidth + 10); return [a < 0 ? n - 1 : a, b < 0 ? 0 : b]; }; // primeiro e último quadro inteiros
  const marca = () => { const x = alvo ?? sala.scrollLeft, [a, b] = vista(x), c = b > a ? `${a + 1} a ${b + 1}` : Math.min(a, b) + 1; $("g-n").textContent = `${c} de ${pecas.length}`; $("g-ant").disabled = x < 4; $("g-prox").disabled = x > sobra() - 4; };
  const anda = (d) => { // traz para o meio o próximo quadro que ainda não aparece inteiro
    const x = alvo ?? sala.scrollLeft, w = sala.clientWidth, p = d > 0 ? pecas.find((p) => p.offsetLeft + p.offsetWidth > x + w + 10) : pecas.findLast((p) => p.offsetLeft < x - 10), max = sobra(); let y = p ? p.offsetLeft + p.offsetWidth / 2 - w / 2 : d > 0 ? max : 0; if (p === pecas[0]) y = 0; if (p === pecas.at(-1)) y = max;
    alvo = Math.max(0, Math.min(max, y)); sala.scrollTo({ left: alvo, behavior: calmo.matches ? "instant" : "smooth" }); marca(); clearTimeout(pausa); pausa = setTimeout(() => { alvo = null; marca(); }, 900);
  };
  sala.addEventListener("scroll", marca, { passive: true }); addEventListener("resize", marca); marca(); $("g-ant").onclick = () => anda(-1); $("g-prox").onclick = () => anda(1);
  sala.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); anda(d); } });
  let puxa = null, andou = false; sala.addEventListener("pointerdown", (e) => { andou = false; if (e.pointerType === "mouse" && e.button === 0) puxa = { x: e.clientX, s: sala.scrollLeft }; }); addEventListener("pointermove", (e) => { if (!puxa) return; const d = e.clientX - puxa.x; if (Math.abs(d) > 6) { andou = true; sala.classList.add("puxando"); } if (andou) sala.scrollLeft = puxa.s - d; }); addEventListener("pointerup", () => { puxa = null; sala.classList.remove("puxando"); }); sala.addEventListener("dragstart", (e) => e.preventDefault());
  sala.addEventListener("click", (e) => { const b = e.target.closest("button.moldura"); if (!b || andou) return; if (b.dataset.i) return abrePlenario(historia(b.dataset.i).anos.at(-1), null, b.dataset.i); const m = C.mesas[b.dataset.m]; abrePlenario(m.leg, m, m.mesa[0]); });

  /* ---------- 4. comissões ---------- */
  const NUM = ["nenhuma", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"], TOT = C.salas.length; $("periodos").hidden = C.comissoes.length < 2; $("salas").classList.toggle("tantas", muitas);
  $("periodos").innerHTML = C.comissoes.map((c, k) => `<button type="button" data-k="${k}">${c.rot}</button>`).join("");
  $("salas").innerHTML = C.salas.map((s) => `<li class="sala" data-s="${s.id}"><h3>${s.n}</h3><p class="faz">${s.faz}</p><ul class="mesa-r"></ul></li>`).join("");
  const vaiPeriodo = (k) => {
    const c = C.comissoes[k], acesas = C.salas.filter((s) => c.salas[s.id]), inteira = (m) => m.length > 3 ? m[0] && m.slice(3).every(Boolean) : m.every(Boolean), completas = acesas.filter((s) => inteira(c.salas[s.id]));
    $("periodos").querySelectorAll("button").forEach((b, j) => { b.setAttribute("aria-pressed", j === k); if (j === k) centra(b); });
    $("co-frase").innerHTML = !acesas.length ? `<b>${c.rot}: nenhuma sala acesa.</b> Não localizamos registro público da composição das comissões nesse período.` : `<b>${c.rot}: ${acesas.length === TOT ? `as ${NUM[TOT]} salas acesas` : acesas.length === 1 ? "uma sala acesa" : `${NUM[acesas.length]} salas acesas`}.</b> ${completas.length === TOT ? "Todas com a composição completa." : completas.length === acesas.length ? c.resto ? esc(c.resto) : "As demais ainda não têm registro público localizado." : "Parte dos nomes ainda não foi localizada."}${c.nota ? ` ${esc(c.nota)}` : ""} ${Array.isArray(c.fonte) ? "Fontes" : "Fonte"}: ${link(c.fonte)}.`;
    document.querySelectorAll("#salas .sala").forEach((li) => {
      const m = c.salas[li.dataset.s]; li.classList.toggle("acesa", !!m); const L = m ? [...m.slice(0, 3)] : [null, null, null], x = m?.slice(3) ?? []; if (x.length) { L[1] = x[0]; L[2] = x[1]; }
      li.querySelector("ul").innerHTML = !m && c.fora ? `<li class="fora">${esc(c.fora)}</li>` : L.map((i, j) => { const papel = x.length && j ? PAPEIS[2] : papelDe(c, li.dataset.s, j); return i ? `<li><button type="button" data-i="${i}" data-leg="${c.leg}">${cara(i, c.leg)}<span class="nm">${esc(P[i].n)}</span><span class="cg">${papel}</span><span class="so-leitor">, ver no plenário</span></button></li>` : `<li class="vaga"><span class="cara" aria-hidden="true"></span><span class="nm">Sem registro</span><span class="cg">${papel}</span></li>`; }).join("");
    });
  };
  $("periodos").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) vaiPeriodo(+b.dataset.k); }); vaiPeriodo(C.comissoes.length - 1);
  $("salas").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) abrePlenario(+b.dataset.leg, null, b.dataset.i); });

  /* ---------- 5. trajetórias ---------- */
  const T = ANOS.filter((a) => a >= 1996), conta = {}; T.forEach((a) => PL[a].l.forEach((x) => { (conta[x.i] ??= []).push(a); }));
  const todos = Object.keys(conta).sort((a, b) => conta[b].length - conta[a].length || conta[b].at(-1) - conta[a].at(-1) || P[a].n.localeCompare(P[b].n, "pt")), voltaram = todos.filter((i) => conta[i].length > 1), maior = conta[todos[0]].length, tops = todos.filter((i) => conta[i].length === maior), cadeiras = T.reduce((s, a) => s + PL[a].l.length, 0);
  const x0 = 1997, pc = (v) => `${((Math.max(x0, Math.min(2029, v)) - x0) / 32 * 100).toFixed(2)}%`, faixa = (i) => conta[i].map((a) => `<i class="${conta[i].includes(a - 4) ? "" : "ini"}" style="left:${pc(a + 1)};width:calc(12.5% - 1px)"></i>`).join("") + C.mesas.filter((m) => m.mesa.includes(i) && m.fim > x0).map((m) => `<i class="${m.mesa[0] === i ? "g" : "m"}" style="left:${pc(m.ini)};width:${((Math.max(m.fim, m.ini + 0.5) - m.ini) / 32 * 100).toFixed(2)}%"></i>`).join("") + C.galeria.filter((g) => g.id === i && g.ficha && g.ini).map((g) => `<i class="d" style="left:${pc(g.ini)};width:${((g.fim - g.ini) / 32 * 100).toFixed(2)}%"></i>`).join("");
  const linha = (i) => { const h = historia(i), pr = h.mesas.filter((m) => !m.c).map((m) => m.rot); return `<li><button type="button" class="linha" data-i="${i}">${cara(i, conta[i].at(-1))}<span class="q">${esc(P[i].n)}${h.semData.length ? "<small>Presidência sem data exata</small>" : ""}</span><span class="faixa" aria-hidden="true">${faixa(i)}</span><span class="so-leitor">: eleições de ${lista(conta[i])}${pr.length ? `; presidência em ${lista(pr)}` : ""}. Ver no plenário</span></button></li>`; };
  $("trajetorias").innerHTML = `<div class="cab"><h2 id="t-trajetorias">Quem ficou e quem voltou</h2><p class="lede">Em ${T.length} eleições, de 1996 a 2024, ${todos.length} pessoas se elegeram para ${cadeiras} cadeiras. ${voltaram.length} dessas pessoas venceram mais de uma vez. ${lista(tops.map((i) => P[i].n))} venceram ${maior} vezes cada.</p></div>
    <p class="chave"><span><i></i>Mandato</span><span><i class="g"></i>Presidência da Câmara</span>${C.galeria.some((g) => g.ficha && g.ini) ? '<span><i class="d"></i>Presidência em ano incerto</span>' : ""}<span><i class="m"></i>Outro cargo na Mesa</span></p>
    <div class="eixo" aria-hidden="true"><span>Início do mandato</span><ol>${T.map((a) => `<li>${a + 1}</li>`).join("")}</ol></div><ol id="linhas">${voltaram.map(linha).join("")}</ol><button type="button" class="mais" id="mais" aria-expanded="false">Mostrar as ${todos.length} pessoas</button>`;
  $("mais").onclick = (e) => { const on = e.target.getAttribute("aria-expanded") === "true"; e.target.setAttribute("aria-expanded", !on); $("linhas").innerHTML = (on ? voltaram : todos).map(linha).join(""); e.target.textContent = on ? `Mostrar as ${todos.length} pessoas` : `Só quem venceu mais de uma vez`; if (on) e.target.scrollIntoView({ block: "center", behavior: "instant" }); };
  $("linhas").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) abrePlenario(conta[b.dataset.i].at(-1), null, b.dataset.i); });

  /* ---------- 6. arquivo ---------- */
  const linhaG = (g) => `<tr><th scope="row">${g.rot}</th><td>${esc(P[g.id].n)}</td><td>${g.mesa ? CARGOS.slice(1).map((c, k) => g.mesa[k + 1] ? `${c.replace(" ", "\u00a0")}: ${esc(P[g.mesa[k + 1]].n)}` : "").filter(Boolean).join("; ") || "Sem registro" : "Sem registro"}</td><td>${link(g.fonte)}</td></tr>`;
  const linhaC = (c) => C.salas.filter((s) => c.salas[s.id]).map((s) => { const m = c.salas[s.id]; return `<tr><th scope="row">${c.rot}</th><td>${s.c}</td><td>${m.map((i, k) => i ? `${esc(P[i].n)} (${papelDe(c, s.id, k).toLowerCase()})` : "").filter(Boolean).join(", ")}</td><td>${link(c.fonte)}</td></tr>`; }).join("");
  const [e0, e1] = X.arquivo.eixo, pt = (v) => `${((v - e0) / (e1 - e0) * 100).toFixed(2)}%`, FAIXAS = { // o que dá para tirar dos próprios registros
    mesas: () => C.mesas.filter((m) => m.mesa.every(Boolean)).map((m) => [m.ini, m.fim]), comissoes: () => C.comissoes.filter((c) => Object.keys(c.salas).length).map((c) => [c.ini, c.fim, C.salas.every((s) => c.salas[s.id]?.every(Boolean)) ? "" : "m"]) };
  $("arquivo").innerHTML = `<div class="cab"><h2 id="t-arquivo">O que ainda falta no arquivo</h2><p class="lede">Só entrou o que tem fonte pública. Estes são os espaços que documentos da própria Câmara podem preencher.</p></div>
    <div class="arq"><div class="tempo"><p class="chave"><span><i></i>Registro completo</span><span><i class="m"></i>Registro parcial</span><span><i class="v"></i>Sem registro</span></p><ol class="t-eixo" aria-hidden="true">${X.arquivo.marcos.map((v) => `<li style="left:${pt(v)}">${v}</li>`).join("")}</ol><ul class="faltas">${X.arquivo.faltas.map(({ n, t: txt, fx }) => `<li><b>${n}</b><span class="t-faixa" aria-hidden="true">${(FAIXAS[fx]?.() ?? fx).map(([a, b, c]) => `<i class="${c ?? ""}${b ? "" : " pt"}" style="left:${pt(a)}${b ? `;width:${((b - a) / (e1 - e0) * 100).toFixed(2)}%` : ""}"></i>`).join("")}</span><p>${txt}</p></li>`).join("")}</ul></div>
      <div class="ao-lado"><div class="onde"><h3>Onde procurar</h3><ul>${X.arquivo.onde.map((o) => `<li>${o}</li>`).join("")}</ul></div></div></div>
    <div class="dets"><details><summary>Presidentes e Mesas, com as fontes</summary><div class="miolo" tabindex="0" role="region" aria-label="Tabela de presidentes e Mesas"><table><thead><tr><th scope="col">Período</th><th scope="col">Presidência</th><th scope="col">Restante da Mesa</th><th scope="col">Fonte</th></tr></thead><tbody>${G.filter((g) => !g.vago).map(linhaG).join("")}</tbody></table></div></details>
      <details><summary>Comissões, com as fontes</summary><div class="miolo" tabindex="0" role="region" aria-label="Tabela de comissões"><table><thead><tr><th scope="col">Período</th><th scope="col">Comissão</th><th scope="col">Composição</th><th scope="col">Fonte</th></tr></thead><tbody>${C.comissoes.map(linhaC).join("")}</tbody></table></div></details>
      <details><summary>Como este ambiente foi montado</summary><div class="miolo">${X.arquivo.como.map((p) => `<p>${p.replace(/\[\[(\w+)(?:\|([^\]]+))?\]\]/g, (_, f, t) => link(f, t))}</p>`).join("")}</div></details></div>`;

  /* ---------- abre e marca a sala na navegação ---------- */
  larg = palco.clientWidth; vaiAno(ANOS.at(-1), null, null, false);
  const topo = $("topo"), botao = topo.querySelector(".abre-menu"), fecha = () => { topo.classList.remove("menu-on"); botao.setAttribute("aria-expanded", "false"); }; botao.onclick = () => botao.setAttribute("aria-expanded", topo.classList.toggle("menu-on")); $("menu").addEventListener("click", fecha); addEventListener("keydown", (e) => { if (e.key === "Escape" && topo.classList.contains("menu-on")) { fecha(); botao.focus(); } });
  const links = [...$("menu").querySelectorAll("a")], secs = links.map((a) => document.querySelector(a.hash)); const olho = () => { const y = innerHeight * 0.4, k = Math.max(0, secs.findLastIndex((s) => s.getBoundingClientRect().top <= y)); links.forEach((a, j) => j === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); }; let q = 0; addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(() => { q = 0; olho(); }); }, { passive: true }); olho();
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView({ behavior: "instant" });
  pronto = true;
})();
