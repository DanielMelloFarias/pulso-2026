/* PULSO · versão 2 · textos do corredor e das salas de leitura. Todo número vem de window.FRANCELINO. */
(() => {
  const F = window.FRANCELINO, { N, P, S } = F.f, esc = PULSO.esc, $ = (q) => document.querySelector(q), C = F.conta, el = F.eleicoes;
  const NUM = ['zero', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'], ext = (n) => NUM[n] || N(n), cap = (s) => s[0].toUpperCase() + s.slice(1);
  const e = (l) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`, dono = esc(C.dono.nome);
  const prim = F.lista.find((c) => c.suplencia === 1);
  const seta = '<svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

  /* ---------- o corredor ---------- */
  const ILUSTRA = 'Espaço ilustrativo, criado para esta leitura. Não reproduz o prédio da Câmara.';
  const maior = Math.max(...el.map((x) => x.votos));
  const frase = (x, i) => {
    if (!i) return F.notas.porEscola2012; const a = el[i - 1], d = x.votos - a.votos, q = N(Math.abs(d));
    if (d > 0) return `${q} a mais que em ${a.ano}.${x.votos === maior ? ' É a maior votação das quatro.' : ''}`;
    if (x.posicao === a.posicao) return `${q} a menos que em ${a.ano}, na mesma posição. O tamanho se manteve.`;
    return `${q} a menos que em ${a.ano}. As lâmpadas apagadas no painel são essa diferença.`;
  };
  const metade = (ano) => { const l = F.escolas.filter((r) => r.h[ano]).sort((a, b) => b.h[ano].v - a.h[ano].v), t = l.reduce((s, r) => s + r.h[ano].v, 0); let s = 0, k = 0; while (s * 2 < t) s += l[k++].h[ano].v; return { l, k }; };
  const painel = (i) => `<h2><span class="num">${N(el[i].votos)}</span> votos em ${el[i].ano}</h2><p class="lugar">${el[i].posicao}º lugar na cidade</p><p>${frase(el[i], i)}</p>`;
  const parede = (ano) => { const { l, k } = metade(ano); return `<h2>${cap(ext(k))} escolas deram metade dos votos de ${ano}</h2><p>${e(l.slice(0, k).map((r) => `${esc(r.nome)} (${r.h[ano].v})`))}.</p><p class="dica">Cada ponto no quadro é um voto.<span class="so-3d"> Abra um quadro para ver a escola nos três anos.</span></p><button type="button" class="botao" data-lista="${ano}">Lista das escolas</button>`; };
  const umPL = F.cadeiras.find((c) => c.partido === F.partido).n;
  const L = [
    ['entrada', `<h1>${esc(F.nome).replace(' ', ' <br>')}</h1><p class="papel">${F.papel}</p><p>As quatro votações para vereador, de ${el[0].ano} a ${el.at(-1).ano}, numa caminhada. Cada lâmpada acesa é um voto.</p><a class="botao" href="#p1" data-vai="1">Entrar no corredor${seta}</a><p class="aviso">${ILUSTRA}</p>`],
    ['painel', painel(0)], ['painel', painel(1)], ['quadros', parede('2016')], ['painel', painel(2)], ['quadros', parede('2020')], ['painel', painel(3)], ['quadros', parede('2024')],
    ['plenario', `<h2>${F.eleitos.length} cadeiras, ${umPL === 1 ? 'uma' : ext(umPL)} do ${F.partido}</h2><p>A cadeira iluminada é a do ${F.partido}. Ficou com ${dono}, que teve ${N(C.dono.votos)} votos.</p><button type="button" class="botao" data-eleitos>Quem ocupa cada cadeira</button><p class="aviso">As cadeiras são os eleitos em 2024, segundo o TSE. ${ILUSTRA}</p>`],
    ['painel falta', `<h2>Faltaram <span class="num">${N(C.falta)}</span> votos</h2><p>Para passar ${dono} e ficar com a cadeira do ${F.partido} eram precisos ${N(C.alvo)}. São as lâmpadas desta parede: ${N(F.votos[2024])} acesas e ${N(C.falta)} só no contorno.</p>`],
    ['fim', `<h2>Com os votos de 2020, a distância seria de ${N(C.falta20)}</h2><p>Repetindo os ${N(F.votos[2020])} de 2020 contra os mesmos ${N(C.dono.votos)}. A cadeira também tinha outro caminho, pela soma do partido.</p><div class="acoes"><a class="botao" href="#contas">Ver a conta inteira${seta}</a><a class="texto" href="francelino-amaro">Tabela completa</a><a class="texto" href="uniao-dos-palmares">Raio-X da cidade</a></div>`],
  ];
  $('#legendas').innerHTML = L.map(([c, h], i) => `<div class="legenda ${c}" id="p${i}">${i ? `<img class="foto" alt="" data-src="assets/francelino-v2/parada-${i}.webp">` : ''}<div>${h}</div></div>`).join('');

  /* ---------- a conta da cadeira ---------- */
  $('#conta').innerHTML = `<h2 id="t-conta">Dois caminhos levavam à cadeira em 2024</h2>
    <div class="caminhos">
      <div class="um"><p class="cifra">${N(C.falta)}</p><h3>Votos próprios</h3><p>${dono} ficou com a cadeira do ${F.partido} com ${N(C.dono.votos)}. ${esc(F.nome)} teve ${N(F.votos[2024])}: para passar, faltaram ${N(C.falta)}. Com os ${N(F.votos[2020])} de 2020, faltariam ${N(C.falta20)}.</p>
        <div class="regua" role="img" aria-label="${N(F.votos[2024])} de ${N(C.alvo)} votos necessários"><i style="width:${(F.votos[2024] / C.alvo) * 100}%"></i><b style="left:${(F.votos[2020] / C.alvo) * 100}%"></b></div><p class="escala"><span>${N(F.votos[2024])} em 2024</span><span style="left:${(F.votos[2020] / C.alvo) * 100}%">${N(F.votos[2020])} em 2020</span><span>${N(C.alvo)} necessários</span></p></div>
      <div class="dois"><p class="cifra">${N(C.faltaPartido)}</p><h3>Votos do partido</h3><p>O ${F.partido} somou ${N(C.votosPL)} e fez uma cadeira. Com ${N(C.votosPara2)} teria levado também a última vaga distribuída.</p></div>
      <div class="tres"><p class="cifra">${N(C.faltaMinimo)}</p><h3>E o piso de cada candidato</h3><p>Essa segunda cadeira exigia ao menos ${N(C.minimo)} votos próprios, 20% do quociente eleitoral. Faltaram ${N(C.faltaMinimo)}.${prim.votos < C.minimo ? ` Com ${N(C.minimo)}, ele também passaria ${esc(prim.nome)}, primeiro suplente, que teve ${N(prim.votos)}.` : ''}</p></div>
    </div><p class="miudo">${F.notas.conta}</p>`;

  /* ---------- 2020 → 2024 ---------- */
  const V = F.variacao, mx = Math.max(...V.flatMap((v) => [v.v20, v.v24])), cai = V.filter((v) => v.d < 0), sobe = V.filter((v) => v.d > 0), tres = V.slice(0, 3), dTot = F.votos[2024] - F.votos[2020];
  $('#mudou').innerHTML = `<h2 id="t-mudou">Três pontos de votação explicam ${N(-tres.reduce((s, v) => s + v.d, 0))} dos ${N(-dTot)} votos a menos</h2>
    <p class="linha-fina">O voto encolheu em ${cai.length} dos ${V.length} pontos comparáveis e cresceu em ${sobe.length === 1 ? 'um, ' + esc(sobe[0].nomes[0]) : ext(sobe.length)}. A bolinha vazada é 2020, a cheia é 2024.</p>
    <ol class="trilhos">${V.map((v) => { const a = (v.v20 / mx) * 100, b = (v.v24 / mx) * 100; return `<li><span class="nome">${v.nomes.map(esc).join(' + ')}</span><span class="trilho" aria-hidden="true"><i style="left:${Math.min(a, b)}%;width:${Math.abs(a - b)}%"></i><b class="a" style="left:${a}%"></b><b class="b" style="left:${b}%"></b></span><span class="de"><span class="so-leitor">2020: </span>${N(v.v20)}<em> para </em><span class="so-leitor">2024: </span><strong>${N(v.v24)}</strong></span><span class="dif ${v.d > 0 ? 'mais' : ''}">${S(v.d) || '0'}</span></li>`; }).join('')}</ol>
    <p class="miudo">${F.notas.urnas}</p>`;

  /* ---------- as 18 escolas ---------- */
  $('#escolas').innerHTML = `<h2 id="t-escolas">As ${F.escolas.length} escolas, da mais forte para a mais fraca</h2><div class="rola"><table class="tabela"><thead><tr><th scope="col">Escola</th><th scope="col">2016</th><th scope="col">2020</th><th scope="col">2024</th><th scope="col">% dos válidos</th><th scope="col">Posição</th></tr></thead><tbody>${F.escolas.map((r) => `<tr><th scope="row">${esc(r.nome)}<small>${esc(r.bairro)}</small></th>${F.anos.map((a) => `<td data-r="${a}">${r.h[a] ? N(r.h[a].v) : '<span class="nada">sem urna</span>'}</td>`).join('')}<td data-r="% em 2024">${P(r.pct)}</td><td data-r="posição">${r.pos ? r.pos + 'º' : '–'}</td></tr>`).join('')}</tbody></table></div><p class="miudo">Porcentagem e posição são de 2024, dentro de cada escola.</p>`;

  /* ---------- trajetória, saída, rodapé ---------- */
  $('#trajetoria').innerHTML = `<h2 id="t-traj">Trajetória, só o que tem fonte publicada</h2><ul class="fatos">${F.trajetoria.map((t) => `<li><p><strong>${esc(t.forte)}</strong>${esc(t.resto)}</p><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.fonte)}</a></li>`).join('')}</ul>`;
  $('.saida').innerHTML = `<h2 id="t-saida">Para continuar</h2><div class="portas"><a href="francelino-amaro"><b>Tabela completa</b><span>Mapa, seções mais fortes e a lista do ${F.partido}</span></a><a href="uniao-dos-palmares"><b>Raio-X de ${esc(F.cidade)}</b><span>A cidade inteira, eleição por eleição</span></a><a href="#p0" data-vai="0"><b>Refazer a caminhada</b><span>Voltar para a entrada do corredor</span></a></div>`;
  $('#rodape').innerHTML = `<p>${esc(F.notas.fontes)}</p><p>${ILUSTRA} As cadeiras são os eleitos em 2024, segundo o TSE.</p><p>Atualizado em ${F.atualizado}.</p>`;
})();
