/* PULSO · funções compartilhadas pelas páginas de cidade e de mandato.
   Nenhum número mora aqui: tudo é lido do arquivo de dados da cidade (build_cidade.py). */
window.PULSO = (() => {
  const f0 = new Intl.NumberFormat("pt-BR");
  const f1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const N = (x) => f0.format(Math.round(x));
  const P = (x) => f1.format(x) + "%";
  const S = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + N(Math.abs(x));
  const SP = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + f1.format(Math.abs(x));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const key = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const $ = (id) => document.getElementById(id);

  // O cadastro do TSE vem sem alguns acentos e com o tipo da escola no nome.
  const ACENTO = [["Tenorio", "Tenório"], ["Gracas", "Graças"], ["Macio", "Mácio"], ["Fabio", "Fábio"], ["(ifal)", "(IFAL)"], ["Jhc", "JHC"], ["Flavio", "Flávio"],
    ["Colegio", "Colégio"], ["Educandario", "Educandário"], ["Olimpia Augusta", "Olímpia Augusta"], ["Dr. Mario Gomes", "Dr. Mário Gomes"], ["Jose Correia", "José Correia"], ["Dr Jorge", "Dr. Jorge"],
    ["Luiza de Franca", "Luiza de França"], ["Nova Esperaça", "Nova Esperança"], ["Correia Araujo", "Correia Araújo"], ["Cj Res ", "Conj. Res. "], ["Forca do Campo", "Força do Campo"]];
  const acentua = (s) => ACENTO.reduce((t, [a, b]) => t.split(a).join(b), String(s || ""));
  const escola = (s) => acentua(s).replace(/^Escola ((Municipal|Estadual)( de (Ensino Fundamental|Educação Básica|Educação Infantil))?|de Ensino Fundamental) /, "");
  const sit = (s) => String(s || "").replace(/^Eleito Por Qp$/i, "Eleito por QP").replace(/^Eleito Por M.dia$/i, "Eleito por média").replace(/^Não Eleito$/i, "Não eleito");
  const eleito = (c) => /^Eleito/i.test(c.sit);

  /* Leitura de um cargo dentro de um local de votação. "95" = branco, "96"/"97" = nulo. */
  const NAO_VALIDO = new Set(["95", "96", "97"]);
  const noLocal = (el, id) => {
    const v = (el.locais && el.locais[id]) || {};
    let validos = 0, total = 0;
    for (const nr in v) { total += v[nr]; if (!NAO_VALIDO.has(nr)) validos += v[nr]; }
    const lista = el.cands.map((c) => ({ ...c, votos: v[c.nr] || 0 })).sort((a, b) => b.votos - a.votos);
    const de = (nr) => {
      const votos = v[nr] || 0;
      return { votos, pct: validos ? (votos / validos) * 100 : 0, pos: votos ? 1 + lista.filter((c) => c.votos > votos).length : null };
    };
    return { validos, total, lista, de };
  };

  /* Escala sequencial azul, do mais escuro (menos) ao mais claro (mais). */
  const RAMP = ["#1c5cab", "#2a78d6", "#5598e7", "#86b6ef", "#cde2fb"];
  const escala = (vals, f) => {
    const s = vals.filter((x) => x > 0).sort((a, b) => a - b), br = [];
    for (let i = 1; i < 5; i++) { const q = s[Math.floor((i * s.length) / 5)]; if (q !== undefined && q > s[0] && !br.includes(q)) br.push(q); }
    const ramp = RAMP.slice(-(br.length + 1));
    const i = (x) => { let k = 0; while (k < br.length && x >= br[k]) k++; return k; };
    const rot = ramp.map((_, k) => (!br.length ? f(s[0] || 0) : k === 0 ? `menos de ${f(br[0])}` : k === br.length ? `${f(br[k - 1])} ou mais` : `${f(br[k - 1])} a ${f(br[k])}`));
    return { cor: (x) => (x > 0 ? ramp[i(x)] : "#15283f"), itens: ramp.map((c, k) => [c, rot[k]]).reverse() };
  };

  /* Mapa dos locais de votação. desenha(lista) recebe [{l, raio, cor, tip}] e a escolha volta por aoEscolher(id).
     foco (opcional): locais que enquadram a primeira visão, para cidade com escolas muito próximas. */
  function mapa(el, geo, aoEscolher, foco) {
    const E = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_";
    const m = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.25 });
    L.tileLayer(E + "Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, maxNativeZoom: 16, attribution: "Base © Esri · Malha IBGE · Votos TSE" }).addTo(m);
    const forma = L.geoJSON(geo, { interactive: false, style: { color: "#38BDF8", weight: 2, fillColor: "#38BDF8", fillOpacity: 0.05, dashArray: "6 5" } }).addTo(m);
    const pinos = L.layerGroup().addTo(m);
    let pts = [], pronto = false;
    const cidade = () => pts.length && m.fitBounds(L.latLngBounds(pts).pad(0.18), { maxZoom: 16, animate: false });
    const municipio = () => m.fitBounds(forma.getBounds(), { padding: [14, 14], animate: false });
    municipio();
    new ResizeObserver(() => { m.invalidateSize(); if (!pronto && pts.length) { pronto = true; foco ? centro(foco) : cidade(); } }).observe($(el));
    const centro = (ls) => m.fitBounds(L.latLngBounds(ls.map((l) => [l.lat, l.lng])).pad(0.3), { maxZoom: 17, animate: false });
    return {
      cidade, municipio, centro,
      desenha(lista, sel) {
        pinos.clearLayers(); pts = [];
        for (const x of [...lista].sort((a, b) => b.raio - a.raio)) {
          if (!x.l.lat) continue;
          const on = x.l.id === sel;
          pts.push([x.l.lat, x.l.lng]);
          L.circleMarker([x.l.lat, x.l.lng], { radius: x.raio, color: on ? "#F5B13D" : "#06111D", weight: on ? 3 : 2, fillColor: x.cor, fillOpacity: 0.9 })
            .bindTooltip(x.tip, { className: "lt", direction: "top", offset: [0, -6], opacity: 1 })
            .on("click", () => aoEscolher(x.l.id)).addTo(pinos);
        }
      },
    };
  }
  const raio = (v, max) => 7 + 13 * Math.sqrt(max ? v / max : 0);

  const legenda = (titulo, itens, rodape) => `<h4>${titulo}</h4>${itens.map(([c, t]) => `<div class="row"><span class="sw" style="background:${c}"></span>${t}</div>`).join("")}${rodape ? `<div class="row" style="margin-top:6px;color:var(--muted)">${rodape}</div>` : ""}`;
  const tipo = (t, sub, linhas) => `<div class="tt-t">${esc(t)}</div>${sub ? `<div class="tt-s">${esc(sub)}</div>` : ""}${linhas.map(([a, b]) => `<div class="tt-r"><span>${a}</span><b>${b}</b></div>`).join("")}`;
  const kpi = (t, v, s, hl) => `<div class="kpi${hl ? " hl" : ""}"><small>${t}</small><b class="num">${v}</b><span>${s}</span></div>`;
  const insight = (t, p) => `<div class="insight"><div class="ix">${t}</div><p>${p}</p></div>`;
  const seg = (id, fn) => $(id).querySelectorAll("button").forEach((b) => (b.onclick = () => {
    $(id).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    fn(b.dataset.v);
  }));
  // Itens de lista clicáveis também pelo teclado
  const clicaveis = (raiz, fn) => raiz.querySelectorAll("[data-id]").forEach((li) => {
    li.tabIndex = 0; li.setAttribute("role", "button");
    li.onclick = () => fn(li.dataset.id);
    li.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(li.dataset.id); } };
  });

  /* Quem lidera cada cargo de 2026 num local: usado no painel lateral das duas páginas. */
  const CARGOS26 = [["Dep. estadual", "estadual2026"], ["Dep. federal", "federal2026"], ["Governador", "governador2026"], ["Presidente (2º turno)", "presidente2026t2"]];
  const lideres26 = (D, id) => CARGOS26.map(([t, k]) => {
    const x = noLocal(D.eleicoes[k], id), c = x.lista[0];
    return `<div class="tt-r"><span>${t}</span><b>${esc(acentua(c.nome))} · ${P((c.votos / x.validos) * 100)}</b></div>`;
  }).join("");

  return { N, P, S, SP, esc, key, $, acentua, escola, sit, eleito, noLocal, escala, mapa, raio, legenda, tipo, kpi, insight, seg, clicaveis, lideres26 };
})();
