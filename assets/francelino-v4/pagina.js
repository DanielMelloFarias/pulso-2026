/* PULSO · versão 4 · história no mapa, escolas, conta da cadeira, comparação e tabela.
   Todo número vem de window.FRANCELINO; a posição por escola e o ano de 2012 por escola, de window.UNIAO_MAPA (TSE). */
window.PAGINA_V4 = (async () => {
  const F = window.FRANCELINO, MAPA = window.UNIAO_MAPA, { N, P, S } = F.f, esc = PULSO.esc, $ = (id) => document.getElementById(id), C = F.conta, V = F.votos;
  const calmo = matchMedia("(prefers-reduced-motion: reduce)"), empe = matchMedia("(max-width: 860px) and (orientation: portrait)"), pilha = matchMedia("(max-width: 860px)"), larga = matchMedia("(min-width: 1101px)");
  const EL = Object.fromEntries(F.eleicoes.map((e) => [e.ano, e])), ANTES = { 2016: "2012", 2020: "2016", 2024: "2020" }, dono = esc(C.dono.nome);
  const br = (id) => MAPA.escola[id], artigo = (n) => (/^Creche/.test(n) ? "a" : "o"), noTopo = (el) => el.getBoundingClientRect().top;
  const pos = (id, a) => MAPA.posicao[a][id]?.pos ?? null, val = (e, a) => e.h[a]?.v ?? null, plural = (n) => (n === 1 ? "voto" : "votos");
  // a votação por escola do arquivo do mapa tem de bater com a dos dados da página
  F.escolas.forEach((e) => F.anos.forEach((a) => { if ((MAPA.posicao[a][e.id]?.v ?? null) !== val(e, a)) console.error("votos não batem", e.nome, a); }));
  const porAno = (a) => F.escolas.filter((e) => e.h[a]).sort((x, y) => y.h[a].v - x.h[a].v), acima = (a, x) => F.escolas.filter((e) => (val(e, a) ?? 0) >= x).length;
  const dividiu = F.variacao.filter((g) => g.ids.length > 1), noCentro = F.escolas.filter((e) => br(e.id) === "Centro"), centro = (a) => noCentro.reduce((s, e) => s + (val(e, a) ?? 0), 0), queda = V[2020] - V[2024], desce = (y) => scrollTo({ top: y, behavior: calmo.matches ? "instant" : "smooth" }), topoDe = (el) => el.getBoundingClientRect().top + scrollY;
  const seta = '<svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

  // a página se monta em partes, com uma pausa entre elas: assim o celular responde ao toque desde o começo
  const respira = () => new Promise((r) => setTimeout(r));

  /* ---------- 1. história no mapa ---------- */
  const [p12, s12] = porAno("2012"), t16 = porAno("2016")[0], t20 = porAno("2020")[0], fora12 = Object.entries(MAPA.posicao["2012"]).filter(([id]) => !F.porId[id]).map(([, h]) => h.v);
  const cena = (a, frase) => `<div class="cena"><h2><span class="ano">${a}</span><span class="total">${N(V[a])}</span> <span class="un">votos</span></h2><p class="pos">${EL[a].posicao}º mais votado da cidade</p><p>${frase}</p></div>`;
  $("cenas").innerHTML = `<div class="cena capa"><p class="nome">${esc(F.nome).replace(" ", " <br>")}</p><p class="papel-de">${esc(F.papel.replace("na Câmara", "para a Câmara").replace("União dos Palmares", "União\u00a0dos\u00a0Palmares"))}</p><p class="pos">Em 2024, ficou a ${N(C.falta)} votos da cadeira.</p><p class="leitura">Leitura do PULSO, escola por escola.</p><p class="acoes"><button type="button" class="botao" data-ir="1">Começar por 2012${seta}</button></p></div>` +
    cena("2012", `A primeira disputa. ${esc(p12.nome)}, com ${N(p12.h["2012"].v)}, e ${esc(s12.nome)}, com ${N(s12.h["2012"].v)}, já eram as escolas mais fortes: juntas, deram ${Math.round(((p12.h["2012"].v + s12.h["2012"].v) / V[2012]) * 100)}% dos votos.`) +
    cena("2016", `A maior votação das quatro, quase o dobro de 2012. A escola mais forte foi ${esc(t16.nome)}, com ${N(t16.h["2016"].v)}, e ${acima("2016", 70)} escolas passaram de 70 votos; em 2012, nenhuma tinha chegado a 60.`) +
    cena("2020", `Quase a mesma votação e a mesma colocação, com ${N(V[2016] - V[2020])} votos a menos. ${esc(t20.nome)} cresceu e chegou a ${N(t20.h["2020"].v)}, a maior marca de uma escola em toda a série.`) +
    cena("2024", `${esc(F.forte.nome)} segue como a escola mais forte: ${N(F.forte.votos)} votos, depois de ${N(val(F.forte, "2020"))} em 2020. ${F.escolas.filter((e) => !e.h["2020"]).map((e) => esc(e.nome)).join(" e ")} passaram a ter urna naquele ano.`);
  const cenas = [...$("cenas").children], NC = cenas.length, historia = $("historia"), palco = $("palco");
  $("anos").innerHTML = F.eleicoes.map((e, i) => `<li><button type="button" data-ir="${i + 1}"><b>${e.ano}</b><i>${N(e.votos)}</i></button></li>`).join("") + `<li><button type="button" data-escolas><b>Escolas</b><i>uma a uma</i></button></li>`;
  // no celular o mapa só nomeia as escolas que o texto da cena cita; na tela larga cabem as três mais fortes do ano
  const tres3 = (a, cita) => ({ ano: a, cita, rotula: porAno(a).slice(0, 3).map((e) => e.id) }), novas = F.escolas.filter((e) => !e.h["2020"]).map((e) => e.id);
  const QUADROS = [{ ano: "2024", rotula: [F.forte.id] }, tres3("2012", [p12.id, s12.id]), tres3("2016", [t16.id]), tres3("2020", [t20.id]), { ano: "2024", rotula: [F.forte.id, ...novas] }];
  // em pé, o mapa fica em cima e o texto embaixo; deitado, texto à esquerda e mapa à direita
  // em pé, o texto mais alto manda: o mapa cede o que for preciso para nada ficar atrás da barra dos anos
  let corte = 0; const reserva = () => { const h = palco.clientHeight, novo = empe.matches ? Math.round(Math.max(h * 0.5, Math.max(...cenas.map((c) => c.offsetHeight)) + 116)) : 0; if (novo === corte) return false; corte = novo; corte ? palco.style.setProperty("--corte", `${corte}px`) : palco.style.removeProperty("--corte"); return true; }; reserva();
  // o observador só avisa depois de a tela se rearrumar: vale para girar o aparelho e para a letra que acabou de carregar
  const vigia = new ResizeObserver(() => { if (reserva()) mapaH.refaz(); }); [palco, ...cenas].forEach((x) => vigia.observe(x));
  const folgaH = (w, h) => (empe.matches ? { l: 14, r: 14, t: h < 720 ? 50 : 66, b: corte + 46, piso: corte + 42 } : h < 500 ? { l: w * 0.47, r: 14, t: 50, b: 60, piso: 56 } : { l: w * 0.4, r: Math.max(24, w * 0.025), t: Math.max(66, h * 0.09), b: Math.max(88, h * 0.12) + (w <= 1180 ? 34 : 0), piso: Math.max(64, h * 0.086) + (w <= 1180 ? 40 : 0) });
  const vaiEscola = (id, a) => { if (a) est.ano = a; escolhe(id); pilha.matches ? aoMapa() : desce(topoDe($("escolas"))); };
  const aoMapa = () => desce(topoDe(document.querySelector(".quadro-mapa")) - $("topo").offsetHeight - 14);
  const mapaH = criaMapa($("mapa-h"), { titulo: "Mapa de União dos Palmares com os votos de cada escola no ano da história", folga: folgaH, veu: true, tapa: [$("anos"), $("leg-h")], aoEscolher: vaiEscola });
  let atual = -1;
  const curso = () => { const b = historia.getBoundingClientRect(); return Math.min(1, Math.max(0, -b.top / Math.max(1, b.height - innerHeight))); };
  function anda() {
    const i = Math.min(NC - 1, Math.floor(curso() * NC * 0.9999)); if (i === atual) return; atual = i;
    cenas.forEach((c, k) => { c.classList.toggle("ativa", k === i); c.classList.toggle("passou", k < i); c.inert = k !== i; });
    document.querySelectorAll("#anos [data-ir]").forEach((b) => { +b.dataset.ir === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); b.classList.toggle("no-mapa", i === 0 && QUADROS[+b.dataset.ir].ano === QUADROS[0].ano); });
    palco.dataset.cena = i; const q = QUADROS[i]; mapaH.mostra({ ano: q.ano, rotula: (empe.matches && q.cita) || q.rotula }); legenda($("leg-h"), mapaH, q.ano);
  }
  const vaiCena = (i) => desce(historia.offsetTop + ((i + 0.5) / NC) * (historia.offsetHeight - innerHeight));
  historia.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.ir) vaiCena(+b.dataset.ir); else if ("escolas" in b.dataset) desce(topoDe($("escolas"))); });
  addEventListener("scroll", anda, { passive: true }); addEventListener("resize", () => { atual = -1; anda(); }); anda();

  /* legenda: tamanho e cor, com valores calculados pelo próprio mapa */
  function legenda(el, m, ano) {
    const r = (v) => m.raio(v), d = r(100) * 2, ps = d > 50 ? [100, 50, 10] : [100, 20];
    el.innerHTML = `<div class="l-votos"><svg width="${d + 38}" height="${d + 12}" aria-hidden="true">${ps.map((v) => `<circle cx="${d / 2 + 2}" cy="${d + 10 - r(v)}" r="${r(v)}"/><line x1="${d / 2 + 2}" x2="${d + 8}" y1="${d + 10 - 2 * r(v)}" y2="${d + 10 - 2 * r(v)}"/><text x="${d + 11}" y="${d + 14.5 - 2 * r(v)}">${v}</text>`).join("")}</svg><span><b class="num">Número: </b>votos na escola em ${ano}</span></div>
      <div class="l-cor"><i style="background:linear-gradient(90deg, ${m.cor(0)}, ${m.cor(m.topo / 2)}, ${m.cor(m.topo)})"></i><span><em>0%</em><em>${P(m.topo)}</em></span><span>dos votos do bairro em ${esc(F.nome.split(" ")[0])}</span></div>
      <div class="l-cinza"><i></i><span>bairro sem urna</span></div><p class="l-afasta">No Centro, as bolinhas se afastam para caber.</p><p class="l-frase"><span class="alta"><b>Número:</b> votos em ${ano}<span class="so-capa">, por escola</span>. <span class="fora-capa"><b>Cinza:</b> bairro sem urna.<br><b>Mais escuro:</b> ${esc(F.nome.split(" ")[0])} teve % maior no bairro.</span></span></p>`;
  }
  mapaH.aoMedir = () => legenda($("leg-h"), mapaH, QUADROS[Math.max(0, atual)].ano);

  await respira();
  /* ---------- 2. escola por escola ---------- */
  const est = { ano: "2024", sel: F.forte.id, quadro: "cidade" };
  $("segm").innerHTML = F.anos.map((a) => `<button type="button" data-ano="${a}">${a}</button>`).join("");
  $("lista").innerHTML = F.escolas.map((e) => `<li data-id="${e.id}"><button type="button" data-id="${e.id}"><span class="n" title="${esc(e.nome)}">${esc(e.nome.replace(" Augusta dos Santos", " Augusta"))}</span><b></b><i></i></button></li>`).join("");
  // o que a etiqueta do mapa diz da escola escolhida: quem toca numa bolinha tem a resposta ali mesmo
  const resumo = (id, a) => { const e = F.porId[id], v = val(e, a); if (v === null) return `sem urna em ${a}`; const a0 = ANTES[a], v0 = a0 ? val(e, a0) : null, d = v - v0; return `${N(v)} ${plural(v)}` + (!a0 ? "" : v0 === null ? ", local novo" : d ? `, <br class="quebra"><b class="${d < 0 ? "cai" : "sobe"}">${N(Math.abs(d))} a ${d < 0 ? "menos" : "mais"}</b> que em ${a0}` : `, igual a ${a0}`); };
  const maxTudo = Math.max(...F.escolas.flatMap((e) => F.anos.map((a) => val(e, a) ?? 0)));
  const mapaE = criaMapa($("mapa-e"), { titulo: "Mapa de União dos Palmares com as escolas; a lista ao lado traz os mesmos números", folga: (w, h, q) => (w < 620 ? { l: 10, r: 10, t: 60, b: 16, alto: 0.3 } : { l: 24, r: 24, t: h < 460 ? 40 : 64, b: 20 }), tapa: [$("zoom")], adia: true, detalhe: resumo, semEtiqueta: () => pilha.matches, aoEscolher: (id) => escolhe(id) });
  mapaE.aoMedir = () => legenda($("leg-e"), mapaE, est.ano);
  const lista = $("lista"), ficha = $("ficha"), lado = document.querySelector(".lado"), linha = (id) => lista.querySelector(`li[data-id="${id}"]`), enquadra = (q) => { est.quadro = q; $("zoom").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.q === q)); };
  let ordem = [];
  lista.classList.add("curta"); lista.insertAdjacentHTML("afterend", `<button type="button" class="mais-linhas" id="mais-e" aria-expanded="false" aria-controls="lista">Ver as ${F.escolas.length} escolas</button>`);
  $("mais-e").onclick = (e) => { const curta = lista.classList.toggle("curta"); e.currentTarget.setAttribute("aria-expanded", !curta); e.currentTarget.textContent = curta ? `Ver as ${F.escolas.length} escolas` : "Mostrar só as 6 primeiras"; if (curta) aoMapa(); };
  // na tela estreita, quem toca na lista lê o quadro ali mesmo, embaixo do nome, sem a página pular
  const poeFicha = (li, firme) => { const casa = li ?? lado; if (ficha.parentElement === casa) return; const y = noTopo(firme); li ? li.append(ficha) : lado.prepend(ficha); scrollBy({ top: noTopo(firme) - y, behavior: "instant" }); };
  function escolhe(id, foca, naLista) {
    est.sel = id; if (est.quer === "centro" && !mapaE.cabe(id, "centro")) { est.quer = "cidade"; enquadra("cidade"); }
    const li = linha(id), b = li.firstElementChild; naLista && pilha.matches ? poeFicha(ficha.parentElement === li ? null : li, b) : poeFicha(null, $("mapa-e")); quadro();
    if (foca) b.focus({ preventScroll: true }); const y = li.offsetTop - lista.offsetTop; if (lista.scrollHeight > lista.clientHeight + 4 && (y < lista.scrollTop || y + b.offsetHeight > lista.scrollTop + lista.clientHeight)) lista.scrollTop = y - lista.clientHeight / 2;
  }
  // no celular as setas viram a faixa na base do mapa, com o nome e os votos da escola escolhida
  const passo = document.querySelector(".passo"), poeSetas = () => (pilha.matches ? $("mapa-e").after(passo) : lado.append(passo)); poeSetas();
  pilha.addEventListener("change", () => { poeSetas(); poeFicha(null, $("mapa-e")); quadro(); });
  function quadro() {
    const a = est.ano, ord = [...F.escolas].sort((x, y) => (val(y, a) ?? -1) - (val(x, a) ?? -1)), nova = ord.map((e) => e.id); if (nova.join() !== ordem.join()) { ordem = nova; lista.append(...ordem.map(linha)); }
    $("segm").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.ano === a));
    ord.forEach((e) => { const b = linha(e.id).firstElementChild, v = val(e, a); b.querySelector("b").textContent = v === null ? "sem urna" : N(v); b.classList.toggle("vazio", v === null); b.querySelector("i").style.transform = `scaleX(${(v ?? 0) / maxTudo})`; b.setAttribute("aria-pressed", e.id === est.sel); });
    const e = F.porId[est.sel], h = e.h[a], antes = ANTES[a], h0 = antes && e.h[antes], d = h && h0 ? h.v - h0.v : null, p = pos(e.id, a), acimaDela = h ? ord.filter((x) => (val(x, a) ?? -1) > h.v).length : 0, empata = h && ord.filter((x) => val(x, a) === h.v).length > 1, g = a === "2024" && dividiu.find((x) => x.ids[0] === e.id);
    const veio = a === "2024" && dividiu.find((x) => x.ids[1] === e.id);
    const muda = !h ? "" : d === null ? (antes ? `<p class="muda novo">Local novo: sem urna em ${antes}</p>` : `<p class="muda novo">Primeira disputa, ponto de partida</p>`) : d === 0 ? `<p class="muda novo">Mesma votação de ${antes}</p>` : `<p class="muda ${d < 0 ? "menos" : "mais"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? "M12 4v15M6 13l6 6 6-6" : "M12 20V5M6 11l6-6 6 6"}"/></svg>${N(Math.abs(d))} ${plural(Math.abs(d))} a ${d < 0 ? "menos" : "mais"} que em ${antes}</p>`;
    $("ficha").innerHTML = `<p class="f-pos">${h ? `${acimaDela + 1}ª entre ${ord.filter((x) => x.h[a]).length} escolas em ${a}${empata ? ", empatada" : ""}` : `Em ${a}`}</p><h3>${esc(e.nome)}</h3><p class="f-bairro">${esc(br(e.id))}</p>
      <dl>${F.anos.map((x) => `<div class="${x === a ? "on" : ""}"><dt>${x}</dt><dd>${e.h[x] ? `<i style="--v:${e.h[x].v}"></i>${N(e.h[x].v)}` : `<i class="z"></i>–`}</dd></div>`).join("")}</dl>${muda}
      <p class="f-txt">${h ? `<b>${P(h.p)}</b> dos votos válidos para a Câmara nesta escola em ${a}.${p ? ` ${esc(F.nome)} foi o ${p}º mais votado aqui.` : ""}` : `Esta escola não recebeu urna em ${a}.`}${g ? ` Com ${artigo(g.nomes[1])} ${esc(g.nomes[1])}, que recebeu parte das urnas, são ${N(Math.abs(g.d))} a ${g.d < 0 ? "menos" : "mais"}.` : veio ? ` As urnas vieram da ${esc(veio.nomes[0])}.` : ""}</p><button type="button" class="ver-mapa">Ver no mapa${seta}</button>`;
    $("passo-t").innerHTML = pilha.matches ? `<b>${esc(e.nome.replace(" Augusta dos Santos", " Augusta"))}</b><small>${resumo(e.id, a)}</small>` : "Trocar de escola";
    legenda($("leg-e"), mapaE, a); mapaE.mostra({ ano: a, sel: est.sel, quadro: est.quadro });
  }
  lista.onclick = (e) => { const b = e.target.closest("button"); if (b) escolhe(b.dataset.id, false, true); };
  // com o mapa no Centro, as setas andam só pelo que está à vista: o enquadramento não pula a cada toque
  const passa = (d, foca) => { const v = !foca && est.quadro === "centro" ? ordem.filter((id) => mapaE.cabe(id, "centro")) : ordem; escolhe(v[(v.indexOf(est.sel) + d + v.length) % v.length], foca); };
  $("lista").onkeydown = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); passa(d, true); } };
  // quem escolheu pela lista do celular sobe até a bolinha da escola
  ficha.onclick = (e) => { if (e.target.closest(".ver-mapa")) { poeFicha(null, $("mapa-e")); aoMapa(); } };
  $("ant").onclick = () => passa(-1); $("prox").onclick = () => passa(1);
  $("segm").onclick = (e) => { const b = e.target.closest("button"); if (b) { est.ano = b.dataset.ano; poeFicha(null, $("segm")); quadro(); } };
  // ao aproximar do Centro, a escola escolhida precisa estar à vista: se não estiver, entra a mais forte dali
  $("zoom").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; est.quer = b.dataset.q; enquadra(b.dataset.q); mapaE.mostra({ quadro: est.quadro }); if (est.quadro === "centro" && !mapaE.cabe(est.sel, "centro")) est.sel = ordem.find((id) => mapaE.cabe(id, "centro")); poeFicha(null, $("mapa-e")); quadro(); };
  quadro();
  $("nota-mapa").innerHTML = `<p>O voto é contado onde a pessoa vota, não onde mora.<span class="so-largo"> No Centro, as bolinhas se afastam para caber.</span></p><details class="conta"><summary>Como ler o mapa</summary><p>A cor do bairro soma só as escolas que ficam nele, e o bairro em cinza não teve urna naquele ano. No Centro as escolas são vizinhas: onde há espaço, um traço leva da bolinha ao lugar exato; as menores têm um tamanho mínimo, para o número caber.</p><p>A cidade não tem limite oficial de bairro no IBGE: o contorno é aproximado, feito com os endereços do Censo 2022.</p></details>`;

  await respira();
  /* ---------- 3. a conta da cadeira ---------- */
  const prim = F.lista.find((c) => c.suplencia === 1), pc = (v) => `${((v / C.alvo) * 100).toFixed(2)}%`;
  $("cadeira").innerHTML = `<h2 id="t-cadeira">Dois caminhos levavam à cadeira em 2024</h2>
    <div class="caminhos">
      <div class="um"><p class="rota">Primeiro caminho</p><p class="cifra">${N(C.falta)}</p><h3>votos faltaram no próprio nome</h3><p>${dono} ficou com a cadeira do ${F.partido} com ${N(C.dono.votos)}. ${esc(F.nome)} teve ${N(V[2024])}: para passar, faltaram ${N(C.falta)}. Com os ${N(V[2020])} de 2020, faltariam ${N(C.falta20)}.</p>
        <div class="regua" role="img" aria-label="${N(V[2024])} de ${N(C.alvo)} votos necessários"><i style="width:${pc(V[2024])}"></i><b style="left:${pc(V[2020])}"></b></div><p class="escala"><span style="left:${pc(V[2024])}">${N(V[2024])} em 2024</span><span style="left:${pc(V[2020])}">${N(V[2020])} em 2020</span><span>${N(C.alvo)} necessários</span></p></div>
      <div class="dois"><p class="rota">Segundo caminho</p><p class="cifra">${N(C.faltaPartido)}</p><h3>votos faltaram ao partido</h3><p>O ${F.partido} somou ${N(C.votosPL)} votos e fez uma cadeira. Com ${N(C.faltaPartido)} a mais, levaria também a última vaga.</p>
        <div class="piso"><p class="cifra">${N(C.faltaMinimo)}</p><div><h3>desses votos, no próprio nome</h3><p>Para ocupar essa vaga, a regra pede ao menos ${N(C.minimo)} votos no próprio nome. ${esc(F.nome)} teve ${N(V[2024])}: faltaram ${N(C.faltaMinimo)}, que também contariam para o partido.</p></div></div>
      <p class="miudo">${prim.votos < C.minimo ? `Com ${N(C.minimo)}, também ficaria à frente de ${esc(prim.nome)}${prim.nome === "Tita" ? " (Cicero Aureliano)" : ""}, primeiro suplente, que teve ${N(prim.votos)}.` : ""}</p></div>
    <details class="conta"><summary>Como fizemos a conta</summary><p>${F.notas.conta}</p><p>Os ${N(C.minimo)} são um quinto dos ${N(C.quociente)} votos que valiam uma cadeira. Com ${N(C.votosPara2)} votos, o ${F.partido} levaria a última vaga.</p></details>
    </div>`;

  /* ---------- 4. 2020 → 2024 ---------- */
  const mxv = Math.max(...F.variacao.flatMap((g) => [g.v20, g.v24])), pv = (v) => (v / mxv) * 100;
  $("mudanca").innerHTML = F.variacao.map((g) => `<li><span class="m-n">${esc(g.nome)}</span><span class="m-t" aria-hidden="true"><i class="lin ${g.d < 0 ? "cai" : "sobe"}" style="left:${pv(Math.min(g.v20, g.v24))}%;width:${pv(Math.abs(g.d))}%"></i><i class="a" style="left:${pv(g.v20)}%"></i><i class="b" style="left:${pv(g.v24)}%"></i></span><span class="m-v">${N(g.v20)} → ${N(g.v24)}</span><b class="${g.d < 0 ? "menos" : "mais"}">${S(g.d).replace(/^\D/, `<i class="sinal">$&</i>`) || "0"}</b></li>`).join("");
  $("mudou-lede").textContent = `De ${N(V[2020])} para ${N(V[2024])} votos: ${N(queda)} a menos. A maior parte da queda está nas escolas do Centro: de\u00a0${N(centro("2020"))} para\u00a0${N(centro("2024"))}.`;
// urnas que saíram do Centro para outro bairro: a queda do Centro é refeita com esses votos de volta
  const saiu = dividiu.filter((g) => br(g.ids[0]) === "Centro" && br(g.ids[1]) !== "Centro"), votosFora = saiu.reduce((s, g) => s + (val(F.porId[g.ids[1]], "2024") ?? 0), 0);
  const curtoN = (n) => n.replace(/^Creche Municipal /, "Creche "), perdeu = centro("2020") - centro("2024");
  $("nota-urnas").innerHTML = `Parte das urnas de duas escolas mudou de endereço em 2024: ${dividiu.map((g) => `da ${esc(g.nomes[0])} para ${artigo(g.nomes[1])} ${esc(curtoN(g.nomes[1]))}`).join("; ")}. ${saiu.length === 1 ? `Descontada a mudança, o Centro ainda perdeu ${N(perdeu - votosFora)} votos.` : ""}`;
  if (saiu.length === 1) $("conta-urnas").innerHTML = `<summary>Como fizemos a conta</summary><p>${artigo(dividiu[0].nomes[1]).toUpperCase()} ${esc(curtoN(dividiu[0].nomes[1]))} e ${artigo(dividiu[1].nomes[1])} ${esc(curtoN(dividiu[1].nomes[1]))} só receberam urnas em 2024. As escolas do Centro perderam ${N(perdeu)} votos. A ${esc(curtoN(saiu[0].nomes[1]))} fica em ${br(saiu[0].ids[1])}, então os ${N(votosFora)} votos dela voltam para a conta do Centro: ${N(perdeu)} menos ${N(votosFora)} são ${N(perdeu - votosFora)}.</p>`;

  await respira();
  /* ---------- 5. um risco por voto ---------- */
  $("votos-p").innerHTML = `Um risco é um voto: <span class="junto"><i class="lig"></i>aceso, 2024</span>; <span class="junto"><i class="lig apaga"></i>apagado,</span> o que faltou para repetir 2020; <span class="junto"><i class="lig sobe"></i>verde,</span> o que cresceu. Escolha uma escola para abrir os detalhes.`;
  $("riscos").innerHTML = F.escolas.map((r) => { const v20 = val(r, "2020"), sobe = v20 !== null && r.votos > v20; return `<li><button type="button" data-id="${r.id}" aria-expanded="false" aria-controls="detalhe"><span class="nome">${esc(r.nome)}</span><span class="fios${sobe ? " cresceu" : ""}" style="--a:${sobe ? v20 : r.votos};--t:${Math.max(r.votos, v20 ?? 0)}" aria-hidden="true"></span><span class="de">${v20 === null ? "local novo" : `<span class="so-leitor">de </span>${N(v20)} para`} <b>${N(r.votos)}</b></span></button></li>`; }).join("");
  const det = $("detalhe"), bt = [...$("riscos").querySelectorAll("button")]; let aberta = null;
  function abre(id, foco) {
    const r = F.porId[id], b = bt.find((x) => x.dataset.id === id), li = (a, d) => `<div><dt>${a}</dt><dd>${d}</dd></div>`, g = dividiu.find((x) => x.ids[0] === id), veio = dividiu.find((x) => x.ids[1] === id); aberta = id; bt.forEach((x) => x.setAttribute("aria-expanded", x === b));
    det.innerHTML = `<h3>${esc(r.nome)}</h3><p class="on">${esc(br(id))} · ${N(r.aptos26)} eleitores na escola em 2026</p>
      <dl class="tres-anos">${F.anos.map((a) => `<div><dt>${a}</dt>${r.h[a] ? `<dd>${N(r.h[a].v)}</dd>` : `<dd class="vazio">sem urna</dd>`}</div>`).join("")}</dl>
      <dl class="lin">${li("Parte dos votos válidos da escola", P(r.pct))}${li("Posição na escola", r.pos ? `${r.pos}º` : "–")}</dl><p class="comp">Para comparar, nesta mesma escola</p><dl class="lin">${li("Mais votado para vereador em 2024", `${esc(r.lider.nome)} (${esc(r.lider.partido)})<b>${N(r.lider.votos)} votos</b>`)}${li(`${esc(F.campo.pref.nome)}, candidato a prefeito em 2024`, `<b>${N(r.pref.votos)} votos</b>${P(r.pref.pct)}`)}${li(`${esc(F.campo.gov.nome)}, candidato a governador em 2026`, `<b>${N(r.gov.votos)} votos</b>${P(r.gov.pct)}`)}</dl>${g ? `<p class="obs">Em 2024, parte das urnas daqui foi para ${artigo(g.nomes[1])} ${esc(g.nomes[1])}. Somando os dois locais, foram ${N(g.v24)} votos, contra ${N(g.v20)} em 2020.</p>` : veio ? `<p class="obs">Local novo em 2024: as urnas vieram da ${esc(veio.nomes[0])}.</p>` : ""}`;
    if (larga.matches) $("ao-lado").append(det); else if (foco) { const y = noTopo(b); b.parentElement.append(det); scrollBy({ top: noTopo(b) - y, behavior: "instant" }); }
  }
  const fecha = () => { det.remove(); bt.forEach((x) => x.setAttribute("aria-expanded", "false")); aberta = null; };
  bt.forEach((b) => (b.onclick = () => (!larga.matches && aberta === b.dataset.id && det.isConnected ? fecha() : abre(b.dataset.id, true))));
  larga.addEventListener("change", () => (larga.matches ? abre(aberta || F.forte.id) : fecha())); larga.matches ? abre(F.forte.id) : fecha();

  await respira();
  /* ---------- 6. tabela: votos, % dos válidos e posição em cada ano ---------- */
  const tot = (a) => Object.values(MAPA.posicao[a]).reduce((s, h) => s + h.val, 0), tres = (a, h, p) => h ? `<td class="v" data-a="${a}">${N(h.v)}</td><td data-a="${a}">${P(h.p)}</td><td class="q" data-a="${a}">${p ? p + "º" : "–"}</td>` : `<td class="v nada" data-a="${a}" colspan="3">sem urna</td>`;
  const porVoto = (a) => [...F.escolas].sort((x, y) => (val(y, a) ?? -1) - (val(x, a) ?? -1));
  $("tabela").innerHTML = `<h2 id="t-tabela">As ${F.escolas.length} escolas, da mais forte para a mais fraca</h2><p class="lede">Em cada ano: votos, porcentagem dos válidos e posição entre os candidatos a vereador naquela escola. <span class="de-larga">A ordem é a de 2024.</span><span class="de-cel">A ordem é a do ano escolhido.</span></p>
    <div class="segm so-cel" id="segm-t" role="group" aria-label="Ano da tabela">${F.anos.map((a) => `<button type="button" data-ano="${a}" aria-pressed="${a === "2024"}">${a}</button>`).join("")}</div>
    <table class="grade curta" id="grade" data-ano="2024"><caption class="so-leitor">Votação de ${esc(F.nome)} por escola em 2012, 2016, 2020 e 2024</caption>
      <thead><tr><th scope="col" rowspan="2">Escola</th>${F.anos.map((a) => `<th scope="colgroup" colspan="3" data-a="${a}" class="g">${a}</th>`).join("")}</tr><tr>${F.anos.map((a) => `<th scope="col" class="v" data-a="${a}">Votos<span class="em-ano"> em ${a}</span></th><th scope="col" data-a="${a}">% dos válidos</th><th scope="col" class="q" data-a="${a}">Posição</th>`).join("")}</tr></thead>
      <tbody>${F.escolas.map((e) => `<tr><th scope="row"><button type="button" data-ver="${e.id}">${esc(e.nome)}</button><small>${esc(br(e.id))}</small></th>${F.anos.map((a) => tres(a, e.h[a], pos(e.id, a))).join("")}</tr>`).join("")}<tr class="resto"><th scope="row">Demais escolas</th>${F.anos.map((a) => { const h = porVoto(a).slice(8).map((e) => e.h[a]).filter(Boolean), v = h.reduce((s, x) => s + x.v, 0), t = h.reduce((s, x) => s + x.val, 0); return tres(a, h.length && { v, p: (v / t) * 100 }); }).join("")}</tr></tbody>
      <tfoot><tr><th scope="row">Cidade inteira</th>${F.anos.map((a) => tres(a, { v: V[a], p: (V[a] / tot(a)) * 100 }, EL[a].posicao)).join("")}</tr></tfoot></table>
    <button type="button" class="mais-linhas" id="mais-l" aria-expanded="false" aria-controls="grade">Ver as ${F.escolas.length} escolas</button>
    <p class="miudo">Em 2012, ${fora12.reduce((a, b) => a + b, 0)} voto saiu de um local que deixou de receber urna; ele entra só no total. Escolha o nome de uma escola para vê-la no mapa. Parte das urnas de ${dividiu.map((g) => esc(g.nomes[0])).join(" e ")} mudou de endereço em 2024: aqui, cada local aparece sozinho.</p>`;
  // no celular aparece um ano por vez, e as linhas seguem a ordem dele
  const umAno = matchMedia("(max-width: 1100px)"), corpo = $("grade").tBodies[0], ordena = () => corpo.prepend(...porVoto(umAno.matches ? $("grade").dataset.ano : "2024").map((e) => corpo.querySelector(`[data-ver="${e.id}"]`).closest("tr"))); umAno.addEventListener("change", ordena);
  $("segm-t").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; $("grade").dataset.ano = b.dataset.ano; ordena(); $("segm-t").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); };
  $("grade").onclick = (e) => { const b = e.target.closest("[data-ver]"); if (!b) return; vaiEscola(b.dataset.ver, umAno.matches ? $("grade").dataset.ano : "2024"); };
  $("mais-l").onclick = (e) => { const curta = $("grade").classList.toggle("curta"); e.currentTarget.setAttribute("aria-expanded", !curta); e.currentTarget.textContent = curta ? `Ver as ${F.escolas.length} escolas` : "Mostrar só as 8 primeiras"; if (curta) desce(topoDe($("tabela"))); };

  await respira();
  /* ---------- saída, rodapé e topo ---------- */
  const sempre = F.anos.filter((a) => porAno(a)[0].id === F.forte.id).length, lidas = F.anos.map((a) => N(val(F.forte, a)));
  $("saida").innerHTML = `<h2 id="t-saida">O que a leitura mostra</h2>
    <ul class="fatos"><li><b>${sempre} de ${F.anos.length}</b><p>eleições com ${esc(F.forte.nome)} como a escola mais forte: ${lidas.slice(0, -1).join(", ")} e ${lidas.at(-1)} votos.</p></li><li><b>${N(centro("2020"))} → ${N(centro("2024"))}</b><p>votos nas escolas do Centro, de 2020 para 2024: a maior parte da queda, mesmo contando as urnas que mudaram de bairro.</p></li><li><b>${N(C.falta)}</b><p>votos no próprio nome separaram ${esc(F.nome)} da cadeira do ${F.partido} em 2024.</p></li></ul>
    <div class="fim"><p class="lede">O PULSO leu o resultado de cada seção eleitoral nos arquivos do TSE, somou por escola e colocou no mapa da cidade. Com isso, uma candidatura vê onde tem voto, onde perdeu e quanto faltou para a cadeira. A mesma leitura pode ser feita para outras candidaturas, em outras cidades.</p>
    <div class="portas"><a class="principal" href="./"><b>Conheça o PULSO</b><span>A plataforma por trás desta leitura${seta}</span></a><a href="uniao-dos-palmares"><b>Raio-X de ${esc(F.cidade)}</b><span>A cidade inteira, eleição por eleição${seta}</span></a></div></div>`;
  $("rodape").innerHTML = `<p>Fontes: Tribunal Superior Eleitoral (votação por seção, candidaturas e locais de votação, de 2012 a 2026) e IBGE. % dos válidos: votos do candidato divididos por todos os votos dados a candidatos e partidos, sem brancos e nulos.</p><p>Mapa: contorno aproximado dos bairros, feito com o Cadastro Nacional de Endereços do Censo 2022 (IBGE); ruas e rio © colaboradores do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, licença ODbL.</p><p>Leitura eleitoral feita pelo PULSO. Atualizado em ${F.atualizado}.</p>`;
  const topo = $("topo"), menu = document.querySelector(".abre-menu"), tons = [...document.querySelectorAll("[data-tom]")]; let yA = scrollY;
  const fechaMenu = () => { menu.setAttribute("aria-expanded", "false"); topo.classList.remove("aberto"); };
  menu.onclick = () => { const a = menu.getAttribute("aria-expanded") !== "true"; menu.setAttribute("aria-expanded", a); topo.classList.toggle("aberto", a); };
  $("menu").onclick = (e) => { if (e.target.closest("a")) fechaMenu(); }; addEventListener("keydown", (e) => { if (e.key === "Escape") fechaMenu(); });
  // sobre o mapa da história o topo é transparente; assim que o palco começa a subir, ele sai de cena
  let salto = 0; const pousa = () => (salto = 0); addEventListener("click", (e) => { if (e.target.closest('a[href^="#"]')) { salto = performance.now() + 2500; topo.classList.add("some"); } }, true); addEventListener("scrollend", pousa); ["wheel", "touchstart", "keydown"].forEach((t) => addEventListener(t, pousa, { passive: true }));
  const elos = [...$("menu").querySelectorAll("a")], partes = elos.map((a) => $(a.hash.slice(1)));
  const cabeca = () => { const y = scrollY, t = tons.findLast((x) => noTopo(x) <= 30), preso = historia.getBoundingClientRect().bottom >= innerHeight - 2; topo.dataset.tom = t?.dataset.tom ?? "claro"; topo.classList.toggle("solto", preso); const ja = partes.findLastIndex((x) => noTopo(x) <= innerHeight * 0.4); elos.forEach((a, i) => (i === ja && noTopo($("saida")) > innerHeight * 0.4 ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"))); if (Math.abs(y - yA) > 6) { topo.classList.toggle("some", (y > yA || performance.now() < salto) && !preso && !topo.classList.contains("aberto")); yA = y; } };
  addEventListener("scroll", cabeca, { passive: true }); new ResizeObserver(cabeca).observe(document.body); // o mural termina de se montar depois: a posição das seções muda sem rolagem
})();
