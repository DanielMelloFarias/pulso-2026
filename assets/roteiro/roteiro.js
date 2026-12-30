/* PULSO · roteiro: os dois formatos de página, cena por cena, e a lista do que pedir */
(() => {
  const $ = (id) => document.getElementById(id);
  const F = {
    lideranca: { url: "francelino-amaro-v4", ver: "Ver a página de liderança inteira", lede: "Para a página de uma liderança, envie esta lista antes da primeira conversa. O que é público nós buscamos.", titulo: "Para montar a sua página no PULSO, precisamos de:",
      fio: "Começa no mapa da cidade, desce até a escola, mostra o que mudou, explica a cadeira, apresenta a pessoa e termina com todos os votos à mostra.",
      cenas: [
        ["A história no mapa", "Como a votação andou, eleição por eleição?", "votos do TSE e mapa dos bairros.", "historia", "Mapa da cidade com o número de votos em cada escola"],
        ["Escola por escola", "Onde estão os votos?", "votos do TSE e endereço de cada local de votação.", "escolas", "Mapa com uma escola escolhida e a comparação com a eleição anterior"],
        ["O que mudou", "Onde cresceu e onde caiu desde a última eleição?", "votos do TSE, com as mesmas escolas comparadas.", "mudou", "Lista de escolas com os votos de 2020 e de 2024 ligados por uma linha"],
        ["A cadeira", "Quantos votos faltaram para a vaga?", "resultado oficial e regra de distribuição das vagas.", "cadeira", "O número 415 em destaque: votos que faltaram no próprio nome"],
        ["O mural", "O que esta pessoa já fez na vida pública?", "documentos públicos, notícias e fotos com autorização.", "mural", "Dois quadros com fotos numa parede de museu"],
        ["Todos os votos", "Dá para conferir tudo?", "votos do TSE, em gráfico e em tabela.", "votos", "Escolas em ordem de votação, com um risco para cada voto"],
      ],
      itens: ["Nome usado na urna e cidade.", "Eleições que já disputou, com o partido de cada uma.", "Fotos com data e autorização de uso.", "Cargos, projetos e obras, com documento, link ou data.", "Assuntos que pedem cuidado ou não devem aparecer.", "Se a página terá contato e quem aprova a versão final."] },
    camara: { url: "camara-uniao-dos-palmares", ver: "Ver a Câmara virtual inteira", lede: "Para a Câmara de uma cidade, os papéis da própria Casa preenchem o que não está na internet.", titulo: "Para montar a Câmara virtual da cidade no PULSO, precisamos de:",
      fio: "Começa na porta de entrada, vai ao plenário, percorre a galeria dos presidentes e as salas das comissões, acompanha cada pessoa no tempo e termina no que ainda falta encontrar.",
      cenas: [
        ["A planta", "Que Casa é esta?", "Regimento Interno e resultados do TSE. Desenho ilustrativo.", "planta", "Planta da Câmara com o plenário, a galeria e as salas"],
        ["O plenário", "Quem se sentou aqui em cada eleição?", "resultados do TSE e do TRE.", "plenario", "Plenário visto de cima, com o rosto e o nome de cada pessoa"],
        ["Os presidentes", "Quem comandou a Casa?", "atas, notícias e a página oficial da Câmara.", "presidentes", "Dois quadros da galeria dos presidentes"],
        ["As comissões", "Por onde um projeto passa, e com quem?", "Regimento Interno, atas e notícias.", "comissoes", "Duas salas de comissão acesas e uma apagada, sem registro"],
        ["As trajetórias", "Quem ficou e quem voltou?", "a lista de pessoas eleitas em cada ano.", "trajetorias", "Linha do tempo com os mandatos de cada pessoa"],
        ["O arquivo", "O que ainda falta encontrar?", "cada registro localizado, com o link.", "arquivo", "Faixas que mostram os anos com registro e os anos sem registro"],
      ],
      itens: ["Cidade e nome oficial da Câmara.", "Atas de posse e de eleição da Mesa, desde a mais antiga.", "Nomeação das comissões em cada biênio.", "Regimento Interno em vigor.", "Fotos antigas, com data, origem e autorização de uso.", "Quem confere os nomes dentro da própria Casa."] },
  };
  const abre = (k) => {
    const f = F[k]; document.querySelectorAll(".segm button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.f === k));
    $("lista").innerHTML = f.cenas.map(([t, p, d, a, alt], i) => `<li class="cena-li"><a class="cena" href="${f.url}#${a}"><span class="no" aria-hidden="true">${i + 1}</span><span class="tela"><img src="assets/roteiro/${k}-${i + 1}.webp" width="960" height="576" alt="${alt}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></span><span class="q">${t}</span><span class="p">${p}</span><span class="f">Fonte: ${d}</span></a></li>`).join("");
    $("fio").textContent = f.fio; $("ver").href = f.url; $("ver").textContent = f.ver; $("p-lede").textContent = f.lede; $("itens").innerHTML = f.itens.map((t, i) => `<li><b>${i + 1}</b><span>${t}</span></li>`).join(""); $("aviso").textContent = "";
    $("copia").onclick = async () => { const txt = `*${f.titulo}*\n\n${f.itens.map((t, i) => `${i + 1}. ${t}`).join("\n")}\n\nExemplo no ar: https://pulso-2026.vercel.app/${f.url}`; try { await navigator.clipboard.writeText(txt); $("aviso").textContent = "Lista copiada. É só colar na conversa."; } catch { $("aviso").textContent = "Não foi possível copiar por aqui. Selecione a lista e copie."; } };
  };
  document.querySelector(".segm").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { abre(b.dataset.f); history.replaceState(null, "", b.dataset.f === "camara" ? "#camara" : location.pathname); } });
  abre(location.hash === "#camara" ? "camara" : "lideranca");
  const links = [...$("menu").querySelectorAll("a")], secs = links.map((a) => document.querySelector(a.hash)), olho = () => { const k = secs.findLastIndex((s) => s.getBoundingClientRect().top <= innerHeight * 0.4); links.forEach((a, j) => j === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); };
  let q = 0; addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(() => { q = 0; olho(); }); }, { passive: true }); olho();
})();
