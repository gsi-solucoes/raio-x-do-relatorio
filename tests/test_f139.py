"""F-139: ficha de O.S. com tabelinha dentro (homologacao/os_ficha.csv, fictício): 1 linha por O.S., rótulos viram colunas,
linhas de trabalho no conjunto "· linhas". O oráculo lê o CSV em Python."""
import json, shutil
from conftest import RAIZ
from test_f107 import node
from test_etapa1 import enviar, fechar_acompanhar, backup  # noqa: F401
from test_v2_e2 import pg  # noqa: F401
from test_f127 import tela_de_colunas, confirmar_colunas  # noqa: F401

ARQ = RAIZ / "homologacao" / "os_ficha.csv"


def oraculo():
    """{O.S.: {cab: {...}, linhas: [(técnico, início, fim, serviço)]}} lendo o CSV bloco a bloco."""
    ora, atual, em_tab = {}, None, False
    for ln in ARQ.read_text(encoding="utf-8").splitlines():
        c = ln.split(";")
        if c[0] == "ORDEM DE SERVIÇO":
            atual, em_tab = {"cab": {}, "linhas": []}, False
        elif c[0] == "O.S.:":
            atual["cab"]["O.S."] = c[1]; atual["cab"]["Situação"] = c[3]; ora[c[1]] = atual
        elif c[0] == "Solicitante:":
            atual["cab"]["Solicitante"] = c[1]; atual["cab"]["Abertura"] = c[3]
        elif c[0] == "Técnico":
            em_tab = True
        elif c[0] == "Encerramento:":
            atual["cab"]["Encerramento"] = c[1]; em_tab = False
        elif em_tab and c[0]:
            atual["linhas"].append(tuple(c[:4]))
    return ora


def test_nucleo_ficha_de_os_tem_um_registro_por_os():
    ora = oraculo()
    assert len(ora) >= 3
    r = node("const rows = Core.parseCSV(require('fs').readFileSync(%s, 'utf8')); const m = Core.formula(rows.rows || rows, 'os_ficha.csv');"
             "saida(Core.linhasDoRegistro(m));" % json.dumps(str(ARQ)))
    assert r["cabecalho"] == ["O.S.", "Situação", "Solicitante", "Abertura", "Encerramento"], r["cabecalho"]
    assert len(r["registros"]) == len(ora), (len(r["registros"]), len(ora))
    assert r["tabelas"][0]["colunas"] == ["Técnico", "Início", "Fim", "Serviço"], r["tabelas"]
    for x in r["registros"]:
        o = ora[x["cabecalho"]["O.S."]]
        for k, v in o["cab"].items():
            assert x["cabecalho"].get(k, "") == v, (k, x["cabecalho"], o["cab"])
        assert [tuple(l[k] for k in ("Técnico", "Início", "Fim", "Serviço")) for l in x["linhas"][0]] == o["linhas"]


def test_tela_planilha_e_conjunto_de_linhas(pg, tmp_path):
    ora = oraculo()
    arq = tmp_path / "os_ficha.csv"
    shutil.copy(ARQ, arq)
    enviar(pg, arq)
    tela_de_colunas(pg)
    confirmar_colunas(pg)
    _, b = backup(pg)
    bk = json.loads(b)
    princ = [r for r in bk["registros"] if r["conjunto"] == "os_ficha"]
    assert len(princ) == len(ora), (len(princ), len(ora))
    por = {r["codigo"]: r["v"] for r in princ}
    assert set(por) == set(ora), sorted(por)[:5]
    nomes = {k["n"] for k in bk["conjs"]["os_ficha"]["campos"]}
    assert {"O.S.", "Situação", "Solicitante", "Abertura", "Encerramento"} <= nomes, nomes
    for cod in sorted(ora)[:3] + sorted(ora)[-2:]:
        v, o = por[cod]["O.S."] if "O.S." in por[cod] else cod, ora[cod]
        assert por[cod]["Situação"] == o["cab"]["Situação"], (cod, por[cod])
        assert por[cod]["Solicitante"] == o["cab"]["Solicitante"], (cod, por[cod])
        assert "ORDEM DE SERVIÇO" not in json.dumps(por[cod], ensure_ascii=False), por[cod]
        assert por[cod]["Abertura"][:10] == "-".join(reversed(o["cab"]["Abertura"][:10].split("/"))), (cod, por[cod])
    assert not any("ORDEM DE SERVIÇO" in json.dumps(r["v"], ensure_ascii=False) for r in bk["registros"])
    linhas = [r for r in bk["registros"] if r["conjunto"] == "os_ficha · linhas"]
    assert len(linhas) == sum(len(o["linhas"]) for o in ora.values()), len(linhas)
    lv = {r["codigo"]: r["v"] for r in linhas}
    cod = next(c for c, o in ora.items() if len(o["linhas"]) == 3)
    for i, (tec, ini, fim, serv) in enumerate(ora[cod]["linhas"]):
        v = lv[f"{cod} · {i + 1}"]
        assert v["Registro"] == cod and v["Técnico"] == tec and v["Serviço"] == serv, v
        d, h = ini.split(" ")
        assert v["Início"] == "%s-%s-%sT%s" % (d[6:], d[3:5], d[:2], h), v
    assert bk["conjs"]["os_ficha · linhas"]["trabalho"]["nome"] == "Tempo trabalhado"
    assert not pg.erros, pg.erros
