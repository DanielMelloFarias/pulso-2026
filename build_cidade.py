"""Gera o arquivo de dados de uma cidade do PULSO a partir dos arquivos oficiais do TSE.

Uso:
  python -I build_cidade.py --tse <pasta com os .zip do TSE> --municipio MURICI --cd-tse 28096 \
      --ibge 2705507 --malha <malha IBGE .geojson> --populacao 25187 --historico "FABIO ANDRE VIEIRA GAIA" --saida murici-data.js

Nada é estimado aqui: todo número sai da votação por seção, do cadastro de locais de
votação e do perfil do eleitorado por seção (dadosabertos.tse.jus.br).
"""
import argparse
import collections
import csv
import io
import json
import os
import re
import unicodedata
import zipfile
from datetime import date

ap = argparse.ArgumentParser()
for a in ("tse", "municipio", "cd-tse", "ibge", "malha", "saida"):
    ap.add_argument("--" + a, required=True)
ap.add_argument("--populacao", type=int, default=0)
ap.add_argument("--historico", default="", help="nome civil do vereador acompanhado, para o histórico 2016/2020/2024")
ap.add_argument("--uf", default="AL")
ap.add_argument("--completo", action="store_true", help="inclui prefeito 2020 e os votos por local de 2020 e 2022 e presidente 2022 (pede consulta_cand_2020.zip e votacao_secao_2022_BR.zip)")
A = ap.parse_args()

CARGOS = {"1": "presidente", "3": "governador", "5": "senador", "6": "federal", "7": "estadual", "11": "prefeito", "13": "vereador"}
PROPORCIONAL = {"federal", "estadual", "vereador"}
MIN = {"de", "da", "do", "das", "dos", "e", "a", "o"}


def chave(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().upper()
    return re.sub(r"[^A-Z0-9]+", " ", s).strip()


def titulo(s):
    out = []
    for i, w in enumerate((s or "").strip().lower().split()):
        out.append(w if (w in MIN and i) else w[:1].upper() + w[1:])
    return " ".join(out)


def linhas(zipname, filtro=True, membro=None):
    """Lê só as linhas do município, sem descompactar o arquivo inteiro no disco."""
    caminho = os.path.join(A.tse, zipname)
    alvo = ('"' + A.municipio + '"').encode("latin-1")
    with zipfile.ZipFile(caminho) as z:
        nomes = [n for n in z.namelist() if n.lower().endswith(".csv")]
        if membro:
            nomes = [n for n in nomes if membro in n]
        elif len(nomes) > 1:
            nomes = [n for n in nomes if f"_{A.uf}." in n or "_BRASIL." in n][:1] or nomes
        for n in nomes:
            with z.open(n) as h:
                cab = next(csv.reader([h.readline().decode("latin-1")], delimiter=";"))
                buf = (l for l in h if (not filtro or alvo in l))
                for row in csv.reader((l.decode("latin-1") for l in buf), delimiter=";"):
                    yield dict(zip(cab, row))


def do_municipio(r):
    if r.get("SG_UF") not in (A.uf, None):
        return False
    return int(r.get("CD_MUNICIPIO") or r.get("SG_UE") or 0) == int(A.cd_tse)


# ---------- candidaturas (nome de urna, partido, situação) ----------
CAND = {}
for ano in (("2020",) if A.completo else ()) + ("2022", "2024", "2026"):
    for membro in ([f"_{ano}_{A.uf}."] if ano in ("2020", "2024") else [f"_{ano}_{A.uf}.", f"_{ano}_BR."]):
        for r in linhas(f"consulta_cand_{ano}.zip", filtro=False, membro=membro):
            if ano in ("2020", "2024") and int(r["SG_UE"]) != int(A.cd_tse):
                continue
            k = (ano, CARGOS.get(r["CD_CARGO"]), r["NR_CANDIDATO"])
            novo = {"nr": r["NR_CANDIDATO"], "urna": titulo(r["NM_URNA_CANDIDATO"]), "nome": titulo(r["NM_CANDIDATO"]),
                    "partido": r["SG_PARTIDO"], "sit": titulo(r["DS_SIT_TOT_TURNO"]), "sq": r["SQ_CANDIDATO"]}
            # o mesmo número pode ter candidatura substituída: fica a que tem resultado
            if k not in CAND or CAND[k]["sit"].startswith("#") or r["DS_SIT_TOT_TURNO"].upper().startswith("ELEIT"):
                CAND[k] = novo

# ---------- votos por local e por seção ----------
votos = collections.defaultdict(lambda: collections.defaultdict(int))   # (ano,turno,cargo) -> {(local, nr): v}
secao = collections.defaultdict(lambda: collections.defaultdict(int))   # (ano,turno,cargo) -> {(zona, secao): v}
nomes = {}
local_da_secao, nome_local, zonas = {}, {}, set()
por_secao_hist = collections.defaultdict(lambda: collections.defaultdict(int))
hist = chave(A.historico)
nr_hist = {}
for ano, arq in (("2016", "votacao_secao_2016_{}"), ("2020", "votacao_secao_2020_{}"), ("2022", "votacao_secao_2022_{}"),
                 *([("2022", "votacao_secao_2022_BR")] if A.completo else []),
                 ("2024", "votacao_secao_2024_{}"), ("2026", "votacao_secao_2026_{}"), ("2026", "votacao_secao_2026_BR")):
    for r in linhas(arq.format(A.uf) + ".zip"):
        if not do_municipio(r) or "ORDIN" not in chave(r["NM_TIPO_ELEICAO"]):
            continue
        c = CARGOS.get(r["CD_CARGO"])
        if not c:
            continue
        k, q = (ano, r["NR_TURNO"], c), int(r["QT_VOTOS"])
        z, s, loc = r["NR_ZONA"], r["NR_SECAO"], r["NR_LOCAL_VOTACAO"]
        votos[k][(z + "-" + loc, r["NR_VOTAVEL"])] += q
        secao[k][(z, s)] += q
        nomes.setdefault((k, r["NR_VOTAVEL"]), titulo(r["NM_VOTAVEL"]))
        if ano in ("2024", "2026"):
            zonas.add(z)
            local_da_secao[(ano, z, s)] = z + "-" + loc
            nome_local[z + "-" + loc] = (titulo(r["NM_LOCAL_VOTACAO"]), titulo(r["DS_LOCAL_VOTACAO_ENDERECO"]))
        if hist and c == "vereador" and chave(r["NM_VOTAVEL"]) == hist:
            nr_hist[ano] = r["NR_VOTAVEL"]
            por_secao_hist[ano][(z, s, z + "-" + loc)] += q

# ---------- cadastro dos locais (coordenada, bairro, aptos) ----------
cad, aptos = {}, collections.defaultdict(int)
aptos_secao = {}
for ano in ("2024", "2026"):
    vistos = set()
    for r in linhas(f"eleitorado_local_votacao_{ano}.zip"):
        if not do_municipio(r) or r.get("NR_TURNO", "1") != "1":
            continue
        s = (r["NR_ZONA"], r["NR_SECAO"])
        # o cadastro pode dar à seção um código de local diferente do da votação: vale o da votação
        k_cad = r["NR_ZONA"] + "-" + r["NR_LOCAL_VOTACAO"]
        k = local_da_secao.get((ano,) + s, k_cad)
        if s in vistos:
            continue
        vistos.add(s)
        q = int(r.get("QT_ELEITOR_ELEICAO_FEDERAL") or 0) if ano == "2026" else int(r.get("QT_ELEITOR_ELEICAO_MUNICIPAL") or 0)
        q = q or int(r["QT_ELEITOR_SECAO"])
        aptos[(ano, k)] += q
        aptos_secao[(ano,) + s] = q

        def co(x):
            v = float((x or "0").replace(",", "."))
            return round(v, 6) if abs(v) > 1.5 else None
        if k != k_cad:
            continue
        cad[k] = {"nome": titulo(r["NM_LOCAL_VOTACAO"]), "bairro": titulo(r["NM_BAIRRO"]), "end": titulo(r["DS_ENDERECO"]),
                  "lat": co(r["NR_LATITUDE"]), "lng": co(r["NR_LONGITUDE"])}

# ---------- perfil do eleitorado ----------
perfil = {d: collections.Counter() for d in ("DS_GENERO", "DS_FAIXA_ETARIA", "DS_GRAU_ESCOLARIDADE")}
total_perfil = 0
for r in linhas(f"perfil_eleitor_secao_2026_{A.uf}.zip"):
    if not do_municipio(r):
        continue
    q = int(r["QT_ELEITORES"])
    total_perfil += q
    for d in perfil:
        perfil[d][r[d].strip()] += q


# ---------- montagem ----------
def eleicao(k):
    ano, turno, cargo = k
    tot = collections.Counter()
    for (_, nr), v in votos[k].items():
        tot[nr] += v
    br, nu = tot.pop("95", 0), tot.pop("96", 0) + tot.pop("97", 0)
    leg = 0
    lista = []
    for nr, v in tot.most_common():
        if cargo in PROPORCIONAL and len(nr) == 2:
            leg += v
            continue
        c = CAND.get((ano, cargo, nr), {})
        lista.append({"nr": nr, "nome": c.get("urna") or nomes[(k, nr)], "partido": c.get("partido", ""), "sit": c.get("sit", ""), "votos": v})
    # candidatos sem nenhum voto na cidade não aparecem na votação por seção
    val = sum(tot.values())
    locais = collections.defaultdict(dict)
    for (loc, nr), v in votos[k].items():
        locais[loc][nr] = v
    return {"validos": val, "nominais": val - leg, "legenda": leg, "brancos": br, "nulos": nu,
            "comparecimento": sum(secao[k].values()) // (2 if cargo == "senador" and ano == "2026" else 1),
            "secoes": len(secao[k]), "cands": lista, "locais": locais}


el = {}
for k in sorted(votos):
    ano, turno, cargo = k
    if ano in ("2016", "2020") and cargo != "vereador" and not (A.completo and ano == "2020"):
        continue
    nome = f"{cargo}{ano}" + ("t2" if turno == "2" else "")
    el[nome] = eleicao(k)
    if ano in (("2016",) if A.completo else ("2016", "2020", "2022")):
        el[nome].pop("locais")
        el[nome]["cands"] = el[nome]["cands"][:40]

ids = sorted({v for (a, _, _), v in local_da_secao.items()}, key=lambda i: -aptos[("2026", i)])
locais = []
for i in ids:
    b = cad.get(i) or {"nome": nome_local[i][0], "bairro": "", "end": nome_local[i][1], "lat": None, "lng": None}
    locais.append({"id": i, **b, "aptos24": aptos[("2024", i)], "aptos26": aptos[("2026", i)],
                   "secoes24": sorted(int(s) for (a, z, s), v in local_da_secao.items() if a == "2024" and v == i),
                   "secoes26": sorted(int(s) for (a, z, s), v in local_da_secao.items() if a == "2026" and v == i)})

historico = {}
for ano, d in por_secao_hist.items():
    tot = sum(d.values())
    rank = 1 + sum(1 for c in el[f"vereador{ano}"]["cands"] if c["votos"] > tot)
    val_local = collections.Counter()
    for (loc, nr), v in votos[(ano, "1", "vereador")].items():
        if nr not in ("95", "96", "97"):
            val_local[loc] += v
    historico[ano] = {"nr": nr_hist[ano], "votos": tot, "posicao": rank, "validos_local": val_local,
                      "secoes": [{"s": int(s), "local": loc, "votos": v, "comp": secao[(ano, "1", "vereador")][(z, s)]}
                                 for (z, s, loc), v in sorted(d.items(), key=lambda x: -x[1])]}

geo = json.load(open(A.malha, encoding="utf-8"))
saida = {
    "meta": {"municipio": titulo(A.municipio), "uf": A.uf, "cd_tse": A.cd_tse, "ibge": A.ibge, "zonas": sorted(zonas, key=int),
             "populacao": A.populacao, "atualizado": date.today().strftime("%d/%m/%Y"),
             "aptos2024": sum(v for (a, _), v in aptos.items() if a == "2024"), "aptos2026": sum(v for (a, _), v in aptos.items() if a == "2026")},
    "geo": geo, "locais": locais, "eleicoes": el, "historico": historico,
    "perfil": {"total": total_perfil, "genero": perfil["DS_GENERO"].most_common(), "idade": sorted(perfil["DS_FAIXA_ETARIA"].items()),
               "escolaridade": perfil["DS_GRAU_ESCOLARIDADE"].most_common()},
}
if A.completo:
    # votação para prefeito e vereador mais votado, urna por urna (2024)
    urna = collections.defaultdict(collections.Counter)
    for r in linhas(f"votacao_secao_2024_{A.uf}.zip"):
        c = CARGOS.get(r["CD_CARGO"])
        if do_municipio(r) and "ORDIN" in chave(r["NM_TIPO_ELEICAO"]) and r["NR_TURNO"] == "1" and c in ("prefeito", "vereador"):
            urna[(r["NR_ZONA"], r["NR_SECAO"], c)][r["NR_VOTAVEL"]] += int(r["QT_VOTOS"])
    saida["secoes2024"] = [
        {"s": int(s), "local": loc, "aptos": aptos_secao[("2024", z, s)], "comp": sum(urna[(z, s, "prefeito")].values()),
         "pref": urna[(z, s, "prefeito")], "ver": [x for x in urna[(z, s, "vereador")].most_common() if len(x[0]) == 5][:3]}
        for (a, z, s), loc in sorted(local_da_secao.items(), key=lambda i: int(i[0][2])) if a == "2024"]
var = chave(A.municipio).replace(" ", "_") + "_DATA"
with io.open(A.saida, "w", encoding="utf-8", newline="\n") as f:
    f.write(f"/* PULSO · {titulo(A.municipio)} — gerado de dados oficiais TSE/IBGE em {saida['meta']['atualizado']} (build_cidade.py) */\n")
    f.write(f"window.{var} = " + json.dumps(saida, ensure_ascii=False, separators=(",", ":")) + ";\n")
print(json.dumps({"meta": saida["meta"], "locais": len(locais), "sem_coord": sum(1 for l in locais if not l["lat"]),
                  "eleicoes": {n: {x: e[x] for x in ("secoes", "comparecimento", "validos", "nominais", "legenda", "brancos", "nulos")} for n, e in el.items()},
                  "historico": {a: {x: h[x] for x in ("nr", "votos", "posicao")} for a, h in historico.items()}, "perfil": total_perfil}, ensure_ascii=False, indent=1))
