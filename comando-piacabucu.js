/* PULSO · Sala de Comando — Piaçabuçu 2027 */
(() => {
  "use strict";

  const SESSION_KEY = "pulso_piacabucu_code";
  const STORAGE_KEY = "pulso_piacabucu_edits_v1";

  const ETAPAS = {
    alvo: { label: "Alvo livre", color: "var(--ouro)", hex: "#D8B46A" },
    em_conversa: { label: "Em conversa", color: "var(--mare)", hex: "#6FA8DC" },
    compromisso: { label: "Confirmar vínculo", color: "var(--barro)", hex: "#E58462" },
    fechado: { label: "Fechado", color: "var(--mangue)", hex: "#52B68D" },
    validar: { label: "A validar", color: "var(--ardosia)", hex: "#8A97A8" },
    adversario: { label: "Oposição", color: "var(--sangue)", hex: "#C46565" },
    inativo: { label: "Inativo", color: "var(--bruma)", hex: "#5E6875" }
  };

  const ETAPA_ORDER = ["alvo", "em_conversa", "compromisso", "fechado", "validar", "adversario", "inativo"];

  const GRUPOS = {
    vereador_aliado: "Vereador aliado",
    vereador_contra: "Vereador contra",
    secretario: "Secretário c/ voto",
    gestao: "Gestão",
    ex_candidato: "Ex-candidato 2024",
    influente: "Influente",
    comercio: "Comércio nosso",
    lideranca: "Liderança"
  };

  const VIEW_TITLES = {
    comando: "Visão de comando",
    territorio: "Território & urnas",
    album: "Álbum da rede",
    articulacao: "Funil de articulação",
    camara: "Câmara & deputados",
    whatsapp: "Entrada via WhatsApp",
    proposta: "Como operamos"
  };

  const AVATAR_BGS = [
    "linear-gradient(145deg, #132A43, #091523)",
    "linear-gradient(145deg, #16372E, #0B1B18)",
    "linear-gradient(145deg, #352916, #18130B)",
    "linear-gradient(145deg, #1A2F4A, #0D1827)",
    "linear-gradient(145deg, #3A221B, #1A100D)",
    "linear-gradient(145deg, #1F3229, #0E1915)"
  ];

  // Votos, eleitores e abstenção: sempre do TSE, por escola (piacabucu-data.js).
  // O cofre guarda só a rede de pessoas e os povoados.
  const TSE = PIACABUCU_MASTER;
  const ESCOLAS = TSE.polos;

  let DATA = null;
  let EDITS = loadEdits();
  let currentView = "comando";
  let currentLens = "todos";
  let currentDrawerId = null;
  let photoTargetId = null;

  // Map state
  let map = null;
  let geojsonData = null;
  let geojsonLayer = null;
  let limiteLayer = null;
  let markersLayer = null;
  let mapLayerMode = "rede";
  let selTerr = null;   // território (rede)
  let selEscola = null; // escola (TSE)

  // WhatsApp state
  let waPendingExtract = null;
  let waMessages = [];

  // ---------- Helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function norm(s) {
    return String(s ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function fmt(n) {
    return Number(n || 0).toLocaleString("pt-BR");
  }

  function initials(nome) {
    const skip = new Set(["de", "da", "do", "dos", "das", "e", "em"]);
    const parts = String(nome || "")
      .replace(/[()·/-]/g, " ")
      .split(/\s+/)
      .filter((w) => w && !skip.has(w.toLowerCase()));
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function avatarBg(str) {
    let h = 0;
    for (let i = 0; i < (str || "").length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return AVATAR_BGS[h % AVATAR_BGS.length];
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function cleanPhoneDigits(fone) {
    const d = String(fone || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.startsWith("55") && d.length >= 12) return d;
    return "55" + d;
  }

  function nowTimeStr() {
    const d = new Date();
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " +
      d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }

  function showToast(msg) {
    const el = $("#toast");
    $("#toast-text").textContent = msg;
    el.classList.add("on");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("on"), 3000);
  }

  // ---------- Storage & State ----------
  function loadEdits() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          byId: parsed.byId || {},
          added: Array.isArray(parsed.added) ? parsed.added : [],
          waLog: Array.isArray(parsed.waLog) ? parsed.waLog : []
        };
      }
    } catch (_) {}
    return { byId: {}, added: [], waLog: [] };
  }

  function saveEdits() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(EDITS));
    } catch (e) {
      showToast("Limite local atingido ao salvar alteração.");
    }
  }

  function getRede() {
    if (!DATA) return [];
    const base = DATA.rede.map((p) => {
      const patch = EDITS.byId[p.id];
      return patch ? { ...p, ...patch } : { ...p };
    });
    const added = EDITS.added.map((p) => {
      const patch = EDITS.byId[p.id];
      return patch ? { ...p, ...patch } : { ...p };
    });
    return base.concat(added);
  }

  function getPerson(id) {
    return getRede().find((p) => p.id === id) || null;
  }

  function updatePerson(id, patch, logText) {
    const existing = getPerson(id);
    if (!existing) return;
    const prev = EDITS.byId[id] || {};
    const hist = Array.isArray(prev.historico) ? prev.historico.slice() : (Array.isArray(existing.historico) ? existing.historico.slice() : []);
    if (logText) {
      hist.unshift({ text: logText, at: nowTimeStr() });
    }
    EDITS.byId[id] = { ...prev, ...patch, historico: hist };
    saveEdits();
    refreshAll(logText || "Ficha atualizada");
  }

  function addPerson(person, logText) {
    const p = {
      id: person.id || "n" + Date.now(),
      key: norm(person.nome).toUpperCase(),
      nome: person.nome,
      grupos: person.grupos || ["lideranca"],
      partido: person.partido || "",
      chapa2024: person.chapa2024 || "",
      votos2024: person.votos2024 ?? null,
      depEst: person.depEst || "",
      depFed: person.depFed || "",
      povoado: person.povoado || "",
      obs: person.obs || "",
      fone: person.fone || "",
      etapa: person.etapa || "fechado",
      situacaoOrigem: person.situacaoOrigem || "Via WhatsApp",
      historico: [{ text: logText || "Cadastrado via grupo de operação", at: nowTimeStr() }]
    };
    EDITS.added.unshift(p);
    saveEdits();
    refreshAll(logText || `${p.nome} adicionado à rede`);
    return p;
  }

  // ---------- AES-GCM Vault Decrypt ----------
  async function decryptVault(code) {
    const vault = window.PULSO_VAULT;
    if (!vault || !vault.data) throw new Error("Cofre indisponível");
    const enc = new TextEncoder();
    const clean = code.trim().toUpperCase();
    const baseKey = await crypto.subtle.importKey("raw", enc.encode(clean), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: b64ToBytes(vault.salt), iterations: vault.iterations, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(vault.iv) },
      key,
      b64ToBytes(vault.data)
    );
    return JSON.parse(new TextDecoder().decode(plain));
  }

  async function unlockWithCode(code, silent = false) {
    const errEl = $("#lock-err");
    const row = $(".lock-row");
    try {
      const parsed = await decryptVault(code);
      DATA = parsed;
      sessionStorage.setItem(SESSION_KEY, code.trim().toUpperCase());
      errEl.textContent = "";
      $("#lock").hidden = true;
      $("#app").hidden = false;
      bootstrapApp();
      if (!silent) showToast("Sala de comando desbloqueada");
    } catch (_) {
      sessionStorage.removeItem(SESSION_KEY);
      if (!silent) {
        errEl.textContent = "Código inválido. Tente novamente.";
        row.classList.remove("shake");
        void row.offsetWidth;
        row.classList.add("shake");
        $("#lock-code").focus();
        $("#lock-code").select();
      }
    }
  }

  // ---------- Calendar & Coverage Computation ----------
  function getCalendarMetrics() {
    const now = new Date();
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayMs = 86400000;
    const diffDays = (iso) => {
      const [y, m, d] = iso.split("-").map(Number);
      return Math.max(0, Math.round((new Date(y, m - 1, d) - todayMid) / dayMs));
    };
    const daysToUrna = diffDays("2027-01-10");
    const daysToConv = diffDays("2026-12-12");
    const daysToConvEnd = diffDays("2026-12-17");
    const ruaDays = 22; // 19/12/2026 a 09/01/2027

    const start = new Date(2026, 10, 23); // 23/11/2026
    const end = new Date(2027, 1, 1);    // 01/02/2027
    const pctRaw = ((todayMid - start) / (end - start)) * 100;
    const nowPct = Math.min(96, Math.max(4, pctRaw));

    return { daysToUrna, daysToConv, daysToConvEnd, ruaDays, nowPct };
  }

  const TERRITORIOS = [
    { id: "sede", nome: "Sede & Brasília", poligonos: ["centro", "brasilia"], pos: [-10.3968, -36.4457] },
    { id: "peba", nome: "Pontal do Peba", poligonos: ["peba"], pos: [-10.363, -36.3348] },
    { id: "penedinho", nome: "Penedinho & Marituba", poligonos: ["penedinho"], pos: [-10.3608, -36.4684] },
    { id: "potengy", nome: "Potengy, Bonito & Céu", poligonos: ["potengy"], pos: [-10.4385, -36.3893] },
    { id: "retiro", nome: "Retiro, Paciência & Lagoa", poligonos: ["retiro"], pos: [-10.343, -36.3852] }
  ];
  const terrDoPoligono = (id) => TERRITORIOS.find((u) => u.poligonos.includes(id));

  // Só conta pessoas. O TSE não informa eleitores por povoado, então não há taxa por mil.
  function computeCoverage(rede) {
    const ativos = rede.filter((p) => p.etapa !== "inativo" && p.etapa !== "adversario");
    const units = TERRITORIOS.map((u) => {
      const povoados = DATA.povoados.filter((pv) => pv.unidade === u.id)
        .map((pv) => ({ ...pv, liderancas: ativos.filter((p) => p.povoado === pv.nome).length }));
      return { ...u, povoados, liderancas: povoados.reduce((a, pv) => a + pv.liderancas, 0) };
    });
    const media = units.reduce((a, u) => a + u.liderancas, 0) / units.length;
    return units.map((u) => {
      if (u.liderancas < media / 2) return { ...u, media, color: "var(--barro)", hex: "#E58462" };
      if (u.liderancas < media) return { ...u, media, color: "var(--ouro)", hex: "#D8B46A" };
      return { ...u, media, color: "var(--mangue)", hex: "#52B68D" };
    });
  }

  // ---------- Navigation ----------
  function switchView(viewId, opts = {}) {
    if (!VIEW_TITLES[viewId]) viewId = "comando";
    currentView = viewId;

    $$(".view").forEach((s) => { s.hidden = s.id !== `view-${viewId}`; });
    $$(".nav-btn[data-view]").forEach((b) => {
      b.setAttribute("aria-current", b.dataset.view === viewId ? "page" : "false");
    });

    $("#top-title").innerHTML = `${esc(VIEW_TITLES[viewId])}<small>Piaçabuçu · 13ª ZE</small>`;
    if (location.hash !== `#${viewId}`) {
      history.replaceState(null, "", `#${viewId}`);
    }

    // Close mobile rail if open
    $("#rail").classList.remove("on");
    if (!$("#drawer").classList.contains("on")) $("#scrim").classList.remove("on");

    if (viewId === "comando") renderComando();
    if (viewId === "territorio") {
      renderTerritorio(opts.terr);
    }
    if (viewId === "album") {
      populateAlbumFilters();
      if (opts.lens) currentLens = opts.lens;
      if (opts.pov !== undefined) $("#f-pov").value = opts.pov;
      if (opts.etapa !== undefined) $("#f-etapa").value = opts.etapa;
      renderAlbum();
    }
    if (viewId === "articulacao") renderArticulacao();
    if (viewId === "camara") renderCamara();
    if (viewId === "whatsapp") renderWhatsapp();
  }

  function refreshAll(toastMsg) {
    const rede = getRede();
    $("#tag-album").textContent = rede.length;
    if (currentView === "comando") renderComando();
    if (currentView === "territorio") {
      updateMapStyles();
      renderInspector();
    }
    if (currentView === "album") renderAlbum();
    if (currentView === "articulacao") renderArticulacao();
    if (currentView === "camara") renderCamara();
    if (currentView === "whatsapp") renderWaLog();
    if (currentDrawerId && $("#drawer").classList.contains("on")) {
      renderDrawer(currentDrawerId);
    }
    if (toastMsg) showToast(toastMsg);
  }

  // ---------- View 1: Visão de comando ----------
  function updateClockDisplays() {
    const cal = getCalendarMetrics();
    $("#rail-d").textContent = `D−${cal.daysToUrna} · 10/01/2027`;
    $("#top-cd").textContent = `${cal.daysToUrna} dias`;
    $("#cd-days").textContent = cal.daysToUrna;
    $("#cd-conv").textContent = cal.daysToConv;
    $("#cd-rua").textContent = cal.ruaDays;
    $("#wb-days").textContent = cal.daysToConvEnd;
    return cal;
  }

  function renderComando() {
    const rede = getRede();
    const cal = updateClockDisplays();

    // Régua até a urna
    $("#regua-fill").style.width = `${cal.nowPct}%`;
    $("#regua-now").style.left = `${cal.nowPct}%`;
    const marks = [
      { pos: 6, data: "23/11", titulo: "TSE nega suspensão", past: true },
      { pos: 30, data: "12–17/12", titulo: "Convenções", past: false },
      { pos: 48, data: "18–19/12", titulo: "Registro & Rua", past: false },
      { pos: 74, data: "10/01", titulo: "Votação", urna: true },
      { pos: 94, data: "01/02", titulo: "Diplomação", past: false }
    ];
    $("#regua-marks").innerHTML = marks.map((m) => `
      <div class="regua-mark ${m.past ? "past" : ""} ${m.urna ? "urna" : ""}" style="left:${m.pos}%">
        <b>${esc(m.data)}</b>
        <span>${esc(m.titulo)}</span>
      </div>
    `).join("");

    // KPI counts
    const countBy = (fn) => rede.filter(fn);
    const sumVotes = (arr) => arr.reduce((a, p) => a + (p.votos2024 || 0), 0);

    const ativos = countBy((p) => p.etapa !== "inativo");
    const semFone = ativos.filter((p) => !p.fone).length;
    const alvos = countBy((p) => p.etapa === "alvo" || p.etapa === "em_conversa");
    const comp = countBy((p) => p.etapa === "compromisso");
    const fechados = countBy((p) => p.etapa === "fechado");
    const validar = countBy((p) => p.etapa === "validar");
    const adv = countBy((p) => p.etapa === "adversario");

    const pct = (n) => ((n / Math.max(1, rede.length)) * 100).toFixed(1) + "%";

    $("#kpis").innerHTML = `
      <div class="kpi lead">
        <span class="cap">Rede unificada</span>
        <b>${rede.length} <small>pessoas</small></b>
        <p>${semFone} sem telefone cadastrado · planilha + PDF limpos</p>
        <div class="stackbar" title="Distribuição da rede por status">
          <i style="width:${pct(fechados.length)}; background:var(--mangue)" title="Fechados: ${fechados.length}"></i>
          <i style="width:${pct(comp.length)}; background:var(--barro)" title="Confirmar vínculo: ${comp.length}"></i>
          <i style="width:${pct(alvos.length)}; background:var(--ouro)" title="Alvos/Conversa: ${alvos.length}"></i>
          <i style="width:${pct(validar.length)}; background:var(--ardosia)" title="A validar: ${validar.length}"></i>
          <i style="width:${pct(adv.length)}; background:var(--sangue)" title="Oposição: ${adv.length}"></i>
        </div>
      </div>
      <div class="kpi">
        <span class="cap">Alvos livres &amp; conversa</span>
        <b style="color:var(--ouro)">${alvos.length}</b>
        <p>${fmt(sumVotes(alvos))} votos ref. (2024) para trazer antes de 17/12</p>
      </div>
      <div class="kpi">
        <span class="cap">Vínculos a confirmar</span>
        <b style="color:var(--barro)">${comp.length}</b>
        <p>${fmt(sumVotes(comp))} votos ref. — têm vantagem na gestão</p>
      </div>
      <div class="kpi">
        <span class="cap">Base já alinhada</span>
        <b style="color:var(--mangue)">${fechados.length}</b>
        <p>${fmt(sumVotes(fechados))} votos ref. (8 vereadores + gestão + aliados)</p>
      </div>
    `;

    // Prioridades
    const alvosLivres = countBy((p) => p.etapa === "alvo");
    const cov = computeCoverage(rede).sort((a, b) => a.liderancas - b.liderancas);
    const worstCov = cov[0];
    const semLider = worstCov.povoados.filter((pv) => !pv.liderancas).map((pv) => pv.nome);
    const apertada = ESCOLAS.slice().sort((a, b) => (a.pct.rymes - a.pct.kayro) - (b.pct.rymes - b.pct.kayro))[0];

    const prios = [
      {
        n: "1",
        title: `Abordar ${alvosLivres.length} ex-candidatos livres para conversa`,
        desc: `Somam ${fmt(sumVotes(alvosLivres))} votos nominais de 2024 fora da chapa adversária — janela crítica até 17/12.`,
        cta: "Abrir alvos",
        action: () => switchView("album", { lens: "alvos", pov: "", etapa: "" })
      },
      {
        n: "2",
        title: `Confirmar compromisso dos ${comp.length} nomes com vantagem na prefeitura`,
        desc: `Representam ${fmt(sumVotes(comp))} votos de referência (ex.: Cabelo de Fogo, Dr. Lu, Gerferson, Arnaldo).`,
        cta: "Ir ao funil",
        action: () => switchView("articulacao")
      },
      {
        n: "3",
        title: `Reforçar a rede em ${worstCov.nome} (${worstCov.liderancas} lideranças)`,
        desc: `É o território com menos gente da rede${semLider.length ? `; sem ninguém em ${semLider.join(", ")}` : ""}. Na urna, a escola mais apertada de 2024 foi a ${apertada.nome}: base ${fmt(apertada.rymes)} a ${fmt(apertada.kayro)} de Kayro.`,
        cta: "Ver no mapa",
        action: () => switchView("territorio", { terr: worstCov.id })
      },
      {
        n: "4",
        title: `Completar ${semFone} telefones e fotos via grupo do WhatsApp`,
        desc: "Centralizar fotos, contatos e demandas no grupo de operação para alimentar o álbum em tempo real.",
        cta: "Simular entrada",
        action: () => switchView("whatsapp")
      }
    ];

    const prioEl = $("#prio-list");
    prioEl.innerHTML = prios.map((pr, idx) => `
      <button class="prio" data-prio="${idx}">
        <span class="prio-n">${pr.n}</span>
        <div><strong>${esc(pr.title)}</strong><span>${esc(pr.desc)}</span></div>
        <em>${esc(pr.cta)} <svg class="ico"><use href="#i-arrow"/></svg></em>
      </button>
    `).join("");
    $$(".prio", prioEl).forEach((btn, idx) => {
      btn.addEventListener("click", prios[idx].action);
    });

    // Coverage bars
    const maxLid = Math.max(1, ...cov.map((c) => c.liderancas));
    const covEl = $("#cov-list");
    covEl.innerHTML = cov.map((c) => `
      <button class="cov-row" data-terr="${c.id}" style="width:100%; text-align:left; cursor:pointer;">
        <span>${esc(c.nome)}</span>
        <span class="bar"><i style="width:${Math.min(100, (c.liderancas / maxLid) * 100).toFixed(1)}%; background:${c.color}"></i></span>
        <b>${c.liderancas} lid.<small>${c.povoados.length} ${c.povoados.length === 1 ? "localidade" : "localidades"}</small></b>
      </button>
    `).join("");
    $$(".cov-row", covEl).forEach((btn) => {
      btn.addEventListener("click", () => switchView("territorio", { terr: btn.dataset.terr }));
    });

    const semPov = rede.filter((p) => !p.povoado && p.etapa !== "inativo").length;
    $("#cov-note").textContent = `${semPov} pessoas (gestão, vereadores e ex-candidatos da planilha) ainda estão sem povoado vinculado — validar na semana 1 para calibrar o mapa real.`;
  }

  // ---------- View 2: Território & urnas ----------
  function renderTerritorio(terr) {
    if (terr) { selTerr = terr; selEscola = null; mapLayerMode = "rede"; }
    if (!map) {
      initMap();
    } else {
      setTimeout(() => { map.invalidateSize(); enquadrar(); }, 120);
      updateMapStyles();
    }
    marcarCamada();
    renderInspector();
    renderSim();
  }

  function marcarCamada() {
    $$(".map-ctl button[data-layer]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.layer === mapLayerMode)));
  }

  // Rede: município inteiro. Voto e abstenção: a escola escolhida ou as do Centro.
  function enquadrar() {
    if (!map) return;
    const pad = { paddingTopLeft: [40, 64], paddingBottomRight: [40, $("#map-legend").offsetHeight + 36], animate: false };
    if (mapLayerMode === "rede") {
      if (geojsonLayer) map.fitBounds(geojsonLayer.getBounds(), pad);
      return;
    }
    const alvo = ESCOLAS.find((e) => e.id === selEscola);
    if (alvo && alvo.bairro !== "Centro") { map.setView(alvo.coords, 15, { animate: false }); return; }
    map.fitBounds(L.latLngBounds(ESCOLAS.filter((e) => e.bairro === "Centro").map((e) => e.coords)), { ...pad, maxZoom: 17 });
  }

  function escolher(tipo, id) {
    if (tipo === "terr") { selTerr = selTerr === id ? null : id; selEscola = null; }
    if (tipo === "escola") {
      selEscola = selEscola === id ? null : id;
      selTerr = null;
      if (mapLayerMode === "rede") { mapLayerMode = "voto"; marcarCamada(); }
    }
    if (tipo === "cidade") { selTerr = null; selEscola = null; }
    updateMapStyles();
    enquadrar();
    renderInspector();
  }

  function initMap() {
    map = L.map("mapa", {
      center: [-10.388, -36.405],
      zoom: 11.4,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      zoomControl: false,
      attributionControl: false
    });
    L.control.zoom({ position: "topright" }).addTo(map);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
      maxNativeZoom: 16,
      maxZoom: 18
    }).addTo(map);

    markersLayer = L.layerGroup().addTo(map);

    fetch("piassabucu_polygons.geojson")
      .then((r) => r.json())
      .then((gj) => {
        geojsonData = gj;
        drawGeoAndMarkers();
        enquadrar();
      })
      .catch(() => {
        drawGeoAndMarkers();
      });

    $$(".map-ctl button[data-layer]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mapLayerMode = btn.dataset.layer;
        if (mapLayerMode === "rede") selEscola = null; else selTerr = null;
        marcarCamada();
        updateMapStyles();
        enquadrar();
        renderInspector();
      });
    });
  }

  const CORES_VOTO = { rymes: "#52B68D", kayro: "#5B8DEF", antonino: "#D8B46A", empate: "#8A97A8" };
  const ROTULO_VOTO = { rymes: "Base", kayro: "Kayro", antonino: "Antonino", empate: "Empate" };
  const pctAbst = (e) => (e.abstencao / e.eleitores) * 100;
  const br1 = (n) => n.toFixed(1).replace(".", ",") + "%";

  function corEscola(e) {
    if (mapLayerMode === "voto") return CORES_VOTO[e.lider];
    const a = pctAbst(e);
    return a >= 16.5 ? "#E58462" : a >= 15 ? "#D8B46A" : "#6FA8DC";
  }

  function estiloPoligono(feat, cov) {
    const u = terrDoPoligono(feat.properties.id);
    const col = (cov.find((c) => u && c.id === u.id) || {}).hex || "#8A97A8";
    const sel = u && selTerr === u.id;
    return { color: sel ? "#F3EFE6" : col, weight: sel ? 2.5 : 1.5, opacity: sel ? 1 : 0.85, fillColor: col, fillOpacity: sel ? 0.45 : 0.24 };
  }

  function drawGeoAndMarkers() {
    if (!map) return;
    if (geojsonLayer) map.removeLayer(geojsonLayer);
    geojsonLayer = null;
    if (!limiteLayer) {
      limiteLayer = L.geoJSON(TSE.D.geo, { interactive: false, style: { color: "#E9DFC9", weight: 1, opacity: 0.35, fill: false } }).addTo(map);
    }
    if (geojsonData) {
      const cov = computeCoverage(getRede());
      geojsonLayer = L.geoJSON(geojsonData, {
        style: (feat) => estiloPoligono(feat, cov),
        onEachFeature: (feat, layer) => layer.on("click", () => {
          const u = terrDoPoligono(feat.properties.id);
          if (u) escolher("terr", u.id);
        })
      });
    }
    updateMapStyles();
  }

  function renderMarkers(cov) {
    if (!markersLayer) return;
    markersLayer.clearLayers();

    if (mapLayerMode === "rede") {
      cov.forEach((u) => {
        const icon = L.divIcon({
          className: "polo-label",
          html: `<div class="polo-chip ${selTerr === u.id ? "sel" : ""}"><b>${esc(u.nome)}</b><span>${u.liderancas} lideranças</span></div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        });
        L.marker(u.pos, { icon }).on("click", () => escolher("terr", u.id)).addTo(markersLayer);
      });
      return;
    }

    ESCOLAS.forEach((e) => {
      const sel = selEscola === e.id;
      const linha = mapLayerMode === "voto"
        ? `${ROTULO_VOTO[e.lider]} ${br1(e.liderPct)} · ${e.secoes.length} seções`
        : `${fmt(e.abstencao)} faltaram (${br1(pctAbst(e))})`;
      L.circleMarker(e.coords, {
        radius: 9 + Math.sqrt(e.eleitores) / 7,
        color: sel ? "#F3EFE6" : "#050E18",
        weight: sel ? 3 : 2,
        fillColor: corEscola(e),
        fillOpacity: 0.92
      })
        .bindTooltip(`<b>${esc(e.nome)}</b><br>${esc(linha)}`, { direction: "top" })
        .on("click", () => escolher("escola", e.id))
        .addTo(markersLayer);
    });
  }

  function renderMapLegend() {
    const item = (cor, txt) => `<span><i style="background:${cor}"></i>${txt}</span>`;
    const leg = $("#map-legend");
    if (mapLayerMode === "rede") {
      leg.innerHTML = item("#52B68D", "Acima da média da rede") + item("#D8B46A", "Abaixo da média") +
        item("#E58462", "Menos da metade") + "<span>Áreas ilustrativas</span>";
    } else if (mapLayerMode === "voto") {
      const lideres = [...new Set(ESCOLAS.map((e) => e.lider))];
      leg.innerHTML = lideres.map((k) => item(CORES_VOTO[k], `${ROTULO_VOTO[k]} na frente em ${ESCOLAS.filter((e) => e.lider === k).length} de ${ESCOLAS.length} escolas`)).join("") +
        "<span>Tamanho = eleitores</span>";
    } else {
      leg.innerHTML = item("#E58462", "Abstenção ≥ 16,5%") + item("#D8B46A", "15 a 16,5%") + item("#6FA8DC", "Menos de 15%");
    }
  }

  function updateMapStyles() {
    if (!map) return;
    const cov = computeCoverage(getRede());
    if (geojsonLayer) {
      geojsonLayer.setStyle((feat) => estiloPoligono(feat, cov));
      if (mapLayerMode === "rede") geojsonLayer.addTo(map); else map.removeLayer(geojsonLayer);
    }
    renderMarkers(cov);
    renderMapLegend();
  }

  // Barras de voto de uma escola ou da cidade (mesma forma nos dois)
  function barrasVoto(v) {
    return [["Base 2024 (Rymes)", "rymes", "--base"], ["Kayro (PP)", "kayro", "--kayro"], ["Antonino (PSB)", "antonino", "--antonino"]].map(([nome, k, cor]) => `
      <div class="vbar">
        <div class="vbar-top"><span>${nome}</span><b>${fmt(v[k])} (${br1(v.pct[k])})</b></div>
        <div class="vbar-track"><i style="width:${v.pct[k]}%; background:var(${cor})"></i></div>
      </div>`).join("");
  }

  function renderInspector() {
    const el = $("#insp");
    const rede = getRede();
    const escola = ESCOLAS.find((e) => e.id === selEscola);
    const terr = selTerr && computeCoverage(rede).find((u) => u.id === selTerr);
    const topo = (cap) => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px">
        <span class="cap">${cap}</span>
        <button class="btn btn-ghost btn-sm" id="insp-all">Ver município todo</button>
      </div>`;

    if (escola) {
      const s = escola.secoes;
      el.innerHTML = `
        ${topo(`Seções ${s[0]} a ${s[s.length - 1]} (${s.length})`)}
        <h4>${esc(escola.nome)}</h4>
        <div class="sub">${esc(escola.endereco)}</div>
        <div class="insp-stats">
          <div><b>${fmt(escola.eleitores)}</b><span>Eleitores em 2024</span></div>
          <div><b>${fmt(escola.abstencao)}</b><span>Faltaram (${br1(pctAbst(escola))})</span></div>
          <div><b>${fmt(escola.rymes - escola.kayro)}</b><span>Base menos Kayro</span></div>
        </div>
        <div class="cap" style="margin-bottom:8px">Prefeito 2024 nesta escola</div>
        ${barrasVoto(escola)}
        <p class="note" style="margin-top:16px">Fonte: TSE. O TSE não informa de qual povoado é cada eleitor.</p>
      `;
    } else if (terr) {
      const nomes = new Set(terr.povoados.map((pv) => pv.nome));
      const pessoas = rede.filter((p) => nomes.has(p.povoado) && p.etapa !== "inativo");
      el.innerHTML = `
        ${topo("Território da rede")}
        <h4>${esc(terr.nome)}</h4>
        <div class="insp-stats">
          <div><b>${terr.liderancas}</b><span>Lideranças</span></div>
          <div><b>${terr.povoados.length}</b><span>Localidades</span></div>
          <div><b>${terr.povoados.filter((pv) => !pv.liderancas).length}</b><span>Sem ninguém</span></div>
        </div>
        <div class="cap">Localidades e lideranças</div>
        <p class="note" style="margin-top:4px">${terr.povoados.map((pv) => `${esc(pv.nome)}: ${pv.liderancas}${pv.validar ? " <em>(validar)</em>" : ""}`).join(" · ")}</p>
        <div class="cap" style="margin-top:14px">Pessoas da rede neste território</div>
        <div class="mini-people">
          ${pessoas.slice(0, 12).map((p) => {
            const et = ETAPAS[p.etapa] || ETAPAS.validar;
            return `<button data-open-id="${esc(p.id)}"><span class="avatar" style="width:22px;height:22px;font-size:10px;background:${avatarBg(p.nome)}">${p.photo ? `<img src="${p.photo}" alt="">` : esc(initials(p.nome))}</span>${esc(p.nome)}<i style="width:6px;height:6px;border-radius:50%;background:${et.hex}"></i></button>`;
          }).join("") || `<span class="note">Nenhuma liderança vinculada ainda.</span>`}
        </div>
        ${terr.povoados.length ? `<div style="margin-top:14px"><button class="btn btn-sm" id="insp-album">Abrir ${esc(terr.povoados[0].nome)} no álbum</button></div>` : ""}
        <p class="note" style="margin-top:16px">Sem voto por território: o TSE só separa por escola e seção.</p>
      `;
    } else {
      const c = TSE.cidade;
      el.innerHTML = `
        <span class="cap">Município inteiro · 13ª ZE</span>
        <h4>Piaçabuçu</h4>
        <div class="sub">${ESCOLAS.length} escolas · ${TSE.secoes.length} seções eleitorais · fonte: TSE</div>
        <div class="insp-stats">
          <div><b>${fmt(c.eleitores)}</b><span>Eleitores em 2024</span></div>
          <div><b>${fmt(c.abstencao)}</b><span>Abstenção</span></div>
          <div><b>${rede.filter((p) => p.povoado && p.etapa !== "inativo").length}</b><span>Na rede local</span></div>
        </div>
        <div class="cap" style="margin-bottom:8px">Votação 2024 (Prefeito)</div>
        ${barrasVoto(c)}
        <p class="note" style="margin-top:16px">A diferença de 2024 foi de <strong>${fmt(c.rymes - c.kayro)} votos</strong>, menor que a abstenção (${fmt(c.abstencao)}) e os ${fmt(c.antonino)} votos da terceira via.</p>
        <div class="cap" style="margin:16px 0 8px">Escolas · base x Kayro</div>
        <div style="display:grid; gap:6px">
          ${ESCOLAS.map((e) => `<button class="btn btn-sm" data-escola="${esc(e.id)}" style="display:flex; justify-content:space-between; gap:10px; width:100%; height:auto; min-height:34px; text-align:left; white-space:normal"><span>${esc(e.nome)}</span><b class="num" style="white-space:nowrap">${fmt(e.rymes)} x ${fmt(e.kayro)}</b></button>`).join("")}
        </div>
      `;
    }

    const all = $("#insp-all", el);
    if (all) all.addEventListener("click", () => escolher("cidade"));
    $$("[data-escola]", el).forEach((b) => b.addEventListener("click", () => escolher("escola", b.dataset.escola)));
    $$("[data-open-id]", el).forEach((b) => b.addEventListener("click", () => openDrawer(b.dataset.openId)));
    const albBtn = $("#insp-album", el);
    if (albBtn) albBtn.addEventListener("click", () => switchView("album", { lens: "todos", pov: terr.povoados[0].nome, etapa: "" }));
  }

  function renderSim() {
    const s1 = $("#s1"), s2 = $("#s2"), s3 = $("#s3"), s4 = $("#s4"), s5 = $("#s5"), s6 = $("#s6");
    if (!s1._bound) {
      [s1, s2, s3, s4, s5, s6].forEach((inp) => inp.addEventListener("input", renderSim));
      s1._bound = true;
    }

    const retPct = Number(s1.value) / 100;
    const lostToKayroPct = Number(s2.value) / 100;
    const convAlvosPct = Number(s3.value) / 100;
    const resgAbst = Number(s4.value);
    const antRuns = s5.checked;
    const antToBasePct = Number(s6.value) / 100;

    $("#s6wrap").hidden = !antRuns ? false : true;
    $("#s1v").textContent = `${s1.value}% (${fmt(Math.round(5010 * retPct))} votos)`;
    $("#s2v").textContent = antRuns ? `${s2.value}% p/ Kayro` : "100% p/ Kayro (sem 3ª via)";
    $("#s3v").textContent = `${s3.value}% (+${fmt(Math.round(751 * convAlvosPct))} votos)`;
    $("#s4v").textContent = `+${fmt(resgAbst)} eleitores`;
    $("#s4n").textContent = `70% (${fmt(Math.round(resgAbst * 0.7))}) vão para a Chapa da Base; 30% ficam com a oposição.`;
    $("#s6v").textContent = `${s6.value}% p/ Base`;

    const baseRetained = Math.round(5010 * retPct);
    const baseLost = 5010 - baseRetained;

    let vBase = baseRetained;
    let vKayro = 3627;
    let vAnt = antRuns ? 3143 : 0;

    if (antRuns) {
      const toK = Math.round(baseLost * lostToKayroPct);
      vKayro += toK;
      vAnt += (baseLost - toK);
    } else {
      vKayro += baseLost;
      const antBase = Math.round(3143 * antToBasePct);
      vBase += antBase;
      vKayro += (3143 - antBase);
    }

    // Conversão das 13 lideranças livres (751 votos ref)
    const convVotes = Math.round(751 * convAlvosPct);
    vBase += convVotes;
    if (antRuns) {
      const fromK = Math.round(convVotes * 0.52);
      vKayro = Math.max(0, vKayro - fromK);
      vAnt = Math.max(0, vAnt - (convVotes - fromK));
    } else {
      vKayro = Math.max(0, vKayro - convVotes);
    }

    // Abstenção resgatada
    const abstBase = Math.round(resgAbst * 0.7);
    const abstOpp = resgAbst - abstBase;
    vBase += abstBase;
    if (antRuns) {
      const oppK = Math.round(abstOpp * 0.55);
      vKayro += oppK;
      vAnt += (abstOpp - oppK);
    } else {
      vKayro += abstOpp;
    }

    const total = vBase + vKayro + vAnt;
    $("#sim-total").textContent = `${fmt(total)} votos válidos simulados`;

    const rows = [
      { nome: "Chapa da Base", sub: "Articulação unificada", v: vBase, col: "var(--base)" },
      { nome: "Kayro Cristóvão", sub: "PP · Oposição", v: vKayro, col: "var(--kayro)" }
    ];
    if (antRuns) rows.push({ nome: "Antonino Cardozo", sub: "PSB · Terceira via", v: vAnt, col: "var(--antonino)" });
    rows.sort((a, b) => b.v - a.v);

    $("#placar").innerHTML = rows.map((r) => {
      const p = ((r.v / Math.max(1, total)) * 100);
      return `
        <div class="placar-row">
          <strong>${esc(r.nome)}<small>${esc(r.sub)}</small></strong>
          <div class="vbar-track"><i style="width:${p.toFixed(1)}%; background:${r.col}"></i></div>
          <b>${fmt(r.v)}<small>${p.toFixed(1)}%</small></b>
        </div>
      `;
    }).join("");

    const lead = rows[0];
    const second = rows[1];
    const diff = lead.v - second.v;
    const vd = $("#veredito");
    if (lead.nome === "Chapa da Base") {
      vd.style.background = "rgba(82, 182, 141, 0.12)";
      vd.style.boxShadow = "inset 0 0 0 1px rgba(82, 182, 141, 0.35)";
      vd.innerHTML = `<strong>Chapa da Base na frente por ${fmt(diff)} votos</strong> (${((diff / total) * 100).toFixed(1)} p.p. acima de ${esc(second.nome)}).`;
    } else {
      vd.style.background = "rgba(229, 132, 98, 0.14)";
      vd.style.boxShadow = "inset 0 0 0 1px rgba(229, 132, 98, 0.4)";
      vd.innerHTML = `<strong>Alerta: ${esc(lead.nome)} passa à frente por ${fmt(diff)} votos.</strong> Para virar, a Base precisa subir retenção ou fechar os 13 alvos livres + abstenção.`;
    }
  }

  // ---------- View 3: Álbum da rede ----------
  function populateAlbumFilters() {
    const fPov = $("#f-pov");
    const fEtapa = $("#f-etapa");
    if (fPov.options.length === 0) {
      fPov.innerHTML = `<option value="">Todos os povoados</option>` +
        DATA.povoados.map((pv) => `<option value="${esc(pv.nome)}">${esc(pv.nome)}</option>`).join("") +
        `<option value="__none">Sem povoado definido</option>`;
    }
    if (fEtapa.options.length === 0) {
      fEtapa.innerHTML = `<option value="">Todos os status</option>` +
        ETAPA_ORDER.map((k) => `<option value="${k}">${esc(ETAPAS[k].label)}</option>`).join("");
    }
    if (!fPov._bound) {
      $("#q").addEventListener("input", renderAlbum);
      fPov.addEventListener("change", renderAlbum);
      fEtapa.addEventListener("change", renderAlbum);
      $("#f-sort").addEventListener("change", renderAlbum);
      fPov._bound = true;
    }
  }

  function renderAlbum() {
    populateAlbumFilters();
    const rede = getRede();

    const LENS_DEFS = [
      { id: "todos", label: "Toda a rede", fn: () => true },
      { id: "alvos", label: "Alvos & conversa", fn: (p) => p.etapa === "alvo" || p.etapa === "em_conversa" },
      { id: "compromisso", label: "Confirmar vínculo", fn: (p) => p.etapa === "compromisso" },
      { id: "fechado", label: "Base fechada", fn: (p) => p.etapa === "fechado" },
      { id: "vereadores", label: "Câmara (11)", fn: (p) => p.grupos.includes("vereador_aliado") || p.grupos.includes("vereador_contra") },
      { id: "gestao", label: "Gestão & secretários", fn: (p) => p.grupos.includes("secretario") || p.grupos.includes("gestao") },
      { id: "comercio", label: "Comércio & influentes", fn: (p) => p.grupos.includes("comercio") || p.grupos.includes("influente") },
      { id: "validar", label: "A validar (PDF)", fn: (p) => p.etapa === "validar" },
      { id: "adversario", label: "Oposição", fn: (p) => p.etapa === "adversario" },
      { id: "sem_fone", label: "Sem telefone", fn: (p) => !p.fone && p.etapa !== "inativo" }
    ];

    $("#lenses").innerHTML = LENS_DEFS.map((l) => {
      const sub = rede.filter(l.fn);
      const votes = sub.reduce((a, p) => a + (p.votos2024 || 0), 0);
      return `
        <button class="lens" data-lens="${l.id}" aria-pressed="${String(currentLens === l.id)}">
          <span>${esc(l.label)}</span>
          <b>${sub.length}${votes > 0 ? `<small>${fmt(votes)}v</small>` : ""}</b>
        </button>
      `;
    }).join("");

    $$(".lens", $("#lenses")).forEach((btn) => {
      btn.addEventListener("click", () => {
        currentLens = btn.dataset.lens;
        renderAlbum();
      });
    });

    const activeLens = LENS_DEFS.find((l) => l.id === currentLens) || LENS_DEFS[0];
    const query = norm($("#q").value);
    const povVal = $("#f-pov").value;
    const etapaVal = $("#f-etapa").value;
    const sortVal = $("#f-sort").value;

    let list = rede.filter(activeLens.fn);
    if (povVal === "__none") list = list.filter((p) => !p.povoado);
    else if (povVal) list = list.filter((p) => p.povoado === povVal);

    if (etapaVal) list = list.filter((p) => p.etapa === etapaVal);

    if (query) {
      list = list.filter((p) => {
        const hay = norm([p.nome, p.povoado, p.partido, p.chapa2024, p.depEst, p.depFed, p.obs, ...p.grupos.map((g) => GRUPOS[g] || g)].join(" "));
        return hay.includes(query);
      });
    }

    list.sort((a, b) => {
      if (sortVal === "votos") {
        const dv = (b.votos2024 || -1) - (a.votos2024 || -1);
        if (dv !== 0) return dv;
        return a.nome.localeCompare(b.nome, "pt-BR");
      }
      if (sortVal === "etapa") {
        const de = ETAPA_ORDER.indexOf(a.etapa) - ETAPA_ORDER.indexOf(b.etapa);
        if (de !== 0) return de;
        return a.nome.localeCompare(b.nome, "pt-BR");
      }
      return a.nome.localeCompare(b.nome, "pt-BR");
    });

    const totalVotes = list.reduce((a, p) => a + (p.votos2024 || 0), 0);
    $("#count-line").textContent = `${list.length} de ${rede.length} pessoas` + (totalVotes > 0 ? ` · ${fmt(totalVotes)} votos ref.` : "");

    const albumEl = $("#album");
    if (!list.length) {
      albumEl.innerHTML = `
        <div class="empty" style="grid-column:1/-1">
          <b>Nenhuma pessoa neste filtro</b>
          Tente limpar a busca ou trocar o recorte acima.
          <div style="margin-top:14px"><button class="btn btn-sm" id="clear-filters">Limpar filtros</button></div>
        </div>
      `;
      $("#clear-filters").addEventListener("click", () => {
        currentLens = "todos";
        $("#q").value = "";
        $("#f-pov").value = "";
        $("#f-etapa").value = "";
        renderAlbum();
      });
      return;
    }

    albumEl.innerHTML = list.map((p, idx) => {
      const et = ETAPAS[p.etapa] || ETAPAS.validar;
      const gMain = GRUPOS[p.grupos[0]] || "Rede";
      const meta = [p.povoado || "Sem povoado", p.partido || gMain].filter(Boolean);
      return `
        <button class="card" data-id="${p.id}" style="animation-delay:${Math.min(idx, 18) * 18}ms">
          <div class="card-photo" style="background:${avatarBg(p.nome)}">
            <span class="seal card-seal" style="color:${et.color}">${esc(et.label)}</span>
            ${p.votos2024 != null ? `<span class="card-votes">${fmt(p.votos2024)} <small>votos</small></span>` : ""}
            ${p.photo ? `<img src="${p.photo}" alt="${esc(p.nome)}">` : `<span class="mono">${esc(initials(p.nome))}</span>`}
          </div>
          <div class="card-body">
            <strong>${esc(p.nome)}</strong>
            <div class="card-meta">${meta.map((m) => `<span>${esc(m)}</span>`).join("<i></i>")}</div>
            <div class="card-foot">
              <span class="chip-g">${esc(gMain)}</span>
              <span class="phone-state ${p.fone ? "ok" : ""}">${p.fone ? "WhatsApp OK" : "Sem fone"}</span>
            </div>
          </div>
        </button>
      `;
    }).join("");

    $$(".card", albumEl).forEach((card) => {
      card.addEventListener("click", () => openDrawer(card.dataset.id));
    });
  }

  // ---------- Drawer ----------
  function openDrawer(id) {
    currentDrawerId = id;
    renderDrawer(id);
    $("#scrim").classList.add("on");
    $("#drawer").classList.add("on");
  }

  function closeDrawer() {
    currentDrawerId = null;
    $("#drawer").classList.remove("on");
    if (!$("#rail").classList.contains("on")) $("#scrim").classList.remove("on");
  }

  function renderDrawer(id) {
    const p = getPerson(id);
    if (!p) return;
    const et = ETAPAS[p.etapa] || ETAPAS.validar;
    const digits = cleanPhoneDigits(p.fone);
    const hist = Array.isArray(p.historico) ? p.historico : [];

    const primaryStages = ["alvo", "em_conversa", "compromisso", "fechado"];
    const secondaryStages = ["validar", "adversario", "inativo"];

    $("#drawer").innerHTML = `
      <div class="dz-photo" style="background:${avatarBg(p.nome)}">
        <button class="btn btn-sm dz-upload" id="dz-photo-btn" type="button"><svg class="ico"><use href="#i-cam"/></svg>${p.photo ? "Trocar foto" : "Anexar foto"}</button>
        <button class="dz-close" id="dz-close" type="button" aria-label="Fechar ficha"><svg class="ico"><use href="#i-close"/></svg></button>
        ${p.photo ? `<img src="${p.photo}" alt="${esc(p.nome)}">` : `<span class="mono">${esc(initials(p.nome))}</span>`}
        <div class="dz-title">
          <span class="seal" style="color:${et.color}; margin-bottom:8px">${esc(et.label)}</span>
          <h3>${esc(p.nome)}</h3>
          <p>${p.grupos.map((g) => esc(GRUPOS[g] || g)).join(" · ")}</p>
        </div>
      </div>
      <div class="dz-body">
        <div>
          <span class="cap" style="display:block; margin-bottom:8px">Situação na campanha</span>
          <div class="seg" role="group" aria-label="Etapa principal">
            ${primaryStages.map((k) => `<button type="button" data-stage="${k}" aria-pressed="${String(p.etapa === k)}">${esc(ETAPAS[k].label)}</button>`).join("")}
          </div>
          <div class="seg-more">
            ${secondaryStages.map((k) => `<button type="button" class="btn btn-sm" data-stage="${k}" style="${p.etapa === k ? "box-shadow:inset 0 0 0 1px var(--ouro); color:var(--ouro)" : ""}">${esc(ETAPAS[k].label)}</button>`).join("")}
          </div>
        </div>

        <div class="facts">
          <div><span>Votos em 2024</span><b>${p.votos2024 != null ? fmt(p.votos2024) + " votos" : "Sem candidatura"}</b></div>
          <div><span>Partido / Chapa 2024</span><b>${esc([p.partido, p.chapa2024].filter(Boolean).join(" · ") || "—")}</b></div>
          <div><span>Deputado Estadual</span><b>${esc(p.depEst || "Não informado")}</b></div>
          <div><span>Deputado Federal</span><b>${esc(p.depFed || "Não informado")}</b></div>
          <div><span>Origem na planilha</span><b>${esc(p.situacaoOrigem || "Lista de campo / gestão")}</b></div>
          <div><span>Território atual</span><b>${esc(p.povoado || "Não definido")}</b></div>
        </div>

        <div class="field">
          <label class="cap" for="dz-pov">Povoado / Localidade</label>
          <select class="select" id="dz-pov">
            <option value="">Sem povoado definido</option>
            ${DATA.povoados.map((pv) => `<option value="${esc(pv.nome)}" ${p.povoado === pv.nome ? "selected" : ""}>${esc(pv.nome)}</option>`).join("")}
          </select>
        </div>

        <div class="field">
          <label class="cap" for="dz-fone">Telefone / WhatsApp</label>
          <div class="field-row">
            <input class="input" id="dz-fone" type="tel" value="${esc(p.fone || "")}" placeholder="(82) 99999-0000">
            <button class="btn" id="dz-save-fone" type="button">Salvar</button>
            ${digits.length >= 12 ? `<a class="btn btn-gold" href="https://wa.me/${digits}" target="_blank" rel="noopener noreferrer"><svg class="ico"><use href="#i-phone"/></svg>Abrir</a>` : ""}
          </div>
        </div>

        <div class="field">
          <label class="cap" for="dz-obs">Observações &amp; demandas</label>
          <textarea class="input" id="dz-obs" placeholder="Anotações de conversa, liderança local, demanda do povoado…">${esc(p.obs || "")}</textarea>
          <div><button class="btn btn-sm" id="dz-save-obs" type="button">Salvar observações</button></div>
        </div>

        <div class="field">
          <label class="cap" for="dz-note">Registrar conversa / interação</label>
          <form class="field-row" id="dz-note-form">
            <input class="input" id="dz-note" placeholder="Ex.: Ligação hoje, pediu agenda no povoado…" autocomplete="off">
            <button class="btn btn-gold" type="submit">Registrar</button>
          </form>
        </div>

        <div>
          <span class="cap" style="display:block; margin-bottom:10px">Histórico</span>
          <div class="timeline">
            ${hist.map((h) => `<div class="tl"><i></i><div><b>${esc(h.text)}</b><span>${esc(h.at)}</span></div></div>`).join("")}
            <div class="tl"><i></i><div><b>Consolidado da planilha + lista de campo</b><span>Base inicial · nov/2026</span></div></div>
          </div>
        </div>
      </div>
    `;

    const dr = $("#drawer");
    $("#dz-close", dr).addEventListener("click", closeDrawer);
    $("#dz-photo-btn", dr).addEventListener("click", () => {
      photoTargetId = p.id;
      $("#photo-input").click();
    });
    $$("[data-stage]", dr).forEach((b) => {
      b.addEventListener("click", () => {
        const st = b.dataset.stage;
        if (st !== p.etapa) updatePerson(p.id, { etapa: st }, `Status alterado para ${ETAPAS[st].label}`);
      });
    });
    $("#dz-pov", dr).addEventListener("change", (e) => {
      updatePerson(p.id, { povoado: e.target.value }, `Povoado atualizado para ${e.target.value || "Não definido"}`);
    });
    $("#dz-save-fone", dr).addEventListener("click", () => {
      const fone = $("#dz-fone", dr).value.trim();
      updatePerson(p.id, { fone }, fone ? `Telefone salvo: ${fone}` : "Telefone removido");
    });
    $("#dz-save-obs", dr).addEventListener("click", () => {
      const obs = $("#dz-obs", dr).value.trim();
      updatePerson(p.id, { obs }, "Observações atualizadas");
    });
    $("#dz-note-form", dr).addEventListener("submit", (e) => {
      e.preventDefault();
      const txt = $("#dz-note", dr).value.trim();
      if (!txt) return;
      updatePerson(p.id, {}, txt);
    });
  }

  // ---------- View 4: Funil de articulação ----------
  function renderArticulacao() {
    updateClockDisplays();
    const rede = getRede();
    const COLS = [
      { id: "alvo", title: "Alvos livres", desc: "Ex-candidatos fora da chapa adversária" },
      { id: "em_conversa", title: "Em conversa", desc: "Abordados nesta semana" },
      { id: "compromisso", title: "Confirmar vínculo", desc: "Têm vantagem na gestão" },
      { id: "fechado", title: "Fechado c/ a base", desc: "Alinhamento confirmado" }
    ];

    const groups = {};
    COLS.forEach((c) => { groups[c.id] = []; });
    rede.forEach((p) => { if (groups[p.etapa]) groups[p.etapa].push(p); });

    const sumV = (arr) => arr.reduce((a, p) => a + (p.votos2024 || 0), 0);
    const vFech = sumV(groups.fechado);
    const vComp = sumV(groups.compromisso);
    const vConv = sumV(groups.em_conversa) + sumV(groups.alvo);
    const vTotal = Math.max(1, vFech + vComp + vConv);

    $("#wb-aligned").textContent = `${fmt(vFech)} votos ref.`;
    $("#wb-detail").textContent = `${fmt(vComp)} a confirmar vínculo · ${fmt(vConv)} em alvos/conversa`;
    $("#wb-progress").innerHTML = `
      <i style="width:${(vFech / vTotal) * 100}%; background:var(--mangue)"></i>
      <i style="width:${(vComp / vTotal) * 100}%; background:var(--barro)"></i>
      <i style="width:${(vConv / vTotal) * 100}%; background:var(--ouro)"></i>
    `;

    const kanban = $("#kanban");
    kanban.innerHTML = COLS.map((col) => {
      const items = groups[col.id].slice().sort((a, b) => (b.votos2024 || -1) - (a.votos2024 || -1) || a.nome.localeCompare(b.nome, "pt-BR"));
      const votes = sumV(items);
      const hex = ETAPAS[col.id].hex;
      return `
        <div class="col" data-col="${col.id}" style="--c:${hex}">
          <div class="col-h">
            <div><strong>${esc(col.title)}</strong><b>${items.length}${votes ? ` · ${fmt(votes)}v` : ""}</b></div>
            <p>${esc(col.desc)}</p>
          </div>
          <div class="col-body">
            ${items.map((p) => `
              <button class="kcard" draggable="true" data-id="${p.id}">
                <span class="avatar" style="background:${avatarBg(p.nome)}">${p.photo ? `<img src="${p.photo}" alt="">` : esc(initials(p.nome))}</span>
                <div><strong>${esc(p.nome)}</strong><span>${esc(p.povoado || GRUPOS[p.grupos[0]] || "Rede")}</span></div>
                <b>${p.votos2024 != null ? fmt(p.votos2024) + "v" : ""}</b>
              </button>
            `).join("")}
          </div>
        </div>
      `;
    }).join("");

    let dragId = null;
    $$(".kcard", kanban).forEach((card) => {
      card.addEventListener("click", () => openDrawer(card.dataset.id));
      card.addEventListener("dragstart", () => {
        dragId = card.dataset.id;
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
    });

    $$(".col", kanban).forEach((colEl) => {
      colEl.addEventListener("dragover", (e) => { e.preventDefault(); colEl.classList.add("drop"); });
      colEl.addEventListener("dragleave", () => colEl.classList.remove("drop"));
      colEl.addEventListener("drop", (e) => {
        e.preventDefault();
        colEl.classList.remove("drop");
        const targetStage = colEl.dataset.col;
        if (dragId && targetStage) {
          const p = getPerson(dragId);
          if (p && p.etapa !== targetStage) {
            updatePerson(dragId, { etapa: targetStage }, `Movido no funil para ${ETAPAS[targetStage].label}`);
          }
        }
        dragId = null;
      });
    });

    const nValidar = rede.filter((p) => p.etapa === "validar").length;
    const nAdv = rede.filter((p) => p.etapa === "adversario").length;
    const nInat = rede.filter((p) => p.etapa === "inativo").length;
    $("#kanban-note").textContent = `Fora do funil ativo: ${nValidar} lideranças do PDF a validar, ${nAdv} nomes na oposição e ${nInat} inativos. Arraste qualquer cartão ou clique para abrir a ficha.`;
  }

  // ---------- View 5: Câmara & deputados ----------
  function renderCamara() {
    const rede = getRede();
    const aliados = rede.filter((p) => p.grupos.includes("vereador_aliado")).sort((a, b) => (b.votos2024 || 0) - (a.votos2024 || 0));
    const contra = rede.filter((p) => p.grupos.includes("vereador_contra")).sort((a, b) => (b.votos2024 || 0) - (a.votos2024 || 0));

    const seats = [
      ...aliados.map((p) => ({ p, allied: true })),
      ...contra.map((p) => ({ p, allied: false }))
    ];

    const svg = $("#hemi");
    const cx = 200, cy = 200, r = 146;
    svg.innerHTML = `
      <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="rgba(233,223,201,0.08)" stroke-width="28" stroke-linecap="round"/>
      ${seats.map((s, i) => {
        const deg = 172 - (i * (164 / Math.max(1, seats.length - 1)));
        const rad = (deg * Math.PI) / 180;
        const x = cx + r * Math.cos(rad);
        const y = cy - r * Math.sin(rad);
        const fill = s.allied ? "#52B68D" : "#C46565";
        return `
          <g class="seat" data-id="${s.p.id}">
            <title>${esc(s.p.nome)} · ${s.p.votos2024} votos (${s.p.partido})</title>
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="15" fill="${fill}" stroke="#050E18" stroke-width="2.5"/>
            <text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle" fill="#050E18" font-size="9.5" font-weight="700">${esc(initials(s.p.nome))}</text>
          </g>
        `;
      }).join("")}
    `;
    $$(".seat", svg).forEach((g) => g.addEventListener("click", () => openDrawer(g.dataset.id)));

    const vAli = aliados.reduce((a, p) => a + (p.votos2024 || 0), 0);
    const vCon = contra.reduce((a, p) => a + (p.votos2024 || 0), 0);
    $("#hemi-score").innerHTML = `${aliados.length}<em>×</em>${contra.length}`;
    $("#hemi-sub").textContent = `${fmt(vAli)} votos (base) vs. ${fmt(vCon)} votos (oposição) em 2024`;

    const allVer = [...aliados.map((p) => ({ ...p, isAliado: true })), ...contra.map((p) => ({ ...p, isAliado: false }))]
      .sort((a, b) => (b.votos2024 || 0) - (a.votos2024 || 0));

    $("#ver-list").innerHTML = allVer.map((p) => {
      const col = p.isAliado ? "var(--mangue)" : "var(--sangue)";
      let nota = [p.partido, p.chapa2024 ? `chapa ${p.chapa2024} (2024)` : ""].filter(Boolean).join(" · ");
      if (p.isAliado && p.chapa2024 && p.chapa2024 !== "Rymes") nota += " → hoje aliado";
      if (!p.isAliado && p.chapa2024 === "Rymes") nota += " → hoje contra";
      const deps = [p.depEst ? `Est: ${p.depEst}` : "", p.depFed ? `Fed: ${p.depFed}` : ""].filter(Boolean).join(" · ");
      return `
        <button class="ver" data-id="${p.id}">
          <span class="avatar" style="background:${avatarBg(p.nome)}; box-shadow:inset 0 0 0 2px ${col}">${p.photo ? `<img src="${p.photo}" alt="">` : esc(initials(p.nome))}</span>
          <div><strong>${esc(p.nome)}</strong><span>${esc(nota)}${deps ? " · " + esc(deps) : ""}</span></div>
          <b style="color:${col}">${fmt(p.votos2024)}v</b>
        </button>
      `;
    }).join("");
    $$(".ver", $("#ver-list")).forEach((b) => b.addEventListener("click", () => openDrawer(b.dataset.id)));

    // Deputados agrupados
    const groupDeps = (field) => {
      const mapDep = {};
      rede.forEach((p) => {
        const d = (p[field] || "").trim();
        if (!d) return;
        if (!mapDep[d]) mapDep[d] = { nome: d, pessoas: [], votos: 0 };
        mapDep[d].pessoas.push(p.nome);
        mapDep[d].votos += p.votos2024 || 0;
      });
      return Object.values(mapDep).sort((a, b) => b.votos - a.votos);
    };

    const est = groupDeps("depEst");
    const fed = groupDeps("depFed");

    $("#deps").innerHTML = `
      <div class="panel" style="padding:16px">
        <div class="panel-h" style="margin-bottom:8px"><h3>Deputado Estadual</h3><span>da base</span></div>
        ${est.map((d) => `
          <div class="dep">
            <strong>${esc(d.nome)}</strong>
            <b>${fmt(d.votos)}v</b>
            <span>${esc(d.pessoas.join(", "))}</span>
          </div>
        `).join("")}
      </div>
      <div class="panel" style="padding:16px">
        <div class="panel-h" style="margin-bottom:8px"><h3>Deputado Federal</h3><span>da base</span></div>
        ${fed.map((d) => `
          <div class="dep">
            <strong>${esc(d.nome)}</strong>
            <b>${fmt(d.votos)}v</b>
            <span>${esc(d.pessoas.join(", "))}</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  // ---------- View 6: Entrada via WhatsApp ----------
  const WA_PRESETS = [
    {
      id: "wa-leudo",
      icon: "i-user",
      titulo: "Alvo livre avançou + foto",
      sub: "Leudo Caetano (ex-PP, 151v) aceitou conversar na Sede",
      sender: "Coordenação · Núcleo",
      hasPhoto: true,
      msg: "Conversei agora com Leudo Caetano na Sede. Tá livre e topou sentar com a gente sexta. Segue a foto e o zap dele: (82) 99914-2280.",
      extract: {
        personId: "p150", // matched dynamically by name
        matchName: "Leudo Caetano",
        povoado: "Sede (Cidade)",
        fone: "(82) 99914-2280",
        etapa: "em_conversa",
        obs: "Reunião marcada para sexta-feira na Sede.",
        tipo: "Atualização de alvo livre"
      }
    },
    {
      id: "wa-penedinho",
      icon: "i-mic",
      titulo: "Áudio de campo no Penedinho",
      sub: "Petrucio fechado + demanda de saúde noturna e estrada",
      sender: "Equipe Penedinho",
      hasAudio: true,
      msg: "Áudio 0:34 — Passei no Penedinho com Petrucio, ele fechou com a base. Disse que o pessoal lá cobra médico à noite na UBS quando a balsa para e patrol na vicinal. Zap dele (82) 99822-4105.",
      extract: {
        matchName: "Petrucio",
        povoado: "Penedinho",
        fone: "(82) 99822-4105",
        etapa: "fechado",
        obs: "Demanda do povoado: médico noturno na UBS e recuperação da vicinal.",
        tipo: "Confirmação + demanda territorial"
      }
    },
    {
      id: "wa-ceu",
      icon: "i-img",
      titulo: "Nova liderança em povoado descoberto",
      sub: "Cadastrando Dona Socorro no Céu (tinha só 1 nome)",
      sender: "Articulação Rural",
      hasPhoto: true,
      msg: "Visitamos o povoado Céu hoje. Dona Socorro da Associação fechou para coordenar a reunião das mulheres lá. Contato: (82) 99610-3340.",
      extract: {
        matchName: "Dona Socorro da Associação",
        povoado: "Céu",
        fone: "(82) 99610-3340",
        etapa: "fechado",
        obs: "Liderança comunitária · coordena reunião de mulheres no Céu.",
        tipo: "Novo cadastro na rede"
      }
    }
  ];

  function parseFreeMessage(text) {
    const rede = getRede();
    const nt = norm(text);

    // Try matching existing person by longest name match
    let matched = null;
    const sorted = rede.slice().sort((a, b) => b.nome.length - a.nome.length);
    for (const p of sorted) {
      const pn = norm(p.nome);
      if (pn.length >= 4 && nt.includes(pn)) { matched = p; break; }
    }

    // Phone extraction
    const phoneMatch = text.match(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?9?\d{4}[-.\s]?\d{4}/);
    const fone = phoneMatch ? phoneMatch[0].trim() : "";

    // Povoado extraction
    let povoado = "";
    for (const pv of DATA.povoados) {
      const short = norm(pv.nome).replace(/\s*\(.*\)/, "");
      if (nt.includes(norm(pv.nome)) || nt.includes(short) || (pv.nome === "Sede (Cidade)" && nt.includes("cidade"))) {
        povoado = pv.nome;
        break;
      }
    }

    // Stage intent
    let etapa = "em_conversa";
    if (/fechou|fechado|alinhou|confirmou|t[aá]\s+com\s+a\s+gente/.test(nt)) etapa = "fechado";
    else if (/contra|kayro|antonino|oposi/.test(nt)) etapa = "adversario";
    else if (/livre|alvo/.test(nt)) etapa = "alvo";

    let nome = matched ? matched.nome : "Novo contato de campo";
    if (!matched) {
      const mName = text.match(/(?:com|cadastro|lideran[cç]a|dona|seu)\s+([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Úa-zà-ú]+){0,2})/);
      if (mName) nome = mName[1].trim();
    }

    return {
      matchedId: matched ? matched.id : null,
      matchName: nome,
      povoado: povoado || (matched ? matched.povoado : ""),
      fone: fone || (matched ? matched.fone : ""),
      etapa,
      obs: text.trim(),
      tipo: matched ? "Atualização de ficha existente" : "Novo registro detectado"
    };
  }

  function renderWhatsapp() {
    if (!waMessages.length) {
      waMessages = [
        { dir: "in", who: "Coordenação Geral", time: "18:42", text: "Pessoal, tudo que acontecer na rua manda aqui: nome da liderança, povoado, foto e telefone." },
        { dir: "in", who: "PULSO", bot: true, time: "18:42", text: "Canal ativo. Toda mensagem passa por leitura e revisão antes de atualizar o álbum." }
      ];
    }
    renderWaChat();

    const preEl = $("#wa-presets");
    preEl.innerHTML = WA_PRESETS.map((pr, idx) => `
      <button class="preset" data-preset="${idx}">
        <span class="ico-box"><svg class="ico"><use href="#${pr.icon}"/></svg></span>
        <div><strong>${esc(pr.titulo)}</strong><span>${esc(pr.sub)}</span></div>
      </button>
    `).join("");
    $$(".preset", preEl).forEach((b) => {
      b.addEventListener("click", () => runWaPreset(WA_PRESETS[Number(b.dataset.preset)]));
    });

    if (!$("#wa-form")._bound) {
      $("#wa-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const txt = $("#wa-text").value.trim();
        if (!txt) return;
        $("#wa-text").value = "";
        waMessages.push({ dir: "out", who: "Você (campo)", time: nowTimeStr().split(" ")[1], text: txt });
        renderWaChat();
        const ex = parseFreeMessage(txt);
        waPendingExtract = ex;
        renderExtract();
      });
      $("#wa-form")._bound = true;
    }

    renderExtract();
    renderWaLog();
  }

  function runWaPreset(pr) {
    const rede = getRede();
    const matched = rede.find((p) => norm(p.nome) === norm(pr.extract.matchName));
    waMessages.push({
      dir: "in",
      who: pr.sender,
      time: nowTimeStr().split(" ")[1],
      text: pr.msg,
      hasPhoto: pr.hasPhoto,
      hasAudio: pr.hasAudio
    });
    renderWaChat();
    waPendingExtract = {
      ...pr.extract,
      matchedId: matched ? matched.id : null
    };
    renderExtract();
  }

  function renderWaChat() {
    const box = $("#wa-chat");
    box.innerHTML = waMessages.map((m) => `
      <div class="msg ${m.dir} ${m.bot ? "bot" : ""}">
        ${m.who && m.dir === "in" ? `<span class="who">${esc(m.who)}</span>` : ""}
        ${m.hasPhoto ? `<div class="ph">Foto anexada no grupo</div>` : ""}
        ${m.hasAudio ? `<div class="audio">▶ <i></i> <span style="font-size:11px;color:#8696A0">0:34</span></div>` : ""}
        <div>${esc(m.text)}</div>
        <span class="t">${esc(m.time)}</span>
      </div>
    `).join("");
    box.scrollTop = box.scrollHeight;
  }

  function renderExtract() {
    const box = $("#extract");
    if (!waPendingExtract) {
      box.innerHTML = `
        <div class="extract-h"><strong><svg class="ico" style="color:var(--ouro)"><use href="#i-spark"/></svg> Leitura PULSO aguardando mensagem</strong><span>revisão humana</span></div>
        <div class="extract-body"><p class="note">Clique em um dos cenários acima ou escreva uma mensagem no celular ao lado para ver a ficha sendo extraída antes de gravar na rede.</p></div>
      `;
      return;
    }

    const ex = waPendingExtract;
    const et = ETAPAS[ex.etapa] || ETAPAS.em_conversa;
    box.innerHTML = `
      <div class="extract-h">
        <strong><svg class="ico" style="color:var(--ouro)"><use href="#i-spark"/></svg> ${esc(ex.tipo)}</strong>
        <span class="seal" style="color:${et.color}">${esc(et.label)}</span>
      </div>
      <div class="extract-body">
        <div class="ex-grid">
          <div><span>Pessoa identificada</span><b>${esc(ex.matchName)}</b></div>
          <div><span>Povoado</span><b>${esc(ex.povoado || "Definir na revisão")}</b></div>
          <div><span>Telefone / WhatsApp</span><b>${esc(ex.fone || "Não informado")}</b></div>
          <div><span>Novo status</span><b>${esc(et.label)}</b></div>
        </div>
        <p class="note" style="margin-top:12px"><strong>Registro:</strong> ${esc(ex.obs)}</p>
        <div class="ex-actions">
          <button class="btn btn-gold" id="ex-confirm" type="button">Confirmar e gravar na rede</button>
          <button class="btn btn-ghost" id="ex-discard" type="button">Descartar</button>
        </div>
      </div>
    `;

    $("#ex-discard", box).addEventListener("click", () => {
      waPendingExtract = null;
      renderExtract();
    });

    $("#ex-confirm", box).addEventListener("click", () => {
      let personId = ex.matchedId;
      if (personId) {
        const existing = getPerson(personId);
        const mergedObs = existing && existing.obs && !existing.obs.includes(ex.obs) ? `${existing.obs} · ${ex.obs}` : ex.obs;
        updatePerson(personId, {
          etapa: ex.etapa,
          povoado: ex.povoado || (existing ? existing.povoado : ""),
          fone: ex.fone || (existing ? existing.fone : ""),
          obs: mergedObs
        }, `Via WhatsApp: ${ex.obs}`);
      } else {
        const created = addPerson({
          nome: ex.matchName,
          povoado: ex.povoado,
          fone: ex.fone,
          etapa: ex.etapa,
          obs: ex.obs
        }, `Cadastrado via WhatsApp: ${ex.obs}`);
        personId = created.id;
      }

      EDITS.waLog.unshift({
        personId,
        nome: ex.matchName,
        resumo: `${ETAPAS[ex.etapa].label}${ex.povoado ? " · " + ex.povoado : ""}`,
        at: nowTimeStr()
      });
      saveEdits();

      waMessages.push({
        dir: "in",
        bot: true,
        who: "PULSO · Confirmado",
        time: nowTimeStr().split(" ")[1],
        text: `Ficha de ${ex.matchName} gravada (${ETAPAS[ex.etapa].label}). Álbum, funil e mapa atualizados.`
      });
      waPendingExtract = null;
      renderWaChat();
      renderExtract();
      renderWaLog();
    });
  }

  function renderWaLog() {
    const logEl = $("#log-list");
    if (!EDITS.waLog.length) {
      logEl.innerHTML = "";
      return;
    }
    logEl.innerHTML = EDITS.waLog.slice(0, 6).map((item) => `
      <div class="log-item">
        <i></i>
        <div><strong>${esc(item.nome)}</strong> · ${esc(item.resumo)}</div>
        <div style="display:flex; gap:8px; align-items:center">
          <span>${esc(item.at)}</span>
          <button class="btn btn-sm" data-open-id="${item.personId}">Abrir ficha</button>
        </div>
      </div>
    `).join("");
    $$("[data-open-id]", logEl).forEach((b) => b.addEventListener("click", () => openDrawer(b.dataset.openId)));
  }

  // ---------- Photo Upload (Canvas compression) ----------
  function bindPhotoInput() {
    const inp = $("#photo-input");
    inp.addEventListener("change", () => {
      const file = inp.files && inp.files[0];
      if (!file || !photoTargetId) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 420;
          const scale = Math.min(1, maxW / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          updatePerson(photoTargetId, { photo: dataUrl }, "Foto anexada à ficha");
          inp.value = "";
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ---------- App Bootstrap ----------
  let bootstrapped = false;
  function bootstrapApp() {
    if (!bootstrapped) {
      bootstrapped = true;

      $$(".nav-btn[data-view]").forEach((btn) => {
        btn.addEventListener("click", () => switchView(btn.dataset.view));
      });

      window.addEventListener("hashchange", () => {
        const h = location.hash.replace("#", "");
        if (VIEW_TITLES[h] && h !== currentView) switchView(h);
      });

      $("#menu-btn").addEventListener("click", () => {
        $("#rail").classList.toggle("on");
        $("#scrim").classList.toggle("on");
      });

      $("#scrim").addEventListener("click", () => {
        closeDrawer();
        $("#rail").classList.remove("on");
        $("#scrim").classList.remove("on");
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeDrawer();
      });

      $("#btn-reset").addEventListener("click", async () => {
        if (!confirm("Restaurar os dados originais da planilha e do PDF neste navegador?")) return;
        localStorage.removeItem(STORAGE_KEY);
        EDITS = { byId: {}, added: [], waLog: [] };
        const code = sessionStorage.getItem(SESSION_KEY);
        if (code) DATA = await decryptVault(code);
        refreshAll("Dados originais restaurados");
      });

      $("#btn-logout").addEventListener("click", () => {
        sessionStorage.removeItem(SESSION_KEY);
        $("#app").hidden = true;
        $("#lock").hidden = false;
        $("#lock-code").value = "";
        $("#lock-code").focus();
      });

      bindPhotoInput();
    }

    updateClockDisplays();
    $("#tag-album").textContent = getRede().length;
    const h = location.hash.replace("#", "");
    switchView(VIEW_TITLES[h] ? h : "comando");
  }

  // ---------- Init ----------
  document.addEventListener("DOMContentLoaded", () => {
    $("#lock-form").addEventListener("submit", (e) => {
      e.preventDefault();
      unlockWithCode($("#lock-code").value, false);
    });

    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      unlockWithCode(saved, true);
    } else {
      $("#lock-code").focus();
    }
  });
})();
