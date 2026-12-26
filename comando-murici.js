/* PULSO · Sala de Comando de Murici.
   Pessoas, fotos e histórico: banco na Cloudflare, pela API em nuvem/, que controla o acesso.
   Votos, eleitores e faltas: sempre do arquivo do TSE (murici-data.js). */
(() => {
  "use strict";
  const { N, P, esc, key, acentua, escola, eleito, noLocal, escala, raio, tipo } = PULSO;

  // ---------- Desta cidade ----------
  const SALA = "murici";
  const TSE = MURICI_DATA;
  const TITULAR = "15555"; // Fábio Gaia

  const VER = TSE.eleicoes.vereador2024, PREF = TSE.eleicoes.prefeito2024;
  const CAND = Object.fromEntries([...VER.cands].sort((a, b) => b.votos - a.votos).map((c, i) => [c.nr, { ...c, nome: acentua(c.nome), pos: i + 1 }]));
  const ESCOLAS = TSE.locais.map((l) => {
    const votaram = noLocal(PREF, l.id).total;
    return { ...l, nome: escola(l.nome), votaram, faltaram: l.aptos24 - votaram };
  });
  const porId = (id) => ESCOLAS.find((e) => e.id === id);

  const ETAPAS = {
    alvo: { t: "Alvo livre", c: "#D8B46A" },
    em_conversa: { t: "Em conversa", c: "#6FA8DC" },
    compromisso: { t: "Confirmar vínculo", c: "#E58462" },
    fechado: { t: "Fechado", c: "#52B68D" },
    validar: { t: "A validar", c: "#8A97A8" },
    adversario: { t: "Oposição", c: "#C46565" },
    inativo: { t: "Inativo", c: "#5E6875" },
  };
  const GRUPOS = {
    lideranca: "Liderança", influente: "Influente", comercio: "Comércio", secretario: "Secretaria", gestao: "Gestão",
    vereador: "Vereador(a)", suplente: "Suplente 2024", ex_candidato: "Ex-candidato(a) 2024",
  };
  const PAPEIS = { coordenacao: "Coordenação", equipe: "Equipe", leitura: "Só leitura" };
  const VISTAS = { comando: "Visão de comando", album: "Lideranças", articulacao: "Funil de articulação", territorio: "Mapa das escolas", camara: "Câmara e deputados" };

  // ---------- Estado ----------
  let eu = null, membros = [], rede = [], versao = 0, cheiaEm = 0;
  let vista = "comando", lente = "todos", aberta = null, historico = [];
  let mapa = null, camada = "rede", votoDe = `v:${TITULAR}`, escolaSel = null;
  let fotoDe = null;

  // ---------- Ajudas ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ico = (n) => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const votos = (p) => (p.tse_nr && CAND[p.tse_nr] ? CAND[p.tse_nr].votos : null);
  const soma = (l) => l.reduce((a, p) => a + (votos(p) || 0), 0);
  const plural = (n, um, varios) => `${N(n)} ${n === 1 ? um : varios}`;
  const edita = () => eu && eu.papel !== "leitura";
  const ativos = () => rede.filter((p) => p.etapa !== "inativo" && p.etapa !== "adversario");
  const naEscola = (id) => ativos().filter((p) => p.escola_id === id);
  const porVotos = (a, b) => (votos(b) ?? -1) - (votos(a) ?? -1) || a.nome.localeCompare(b.nome, "pt-BR");
  const pct = (a, b) => (b ? (a / b) * 100 : 0);

  const iniciais = (nome) => {
    const w = nome.replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter((x) => x && !/^(de|da|do|dos|das|e)$/i.test(x));
    return (w.length > 1 ? w[0][0] + w[w.length - 1][0] : (w[0] || "?").slice(0, 2)).toUpperCase();
  };
  const FUNDOS = ["#132A43,#091523", "#16372E,#0B1B18", "#352916,#18130B", "#1A2F4A,#0D1827", "#3A221B,#1A100D", "#1F3229,#0E1915"];
  const fundo = (s) => `linear-gradient(145deg,${FUNDOS[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % FUNDOS.length]})`;
  const url = (p) => (p.foto_url ? PULSO_API + p.foto_url : "");
  const rosto = (p, cls = "mono") => (url(p) ? `<img src="${esc(url(p))}" alt="">` : cls ? `<span class="${cls}">${esc(iniciais(p.nome))}</span>` : esc(iniciais(p.nome)));
  const avatar = (p, extra = "") => `<span class="avatar" style="background:${fundo(p.nome)};${extra}">${rosto(p, "")}</span>`;
  const quando = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  function aviso(t) {
    $("#toast-text").textContent = t;
    $("#toast").classList.add("on");
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => $("#toast").classList.remove("on"), 3500);
  }
  // Devolve true quando houve erro. Sessão vencida volta para o login.
  function deuErro(r, oque) {
    if (!r.error) return false;
    if (r.status === 401) { esquece(); location.reload(); return true; }
    console.error(oque, r.status, r.error);
    aviso(r.status === 403 ? "Seu acesso não permite fazer isso." : r.status === 400 ? "Confira o que foi preenchido: tem algo vazio ou fora do tamanho." : r.status === 413 ? "Esta foto é grande demais." : r.status === 404 ? "Esta ficha não existe mais ou não pode ser mudada." : `Não consegui ${oque}. Confira a internet e tente de novo.`);
    return true;
  }

  // ---------- Banco ----------
  const CHAVE = "pulso-sessao";
  const guarda = (t) => localStorage.setItem(CHAVE, t), esquece = () => localStorage.removeItem(CHAVE);
  // Sempre devolve { data, error, status }: quem chama decide o que dizer. Sem internet, status é 0.
  async function chama(metodo, rota, corpo) {
    const token = localStorage.getItem(CHAVE), foto = corpo instanceof Blob;
    try {
      const r = await fetch(PULSO_API + rota, {
        method: metodo, body: foto ? corpo : corpo && JSON.stringify(corpo),
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo ? { "Content-Type": foto ? "image/jpeg" : "application/json" } : {}) },
      });
      const d = await r.json();
      return r.ok ? { data: d, status: r.status } : { error: d.erro, status: r.status };
    } catch { return { error: "sem_conexao", status: 0 }; }
  }
  const naSala = (metodo, rota = "", corpo) => chama(metodo, `/salas/${SALA}${rota}`, corpo);
  // A senha não sai do aparelho: vai só o resultado desta conta, lenta de propósito para quem tentar adivinhar. Igual em nuvem/comum.mjs.
  async function derivaProva(email, senha) {
    const b = (x) => new TextEncoder().encode(x);
    const k = await crypto.subtle.importKey("raw", b(senha.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
    const r = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: b(`pulso-sala|${email.trim().toLowerCase()}`) }, k, 256);
    return btoa(String.fromCharCode(...new Uint8Array(r))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  }
  let atualizando = false;
  async function atualiza() {
    if (atualizando || !eu || document.hidden) return;
    atualizando = true;
    try {
      const cheia = Date.now() - cheiaEm > 50 * 60000; // de tempos em tempos busca tudo, para renovar os links das fotos
      const r = await naSala("GET", `/pessoas${cheia ? "" : `?v=${versao}`}`);
      if (r.error) { if (r.status === 401 || r.status === 403) { esquece(); location.reload(); } return; } // sem internet: tenta na próxima volta
      if (r.data.igual) return;
      versao = r.data.versao;
      if (cheia) cheiaEm = Date.now();
      const mudou = JSON.stringify([r.data.pessoas, r.data.membros]) !== JSON.stringify([rede, membros]);
      if (!mudou) { if (aberta && aberta !== "nova") carregaHistorico(aberta); return; } // só anotação nova
      membros = r.data.membros;
      rede = r.data.pessoas;
      desenha();
      if (aberta && aberta !== "nova") abre(aberta, true);
    } finally { atualizando = false; }
  }
  function troca(p) {
    const i = rede.findIndex((x) => x.id === p.id);
    if (i < 0) rede = [...rede, p].sort((a, b) => (a.id < b.id ? -1 : 1)); else rede = rede.map((x) => (x.id === p.id ? p : x));
  }
  async function salva(id, mudanca, msg) {
    const r = await naSala("PATCH", `/pessoas/${id}`, mudanca);
    if (deuErro(r, "salvar")) return false;
    troca(r.data);
    desenha();
    if (aberta === id) await abre(id, true);
    aviso(msg);
    return true;
  }

  // ---------- Navegação ----------
  function vai(v, op = {}) {
    vista = VISTAS[v] ? v : "comando";
    $$(".view").forEach((s) => (s.hidden = s.id !== `view-${vista}`));
    $$(".nav-btn").forEach((b) => b.setAttribute("aria-current", b.dataset.view === vista ? "page" : "false"));
    $("#top-title").innerHTML = `${VISTAS[vista]}<small>Murici · 9ª ZE</small>`;
    history.replaceState(null, "", `#${vista}`);
    menu(false);
    if (vista === "album") { lente = op.lente || "todos"; $("#q").value = ""; $("#f-escola").value = op.escola || ""; }
    if (vista === "territorio") { if (op.camada) camada = op.camada; if (op.escola !== undefined) escolaSel = op.escola; }
    desenha();
    scrollTo(0, 0);
  }
  function menu(on) {
    $("#rail").classList.toggle("on", on);
    $("#scrim").classList.toggle("on", on || !!aberta);
  }
  function desenha() {
    $("#tag-album").textContent = rede.length;
    ({ comando, album, articulacao, territorio, camara })[vista]();
  }

  // ---------- Visão de comando ----------
  function comando() {
    const g = CAND[TITULAR];
    const noLoc = ESCOLAS.map((e) => ({ e, ...noLocal(VER, e.id).de(TITULAR) })).sort((a, b) => b.pct - a.pct);
    const forte = noLoc[0], fraca = noLoc[noLoc.length - 1];
    $("#hero-votos").textContent = N(g.votos);
    $("#hero-pos").textContent = `${g.pos}º mais votado de ${VER.cands.length}`;
    $("#hero-texto").textContent = `A escola mais forte em 2024 foi ${forte.e.nome} (${N(forte.votos)} votos, ${P(forte.pct)} dos válidos). A mais fraca foi ${fraca.e.nome} (${N(fraca.votos)} votos, ${P(fraca.pct)}).`;

    const de = (...k) => rede.filter((p) => k.includes(p.etapa));
    const fech = de("fechado"), conv = de("alvo", "em_conversa", "compromisso"), val = de("validar");
    const cadastradas = rede.filter((p) => !p.tse_nr);
    const semFone = ativos().filter((p) => !p.fone);
    const kpi = (cap, n, sub, cor) => `<div class="kpi"><span class="cap">${cap}</span><b${cor ? ` style="color:${cor}"` : ""}>${N(n)}</b><p>${sub}</p></div>`;
    $("#kpis").innerHTML = `
      <div class="kpi lead"><span class="cap">Pessoas na rede</span><b>${N(rede.length)}</b>
        <p>${plural(cadastradas.length, "cadastrada pela equipe", "cadastradas pela equipe")} · ${N(rede.length - cadastradas.length)} candidatos de 2024</p>
        <div class="stackbar">${Object.entries(ETAPAS).map(([k, x]) => { const n = de(k).length; return n ? `<i style="width:${pct(n, rede.length)}%;background:${x.c}" title="${x.t}: ${n}"></i>` : ""; }).join("")}</div></div>
      ${kpi("Fechadas", fech.length, `${N(soma(fech))} votos de referência`, ETAPAS.fechado.c)}
      ${kpi("Em andamento", conv.length, "alvo, conversa ou vínculo a confirmar", ETAPAS.alvo.c)}
      ${kpi("A validar", val.length, "ninguém disse ainda de que lado estão")}`;

    const vazias = ESCOLAS.filter((e) => !naEscola(e.id).length);
    const verVal = vereadores().filter((p) => p.etapa === "validar");
    const tarefas = [
      verVal.length && ["Marcar a situação dos vereadores", `Falta dizer de que lado ${verVal.length === 1 ? "está 1 dos 11 eleitos" : `estão ${verVal.length} dos 11 eleitos`}.`, "Abrir Câmara", () => vai("camara")],
      vazias.length && [vazias.length === ESCOLAS.length ? "Cadastrar lideranças nas escolas" : `Cadastrar lideranças em ${plural(vazias.length, "escola", "escolas")}`, vazias.length === ESCOLAS.length ? "Nenhuma escola tem liderança ligada a ela ainda." : `Sem ninguém: ${vazias.map((e) => e.nome).join(", ")}.`, "Ver no mapa", () => vai("territorio", { camada: "rede", escola: null })],
      [`Reforçar ${fraca.e.nome}`, `Foi onde Fábio Gaia teve a menor fatia em 2024: ${P(fraca.pct)} dos votos válidos.`, "Ver votos", () => { votoDe = `v:${TITULAR}`; vai("territorio", { camada: "voto", escola: fraca.e.id }); }],
      semFone.length && ["Completar os telefones", `${plural(semFone.length, "pessoa ativa está", "pessoas ativas estão")} sem telefone.`, "Ver lista", () => vai("album", { lente: "sem_fone" })],
    ].filter(Boolean);
    $("#prio-list").innerHTML = tarefas.map(([t, d, b], i) => `<button class="prio"><span class="prio-n">${i + 1}</span><div><strong>${esc(t)}</strong><span>${esc(d)}</span></div><em>${b} ${ico("arrow")}</em></button>`).join("");
    $$(".prio").forEach((b, i) => (b.onclick = tarefas[i][3]));

    const cob = ESCOLAS.map((e) => ({ e, n: naEscola(e.id).length })).sort((a, b) => b.n - a.n || b.e.aptos24 - a.e.aptos24);
    const max = Math.max(1, ...cob.map((x) => x.n));
    $("#cov-list").innerHTML = cob.map(({ e, n }) => `<button class="cov-row" data-escola="${e.id}"><span>${esc(e.nome)}</span><span class="bar"><i style="width:${pct(n, max)}%;background:${ETAPAS.fechado.c}"></i></span><b>${n}<small>${n === 1 ? "liderança" : "lideranças"}</small></b></button>`).join("");
    $$("#cov-list [data-escola]").forEach((b) => (b.onclick = () => vai("territorio", { camada: "rede", escola: b.dataset.escola })));
    const semEscola = ativos().filter((p) => !p.escola_id).length;
    $("#cov-note").textContent = semEscola ? `${plural(semEscola, "pessoa ainda não tem", "pessoas ainda não têm")} escola marcada na ficha.` : "";

    $("#equipe-n").textContent = plural(membros.length, "pessoa", "pessoas");
    $("#equipe").innerHTML = membros.map((m) => `<div><b>${esc(m.nome)}${m.user_id === eu.user_id ? " (você)" : ""}</b><span>${PAPEIS[m.papel]}</span></div>`).join("");
  }

  // ---------- Lideranças ----------
  const LENTES = [
    ["todos", "Toda a rede", () => true],
    ["nossas", "Cadastradas por nós", (p) => !p.tse_nr],
    ["vereadores", "Vereadores", (p) => p.grupos.includes("vereador")],
    ["fechado", "Fechadas", (p) => p.etapa === "fechado"],
    ["andamento", "Em andamento", (p) => ["alvo", "em_conversa", "compromisso"].includes(p.etapa)],
    ["validar", "A validar", (p) => p.etapa === "validar"],
    ["adversario", "Oposição", (p) => p.etapa === "adversario"],
    ["sem_fone", "Sem telefone", (p) => !p.fone && p.etapa !== "inativo" && p.etapa !== "adversario"],
    ["inativo", "Inativas", (p) => p.etapa === "inativo"],
  ];
  const partido = (p) => (p.tse_nr && CAND[p.tse_nr]?.partido) || "";
  function album() {
    $("#lenses").innerHTML = LENTES.map(([id, t, f]) => `<button class="lens" data-l="${id}" aria-pressed="${lente === id}"><span>${t}</span><b>${rede.filter(f).length}</b></button>`).join("");
    $$(".lens").forEach((b) => (b.onclick = () => { lente = b.dataset.l; album(); }));

    const q = key($("#q").value), esco = $("#f-escola").value, ordem = $("#f-sort").value;
    let l = rede.filter(LENTES.find((x) => x[0] === lente)[2]);
    if (esco) l = l.filter((p) => (esco === "-" ? !p.escola_id : p.escola_id === esco));
    if (q) l = l.filter((p) => key([p.nome, p.localidade, partido(p), p.dep_est, p.dep_fed, p.obs, porId(p.escola_id)?.nome, ...p.grupos.map((g) => GRUPOS[g])].join(" ")).includes(q));
    l.sort(ordem === "nome" ? (a, b) => a.nome.localeCompare(b.nome, "pt-BR") : ordem === "recente" ? (a, b) => b.atualizado_em.localeCompare(a.atualizado_em) : porVotos);
    $("#count-line").textContent = `${l.length} de ${plural(rede.length, "pessoa", "pessoas")}`;

    const el = $("#album");
    if (!l.length) {
      const nenhuma = lente === "nossas" && !q && !esco;
      el.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>${nenhuma ? "Nenhuma liderança cadastrada ainda" : "Ninguém neste filtro"}</b>${nenhuma ? "Comece por quem você já tem certeza que está com o mandato." : "Limpe a busca ou troque o recorte acima."}
        <div style="margin-top:14px"><button class="btn btn-sm">${nenhuma && edita() ? "Cadastrar a primeira" : "Limpar filtros"}</button></div></div>`;
      $("button", el).onclick = () => (nenhuma && edita() ? abre("nova") : vai("album"));
      return;
    }
    el.innerHTML = l.map((p) => {
      const v = votos(p), e = ETAPAS[p.etapa];
      const meta = [p.localidade || porId(p.escola_id)?.nome || "Sem bairro", partido(p)].filter(Boolean);
      return `<button class="card" data-id="${p.id}">
        <div class="card-photo" style="background:${fundo(p.nome)}"><span class="seal card-seal" style="color:${e.c}">${e.t}</span>${v != null ? `<span class="card-votes">${N(v)} <small>votos</small></span>` : ""}${rosto(p)}</div>
        <div class="card-body"><strong>${esc(p.nome)}</strong><div class="card-meta">${meta.map((m) => `<span>${esc(m)}</span>`).join("<i></i>")}</div>
        <div class="card-foot"><span class="chip-g">${esc(GRUPOS[p.grupos[0]])}</span><span class="phone-state ${p.fone ? "ok" : ""}">${p.fone ? "Com telefone" : "Sem telefone"}</span></div></div></button>`;
    }).join("");
    $$(".card", el).forEach((c) => (c.onclick = () => abre(c.dataset.id)));
  }

  // ---------- Ficha ----------
  const opcoes = (o, sel) => Object.entries(o).map(([k, t]) => `<option value="${esc(k)}"${k === sel ? " selected" : ""}>${esc(t)}</option>`).join("");
  const datalist = (id, l) => `<datalist id="${id}">${[...new Set(l.filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`;
  const candidatos = (k) => TSE.eleicoes[k].cands.map((c) => acentua(c.nome));
  const CAMPOS = ["nome", "grupo", "localidade", "escola_id", "fone", "dep_est", "dep_fed", "obs"];
  function campos(p) {
    const c = (n, t, html, dica = "") => `<div class="field"><label class="cap" for="f-${n}">${t}</label>${html}${dica && `<span class="note">${dica}</span>`}</div>`;
    const inp = (n, max, extra = "") => `<input class="input" id="f-${n}" name="${n}" maxlength="${max}" value="${esc(p[n])}" autocomplete="off" ${extra}>`;
    return `
      ${c("nome", "Nome", inp("nome", 120, "required minlength=2"))}
      <div class="par">
        ${c("grupo", "Tipo", `<select class="select" id="f-grupo" name="grupo">${opcoes(GRUPOS, p.grupos[0])}</select>`)}
        ${c("fone", "Telefone / WhatsApp", inp("fone", 30, 'type="tel" placeholder="(82) 99999-0000"'))}
      </div>
      <div class="par">
        ${c("localidade", "Bairro, povoado ou sítio", inp("localidade", 80, 'list="dl-loc"'))}
        ${c("escola_id", "Escola onde tem influência", `<select class="select" id="f-escola_id" name="escola_id">${opcoes({ "": "Não sei ainda", ...Object.fromEntries(ESCOLAS.map((e) => [e.id, e.nome])) }, p.escola_id || "")}</select>`)}
      </div>
      <div class="par">
        ${c("dep_est", "Deputado(a) estadual", inp("dep_est", 80, 'list="dl-est"'))}
        ${c("dep_fed", "Deputado(a) federal", inp("dep_fed", 80, 'list="dl-fed"'))}
      </div>
      ${c("obs", "Observações e pedidos", `<textarea class="input" id="f-obs" name="obs" maxlength="4000">${esc(p.obs)}</textarea>`)}
      ${datalist("dl-loc", [...rede.map((x) => x.localidade), ...ESCOLAS.map((e) => e.bairro)])}${datalist("dl-est", candidatos("estadual2026"))}${datalist("dl-fed", candidatos("federal2026"))}`;
  }
  const lido = (form) => {
    const f = Object.fromEntries(CAMPOS.map((k) => [k, form.elements[k].value.trim()]));
    const { grupo, ...r } = f;
    return { ...r, grupos: [grupo], escola_id: f.escola_id || null };
  };
  const original = (p) => Object.fromEntries(CAMPOS.map((k) => [k, k === "grupo" ? p.grupos[0] : p[k] || ""]));
  const cru = (form) => Object.fromEntries(CAMPOS.map((k) => [k, form.elements[k].value]));
  let base = null; // valores com que a ficha aberta foi desenhada
  const mexida = () => { const f = $("#ficha"); return !!(f && base && CAMPOS.some((k) => f.elements[k].value !== base[k])); };

  async function abre(id, redesenho = false) {
    const p = id === "nova" ? null : rede.find((x) => x.id === id);
    if (id !== "nova" && !p) { aviso("Esta pessoa foi excluída por alguém da equipe."); aberta = null; return fecha(true); }
    const rascunho = redesenho && mexida() ? cru($("#ficha")) : null;
    const antes = base;
    const nota = redesenho ? $("#nota")?.value : "";
    const foco = redesenho ? document.activeElement?.id : null, rol = redesenho ? $("#drawer").scrollTop : 0;
    if (!redesenho) historico = [];
    aberta = id;
    id === "nova" ? fichaNova() : ficha(p);
    const f = $("#ficha");
    base = p ? original(p) : cru(f);
    // Devolve só o que a pessoa digitou e não salvou; o resto vem atualizado do banco.
    if (rascunho) for (const k of CAMPOS) if (rascunho[k] !== antes[k]) f.elements[k].value = rascunho[k];
    if (nota && $("#nota")) $("#nota").value = nota;
    const d = $("#drawer");
    d.inert = false;
    d.classList.add("on");
    $("#scrim").classList.add("on");
    d.scrollTop = rol;
    if (foco) document.getElementById(foco)?.focus({ preventScroll: true }); else if (!redesenho) d.focus({ preventScroll: true });
    if (p) await carregaHistorico(id);
  }
  async function carregaHistorico(id) {
    const r = await naSala("GET", `/pessoas/${id}/historico`), p = rede.find((x) => x.id === id);
    if (!r.error && p && aberta === id) { historico = r.data; linhaDoTempo(p); }
  }
  function fecha(forca = false) {
    if (!forca && (mexida() || $("#nota")?.value.trim()) && !confirm("Você digitou algo que ainda não salvou. Fechar mesmo assim?")) return;
    aberta = null; base = null;
    const d = $("#drawer");
    d.classList.remove("on");
    d.inert = true;
    d.innerHTML = "";
    menu(false);
  }

  function fichaNova() {
    const p = { nome: "", grupos: ["lideranca"], localidade: "", escola_id: vista === "territorio" ? escolaSel : null, fone: "", dep_est: "", dep_fed: "", obs: "" };
    const d = $("#drawer");
    d.innerHTML = `<div class="dz-nova"><h3>Nova liderança</h3><button class="dz-close" type="button" aria-label="Fechar">${ico("close")}</button></div>
      <div class="dz-body"><form class="ficha" id="ficha">${campos(p)}
        <div class="field"><label class="cap" for="f-etapa">Situação</label><select class="select" id="f-etapa" name="etapa">${opcoes(Object.fromEntries(Object.entries(ETAPAS).map(([k, x]) => [k, x.t])), "validar")}</select></div>
        <label class="aceite"><input type="checkbox" name="autorizou" required><span>A pessoa sabe e concordou em entrar nesta lista. Posição política é dado protegido por lei (LGPD).</span></label>
        <div class="form-err" role="alert"></div>
        <button class="btn btn-gold" type="submit" style="height:46px">Cadastrar</button></form></div>`;
    $(".dz-close", d).onclick = () => fecha();
    let avisou = "";
    $("#ficha").onsubmit = async (ev) => {
      ev.preventDefault();
      const f = ev.target, dados = lido(f), igual = rede.find((x) => key(x.nome) === key(dados.nome));
      if (igual && avisou !== key(dados.nome)) {
        avisou = key(dados.nome);
        $(".form-err", f).textContent = `${igual.nome} já está na rede. Se for outra pessoa com o mesmo nome, toque em Cadastrar de novo.`;
        return;
      }
      const b = $("[type=submit]", f);
      b.disabled = true;
      const r = await naSala("POST", "/pessoas", { ...dados, etapa: f.elements.etapa.value, autorizou: true });
      b.disabled = false;
      if (deuErro(r, "cadastrar")) return;
      troca(r.data);
      base = null;
      desenha();
      abre(r.data.id);
      aviso(`${r.data.nome} entrou na rede.`);
    };
  }

  function ficha(p) {
    const e = ETAPAS[p.etapa], v = votos(p), c = CAND[p.tse_nr], pode = edita(), d = $("#drawer");
    const zap = p.fone.replace(/\D/g, ""), numero = zap.length >= 10 && zap.length <= 11 ? `55${zap}` : zap.length >= 12 ? zap : "";
    const bt = (k, cls) => `<button type="button" class="${cls}" data-etapa="${k}" aria-pressed="${p.etapa === k}"${cls && p.etapa === k ? ' style="box-shadow:inset 0 0 0 1px var(--ouro);color:var(--ouro)"' : ""}>${ETAPAS[k].t}</button>`;
    d.innerHTML = `
      <div class="dz-photo" style="background:${fundo(p.nome)}">
        ${pode ? `<button class="btn btn-sm dz-upload" id="bt-foto" type="button">${ico("cam")}${p.foto ? "Trocar foto" : "Pôr foto"}</button>` : ""}
        <button class="dz-close" type="button" aria-label="Fechar ficha">${ico("close")}</button>
        ${rosto(p)}
        <div class="dz-title"><span class="seal" style="color:${e.c};margin-bottom:8px">${e.t}</span><h3>${esc(p.nome)}</h3><p>${p.grupos.map((g) => esc(GRUPOS[g])).join(" · ")}</p></div>
      </div>
      <div class="dz-body">
        ${numero ? `<a class="btn btn-gold" href="https://wa.me/${numero}" target="_blank" rel="noopener noreferrer" style="height:44px">${ico("phone")}Chamar no WhatsApp</a>` : ""}
        ${pode ? `<div><span class="cap" style="display:block;margin-bottom:8px">Situação</span>
          <div class="seg" role="group" aria-label="Situação">${["alvo", "em_conversa", "compromisso", "fechado"].map((k) => bt(k, "")).join("")}</div>
          <div class="seg-more">${["validar", "adversario", "inativo"].map((k) => bt(k, "btn btn-sm")).join("")}</div></div>` : ""}
        ${c ? `<div class="facts"><div><span>Votos em 2024 (TSE)</span><b>${N(v)}</b></div><div><span>Colocação</span><b>${c.pos}º de ${VER.cands.length}</b></div><div><span>Partido em 2024</span><b>${esc(c.partido)}</b></div><div><span>Melhor escola</span><b>${esc(melhorEscola(p.tse_nr))}</b></div></div>` : ""}
        <form class="ficha" id="ficha"><fieldset ${pode ? "" : "disabled"} style="border:0;display:contents">${campos(p)}</fieldset>
          ${pode ? '<button class="btn" type="submit" style="height:44px">Salvar ficha</button>' : '<p class="note">Seu acesso é só de leitura.</p>'}</form>
        ${pode ? `<form class="field" id="form-nota"><label class="cap" for="nota">Anotar conversa</label><div class="field-row"><input class="input" id="nota" maxlength="1000" placeholder="Ex.: ligou hoje, pediu visita" autocomplete="off" required><button class="btn" type="submit">Anotar</button></div></form>` : ""}
        <div><span class="cap" style="display:block;margin-bottom:10px">Histórico</span><div class="timeline" id="linha"></div></div>
        ${eu.papel === "coordenacao" && !p.tse_nr ? '<button class="btn btn-ghost btn-sm btn-perigo" id="bt-excluir" type="button" style="justify-self:start">Excluir da rede</button>' : ""}
      </div>`;
    linhaDoTempo(p);
    $(".dz-close", d).onclick = () => fecha();
    if (!pode) return;
    $("#bt-foto").onclick = () => { fotoDe = p.id; $("#photo-input").click(); };
    $$("[data-etapa]", d).forEach((b) => (b.onclick = () => b.dataset.etapa !== p.etapa && salva(p.id, { etapa: b.dataset.etapa }, `${p.nome}: ${ETAPAS[b.dataset.etapa].t}.`)));
    $("#ficha").onsubmit = async (ev) => {
      ev.preventDefault();
      if (!mexida()) return aviso("Nada mudou nesta ficha.");
      const novo = lido(ev.target), muda = {};
      // Manda só o campo que mudou, para não desfazer o que outra pessoa salvou no mesmo minuto.
      for (const k of CAMPOS) if (ev.target.elements[k].value !== base[k]) { const c = k === "grupo" ? "grupos" : k; muda[c] = novo[c]; }
      const antes = base;
      base = cru(ev.target);
      if (!(await salva(p.id, muda, "Ficha salva."))) base = antes;
    };
    $("#form-nota").onsubmit = async (ev) => {
      ev.preventDefault();
      const r = await naSala("POST", `/pessoas/${p.id}/historico`, { texto: $("#nota").value.trim() });
      if (deuErro(r, "anotar")) return;
      $("#nota").value = "";
      aviso("Conversa anotada.");
      abre(p.id, true);
    };
    if ($("#bt-excluir")) $("#bt-excluir").onclick = async () => {
      if (!confirm(`Excluir ${p.nome} da rede? Isso apaga a ficha, a foto e o histórico, e não tem como desfazer.`)) return;
      const r = await naSala("DELETE", `/pessoas/${p.id}`);
      if (deuErro(r, "excluir")) return;
      rede = rede.filter((x) => x.id !== p.id);
      fecha(true);
      desenha();
      aviso(`${p.nome} saiu da rede.`);
    };
  }
  const melhorEscola = (nr) => ESCOLAS.map((e) => [e.nome, noLocal(VER, e.id).de(nr).votos]).sort((a, b) => b[1] - a[1])[0].map((x, i) => (i ? `(${N(x)})` : x)).join(" ");
  function linhaDoTempo(p) {
    const el = $("#linha");
    if (!el) return;
    const quem = (h) => membros.find((m) => m.user_id === h.autor)?.nome || "Quem já saiu da equipe";
    el.innerHTML = historico.map((h) => `<div class="tl"><i${h.tipo === "nota" ? ' style="background:var(--ouro)"' : ""}></i><div><b>${esc(h.texto)}</b><span>${esc(quem(h))} · ${quando(h.em)}</span></div></div>`).join("") +
      (p.tse_nr ? '<div class="tl"><i></i><div><b>Candidatura de 2024</b><span>Base inicial · TSE</span></div></div>' : "");
  }

  function ligaFoto() {
    $("#photo-input").onchange = async (ev) => {
      const arq = ev.target.files[0], id = fotoDe;
      ev.target.value = "";
      if (!arq || !id) return;
      aviso("Enviando a foto…");
      let img;
      try { img = await createImageBitmap(arq, { imageOrientation: "from-image" }); } catch { return aviso("Não consegui abrir esta imagem. Tente uma foto em JPG ou PNG."); }
      const k = Math.min(1, 640 / Math.max(img.width, img.height)), tela = document.createElement("canvas");
      tela.width = Math.round(img.width * k); tela.height = Math.round(img.height * k);
      const g = tela.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, tela.width, tela.height); // PNG transparente viraria preto
      g.drawImage(img, 0, 0, tela.width, tela.height);
      let blob; // o banco aceita até 300 KB por foto
      for (const q of [0.8, 0.6, 0.4]) { blob = await new Promise((ok) => tela.toBlob(ok, "image/jpeg", q)); if (blob.size <= 300000) break; }
      const r = await naSala("PUT", `/pessoas/${id}/foto`, blob);
      if (deuErro(r, "enviar a foto")) return;
      troca(r.data);
      desenha();
      if (aberta === id) await abre(id, true);
      aviso("Foto salva.");
    };
  }

  // ---------- Funil ----------
  function articulacao() {
    const COLS = [["alvo", "Ainda não foi conversado"], ["em_conversa", "Conversa começou"], ["compromisso", "Falta confirmar"], ["fechado", "Está com o mandato"]];
    const g = Object.fromEntries(COLS.map(([k]) => [k, rede.filter((p) => p.etapa === k).sort(porVotos)]));
    const t = COLS.map(([k]) => soma(g[k])), total = Math.max(1, t.reduce((a, b) => a + b));
    $("#wb-aligned").textContent = `${N(t[3])} votos`;
    $("#wb-detail").textContent = `${N(t[2])} a confirmar · ${N(t[0] + t[1])} em alvo ou conversa`;
    $("#wb-progress").innerHTML = [3, 2, 1, 0].map((i) => `<i style="width:${pct(t[i], total)}%;background:${ETAPAS[COLS[i][0]].c}"></i>`).join("");
    const el = $("#kanban");
    el.innerHTML = COLS.map(([k, desc]) => `<div class="col" data-col="${k}" style="--c:${ETAPAS[k].c}"><div class="col-h"><div><strong>${ETAPAS[k].t}</strong><b>${g[k].length}</b></div><p>${desc}</p></div><div class="col-body">${g[k].map((p) =>
      `<button class="kcard" draggable="${edita()}" data-id="${p.id}">${avatar(p)}<div><strong>${esc(p.nome)}</strong><span>${esc(p.localidade || GRUPOS[p.grupos[0]])}</span></div><b>${votos(p) != null ? N(votos(p)) : ""}</b></button>`).join("") || '<p class="note" style="padding:12px">Ninguém aqui.</p>'}</div></div>`).join("");
    $$(".kcard", el).forEach((c) => {
      c.onclick = () => abre(c.dataset.id);
      c.ondragstart = (ev) => { ev.dataTransfer.setData("text/plain", c.dataset.id); c.classList.add("dragging"); };
      c.ondragend = () => c.classList.remove("dragging");
    });
    $$(".col", el).forEach((c) => {
      c.ondragover = (ev) => { ev.preventDefault(); c.classList.add("drop"); };
      c.ondragleave = () => c.classList.remove("drop");
      c.ondrop = (ev) => {
        ev.preventDefault();
        c.classList.remove("drop");
        const p = rede.find((x) => x.id === ev.dataTransfer.getData("text/plain")), k = c.dataset.col;
        if (p && p.etapa !== k) salva(p.id, { etapa: k }, `${p.nome}: ${ETAPAS[k].t}.`);
      };
    });
    const fora = ["validar", "adversario", "inativo"].map((k) => `${rede.filter((p) => p.etapa === k).length} em "${ETAPAS[k].t}"`);
    $("#kanban-note").textContent = `Fora do funil: ${fora.join(", ")}.`;
  }

  // ---------- Mapa ----------
  const eleicaoDe = (v) => (v[0] === "v" ? VER : PREF);
  function territorio() {
    $$(".map-ctl button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.layer === camada));
    const sel = $("#voto-cand");
    sel.hidden = camada !== "voto";
    sel.value = votoDe;
    const nr = votoDe.slice(2), nome = acentua(eleicaoDe(votoDe).cands.find((c) => c.nr === nr).nome);
    const it = ESCOLAS.map((e) => {
      if (camada === "rede") { const n = naEscola(e.id).length; return { e, v: n, peso: n, txt: plural(n, "liderança", "lideranças") }; }
      if (camada === "abst") { const x = pct(e.faltaram, e.aptos24); return { e, v: x, peso: e.faltaram, txt: `${N(e.faltaram)} (${P(x)})` }; }
      const x = noLocal(eleicaoDe(votoDe), e.id).de(nr);
      return { e, v: x.pct, peso: x.votos, txt: `${N(x.votos)} (${P(x.pct)})` };
    });
    const max = Math.max(...it.map((x) => x.peso)), esc_ = escala(it.map((x) => x.v), P);
    const cor = (x) => (camada === "rede" ? (x.v ? ETAPAS.fechado.c : ETAPAS.compromisso.c) : esc_.cor(x.v));
    const rot = { rede: "Lideranças", voto: nome, abst: "Faltaram em 2024" }[camada];
    if (!mapa) mapa = PULSO.mapa("mapa", TSE.geo, (id) => { escolaSel = escolaSel === id ? null : id; territorio(); });
    mapa.desenha(it.map((x) => ({ l: x.e, raio: raio(x.peso, max), cor: cor(x), tip: tipo(x.e.nome, `${N(x.e.aptos24)} eleitores`, [[esc(rot), x.txt]]) })), escolaSel);
    const leg = camada === "rede" ? [[ETAPAS.fechado.c, "Com liderança"], [ETAPAS.compromisso.c, "Sem ninguém"]] : esc_.itens;
    $("#map-legend").innerHTML = leg.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("");
    painelMapa(it, rot);
  }
  function painelMapa(it, rot) {
    const el = $("#insp"), e = escolaSel && porId(escolaSel);
    const barra = (t, v, p, c) => `<div class="vbar"><div class="vbar-top"><span>${esc(t)}</span><b>${N(v)} (${P(p)})</b></div><div class="vbar-track"><i style="width:${p}%;background:${c}"></i></div></div>`;
    if (!e) {
      const apt = ESCOLAS.reduce((a, x) => a + x.aptos24, 0), falt = ESCOLAS.reduce((a, x) => a + x.faltaram, 0);
      el.innerHTML = `<span class="cap">Município inteiro</span><h4>Murici</h4><div class="sub">${ESCOLAS.length} escolas · ${VER.secoes} seções · 2024</div>
        <div class="insp-stats"><div><b>${N(apt)}</b><span>Eleitores</span></div><div><b>${N(falt)}</b><span>Faltaram (${P(pct(falt, apt))})</span></div><div><b>${ativos().filter((p) => p.escola_id).length}</b><span>Lideranças com escola</span></div></div>
        <div class="cap" style="margin-bottom:8px">${esc(rot)} por escola</div>
        <div class="lista-escolas">${[...it].sort((a, b) => b.v - a.v || b.e.aptos24 - a.e.aptos24).map((x) => `<button class="btn btn-sm" data-escola="${x.e.id}"><span>${esc(x.e.nome)}</span><b>${x.txt}</b></button>`).join("")}</div>
        <p class="note" style="margin-top:14px">Votos, eleitores e faltas: TSE.</p>`;
    } else {
      const v = noLocal(VER, e.id), pf = noLocal(PREF, e.id), g = v.de(TITULAR), gente = naEscola(e.id).sort(porVotos);
      el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="cap">${esc(e.bairro)}</span><button class="btn btn-ghost btn-sm" id="ver-tudo">Ver todas</button></div>
        <h4>${esc(e.nome)}</h4><div class="sub">${esc(acentua(e.end))}</div>
        <div class="insp-stats"><div><b>${N(e.aptos24)}</b><span>Eleitores em 2024</span></div><div><b>${N(e.faltaram)}</b><span>Faltaram (${P(pct(e.faltaram, e.aptos24))})</span></div><div><b>${N(g.votos)}</b><span>Gaia (${g.pos ? `${g.pos}º aqui` : "sem voto"})</span></div></div>
        <div class="cap">Lideranças nesta escola</div>
        <div class="mini-people">${gente.map((p) => `<button data-id="${p.id}">${avatar(p, "width:26px;height:26px;font-size:11px")}${esc(p.nome)}</button>`).join("") || '<span class="note">Ninguém ainda.</span>'}</div>
        ${edita() ? `<button class="btn btn-sm" id="nova-aqui" style="margin-top:12px">${ico("plus")}Cadastrar nesta escola</button>` : ""}
        <div class="cap" style="margin:18px 0 8px">Mais votados para vereador aqui</div>
        ${v.lista.slice(0, 5).map((c) => barra(acentua(c.nome), c.votos, pct(c.votos, v.validos), c.nr === TITULAR ? "var(--ouro)" : "var(--mare)")).join("")}
        <div class="cap" style="margin:18px 0 8px">Prefeito 2024 aqui</div>
        ${pf.lista.map((c) => barra(`${acentua(c.nome)} (${c.partido})`, c.votos, pct(c.votos, pf.validos), "var(--ardosia)")).join("")}
        <p class="note" style="margin-top:14px">Fonte: TSE. Percentual sobre os votos válidos.</p>`;
      $("#ver-tudo").onclick = () => { escolaSel = null; territorio(); };
      if ($("#nova-aqui")) $("#nova-aqui").onclick = () => abre("nova");
      $$("[data-id]", el).forEach((b) => (b.onclick = () => abre(b.dataset.id)));
    }
    $$("[data-escola]", el).forEach((b) => (b.onclick = () => { escolaSel = b.dataset.escola; territorio(); }));
  }

  // ---------- Câmara ----------
  const vereadores = () => rede.filter((p) => p.tse_nr && eleito(CAND[p.tse_nr])).sort(porVotos);
  function camara() {
    const v = vereadores(), n = (...k) => v.filter((p) => k.includes(p.etapa)).length;
    const cx = 200, cy = 200, r = 146;
    $("#hemi").innerHTML = `<path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="rgba(233,223,201,.08)" stroke-width="28" stroke-linecap="round"/>` + v.map((p, i) => {
      const a = ((172 - (i * 164) / Math.max(1, v.length - 1)) * Math.PI) / 180, x = (cx + r * Math.cos(a)).toFixed(1), y = cy - r * Math.sin(a);
      return `<g class="seat" data-id="${p.id}"><title>${esc(p.nome)}: ${ETAPAS[p.etapa].t}</title><circle cx="${x}" cy="${y.toFixed(1)}" r="16" fill="${ETAPAS[p.etapa].c}" stroke="#050E18" stroke-width="2.5"/><text x="${x}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle" fill="#050E18" font-size="9.5" font-weight="700">${esc(iniciais(p.nome))}</text></g>`;
    }).join("");
    $("#hemi-score").textContent = `${n("fechado")} de ${v.length}`;
    $("#hemi-sub").textContent = `fechados com o mandato · maioria são ${Math.floor(v.length / 2) + 1}`;
    $("#hemi-legenda").innerHTML = Object.values(ETAPAS).map((x) => [x, v.filter((p) => ETAPAS[p.etapa] === x).length]).filter((x) => x[1]).map(([x, q]) => `<span><i style="background:${x.c}"></i>${x.t}: ${q}</span>`).join("");
    $("#ver-list").innerHTML = v.map((p) => `<button class="ver" data-id="${p.id}">${avatar(p, `box-shadow:0 0 0 2px ${ETAPAS[p.etapa].c}`)}<div><strong>${esc(p.nome)}</strong><span>${esc(partido(p))} · ${ETAPAS[p.etapa].t}</span></div><b>${N(votos(p))}</b></button>`).join("");
    $$("#view-camara [data-id]").forEach((b) => (b.onclick = () => abre(b.dataset.id)));

    const por = (campo) => {
      const m = {};
      for (const p of ativos()) if (p[campo]) (m[key(p[campo])] ??= { nome: p[campo], g: [] }).g.push(p);
      return Object.values(m).sort((a, b) => b.g.length - a.g.length);
    };
    $("#deps").innerHTML = [["dep_est", "Deputado(a) estadual"], ["dep_fed", "Deputado(a) federal"]].map(([k, t]) => `<div class="panel"><div class="panel-h"><h3>${t}</h3><span>quem cada liderança acompanha</span></div>${por(k).map((d) => `<div class="dep"><strong>${esc(d.nome)}</strong><b>${d.g.length}</b><span>${esc(d.g.map((p) => p.nome).join(", "))}</span></div>`).join("") || '<p class="note">Ninguém informou ainda. Preencha na ficha de cada pessoa.</p>'}</div>`).join("");
  }

  // ---------- Login ----------
  const recado = (t, bom = false) => { $("#lock-err").textContent = t; $("#lock-err").classList.toggle("ok", bom); };
  let convite = null; // { codigo, email } quando a pessoa chega pelo link de acesso
  async function telaSenha(codigo) {
    $("#form-login").hidden = true;
    const r = await chama("POST", "/convite", { convite: codigo });
    if (r.error) {
      $("#form-login").hidden = false;
      return recado(r.status === 410 || r.status === 400 ? "Este link venceu ou já foi usado. Peça um novo a quem cuida da sala." : "Não consegui abrir o link. Confira a internet e abra de novo.");
    }
    convite = { codigo, email: r.data.email };
    $("#form-senha").hidden = false;
    $("#lock-texto").textContent = `Falta só criar a sua senha. Seu e-mail de acesso é ${r.data.email}.`;
    $("#ns-email").value = r.data.email;
    $("#ns-1").focus();
  }
  async function entra() {
    const r = await naSala("GET");
    if (r.status === 401) { esquece(); return recado("Seu acesso venceu. Entre de novo."); }
    if (r.status === 403) { esquece(); return recado("Esta conta não tem acesso à sala de Murici. Peça a quem cuida da sala."); }
    if (r.error) return recado("Não consegui carregar a sala. Confira a internet e tente de novo.");
    ({ eu, membros, versao, pessoas: rede } = r.data);
    cheiaEm = Date.now();
    $("#rail-user").innerHTML = `<b>${esc(eu.nome)}</b>${PAPEIS[eu.papel]}`;
    $("#btn-nova").hidden = !edita();
    $("#lock").hidden = true;
    $("#app").hidden = false;
    vai(location.hash.slice(1));
    setInterval(atualiza, 20000);
    document.addEventListener("visibilitychange", atualiza);
  }
  const enviando = async (form, fn) => {
    const b = $("[type=submit]", form);
    b.disabled = true;
    recado("");
    try { await fn(); } catch { recado("Sem conexão. Tente de novo."); } finally { b.disabled = false; }
  };

  async function comeca() {
    $("#tag-escolas").textContent = ESCOLAS.length;
    $("#drawer").inert = true;
    if (!window.PULSO_API) { $("#form-login").hidden = true; return recado("Esta sala ainda não foi ligada ao banco."); }
    $("#form-login").onsubmit = (ev) => { ev.preventDefault(); enviando(ev.target, async () => {
      const email = $("#lg-email").value.trim();
      const r = await chama("POST", "/entrar", { email, prova: await derivaProva(email, $("#lg-senha").value) });
      if (r.error) return recado(r.status === 401 ? "E-mail ou senha não conferem." : r.status === 429 ? "Muitas tentativas. Espere 15 minutos." : "Não consegui entrar. Confira a internet e tente de novo.");
      $("#lg-senha").value = "";
      guarda(r.data.token);
      await entra();
    }); };
    $("#lg-esqueci").onclick = () => recado("Peça um link novo a quem cuida da sala. Com ele você cria outra senha.", true);
    $("#form-senha").onsubmit = (ev) => { ev.preventDefault(); enviando(ev.target, async () => {
      if ($("#ns-1").value !== $("#ns-2").value) return recado("As duas senhas estão diferentes.");
      const r = await chama("POST", "/convite/senha", { convite: convite.codigo, prova: await derivaProva(convite.email, $("#ns-1").value) });
      if (r.error) return recado(r.status === 410 ? "Este link venceu ou já foi usado. Peça um novo a quem cuida da sala." : "Não consegui salvar a senha. Confira a internet e tente de novo.");
      ev.target.reset();
      guarda(r.data.token);
      await entra();
    }); };

    $$(".nav-btn").forEach((b) => (b.onclick = () => vai(b.dataset.view)));
    addEventListener("hashchange", () => { const h = location.hash.slice(1); if (h.startsWith("convite=")) return location.reload(); if (eu && VISTAS[h] && h !== vista) vai(h); });
    $("#menu-btn").onclick = () => menu(!$("#rail").classList.contains("on"));
    $("#scrim").onclick = () => (aberta ? fecha() : menu(false));
    addEventListener("keydown", (e) => { if (e.key === "Escape") aberta ? fecha() : menu(false); });
    $("#btn-nova").onclick = () => { menu(false); abre("nova"); };
    $("#btn-sair").onclick = async () => { await chama("POST", "/sair"); esquece(); location.reload(); };
    $("#q").oninput = $("#f-escola").onchange = $("#f-sort").onchange = () => album();
    $("#f-escola").innerHTML = opcoes({ "": "Todas as escolas", "-": "Sem escola marcada", ...Object.fromEntries(ESCOLAS.map((e) => [e.id, e.nome])) }, "");
    $$(".map-ctl button").forEach((b) => (b.onclick = () => { camada = b.dataset.layer; territorio(); }));
    const grupo = (t, pre, l) => `<optgroup label="${t}">${[...l].sort((a, b) => b.votos - a.votos).map((c) => `<option value="${pre}:${c.nr}">${esc(acentua(c.nome))} (${N(c.votos)})</option>`).join("")}</optgroup>`;
    $("#voto-cand").innerHTML = grupo("Vereador 2024", "v", VER.cands) + grupo("Prefeito 2024", "p", PREF.cands);
    $("#voto-cand").onchange = (ev) => { votoDe = ev.target.value; territorio(); };
    ligaFoto();

    const link = location.hash.match(/^#convite=([\w-]+)$/);
    if (link) { history.replaceState(null, "", location.pathname); return telaSenha(link[1]); } // o código não fica no endereço nem no histórico
    if (localStorage.getItem(CHAVE)) return entra();
  }
  comeca();
})();
