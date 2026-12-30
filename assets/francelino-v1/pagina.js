/* PULSO · Francelino Amaro, versão 1: texto, painel e seções. A cena 3D (maquete.js) lê daqui o estado em window.V1.
   Sem 3D a página continua inteira: as cenas viram blocos normais sobre a imagem parada. */
(() => {
  const F = window.FRANCELINO, { N, P, S } = F.f, { esc } = PULSO, $ = (id) => document.getElementById(id), C = F.conta;
  const raiz = document.documentElement, calmo = matchMedia("(prefers-reduced-motion: reduce)"), estreito = matchMedia("(max-width: 860px) and (max-aspect-ratio: 5/4), (max-aspect-ratio: 19/20)");
  // Onde cada momento começa e termina na rolagem da história (0 a 1)
  const M = { hero: 0.07, a16: 0.23, m20: 0.33, a20: 0.41, m24: 0.5, a24: 0.6, ex: 0.72, explora: 0.8, moldura: 0.945 };
  const porAno = (a, n) => [...F.escolas].filter((e) => e.h[a]).sort((x, y) => y.h[a].v - x.h[a].v).slice(0, n);
  const novas = F.escolas.filter((e) => !e.h["2020"]), curto = (s) => s.replace(/^(Colégio|Educandário|Grupo Escolar|Creche Municipal) /, "").replace("Duarte de Barros", "").replace(" dos Santos", "").trim();

  const V1 = (window.V1 = {
    estreito, p: 0, marcos: M, giro: 0, arrasta: false, passa: null, ano: "2024", sel: F.forte.id, escolheu: false, afastadas: true, topoLivre: 64, aoMudar: [],
    ocupa: (c) => areas.some((a) => c.x0 < a.right + 8 && c.x1 > a.left - 8 && c.y0 < a.bottom + 4 && c.y1 > a.top - 4),
    escolhe(id, foca) { V1.sel = id; V1.escolheu = true; painel(); mudou(); if (foca) $("lista").querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true }); },
    rotulos(pequeno) { // quais escolas ganham nome na cena, por ordem de importância
      const p = V1.p, n = pequeno ? 2 : 3, l = [], rot = (e, a) => ({ id: e.id, v: e.h[a] ? N(e.h[a].v) : "sem urna", t: curto(e.nome) + (a === "2024" && e.dif < 0 ? `, eram ${N(e.h["2020"].v)}` : "") });
      const poe = (x) => l.some((y) => y.id === x.id) || l.push(x);
      const ano = p > M.a16 - 0.005 && p < M.m20 ? "2016" : p > M.a20 - 0.005 && p < M.m24 ? "2020" : p > M.a24 - 0.005 && p < M.ex ? "2024" : p > M.explora - 0.03 ? V1.ano : null;
      if (p < M.hero * 0.9) return [{ id: F.forte.id, v: `${N(F.forte.votos)} votos`, t: F.forte.nome }];
      if (!ano) return l;
      const e = (id) => F.porId[id];
      if (V1.passa) poe({ ...rot(e(V1.passa), ano), sel: V1.passa === V1.sel && (V1.escolheu || p > M.ex) });
      if (V1.sel && (V1.escolheu || p > M.ex)) poe({ ...rot(e(V1.sel), ano), sel: true });
      if (p > M.a24 - 0.005 && p < M.ex) { poe(rot(F.forte, ano)); novas.forEach((x) => poe({ ...rot(x, ano), t: `${curto(x.nome)}, urna nova em 2024` })); if (!pequeno) poe(rot(e(F.variacao[0].ids[0]), ano)); }
      else porAno(ano, n).forEach((x) => poe(rot(x, ano)));
      return l;
    },
  });
  const mudou = () => V1.aoMudar.forEach((f) => f());

  /* ---------- Textos da história: os números entram pelos dados ---------- */
  const E = Object.fromEntries(F.eleicoes.map((e) => [e.ano, e])), acima = (a, x) => F.escolas.filter((e) => (e.h[a]?.v ?? 0) >= x).length;
  const topo20 = porAno("2020", 1)[0], topo16 = porAno("2016", 1)[0];
  $("papel").textContent = `${F.papel}. Quatro eleições municipais e ${F.escolas.length} locais de votação, lidos como uma maquete.`;
  const cena = (a, frase) => `<p class="ano">${a}</p><p class="total"><b class="num">${N(E[a].votos)}</b><span>votos</span></p><p class="pos">${E[a].posicao}º mais votado da cidade</p><p class="frase">${frase}</p>`;
  $("c16").innerHTML = cena("2016", `A maior votação das quatro eleições, com ${acima("2016", 70)} escolas acima de 70 votos. A mais forte foi ${esc(topo16.nome)}, com ${N(topo16.h["2016"].v)}. Em 2012 tinham sido ${N(E["2012"].votos)} na cidade toda.`);
  $("c20").innerHTML = cena("2020", `Quase o mesmo tamanho e a mesma colocação, com ${N(E["2016"].votos - E["2020"].votos)} votos a menos. ${esc(topo20.nome)} cresceu e chegou a ${N(topo20.h["2020"].v)}, a maior marca de uma escola nas três eleições.`);
  /* escolas que perderam urnas para um local novo: a diferença sozinha engana, então a ficha dá também a soma */
  const dividiu = F.variacao.filter((g) => g.ids.length > 1), somaUrnas = (e) => { const g = dividiu.find((x) => x.ids[0] === e.id); return g ? ` Com ${esc(g.nomes[1])}, que recebeu parte das urnas: ${S(g.d)}.` : ""; };
  $("c24").innerHTML = cena("2024", `<span class="so3d">A parte transparente é a altura de 2020. </span>${esc(F.forte.nome)} segue como a escola mais forte: ${N(F.forte.votos)} votos, depois de ${N(F.forte.h["2020"].v)} em 2020. Duas escolas passaram a ter urna neste ano.`);

  /* ---------- Linha dos anos ---------- */
  const paradas = [["2012", null], ["2016", (M.a16 + M.m20) / 2], ["2020", (M.a20 + M.m24) / 2], ["2024", (M.a24 + M.ex) / 2], ["Escolas", (M.explora + M.moldura) / 2]];
  $("anos").innerHTML = paradas.map(([t, p]) => p === null ? `<li><span class="so"><b>${t}</b><i class="num">${N(E[t].votos)}</i><small>só o total</small></span></li>`
    : `<li><button type="button" data-p="${p}"><b>${t}</b>${E[t] ? `<i class="num">${N(E[t].votos)}</i>` : "<i>uma a uma</i>"}</button></li>`).join("");
  const historia = $("historia"), vai = (p, suave = true) => scrollTo({ top: historia.offsetTop + p * (historia.offsetHeight - innerHeight), behavior: suave && !calmo.matches ? "smooth" : "instant" });
  $("anos").onclick = (e) => { const b = e.target.closest("button"); if (b) vai(+b.dataset.p); };
  $("ir-escolas").onclick = () => (sem3d() ? $("explora").scrollIntoView() : vai((M.explora + M.moldura) / 2));

  /* ---------- Painel das escolas ---------- */
  const lista = $("lista"), val = (e, a) => e.h[a]?.v ?? null;
  lista.innerHTML = F.escolas.map((e) => `<li><button type="button" data-id="${e.id}"><span class="n">${esc(e.nome)}</span><b class="num"></b><i class="barra"></i></button></li>`).join("");
  const maxTudo = Math.max(...F.escolas.flatMap((e) => F.anos.map((a) => val(e, a) ?? 0)));
  function painel() {
    document.querySelectorAll("[data-ano]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.ano === V1.ano));
    const ord = [...F.escolas].sort((a, b) => (val(b, V1.ano) ?? -1) - (val(a, V1.ano) ?? -1));
    ord.forEach((e, i) => {
      const b = lista.querySelector(`[data-id="${e.id}"]`), v = val(e, V1.ano); b.parentElement.style.order = i;
      b.querySelector("b").textContent = v === null ? "sem urna" : N(v); b.classList.toggle("vazio", v === null); b.querySelector(".barra").style.transform = `scaleX(${(v ?? 0) / maxTudo})`; b.setAttribute("aria-pressed", e.id === V1.sel);
    });
    const e = F.porId[V1.sel], a = V1.ano, h = e.h[a], i = ord.indexOf(e);
    $("ficha").innerHTML = `<p class="f-pos">${i + 1}ª de ${ord.length} em ${a}</p><h3>${esc(e.nome)}</h3><p class="f-bairro">${esc(e.bairro)}</p>
      <dl>${F.anos.map((x) => `<div class="${x === a ? "on" : ""}"><dt>${x}</dt><dd class="num">${e.h[x] ? N(e.h[x].v) : "–"}</dd></div>`).join("")}</dl>
      <p class="f-txt">${h ? `<b>${P(h.p)}</b> dos votos válidos para a Câmara nesta escola em ${a}.` : `Não recebeu urna em ${a}.`}${a === "2024" && e.pos ? ` Foi o ${e.pos}º mais votado aqui.` : ""}${a === "2024" && e.dif !== null && e.dif !== 0 ? ` <span class="${e.dif < 0 ? "menos" : "mais"}">${S(e.dif)} em relação a 2020.</span>` : ""}${a === "2024" ? somaUrnas(e) : ""}</p>`;
    $("m-nome").textContent = `${i + 1} de ${ord.length}`;
    V1.ordem = ord.map((x) => x.id);
  }
  lista.onclick = (e) => { const b = e.target.closest("button"); if (b) V1.escolhe(b.dataset.id); };
  lista.onkeydown = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); anda(d, true); };
  const anda = (d, foca) => V1.escolhe(V1.ordem[(V1.ordem.indexOf(V1.sel) + d + V1.ordem.length) % V1.ordem.length], foca);
  $("ant").onclick = () => anda(-1); $("prox").onclick = () => anda(1);
  document.querySelectorAll("[data-ano]").forEach((b) => (b.onclick = () => { V1.ano = b.dataset.ano; painel(); mudou(); }));
  $("posicao").onclick = () => { V1.afastadas = !V1.afastadas; $("posicao").querySelector("span").textContent = V1.afastadas ? "Ver posição real" : "Afastar colunas"; avisa(); mudou(); };
  const avisa = () => ($("aviso").textContent = `Altura proporcional aos votos; cada risco vale 10. ${V1.afastadas ? "No Centro as escolas ficam muito perto umas das outras, então as colunas foram afastadas para a leitura. A linha fina leva ao lugar verdadeiro." : "Aqui cada coluna está no lugar verdadeiro da escola."}`); avisa();
  $("gira-e").onclick = () => { V1.giro -= 0.5; mudou(); }; $("gira-d").onclick = () => { V1.giro += 0.5; mudou(); };
  painel();

  /* ---------- Um valor suavizado de rolagem dirige texto, moldura e cena ---------- */
  const palco = $("palco"), topo = document.querySelector(".topo"), cenas = [
    { el: $("abertura"), de: -1, ate: M.hero + 0.045 }, { el: $("nome"), de: -1, ate: M.hero + 0.1 }, { el: $("veu"), de: M.a16 - 0.05, ate: M.ex + 0.02 }, { el: $("c16"), de: M.a16 - 0.055, ate: M.m20 + 0.025 }, { el: $("c20"), de: M.a20 - 0.03, ate: M.m24 + 0.025 },
    { el: $("c24"), de: M.a24 - 0.035, ate: M.ex + 0.012 }, { el: $("explora"), de: M.explora - 0.03, ate: 2 }, { el: $("trilho"), get de() { return estreito.matches || innerHeight < 520 ? M.a16 - 0.09 : -1; }, ate: M.moldura + 0.02 }, { el: $("escala"), get de() { return estreito.matches ? M.a16 - 0.09 : -1; }, get ate() { return estreito.matches ? M.ex + 0.02 : 2; } },
  ];
  let areas = [], ant = 0, alvoAnt = -1, tMed = 0;
  const lim = (x) => Math.min(1, Math.max(0, x)), sem3d = () => raiz.classList.contains("no-3d");
  const curso = () => { const b = historia.getBoundingClientRect(); return lim(-b.top / Math.max(1, b.height - innerHeight)); };
  V1.p = curso();
  function pinta() {
    const p = V1.p, solto = sem3d();
    for (const c of cenas) {
      const o = solto ? 1 : Math.min(lim((p - c.de) / 0.022), lim((c.ate - p) / 0.022));
      if (c.o === o) continue; c.o = o;
      c.el.style.opacity = o; c.el.style.visibility = o > 0.01 ? "visible" : "hidden"; c.el.style.setProperty("--sobe", solto ? "0px" : `${(p < (c.de + c.ate) / 2 ? 1 : -1) * (1 - o) * 26}px`); c.el.classList.toggle("ativa", o > 0.6);
    }
    const m = solto ? 0 : lim((p - M.moldura) / (1 - M.moldura)), q = m * m * (3 - 2 * m); palco.style.setProperty("--m", q.toFixed(4));
    document.querySelectorAll("#anos button").forEach((b, i) => b.classList.toggle("on", !solto && i === (p < M.hero + 0.05 ? -1 : p < M.m20 + 0.04 ? 0 : p < M.m24 + 0.05 ? 1 : p < M.ex + 0.03 ? 2 : 3)));
    if (V1.kmPx) { // barra de escala e norte acompanham a câmera
      const passos = [0.25, 0.5, 1, 2, 5, 10], k = passos.find((x) => x * V1.kmPx > 64) ?? 10, r = $("regua"); r.style.width = `${(k * V1.kmPx).toFixed(1)}px`; const t = k < 1 ? `${k * 1000} m` : `${k} km`; if (r.dataset.t !== t) { r.dataset.t = t; $("regua-t").textContent = t; }
      $("norte").style.transform = `rotate(${V1.norte}rad)`;
    }
  }
  function medir() { const o = palco.getBoundingClientRect(); areas = cenas.filter((c) => c.o > 0.3 && !["abertura", "explora", "veu"].includes(c.el.id)).map((c) => c.el.getBoundingClientRect()).concat(V1.p > M.ex ? [...document.querySelectorAll("#explora > *")].map((x) => x.getBoundingClientRect()).filter((b) => b.width) : []).map((b) => ({ left: b.left - o.left, right: b.right - o.left, top: b.top - o.top, bottom: b.bottom - o.top })); topo.classList.toggle("fora", o.top < -4); }
  function quadro(t) {
    const dt = Math.min(0.05, (t - ant) / 1000 || 0.016); ant = t;
    const alvo = curso(), d = alvo - V1.p; V1.p = calmo.matches || Math.abs(d) < 0.00002 ? alvo : V1.p + d * (1 - Math.exp(-dt * 7));
    if (calmo.matches && alvo !== alvoAnt) mudou();
    alvoAnt = alvo; pinta(); if (t - tMed > 160) { tMed = t; medir(); }
    requestAnimationFrame(quadro);
  }
  pinta(); requestAnimationFrame(quadro);

  /* ---------- A conta da cadeira ---------- */
  const dono = esc(C.dono.nome);
  $("equacao").innerHTML = [[N(C.dono.votos), `${dono}, que ficou com a cadeira do ${F.partido}`, ""], ["−", "", "op"], [N(E["2024"].votos), "Francelino em 2024", "eu"], ["+", "", "op"], ["1", "para passar à frente", ""], ["=", "", "op"], [N(C.falta), "votos que faltaram", "res"]]
    .map(([v, t, k]) => k === "op" ? `<span class="op" aria-hidden="true">${v}</span>` : `<div class="${k}"><b class="num">${v}</b><small>${t}</small></div>`).join("");
  $("equacao").setAttribute("aria-label", `${N(C.dono.votos)} menos ${N(E["2024"].votos)} mais 1 é igual a ${N(C.falta)} votos`);
  const segundo = F.lista[1], pc = (v) => `${((v / C.alvo) * 100).toFixed(2)}%`;
  $("metro").innerHTML = `<div class="fita-m"><i class="tem" style="--v:${pc(E["2024"].votos)}"></i><i class="falta" style="--v:${pc(E["2024"].votos)}"></i></div>` +
    [[E["2024"].votos, "Francelino em 2024", "eu"], [segundo.votos, `${esc(segundo.nome)}, ${segundo.suplencia}º suplente`, "alto"], [E["2020"].votos, `Francelino em 2020. Em 2016 foram ${N(E["2016"].votos)}`, "eu"], [C.dono.votos, `${dono}, eleito`, "alto fim"]]
      .map(([v, t, k]) => `<div class="marca ${k}" style="--v:${pc(v)}"><b class="num">${N(v)}</b><small>${t}</small></div>`).join("");
  $("conta-lede").innerHTML = `O ${F.partido} elegeu um nome em 2024. A cadeira ficou com ${dono}. Francelino foi o terceiro da lista, e a distância até ela cabe numa conta curta.`;
  $("conta-20").innerHTML = `Com os <b>${N(E["2020"].votos)}</b> votos de 2020, a distância teria sido de <b>${N(C.falta20)}</b>.`;
  $("caminhos").innerHTML = `<div><h3>E se o ${F.partido} fizesse duas cadeiras?</h3><p>O partido somou <b>${N(C.votosPL)}</b> votos, contando a legenda. Para levar a última cadeira precisaria de <b>${N(C.votosPara2)}</b>, cerca de <b>${N(C.faltaPartido)}</b> a mais.</p></div>
    <div><h3>O piso de cada candidato</h3><p>Nessa segunda vaga também valeria o mínimo individual de <b>${N(C.minimo)}</b> votos, que é 20% do quociente eleitoral. Faltaram <b>${N(C.faltaMinimo)}</b>.</p></div>`;
  $("conta-nota").textContent = F.notas.conta;

  /* ---------- 2020 → 2024 ---------- */
  const mxv = Math.max(...F.variacao.flatMap((g) => [g.v20, g.v24])), pv = (v) => (v / mxv) * 100;
  $("mudanca").innerHTML = F.variacao.map((g) => `<li><span class="m-n">${esc(g.nome)}</span><span class="m-t" aria-hidden="true"><i class="lin ${g.d < 0 ? "cai" : "sobe"}" style="left:${pv(Math.min(g.v20, g.v24))}%;width:${pv(Math.abs(g.d))}%"></i><i class="a" style="left:${pv(g.v20)}%"></i><i class="b" style="left:${pv(g.v24)}%"></i></span><span class="m-v num">${N(g.v20)} → ${N(g.v24)}</span><b class="num ${g.d < 0 ? "menos" : "mais"}">${S(g.d)}</b></li>`).join("");
  $("mudanca-lede").innerHTML = `De ${N(E["2020"].votos)} para ${N(E["2024"].votos)} votos. As duas maiores quedas estão no Centro, onde fica a maior parte das escolas.`;
  $("nota-urnas").textContent = F.notas.urnas;

  /* ---------- Tabela ---------- */
  const par = (h) => (h ? `<b>${N(h.v)}</b> <small>${P(h.p)}</small>` : `<small>sem urna</small>`);
  $("tabela").innerHTML = `<caption class="sr">Votos de Francelino Amaro por local de votação</caption><thead><tr><th scope="col">Local</th><th scope="col">2016</th><th scope="col">2020</th><th scope="col">2024</th><th scope="col">2020 → 2024</th><th scope="col">Posição em 2024</th></tr></thead><tbody>${F.escolas.map((e) => `<tr><th scope="row"><button type="button" data-ir="${e.id}">${esc(e.nome)}</button><small>${esc(e.bairro)}</small></th><td class="num">${par(e.h["2016"])}</td><td class="num">${par(e.h["2020"])}</td><td class="num">${par(e.h["2024"])}</td><td class="num ${e.dif < 0 ? "menos" : "mais"}">${e.dif === null ? "–" : e.dif === 0 ? "0" : S(e.dif)}</td><td class="num">${e.pos ? `${e.pos}º` : "–"}</td></tr>`).join("")}</tbody>
    <tfoot><tr><th scope="row">Cidade</th>${F.anos.map((a) => `<td class="num"><b>${N(E[a].votos)}</b></td>`).join("")}<td class="num menos">${S(E["2024"].votos - E["2020"].votos)}</td><td class="num">${E["2024"].posicao}º</td></tr></tfoot>`;
  $("tabela").onclick = (e) => { const b = e.target.closest("[data-ir]"); if (!b) return; V1.ano = "2024"; V1.escolhe(b.dataset.ir); vai((M.explora + M.moldura) / 2); if (sem3d()) $("explora").scrollIntoView(); };
  $("nota-2012").textContent = `${F.notas.porEscola2012} Parte das urnas de ${dividiu.map((g) => g.nomes[0]).join(" e ")} mudou de endereço em 2024: na tabela, cada local aparece sozinho.`;

  /* ---------- Trajetória e rodapé ---------- */
  $("traj").innerHTML = F.trajetoria.map((t) => `<li><p><b>${esc(t.forte)}</b>${esc(t.resto)}</p><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.fonte)}</a></li>`).join("");
  $("fontes").textContent = F.notas.fontes; $("data").textContent = F.atualizado;
})();
