#!/usr/bin/env python3
"""Mapa de União dos Palmares e posição por escola para francelino-amaro-v4 (gera assets/francelino-v4/mapa-dados.js).

Bairros: o IBGE não publica divisa de bairro para o município. O contorno sai dos endereços do Censo 2022 (CNEFE):
cada endereço traz a coordenada e o nome da localidade; cada pedaço da cidade recebe o nome mais citado ao redor.
Ruas, rio e ferrovia: OpenStreetMap (ODbL). Posição por escola: votação por seção do TSE.

2012 por escola: o arquivo traz o número do local, igual ao de 2016 (as seções conferem); o nome vem dos dados da página.

Uso: python build_mapa_uniao.py --cnefe 2709301_UNIAO_DOS_PALMARES.zip --osm mapa-1.xml mapa-2.xml --tse PASTA_2016_A_2024 PASTA_2012
"""
import argparse, collections, csv, io, json, math, os, zipfile
import xml.etree.ElementTree as ET
import numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, unary_union

A = argparse.ArgumentParser()
A.add_argument("--cnefe", required=True); A.add_argument("--osm", nargs="+", required=True); A.add_argument("--tse", nargs="+", required=True)
A.add_argument("--dados", default="uniao-dos-palmares-data.js"); A.add_argument("--saida", default="assets/francelino-v4/mapa-dados.js")
A = A.parse_args()

LAT0, LNG0 = -9.1565, -36.0190                    # centro do desenho; 1 unidade = 1 metro
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574
xy = lambda lat, lng: ((lng - LNG0) * KX, -(lat - LAT0) * KY)
JANELA = box(-4000, -3200, 3900, 3200)            # um pouco maior que o quadro mostrado

NOMES = {  # nome do cadastro do Censo -> como aparece no mapa
    "CENTRO": "Centro", "ROBERTO CORREIA DE ARAUJO": "Roberto Correia de Araújo", "CONJUNTO NEWTON PEREIRA": "Newton Pereira",
    "LOTEAMENTO SANTA MARIA MADALENA": "Santa Maria Madalena", "CONJUNTO SAGRADA FAMILIA": "Sagrada Família",
    "CONJUNTO NOVA ESPERANCA": "Nova Esperança", "NOVA ESPERANCA": "Nova Esperança", "VARZEA GRANDE": "Várzea Grande",
    "CONJUNTO PADRE DONALD": "Padre Donald", "ALTO DO CRUZEIRO": "Alto do Cruzeiro", "COSTA E SILVA": "Costa e Silva", "ABOLICAO": "Abolição",
    "LOTEAMENTO ABDON VERISSIMO": "Abdon Veríssimo", "CONJUNTO NOSSA SENHORA DE LOURDES": "N. Sra. de Lourdes", "CASTELO BRANCO": "Castelo Branco",
    "COHAB VELHA": "Cohab Velha", "COHAB NOVA": "Cohab Nova", "LOTEAMENTO ZUMBI DOS PALMARES": "Zumbi dos Palmares", "ALTO DA BOA VISTA": "Alto da Boa Vista",
}

def curva(cs, voltas=2):  # corta os cantos (Chaikin): a linha vira curva sem sair do lugar
    for _ in range(voltas): cs = [q for (a, b), (c, d) in zip(cs, cs[1:] + cs[:1]) for q in ((a * .75 + c * .25, b * .75 + d * .25), (a * .25 + c * .75, b * .25 + d * .75))]
    return cs
def liso(p): p = p.simplify(9); return Polygon(curva(list(p.exterior.coords[:-1])), [curva(list(h.coords[:-1])) for h in p.interiors]).simplify(.9)

# ---------- bairros ----------
z = zipfile.ZipFile(A.cnefe)
pts, rot = [], []
for r in csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), encoding="utf-8", errors="replace"), delimiter=";"):
    n = NOMES.get(r["DSC_LOCALIDADE"].strip())
    try: p = xy(float(r["LATITUDE"].replace(",", ".")), float(r["LONGITUDE"].replace(",", ".")))
    except ValueError: continue
    if JANELA.contains(Point(p)): pts.append(p); rot.append(n or "")
pts = np.array(pts); nomes = sorted(set(rot)); ix = np.array([nomes.index(r) for r in rot])
PASSO, RAIO, K = 10, 42, 21
gx, gy = np.arange(pts[:, 0].min() - 60, pts[:, 0].max() + 60, PASSO), np.arange(pts[:, 1].min() - 60, pts[:, 1].max() + 60, PASSO)
G = np.array(np.meshgrid(gx, gy)).reshape(2, -1).T
d, viz = cKDTree(pts).query(G, k=K)
perto = d[:, 0] <= RAIO
cel = collections.defaultdict(list)
for g, dd, v in zip(G[perto], d[perto], viz[perto]):
    peso = np.bincount(ix[v], weights=1 / (dd + 12), minlength=len(nomes))
    cel[nomes[int(peso.argmax())]].append(box(g[0] - PASSO / 2, g[1] - PASSO / 2, g[0] + PASSO / 2, g[1] + PASSO / 2))
bairros = []
for n, cs in cel.items():
    if not n: continue
    g = unary_union(cs).buffer(26).buffer(-52).buffer(26)  # fecha frestas e corta pontas finas: o contorno fica limpo
    partes = [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.area > 12000]
    if not partes: print("sem forma:", n); continue
    maior = max(p.area for p in partes)
    partes = [liso(Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 40000])) for p in partes if p.area > maior * .12]
    m = max(partes, key=lambda p: p.area); c = m.representative_point() if not m.contains(m.centroid) else m.centroid
    bairros.append({"n": n, "g": partes, "c": (c.x, c.y), "end": rot.count(n), "ha": sum(p.area for p in partes) / 1e4})
bairros.sort(key=lambda b: -b["ha"])

# ---------- ruas, rio, trilho ----------
nos, vias, rels = {}, {}, []
for f in A.osm:
    for e in ET.parse(f).getroot():
        if e.tag == "node": nos[e.get("id")] = xy(float(e.get("lat")), float(e.get("lon")))
        elif e.tag == "way":
            t = {k.get("k"): k.get("v") for k in e.iter("tag")}
            vias.setdefault(e.get("id"), ([n.get("ref") for n in e.iter("nd")], t))
grupos = collections.defaultdict(list)
CL = {"trunk": "via", "primary": "via", "secondary": "via", "tertiary": "via", "residential": "rua", "unclassified": "rua", "living_street": "rua", "pedestrian": "rua"}
agua = []
for ns, t in vias.values():
    c = [nos[n] for n in ns if n in nos]
    if len(c) < 2: continue
    k = CL.get(t.get("highway")) or ("rio" if t.get("waterway") in ("river",) else "trilho" if t.get("railway") in ("rail", "disused", "abandoned") else None)
    if k: grupos[k].append(LineString(c))
    if (t.get("natural") == "water" or t.get("waterway") == "riverbank") and len(c) > 3 and c[0] == c[-1]:
        p = Polygon(c).buffer(0)
        if p.area > 2500: agua.append(p)
def linhas(l, tol):
    u = linemerge(unary_union(l)) if len(l) > 1 else l[0]
    u = u.intersection(JANELA)
    return [g.simplify(tol) for g in (u.geoms if hasattr(u, "geoms") else [u]) if g.geom_type == "LineString" and g.length > 18]
def caminho(cs, fecha=False):
    o, ant = [], None
    for i, (x, y) in enumerate(cs):
        x, y = round(x), round(y)
        if ant is None: o.append(f"M{x} {y}")
        elif (x, y) != ant: o.append(f"l{x - ant[0]} {y - ant[1]}".replace(" -", "-"))
        else: continue
        ant = (x, y)
    return "".join(o) + ("z" if fecha else "")
traco = {k: "".join(caminho(g.coords) for g in linhas(l, 3 if k != "rio" else 6)) for k, l in grupos.items()}
traco["agua"] = "".join(caminho(p.exterior.coords[:-1], True) for a in agua for p in [a.simplify(4).intersection(JANELA)] if p.geom_type == "Polygon")

# ---------- posição por escola ----------
def posicoes(ano):
    f = zipfile.ZipFile(next(c for c in (os.path.join(t, f"votacao_secao_{ano}_AL.zip") for t in A.tse) if os.path.exists(c))); m = next(x for x in f.namelist() if x.lower().endswith(".csv"))
    v, eu = collections.defaultdict(collections.Counter), None
    for r in csv.DictReader(io.TextIOWrapper(f.open(m), encoding="latin-1"), delimiter=";"):
        if r["CD_MUNICIPIO"] != "28851" or r["CD_CARGO"] != "13" or r["NR_TURNO"] != "1" or "ORDIN" not in r["NM_TIPO_ELEICAO"].upper(): continue
        v[f'{r["NR_ZONA"]}-{r["NR_LOCAL_VOTACAO"]}'][r["NR_VOTAVEL"]] += int(r["QT_VOTOS"])
        if r["NM_VOTAVEL"].strip().upper() == "FRANCELINO AMARO DA SILVA": eu = r["NR_VOTAVEL"]
    out = {}
    for loc, c in v.items():
        me = c[eu]
        out[loc] = {"v": me, "val": sum(q for n, q in c.items() if n not in ("95", "96", "97")), "pos": 1 + sum(1 for n, q in c.items() if len(n) == 5 and q > me) if me else None}
    print(ano, sum(o["v"] for o in out.values()), "votos em", len(out), "locais")
    return out
pos = {a: posicoes(a) for a in ("2012", "2016", "2020", "2024")}

# ---------- bairro de cada escola, pela coordenada do TSE ----------
D = json.loads(open(A.dados, encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
for a in ("2016", "2020"):  # mesma conta de válidos dos dados da página
    dif = {k: (o["val"], D["historico"][a]["validos_local"].get(k)) for k, o in pos[a].items() if o["val"] != D["historico"][a]["validos_local"].get(k)}
    if dif: print("VÁLIDOS NÃO BATEM", a, dif)
print("2012 fora da lista de hoje:", {k: o for k, o in pos["2012"].items() if k not in {l["id"] for l in D["locais"]}})
escola = {}
for l in D["locais"]:
    p = Point(xy(l["lat"], l["lng"])); b = min(bairros, key=lambda b: min(g.distance(p) for g in b["g"]))
    escola[l["id"]] = b["n"]; print(f'{l["nome"][:44]:44s} TSE: {l["bairro"][:30]:30s} mapa: {b["n"]} ({min(g.distance(p) for g in b["g"]):.0f} m)')

dados = {
    "origem": {"lat": LAT0, "lng": LNG0, "kx": round(KX, 2), "ky": KY},
    "bairros": [{"n": b["n"], "end": b["end"], "c": [round(b["c"][0]), round(b["c"][1])], "d": "".join(caminho(r.coords[:-1], True) for p in b["g"] for r in [p.exterior, *p.interiors])} for b in bairros],
    "traco": traco, "escola": escola, "posicao": pos,
}
with io.open(A.saida, "w", encoding="utf-8", newline="\n") as f:
    f.write("/* Gerado por build_mapa_uniao.py; não editar à mão. Unidade: metro.\n   Bairros: contorno aproximado, a partir dos endereços do Censo 2022 (IBGE, CNEFE). Ruas e rio: © colaboradores do OpenStreetMap, ODbL.\n   Posição por escola: TSE, votação por seção. */\nwindow.UNIAO_MAPA = ")
    json.dump(dados, f, ensure_ascii=False, separators=(",", ":")); f.write(";\n")
print({k: len(v) for k, v in traco.items()}, os.path.getsize(A.saida), "bytes")
for b in bairros: print(f'{b["n"]:28s} {b["ha"]:6.1f} ha {b["end"]:5d} end. {len(b["g"])} partes centro {b["c"][0]:.0f},{b["c"][1]:.0f}')
