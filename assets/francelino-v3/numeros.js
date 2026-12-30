/* PULSO · versão 3 · painel e páginas de leitura. Não depende da placa de vídeo. */
const F = window.FRANCELINO, { N, P, S } = F.f, esc = window.PULSO.esc, C = F.conta, V = F.votos;
const $ = (id) => document.getElementById(id), larga = matchMedia("(min-width: 1101px)");

$("topo-p").textContent = `Quatro candidaturas a vereador em ${F.cidade}, da votação da cidade inteira até cada escola.`;
$("anos").innerHTML = F.eleicoes.map((e) => `<li><span class="ano">${e.ano}</span><span class="fita" style="width:${(e.votos / Math.max(...F.eleicoes.map((x) => x.votos))) * 100}%"></span><span class="v num">${N(e.votos)}</span><span class="p">${e.posicao}º mais votado</span></li>`).join("");

const cartao = (t, g, p, c = "") => `<div><h3>${t}</h3><span class="g num ${c}">${g}</span><p>${p}</p></div>`;
$("contas").innerHTML =
  cartao("O que faltou para a cadeira", N(C.falta), `${N(C.dono.votos)} de ${esc(C.dono.nome)} − ${N(V[2024])} + 1. Com os <strong>${N(V[2020])}</strong> votos de 2020, teriam faltado <strong>${N(C.falta20)}</strong>.`, "ouro") +
  cartao(`Ou uma segunda cadeira do ${F.partido}`, N(C.faltaPartido), `Foi o que faltou à lista: o partido somou <strong>${N(C.votosPL)}</strong> votos e, pela conta das sobras, a segunda cadeira pedia perto de <strong>${N(C.votosPara2)}</strong>.`) +
  cartao("E o piso de cada candidato", N(C.minimo), `Para essa segunda vaga, o candidato precisa de 20% do quociente eleitoral. Francelino fez ${N(V[2024])}: faltaram <strong>${N(C.faltaMinimo)}</strong>.`);
$("nota-conta").textContent = F.notas.conta;

/* Escolas: um risco por voto */
$("escolas-p").innerHTML = `Um risco é um voto. <span style="white-space:nowrap"><i class="lig" style="--c:var(--azul)"></i>aceso, 2024</span>; <span style="white-space:nowrap"><i class="lig" style="--c:#38628f"></i>apagado, o que faltou para repetir 2020</span>. Toque numa escola para abrir os detalhes.`;
const v20 = (r) => r.h["2020"]?.v ?? null;
$("escolas").innerHTML = F.escolas.map((r) => `<li><button type="button" data-id="${r.id}" aria-expanded="false" aria-controls="ficha"><span class="nome">${esc(r.nome)}</span><span class="fios-v" style="--a:${r.votos};--t:${Math.max(r.votos, v20(r) ?? 0)}" aria-hidden="true"></span><span class="de num">${v20(r) === null ? "urna nova" : `<span class="so-leitor">de </span>${N(v20(r))} para`} <b>${N(r.votos)}</b></span></button></li>`).join("");
const ficha = $("ficha"), botoes = [...$("escolas").querySelectorAll("button")]; let aberta = null;
function abre(id, foco) {
  const r = F.porId[id], b = botoes.find((x) => x.dataset.id === id); aberta = id;
  botoes.forEach((x) => x.setAttribute("aria-expanded", x === b));
  const li = (a, d) => `<div><dt>${a}</dt><dd class="num">${d}</dd></div>`;
  ficha.innerHTML = `<h3>${esc(r.nome)}</h3><p class="on">${esc(r.bairro)} · ${N(r.aptos26)} eleitores em 2026</p>
    <dl class="tres">${F.anos.filter((a) => a !== "2012").map((a) => `<div><dt>${a}</dt>${r.h[a] ? `<dd class="num">${N(r.h[a].v)}</dd>` : `<dd class="vazio">sem urna</dd>`}</div>`).join("")}</dl>
    <dl class="lin">${li("Dos válidos em 2024", P(r.pct))}${li("Posição na escola", `${r.pos}º`)}${li("Mais votado para vereador", `${esc(r.lider.nome)} (${esc(r.lider.partido)}), ${N(r.lider.votos)}`)}${li(`${esc(F.campo.pref.nome)}, prefeito 2024`, `${N(r.pref.votos)} votos, ${P(r.pref.pct)}`)}${li(`${esc(F.campo.gov.nome)}, governador 2026`, `${N(r.gov.votos)} votos, ${P(r.gov.pct)}`)}</dl>`;
  if (larga.matches) $("aside").append(ficha); else if (foco) { b.parentElement.append(ficha); ficha.scrollIntoView({ block: "nearest", behavior: "instant" }); }
}
botoes.forEach((b) => b.addEventListener("click", () => { if (!larga.matches && aberta === b.dataset.id && ficha.isConnected && b.parentElement.contains(ficha)) { ficha.remove(); b.setAttribute("aria-expanded", "false"); aberta = null; return; } abre(b.dataset.id, true); }));
larga.addEventListener("change", () => { if (larga.matches) abre(aberta || F.forte.id); else { ficha.remove(); botoes.forEach((x) => x.setAttribute("aria-expanded", "false")); aberta = null; } });
if (larga.matches) abre(F.forte.id); else ficha.remove();

/* Lista do partido */
const topo = F.lista.slice(0, 10);
$("pl-h").textContent = `A lista do ${F.partido} em 2024`;
$("pl-p").textContent = `${N(C.votosPL)} votos no partido, contando a legenda, e uma cadeira. Francelino foi o ${F.lista.findIndex((c) => c.eu) + 1}º da lista. Aqui, os dez mais votados.`;
$("lista").innerHTML = topo.map((c) => `<li class="${c.eu ? "eu" : ""}"><span>${esc(c.nome)}<small>${c.eleito ? "eleito" : `${c.suplencia}º suplente`}</small></span><b class="num">${N(c.votos)}</b><span class="f" style="width:${(c.votos / topo[0].votos) * 100}%"></span></li>`).join("");

/* 2020 → 2024 */
const g = F.variacao, mn = Math.min(...g.map((x) => x.d)), mx = Math.max(0, ...g.map((x) => x.d)), zero = (-mn / (mx - mn)) * 100, caiu = g.filter((x) => x.d < 0), subiu = g.filter((x) => x.d > 0);
$("varia-p").textContent = `A votação passou de ${N(V[2020])} para ${N(V[2024])}. Somando as escolas que dividiram urnas, ${caiu.length} pontos de votação ficaram abaixo de 2020 e ${subiu.length === 1 ? `um cresceu: ${subiu[0].nome}` : `${subiu.length} cresceram`}. As quatro maiores quedas somam ${N(-g.slice(0, 4).reduce((s, x) => s + x.d, 0))} votos.`;
$("varia").innerHTML = g.map((x) => `<li class="${x.d > 0 ? "sobe" : ""}"><span class="nm">${esc(x.nome)}</span><span class="eixo" style="--zero:${zero}%;--x:${x.d < 0 ? zero + (x.d / (mx - mn)) * 100 : zero}%;--w:${(Math.abs(x.d) / (mx - mn)) * 100}%" aria-hidden="true"><i></i></span><span class="d num"><b>${S(x.d)}</b><small>${N(x.v20)} para ${N(x.v24)}</small></span></li>`).join("");
$("nota-urnas").textContent = F.notas.urnas;

$("traj").innerHTML = F.trajetoria.map((t) => `<li><p><strong>${esc(t.forte)}</strong>${esc(t.resto)}</p><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.fonte)}<span class="so-leitor"> (abre em outra aba)</span></a></li>`).join("");
$("fontes").textContent = F.notas.fontes; $("data").textContent = `Atualizado em ${F.atualizado}.`;
addEventListener("scroll", () => document.documentElement.classList.toggle("fora", $("painel").getBoundingClientRect().top < 60), { passive: true });
