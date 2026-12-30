"""Gera a Câmara virtual de uma cidade: camara-CIDADE-dados.js e assets/camara-CIDADE/fotos/*.webp.

uso: python build_camara.py CIDADE PASTA_DE_CACHE     (cada cidade precisa da sua pasta de cache)

Entra: camara-CIDADE-registros.json (Mesas, comissões e listas antigas, anotadas à mão com a fonte)
       + eleitos e fotos oficiais de candidatura, lidos direto dos dados abertos do TSE.
O TSE publica zips grandes: a leitura é por faixa (HTTP Range), só o arquivo do estado. O que for lido fica na pasta de cache.
Nada passa sem conferência: quem aparece em Mesa ou comissão precisa estar no plenário daquele mandato, e toda anotação precisa de fonte.
"""
import collections, csv, io, json, os, sys, urllib.request, zipfile
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__)); QUAL, CACHE = sys.argv[1:3]; PASTA = f"assets/camara-{QUAL}/fotos/"; FOTOS = os.path.join(AQUI, *PASTA.split("/")[:-1])
REG = json.load(open(os.path.join(AQUI, f"camara-{QUAL}-registros.json"), encoding="utf-8")); CID = REG["cidade"]; CDN = "https://cdn.tse.jus.br/estatistica/sead/"
os.makedirs(CACHE, exist_ok=True); os.makedirs(FOTOS, exist_ok=True)


class Remoto(io.RawIOBase):
    """arquivo remoto lido por blocos de 1 MB"""
    def __init__(s, u):
        s.u, s.p, s.b = u, 0, {}; s.n = int(urllib.request.urlopen(urllib.request.Request(u, method="HEAD"), timeout=30).headers["Content-Length"])
    seekable = readable = lambda s: True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = {0: o, 1: s.p + o, 2: s.n + o}[w]; return s.p
    def bloco(s, i):
        if i not in s.b:
            a = i << 20; s.b[i] = urllib.request.urlopen(urllib.request.Request(s.u, headers={"Range": f"bytes={a}-{min(s.n, a + (1 << 20)) - 1}"}), timeout=60).read()
            if len(s.b) > 40: s.b.pop(next(iter(s.b)))
        return s.b[i]
    def read(s, n=-1):
        n = min(s.n - s.p, n if n >= 0 else s.n); out = b""
        while n > 0: i, o = divmod(s.p, 1 << 20); d = s.bloco(i)[o:o + n]; out += d; s.p += len(d); n -= len(d)
        return out


def tabela(base, ano):
    """linhas da cidade num arquivo do TSE, como dicionários"""
    p = os.path.join(CACHE, f"{base}_{ano}.json")
    if not os.path.exists(p):
        z = zipfile.ZipFile(Remoto(f"{CDN}odsele/{base}/{base}_{ano}.zip")); m = [n for n in z.namelist() if n.upper().endswith((f"_{CID['uf']}.CSV", f"_{CID['uf']}.TXT"))][0]
        li = list(csv.reader(io.StringIO(z.read(m).decode("latin-1")), delimiter=";")); json.dump({"cab": li[0], "l": [r for r in li if CID["ue"] in (c.strip() for c in r)]}, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    d = json.load(open(p, encoding="utf-8")); return [dict(zip(d["cab"], r)) for r in d["l"]]


def eleitos(ano):
    t = collections.OrderedDict()
    for r in tabela("votacao_candidato_munzona", ano):
        if r["DS_CARGO"].upper() != "VEREADOR": continue
        x = t.setdefault((r["SQ_CANDIDATO"], r["NR_CANDIDATO"]), {"nr": r["NR_CANDIDATO"], "p": r["SG_PARTIDO"], "v": 0, "sit": r["DS_SIT_TOT_TURNO"].upper()}); x["v"] += int(r["QT_VOTOS_NOMINAIS"] or 0)
    return sorted((x for x in t.values() if x["sit"].startswith("ELEITO") or x["sit"] in ("MÉDIA", "MEDIA")), key=lambda x: -x["v"])


def fotos(ano, nrs):
    """foto oficial de candidatura, no tamanho original; só muda o formato do arquivo"""
    falta = [n for n in nrs if not os.path.exists(os.path.join(FOTOS, f"{ano}-{n}.webp"))]
    if not falta: return
    sq = {r["NR_CANDIDATO"]: int(r["SQ_CANDIDATO"]) for r in tabela("consulta_cand", ano) if r["DS_CARGO"].upper() == "VEREADOR"}
    z = zipfile.ZipFile(Remoto(f"{CDN}eleicoes/eleicoes{ano}/fotos/foto_cand{ano}_{CID['uf']}_div.zip")); L = z.namelist()
    for n in falta:
        # em 2004 o número da candidatura se repete entre cidades: o nome do arquivo precisa trazer o código do município
        chave = f"{CID['ue']}_{sq[n]:05d}_div." if ano == 2004 else f"{CID['uf']}{sq[n]}_div."; m = [x for x in L if ("_" + x if ano == 2004 else x).replace("_F" + CID["uf"], "").replace("F" + CID["uf"], CID["uf"]).startswith(chave)]
        if len(m) != 1: raise SystemExit(f"foto {ano} {n}: {m}")
        Image.open(io.BytesIO(z.read(m[0]))).convert("RGB").save(os.path.join(FOTOS, f"{ano}-{n}.webp"), quality=84, method=6)


quem, P = {}, {}
for i, (nome, votos, *extra) in REG["pessoas"].items():
    P[i] = {"n": nome, **({"c": extra[0]} if extra else {})}
    for k in votos.split(): assert k not in quem, k; quem[k] = i

plen = {}
for a, d in REG["plenarios"].items():
    if "lista" in d:
        L = []
        for k, (nome, part, *v) in enumerate(d["lista"]): i = f"a{a}-{k}"; P[i] = {"n": nome}; L.append({"i": i, "p": part, **({"v": v[0]} if v else {})})
    elif "ids" in d: L = [{"i": quem[f"{a}:{n}"]} for n in d["ids"]]  # Câmara conhecida por documento, sem votação nem partido
    else: L = [{"i": quem[f"{a}:{n}"], "p": p, "v": v, "f": f"{a}-{n}"} for n, p, v in d["nrs"]]
    plen[int(a)] = {"fonte": d["fonte"], "l": L, **({"rot": d["rot"]} if "rot" in d else {})}
for a in CID["anosTSE"]:
    L = eleitos(a); plen[a] = {"fonte": "tse", "l": [{"i": quem[f"{a}:{x['nr']}"], "p": x["p"], **({} if a in CID["semVotos"] else {"v": x["v"]}), **({"f": f"{a}-{x['nr']}"} if a >= 2004 else {})} for x in L]}
for a, d in plen.items():
    f = [x["f"].split("-")[1] for x in d["l"] if "f" in x]
    if f: fotos(a, f)
    for x in d["l"]: assert "f" not in x or os.path.exists(os.path.join(FOTOS, x["f"] + ".webp")), x

# ---------- conferência ----------
erros, esta = [], {a: {x["i"] for x in d["l"]} for a, d in plen.items()}
for m in REG["mesas"] + REG["comissoes"]:
    for i in m.get("mesa", []) + [i for s in m.get("salas", {}).values() for i in s]:
        if i and (i not in P if m["leg"] is None else i not in esta[m["leg"]]): erros.append(f"{i} fora do plenário de {m['leg']} ({m['rot']})")
    if (m.get("mesa") or m.get("salas")) and not set([m["fonte"]] if isinstance(m["fonte"], str) else m["fonte"] or [None]) <= set(REG["fontes"]): erros.append(f"sem fonte: {m['rot']}")
    if "mesa" in m and len({i for i in m["mesa"] if i}) != len([i for i in m["mesa"] if i]): erros.append(f"nome repetido na Mesa: {m['rot']}")
for c in REG["comissoes"]:
    pres = [m["mesa"][0] for m in REG["mesas"] if m["ini"] <= c["ini"] < m["fim"]]
    for s, L in c["salas"].items():
        if pres and pres[0] in L: erros.append(f"presidente da Câmara na comissão {s} de {c['rot']}: conferir, porque o Regimento dispensa quem preside (art. 32)")
sobra = set(quem) - {f"{a}:{x}" for a in plen for x in ([f"{y['f'].split('-')[1]}" for y in plen[a]["l"] if "f" in y] or [k.split(":")[1] for k in quem if k.startswith(f"{a}:")])}
if sobra: erros.append(f"anotados sem mandato: {sobra}")
if erros: raise SystemExit("\n".join(erros))

fora = {"leia", "cidade", "pessoas", "plenarios"}
D = {"cidade": CID["nome"], "fotos": PASTA, "pagina": CID["pagina"], "museu": CID["museu"], "plenarios": [{"ano": a, **plen[a]} for a in sorted(plen)], "pessoas": P, **{k: v for k, v in REG.items() if k not in fora}}
with open(os.path.join(AQUI, f"camara-{QUAL}-dados.js"), "w", encoding="utf-8", newline="\n") as f: f.write("/* gerado por build_camara.py: não editar à mão */\nwindow.CAMARA = " + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\n")
voltas = collections.Counter(x["i"] for a in plen if a >= 1996 for x in plen[a]["l"])
print("plenários", {a: len(d["l"]) for a, d in sorted(plen.items())}, "| cadeiras desde 1996", sum(voltas.values()), "| pessoas", len(voltas), "| duas ou mais vezes", sum(v > 1 for v in voltas.values()), "| mais vezes", [(i, v) for i, v in voltas.items() if v == max(voltas.values())])
