/* PULSO · as contas de Francelino Amaro, prontas para as versões 1, 2 e 3 da página.
   Nenhum número é digitado aqui, com uma exceção marcada (o total de 2012): tudo sai de
   uniao-dos-palmares-data.js, com a mesma lógica do script de francelino-amaro.html.
   Carregar antes: uniao-dos-palmares-data.js e cidade.js. Resultado em window.FRANCELINO. */
window.FRANCELINO = (() => {
  const { N, P, S, SP, key, acentua, escola, eleito, noLocal } = PULSO;
  const D = window.UNIAO_DOS_PALMARES_DATA, E = D.eleicoes, H = D.historico, ver = E.vereador2024;
  const ANOS = ["2016", "2020", "2024"], NR = H["2024"].nr;
  const eu = ver.cands.find((c) => c.nr === NR), eleitos = ver.cands.filter(eleito);
  const pref = E.prefeito2024.cands.find((c) => c.partido === eu.partido), gov = E.governador2026.cands.find((c) => key(c.nome) === "JHC");
  // 2012: total da cidade em votacao_candidato_munzona_2012 (TSE), digitado como na página atual; não há votação por escola
  const V2012 = { votos: 330, posicao: 33 };

  /* Uma linha por escola, da mais forte para a mais fraca em 2024.
     h[ano] = { v: votos, val: válidos na escola, p: % dos válidos } ou null quando a escola não teve urna. */
  const escolas = D.locais.map((l) => {
    const x = noLocal(ver, l.id), d = x.de(NR), r = { id: l.id, nome: escola(l.nome), bairro: acentua(l.bairro), end: l.end, lat: l.lat, lng: l.lng, aptos26: l.aptos26, votos: d.votos, pct: d.pct, pos: d.pos, h: {} };
    for (const a of ANOS) {
      const val = H[a].validos_local[l.id];
      r.h[a] = val ? { v: H[a].secoes.filter((s) => s.local === l.id).reduce((s, q) => s + q.votos, 0), val } : null;
      if (r.h[a]) r.h[a].p = (r.h[a].v / val) * 100;
    }
    r.dif = r.h["2020"] ? r.votos - r.h["2020"].v : null; // null: sem urna em 2020
    r.pref = noLocal(E.prefeito2024, l.id).de(pref.nr);
    r.gov = noLocal(E.governador2026, l.id).de(gov.nr);
    r.lider = { nome: acentua(x.lista[0].nome), partido: x.lista[0].partido, votos: x.lista[0].votos };
    return r;
  }).sort((a, b) => b.votos - a.votos);
  const forte = escolas[0];

  /* A lista do partido e o que faltou */
  const pl = ver.cands.filter((c) => c.partido === eu.partido), dono = pl.find(eleito), suplencia = pl.indexOf(eu);
  const falta = dono.votos - eu.votos + 1;
  const porPartido = {};
  for (const id in ver.locais) for (const nr in ver.locais[id]) if (!["95", "96", "97"].includes(nr)) porPartido[nr.slice(0, 2)] = (porPartido[nr.slice(0, 2)] || 0) + ver.locais[id][nr];
  const votosPL = porPartido[NR.slice(0, 2)], quociente = Math.round(ver.validos / eleitos.length), minimo = Math.ceil(quociente * 0.2);
  // última cadeira distribuída por média: 8ª do MDB. Para tomá-la, a média do PL com 2 cadeiras teria de passar essa.
  const mdb = eleitos.filter((c) => c.partido === "MDB").length, votosPara2 = Math.floor((porPartido["15"] / mdb) * 2) + 1;

  // Escola que cedeu seções em 2024 é comparada junto com a que recebeu
  const JUNTA = { "21-2003": "21-1040", "21-1996": "21-1368" }, grupo = {};
  for (const r of escolas) { const g = (grupo[JUNTA[r.id] || r.id] ||= { ids: [], nomes: [], v20: 0, v24: 0 }); JUNTA[r.id] ? (g.nomes.push(r.nome), g.ids.push(r.id)) : (g.nomes.unshift(r.nome), g.ids.unshift(r.id)); g.v24 += r.votos; g.v20 += r.h["2020"]?.v || 0; }
  const variacao = Object.values(grupo).map((g) => ({ ...g, nome: g.nomes.join(" + "), d: g.v24 - g.v20 })).sort((a, b) => a.d - b.d);

  const pessoa = (c, i) => ({ nr: c.nr, nome: acentua(c.nome), partido: c.partido, votos: c.votos, eleito: eleito(c), eu: c === eu, suplencia: eleito(c) ? null : i });
  const cadeiras = {}; eleitos.forEach((c) => (cadeiras[c.partido] = (cadeiras[c.partido] || 0) + 1));

  return {
    nome: "Francelino Amaro", cidade: "União dos Palmares", uf: "AL", partido: eu.partido, numero: NR,
    papel: `${suplencia}º suplente do ${eu.partido} na Câmara de União dos Palmares`, suplencia,
    // as quatro eleições: { ano, votos, posicao }
    eleicoes: [{ ano: "2012", ...V2012 }, ...ANOS.map((a) => ({ ano: a, votos: H[a].votos, posicao: H[a].posicao }))],
    votos: { 2012: V2012.votos, 2016: H["2016"].votos, 2020: H["2020"].votos, 2024: eu.votos },
    anos: ANOS, escolas, forte, porId: Object.fromEntries(escolas.map((r) => [r.id, r])),
    variacao, // 2020 → 2024 com as escolas divididas somadas, da maior queda para a maior alta
    secoesFortes: H["2024"].secoes.map((q) => ({ ...q, escola: escolas.find((r) => r.id === q.local).nome, p: (q.votos / q.comp) * 100 })).sort((a, b) => b.p - a.p).slice(0, 8),
    conta: { falta, falta20: dono.votos - H["2020"].votos + 1, alvo: dono.votos + 1, dono: pessoa(dono, 0), votosPL, votosPara2, faltaPartido: votosPara2 - votosPL, quociente, minimo, faltaMinimo: minimo - eu.votos, validos: ver.validos },
    lista: pl.map(pessoa), // candidatos do PL em 2024, do mais votado ao menos votado
    eleitos: eleitos.map(pessoa), cadeiras: Object.entries(cadeiras).sort((a, b) => b[1] - a[1]).map(([partido, n]) => ({ partido, n })),
    campo: { pref: { nome: acentua(pref.nome), votos: pref.votos }, gov: { nome: acentua(gov.nome), votos: gov.votos, pct: (gov.votos / E.governador2026.validos) * 100 }, porCem: (eu.votos / pref.votos) * 100 },
    geo: D.geo, atualizado: D.meta.atualizado, aptos2026: D.meta.aptos2026,

    // Trajetória: só o que tem fonte publicada, com o mesmo texto da página atual
    trajetoria: [
      { forte: "Diretor-técnico da Ilumina Maceió", resto: ", a autarquia de iluminação pública da capital.", fonte: "O Alagoano, 28/08/2026", url: "https://oalagoano.com.br/noticias/2026/08/28/20691-de-uniao-dos-palmares-a-maceio-francelino-amaro-relembra-trajetoria-e-desafios-na-gestao-publica" },
      { forte: "Secretário de Turismo, Esporte e Lazer de Maceió", resto: ", de agosto a novembro de 2022.", fonte: "GazetaWeb, 18/11/2022", url: "https://www.gazetaweb.com/blogs/edivaldo-junior/trade-emplaca-novo-secretario-do-turismo-em-maceio" },
      { forte: "Ex-secretário de Infraestrutura de União dos Palmares.", resto: "", fonte: "BR104", url: "https://www.br104.com.br/br-360/francelino-amaro-e-o-entrevistado-desta-quinta-feira-no-br360/" },
      { forte: "Admitiu disputar um novo cargo", resto: " em entrevista de agosto de 2026.", fonte: "O Alagoano, 28/08/2026", url: "https://oalagoano.com.br/noticias/2026/08/28/20693-francelino-amaro-admite-possibilidade-de-disputar-cargo-politico-estou-pronto-e-preparado" },
    ],
    notas: {
      urnas: "O Colégio Adventista e a Creche Tia Suzete só receberam urnas em 2024. As seções do Adventista vieram da Jairo Correia Viana e as da Tia Suzete, da Rocha Cavalcante: parte da queda nessas duas escolas é mudança de endereço das urnas.",
      conta: `Quociente eleitoral de 2024: ${N(quociente)} votos (${N(ver.validos)} válidos ÷ ${eleitos.length} cadeiras). A conta mostra o que aconteceu em 2024 e não é previsão: em outra eleição mudam os votos, os partidos e os candidatos.`,
      fontes: "TSE — Dados Abertos (votação por seção, candidaturas e locais de votação) · IBGE — malha municipal. % dos válidos = votos do candidato sobre votos nominais e de legenda, sem brancos e nulos.",
      porEscola2012: "De 2012 há só o total da cidade; a votação por escola começa em 2016.",
    },
    f: { N, P, S, SP },
  };
})();
