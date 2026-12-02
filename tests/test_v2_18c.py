"""V2.18c (F-126): linhas do registro e cabeçalho × valor no núcleo (CA-406, CA-407, CA-408).
Núcleo em Node (sem tela). A ficha de O.S. é fictícia e gerada aqui."""
import datetime as dt, json, pathlib, random
from test_f107 import node

RAIZ = pathlib.Path(__file__).resolve().parent.parent
ALUNOS = RAIZ / "tests" / "dados" / "v2" / "2_ficha_alunos.csv"
F = "%d/%m/%Y %H:%M"


def ficha_os(n=10, seed=126):
    """Ficha de O.S.: título, cabeçalho (O.S., Abertura, Cliente, Situação), linhas Colaborador | Início | Fim.
    Na O.S. 1005 a 1ª linha não tem Fim. Devolve (texto CSV, oráculo {codigo: [(colaborador, inicio, fim)]})."""
    rnd = random.Random(seed)
    base = dt.datetime(2026, 9, 1, 8, 0)
    L, ora = [], {}
    for i in range(n):
        cod = str(1001 + i)
        ab = base + dt.timedelta(days=i, hours=rnd.randint(0, 3))
        L += ["ORDEM DE SERVIÇO,,,", "O.S.,Abertura,Cliente,Situação",
              f"{cod},{ab:{F}},{['ALFA', 'BETA', 'GAMA'][i % 3]},{'CONCLUÍDA' if i % 4 else 'ABERTA'}", "Colaborador,Início,Fim,"]
        t, ora[cod] = ab, []
        for k in range(1 + i % 3):
            ini = t + dt.timedelta(minutes=30 * rnd.randint(1, 4))
            fim = ini + dt.timedelta(minutes=30 * rnd.randint(1, 6))
            t = fim
            nome = ["ANA", "BRUNO", "CARLA", "DAVI"][(i + k) % 4]
            fs = "" if (i == 4 and k == 0) else fim.strftime(F)
            L.append(f"{nome},{ini:{F}},{fs},")
            ora[cod].append((nome, ini.strftime(F), fs))
        L.append(",,,")
    return "\n".join(L) + "\n", ora


def linhas(csv_texto):
    js = ("const rows = Core.parseCSV(%s); const m = Core.formula(rows.rows || rows, 'ficha.csv');"
          "saida(Core.linhasDoRegistro(m));") % json.dumps(csv_texto)
    return node(js)


def test_CA406_ficha_de_alunos_cabecalho_e_uma_tabela_de_linhas():
    r = linhas(ALUNOS.read_text(encoding="utf-8"))
    assert r["cabecalho"] == ["Matrícula", "Nome", "Turma", "Nascimento"], r["cabecalho"]
    assert len(r["tabelas"]) == 1 and r["tabelas"][0]["colunas"] == ["Ocorrência", "Data"], r["tabelas"]
    regs = r["registros"]
    i0 = next(i for i, x in enumerate(regs) if x["cabecalho"].get("Matrícula") == "20260")
    i1 = next(i for i, x in enumerate(regs) if x["cabecalho"].get("Matrícula") == "20261")
    assert regs[i0]["linhas"][0] == [{"Ocorrência": "ESQUECEU MATERIAL", "Data": "08/11/2026"},
                                     {"Ocorrência": "ESQUECEU MATERIAL", "Data": "17/11/2026"},
                                     {"Ocorrência": "FALTA JUSTIFICADA", "Data": "18/11/2026"}], regs[i0]
    assert regs[i1]["linhas"][0] == [], regs[i1]


def test_CA407_linhas_alinhadas_pela_linha_do_arquivo_e_trabalho():
    txt, ora = ficha_os()
    r = linhas(txt)
    tab = [t for t in r["tabelas"] if "Colaborador" in t["colunas"]]
    assert len(tab) == 1, r["tabelas"]
    k = r["tabelas"].index(tab[0])
    assert tab[0]["colunas"] == ["Colaborador", "Início", "Fim"], tab[0]
    por_cod = {x["cabecalho"].get("O.S."): x["linhas"][k] for x in r["registros"]}
    assert set(por_cod) == set(ora), sorted(map(str, por_cod))
    for cod, ls in ora.items():
        assert [(l.get("Colaborador", ""), l.get("Início", ""), l.get("Fim", "")) for l in por_cod[cod]] == ls, cod
    tr = tab[0]["trabalho"]
    assert tr == {"inicio": "Início", "fim": "Fim", "nome": "Tempo trabalhado", "pessoa": "Colaborador",
                  "porque": tr["porque"]}, tr
    assert "linha de serviço" in tr["porque"], tr


def test_CA408_cabecalho_x_valor_rotulos_viram_nome_da_coluna():
    txt, _ = ficha_os()
    r = linhas(txt)
    assert r["cabecalho"] == ["O.S.", "Abertura", "Cliente", "Situação"], r["cabecalho"]
    nomes = {c["grupo"]: c["nome"] for c in r["correcoes"]}
    assert nomes == {"ORDEM DE SERVIÇO · 1": "O.S.", "ORDEM DE SERVIÇO · 2": "Abertura",
                     "ORDEM DE SERVIÇO · 3": "Cliente", "ORDEM DE SERVIÇO · 4": "Situação"}, r["correcoes"]
    assert all(c["porque"] and c["certeza"] == 85 for c in r["correcoes"]), r["correcoes"]
    assert sorted(r["descartadas"]) == ["ORDEM DE SERVIÇO · %d (2)" % j for j in range(1, 5)], r["descartadas"]
    x = next(x for x in r["registros"] if x["cabecalho"].get("O.S.") == "1003")
    assert x["cabecalho"]["Cliente"] == "GAMA" and x["cabecalho"]["Situação"] == "CONCLUÍDA", x["cabecalho"]


def test_linhas_do_registro_com_mapa_vazio_ou_estranho_nao_quebra():
    js = ("saida([Core.linhasDoRegistro(null), Core.linhasDoRegistro({}), Core.linhasDoRegistro({ grupos: [{ nome: 'x', cel: [[0, 1, 1, 'a']] }], tabela: [{}] })]);")
    a, b, c = node(js)
    assert a["tabelas"] == [] and b["registros"] == [] and c["cabecalho"] == ["x"], (a, b, c)
