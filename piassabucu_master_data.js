/* PULSO · sala de Piaçabuçu.
   Nenhum voto é digitado aqui: tudo é calculado de piacabucu-data.js (TSE, gerado por build_cidade.py). */
const PIACABUCU_MASTER = (() => {
  const D = window.PIACABUCU_DATA, E = D.eleicoes, { noLocal, acentua } = window.PULSO;
  const NR = { rymes: "15", kayro: "11", antonino: "40" };
  const ROTULO = { rymes: "Rymes (MDB)", kayro: "Kayro (PP)", antonino: "Antonino (PSB)" };
  const COR = { rymes: "#10B981", kayro: "#2563EB", antonino: "#F59E0B", empate: "#94A3B8" };
  // O cadastro do TSE vem sem acento
  const ESCOLA = {
    "13-1015": "Correia Titara", "13-1066": "Padre Luís Barbosa Leite", "13-1040": "José Gonçalves",
    "13-1058": "Dep. João Beltrão Siqueira", "13-1031": "Faustino Vitor de Araújo", "13-1023": "Prof. Uilson Ferreira Costa"
  };

  // Votos por candidato -> valores, % dos válidos e quem venceu (ou empate)
  const placar = (v) => {
    const r = { rymes: v[NR.rymes] || 0, kayro: v[NR.kayro] || 0, antonino: v[NR.antonino] || 0 };
    r.validos = r.rymes + r.kayro + r.antonino;
    const ord = Object.keys(NR).sort((a, b) => r[b] - r[a]);
    r.pct = Object.fromEntries(ord.map((k) => [k, r.validos ? (r[k] / r.validos) * 100 : 0]));
    r.lider = r[ord[0]] === r[ord[1]] ? "empate" : ord[0];
    r.vencedor = r.lider === "empate" ? `Empate ${ROTULO[ord[0]].split(" ")[0]} e ${ROTULO[ord[1]].split(" ")[0]}` : ROTULO[r.lider];
    r.liderPct = r.pct[ord[0]];
    r.color = COR[r.lider];
    return r;
  };
  const verNome = Object.fromEntries(E.vereador2024.cands.map((c) => [c.nr, { nome: acentua(c.nome), partido: c.partido }]));

  const secoes = D.secoes2024.map((s) => ({
    secao: s.s, polo_id: s.local, escola: ESCOLA[s.local], aptos: s.aptos, comparecimento: s.comp, abstencao: s.aptos - s.comp,
    ...placar(s.pref), vereadores: s.ver.map(([nr, votos]) => ({ ...verNome[nr], votos }))
  }));

  const polos = [...D.locais].sort((a, b) => b.aptos24 - a.aptos24).map((l) => {
    const comp = noLocal(E.prefeito2024, l.id).total;
    return {
      id: l.id, nome: ESCOLA[l.id], bairro: l.bairro, endereco: `${acentua(l.end)} · ${l.bairro}`, coords: [l.lat, l.lng],
      secoes: l.secoes24, eleitores: l.aptos24, comparecimento: comp, abstencao: l.aptos24 - comp,
      ...placar(E.prefeito2024.locais[l.id]),
      vereadores_locais: noLocal(E.vereador2024, l.id).lista.slice(0, 3).map((c) => ({ nome: acentua(c.nome), partido: c.partido, votos: c.votos }))
    };
  });

  const vereadores = E.vereador2024.cands.filter((c) => /^Eleito/i.test(c.sit)).map((c) => {
    const forte = D.locais.map((l) => ({ l, d: noLocal(E.vereador2024, l.id).de(c.nr) })).sort((a, b) => b.d.pct - a.d.pct)[0];
    return { nome: acentua(c.nome), num: c.nr, partido: c.partido, votos: c.votos, pct: (c.votos / E.vereador2024.validos) * 100,
      escola_forte: ESCOLA[forte.l.id], forte_votos: forte.d.votos, forte_pct: forte.d.pct };
  });

  const cidade = { ...placar(Object.fromEntries(E.prefeito2024.cands.map((c) => [c.nr, c.votos]))), eleitores: D.meta.aptos2024, comparecimento: E.prefeito2024.comparecimento };
  cidade.abstencao = cidade.eleitores - cidade.comparecimento;

  return { D, E, cidade, polos, secoes, vereadores, COR };
})();

/* Demandas de EXEMPLO, para mostrar como a central funcionaria. Não vieram de atendimento real. */
const DEMANDAS_EXEMPLO = [
    {
      id: "DEM-01",
      polo_id: "peba",
      polo_nome: "Pontal do Peba",
      titulo: "Câmara Frigorífica para Colônia Z-14",
      categoria: "Pesca & Economia",
      descricao: "Pescadores artesanais demandam espaço climatizado público para armazenamento do pescado e camarão sem perdas financeiras.",
      prioridade: "Crítica",
      status: "Em Andamento",
      chamados_whatsapp: 42,
      bairro: "Vila dos Pescadores, Orla do Peba",
      data: "05/10/2026"
    },
    {
      id: "DEM-02",
      polo_id: "peba",
      polo_nome: "Pontal do Peba",
      titulo: "Pavimentação e Iluminação da Beira-Mar",
      categoria: "Infraestrutura & Turismo",
      descricao: "Moradores e pousadeiros cobram conclusão da iluminação LED e contenção das dunas no trecho norte da orla.",
      prioridade: "Alta",
      status: "Em Andamento",
      chamados_whatsapp: 38,
      bairro: "Avenida Beira Mar, Peba",
      data: "03/10/2026"
    },
    {
      id: "DEM-03",
      polo_id: "penedinho",
      polo_nome: "Povoado Penedinho",
      titulo: "Médico Residente 24h na UBS da Ribeira",
      categoria: "Saúde Pública",
      descricao: "Comunidade ribeirinha relata desassistência em emergências noturnas quando a balsa para Penedo já parou de operar.",
      prioridade: "Crítica",
      status: "Pendente",
      chamados_whatsapp: 67,
      bairro: "Vila Central do Penedinho",
      data: "06/10/2026"
    },
    {
      id: "DEM-04",
      polo_id: "penedinho",
      polo_nome: "Povoado Penedinho",
      titulo: "Recuperação da Estrada Vicinal Penedinho-Sede",
      categoria: "Infraestrutura",
      descricao: "Trechos de lamaçal dificultam escoamento da produção e passagem de ambulâncias no período chuvoso.",
      prioridade: "Alta",
      status: "Em Andamento",
      chamados_whatsapp: 51,
      bairro: "Estrada da Ribeira",
      data: "02/10/2026"
    },
    {
      id: "DEM-05",
      polo_id: "centro",
      polo_nome: "Centro Histórico",
      titulo: "Reforma e Padronização do Mercado Público",
      categoria: "Comércio Local",
      descricao: "Feirantes reivindicam cobertura moderna, banheiros higienizados e boxes organizados para pescado e verduras.",
      prioridade: "Alta",
      status: "Em Andamento",
      chamados_whatsapp: 54,
      bairro: "Praça São Francisco, Centro",
      data: "04/10/2026"
    },
    {
      id: "DEM-06",
      polo_id: "centro",
      polo_nome: "Centro Histórico",
      titulo: "Regularização do Abastecimento de Água Casal",
      categoria: "Saneamento & Água",
      descricao: "Falta de água crônica nos fins de semana afeta comércios e residências da parte alta da sede.",
      prioridade: "Crítica",
      status: "Pendente",
      chamados_whatsapp: 61,
      bairro: "Rua do Cemitério e Alto da Sé",
      data: "05/10/2026"
    },
    {
      id: "DEM-07",
      polo_id: "brasilia",
      polo_nome: "Bairro Brasília",
      titulo: "Drenagem de Águas Pluviais na Rua São José",
      categoria: "Infraestrutura Urbana",
      descricao: "Alagamentos recorrentes invadem residências durante temporais devido à falta de manilhas de escoamento.",
      prioridade: "Crítica",
      status: "Em Andamento",
      chamados_whatsapp: 58,
      bairro: "Rua São José e Trav. Brasília",
      data: "01/10/2026"
    },
    {
      id: "DEM-08",
      polo_id: "brasilia",
      polo_nome: "Bairro Brasília",
      titulo: "Creche em Tempo Integral para Mães Trabalhadoras",
      categoria: "Educação Infantil",
      descricao: "Mães que trabalham no comércio da sede e no pescado solicitam abertura de 80 vagas na creche local.",
      prioridade: "Alta",
      status: "Pendente",
      chamados_whatsapp: 43,
      bairro: "Conjunto Padre Luís",
      data: "03/10/2026"
    },
    {
      id: "DEM-09",
      polo_id: "potengy",
      polo_nome: "Potengy & Várzea",
      titulo: "Manutenção da Bomba de Irrigação dos Rizicultores",
      categoria: "Agricultura / Várzea",
      descricao: "Associação dos Plantadores de Arroz cobra socorro para a bomba d'água principal do canal de inundação das lavouras.",
      prioridade: "Crítica",
      status: "Resolvido",
      chamados_whatsapp: 49,
      bairro: "Várzea do Rio São Francisco",
      data: "04/10/2026"
    },
    {
      id: "DEM-10",
      polo_id: "potengy",
      polo_nome: "Potengy & Várzea",
      titulo: "Linha de Ônibus Escolar Pontual para o Ensino Médio",
      categoria: "Transporte Escolar",
      descricao: "Estudantes do turno matutino que se deslocam até a E.E. Correia Titara sofrem com atrasos frequentes do veículo.",
      prioridade: "Alta",
      status: "Em Andamento",
      chamados_whatsapp: 33,
      bairro: "Povoado Potengy",
      data: "02/10/2026"
    },
    {
      id: "DEM-11",
      polo_id: "retiro",
      polo_nome: "Retiro & Pixaim",
      titulo: "Poços Artesianos para Pequenos Criadores",
      categoria: "Segurança Hídrica",
      descricao: "Produtores rurais familiares necessitam de perfuração de 2 novos poços para mitigar a estiagem nos pastos.",
      prioridade: "Alta",
      status: "Em Andamento",
      chamados_whatsapp: 39,
      bairro: "Estrada do Pixaim, Zona Rural",
      data: "04/10/2026"
    },
    {
      id: "DEM-12",
      polo_id: "retiro",
      polo_nome: "Retiro & Pixaim",
      titulo: "Pavimentação Asfáltica da Rota para Feliz Deserto",
      categoria: "Integração Regional",
      descricao: "Comunidade pleiteia junto ao Governo Estadual inclusão da via no programa Pró-Estrada Alagoas.",
      prioridade: "Alta",
      status: "Pendente",
      chamados_whatsapp: 36,
      bairro: "Ligação Retiro - Feliz Deserto",
      data: "01/10/2026"
    }
  ];
