"""F-127: pendências da F-126. Núcleo em Node; tela com Playwright. Dados só fictícios, gerados aqui (nomes "... TESTE")."""
import datetime as dt, hashlib, json, os, pathlib, subprocess, sys
from conftest import DADOS, RAIZ

F = "%d/%m/%Y %H:%M"


# ---------- (3) os testes não regravam tests/dados/ (observação da revisão F-126) ----------
def test_dados_de_teste_vao_para_pasta_temporaria():
    repo = RAIZ / "tests" / "dados"
    assert DADOS.resolve() != repo.resolve(), DADOS
    antes = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in repo.glob("*") if p.is_file()}
    subprocess.run([sys.executable, str(RAIZ / "tests" / "gerar_dados.py")], check=True)
    depois = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in repo.glob("*") if p.is_file()}
    assert antes == depois
    assert (DADOS / "vendas.csv").exists() and (DADOS / "vendas.xlsx").exists()


# ---------- núcleo: dados fictícios ----------
def node(js):
    from test_f107 import node as _node
    return _node(js)


def ficha_inversa(n=12):
    """Ficha de O.S. em que a 1ª volta ERRA no sentido inverso (V2.18c item 13): as linhas de serviço são "Início | Fim |
    Colaborador | Obs"; "Fulano Teste" trabalha com horário em 3 O.S. (valor de Colaborador) e aparece sem horário
    ("SEM APONTAMENTO") em 5 O.S. Nessas, ele é a 1ª célula da linha, e a 1ª volta o lê como NOME de coluna.
    Devolve (texto CSV, {código: [(Início, Fim, Colaborador, Obs)]})."""
    base, L, ora = dt.datetime(2026, 9, 1, 8), [], {}
    for i in range(n):
        cod, ab = str(1001 + i), base + dt.timedelta(days=i)
        L += ["ORDEM DE SERVIÇO,,,", "O.S.,Abertura,Cliente,Situação", f"{cod},{ab:{F}},{'ALFA BETA GAMA'.split()[i % 3]},CONCLUÍDA",
              "Início,Fim,Colaborador,Obs"]
        t, ora[cod] = ab, []
        nomes = [["CICLANO TESTE", "BELTRANO TESTE"][(i + k) % 2] for k in range(1 + i % 2)]
        if i in (2, 5, 8):
            nomes.append("Fulano Teste")
        for nm in nomes:
            ini = t + dt.timedelta(hours=1); fim = ini + dt.timedelta(hours=2); t = fim
            L.append(f"{ini:{F}},{fim:{F}},{nm},")
            ora[cod].append((ini.strftime(F), fim.strftime(F), nm, ""))
        if i in (0, 1, 4, 7, 10):
            L.append(",,Fulano Teste,SEM APONTAMENTO")
            ora[cod].append(("", "", "Fulano Teste", "SEM APONTAMENTO"))
        L.append(",,,")
    return "\n".join(L) + "\n", ora


def mapa_js(txt):
    return "const rows = Core.parseCSV(%s); const m = Core.formula(rows.rows || rows, 'ficha.csv');" % json.dumps(txt)


def test_inverso_a_1a_volta_erra_e_a_2a_corrige_o_valor_lido_como_nome():
    txt, ora = ficha_inversa()
    r = node(mapa_js(txt) + "saida({ grupos: m.grupos.filter(g => !g.ctx).map(g => g.nome), lr: Core.linhasDoRegistro(m) });")
    assert "Fulano Teste" in r["grupos"], r["grupos"]          # a prova: a 1ª volta leu o valor como nome de coluna
    lr = r["lr"]
    inv = [c for c in lr["correcoes"] if c["tipo"] == "valor"]
    assert len(inv) == 1 and inv[0]["grupo"] == "Fulano Teste" and inv[0]["nome"] == "Colaborador", lr["correcoes"]
    assert inv[0]["certeza"] == 85 and "valor de \"Colaborador\"" in inv[0]["porque"], inv
    assert lr["cabecalho"] == ["O.S.", "Abertura", "Cliente", "Situação"], lr["cabecalho"]
    assert len(lr["tabelas"]) == 1, lr["tabelas"]
    cols = lr["tabelas"][0]["colunas"]
    assert {"Início", "Fim", "Colaborador"} <= set(cols) and "Fulano Teste" not in cols, cols
    obs = [c for c in cols if c not in ("Início", "Fim", "Colaborador")]
    for x in lr["registros"]:
        cod = x["cabecalho"]["O.S."]
        got = [(l.get("Início", ""), l.get("Fim", ""), l.get("Colaborador", ""), l.get(obs[0], "") if obs else "") for l in x["linhas"][0]]
        assert got == ora[cod], (cod, got, ora[cod])


def test_inverso_sem_falso_positivo_nas_fichas_de_os_e_de_alunos():
    from test_v2_18c import ficha_os
    txt, _ = ficha_os()
    r = node(mapa_js(txt) + "saida(Core.linhasDoRegistro(m).correcoes.filter(c => c.tipo === 'valor'));")
    assert r == [], r


def test_desfazer_e_memoria_tiram_a_correcao():
    from test_v2_18c import ficha_os
    txt, _ = ficha_os()
    r = node(mapa_js(txt) + """
      const a = Core.linhasDoRegistro(m, { desfeitas: ['ORDEM DE SERVIÇO · 1'] });
      const u = Core.cerebro.aprendeRotulo(Core.cerebro.usoVazio(), 'Abertura', 'valor');
      const b = Core.linhasDoRegistro(m, { uso: u });
      const u2 = Core.cerebro.usoLimpo(JSON.parse(JSON.stringify(u)));
      saida({ a: a.correcoes.map(c => c.nome), b: b.correcoes.map(c => c.nome), rot: Core.cerebro.rotuloAprendido(u2, 'abertura'),
              lixo: Core.cerebro.usoLimpo(Object.assign({}, u, { rotulos: { 'X': 'zz', '__proto__': 'v', 'OK': 'n' } })).rotulos });""")
    assert r["a"] == ["Abertura", "Cliente", "Situação"], r["a"]
    assert r["b"] == ["O.S.", "Cliente", "Situação"], r["b"]
    assert r["rot"] == "valor"
    assert r["lixo"] == {"OK": "n"}, r["lixo"]


def test_corrigir_mapa_aplica_as_correcoes_e_a_2a_volta_fica_igual():
    txt, _ = ficha_inversa()
    r = node(mapa_js(txt) + """
      const lr = Core.linhasDoRegistro(m), cm = Core.corrigirMapa(m), lr2 = Core.linhasDoRegistro(cm.mapa);
      const sem = Core.corrigirMapa(Core.formula(Core.parseCSV('a;b\\n1;2\\n3;4\\n').rows, 'x.csv'));
      saida({ n: cm.correcoes.length, nomes: cm.mapa.grupos.filter(g => !g.ctx).map(g => g.nome), rec2: cm.mapa.tabela[2].Colaborador,
              rec0: cm.mapa.tabela[0].Colaborador, igual: JSON.stringify(lr2.registros) === JSON.stringify(lr.registros), de_novo: lr2.correcoes.length,
              rot: cm.mapa.rotulos_de_coluna, intacto: m.grupos.some(g => g.nome === 'Fulano Teste'), semCorr: sem.correcoes.length });""")
    assert r["n"] == 5 and r["de_novo"] == 0 and r["igual"], r
    assert r["nomes"][:4] == ["O.S.", "Abertura", "Cliente", "Situação"] and "Fulano Teste" not in r["nomes"], r["nomes"]
    assert r["rec0"] == ["CICLANO TESTE", "Fulano Teste"] and r["rec2"] == ["CICLANO TESTE", "Fulano Teste"], r
    assert "Fulano Teste" not in r["rot"] and "O.S." in r["rot"], r["rot"]       # nome de pessoa não vira vocabulário da memória
    assert r["intacto"] and r["semCorr"] == 0


# ---------- B-2 e B-3 da revisão F-126 ----------
def test_B2_numero_do_registro_com_teto():
    import time
    t0 = time.time()
    r = node("""saida([
      Core.linhasDoRegistro({ grupos: [{ nome: 'x', cel: [[2e7, 1, 1, 'a'], [0, 1, 1, 'b']] }], tabela: [{}] }).registros.length,
      Core.linhasDoRegistro({ grupos: [{ nome: 'x', cel: [[1e9, 1, 1, 'a']] }] }).registros.length,
      Core.linhasDoRegistro({ grupos: [{ nome: 'x', cel: [[1.5, 1, 1, 'a'], [-1, 1, 1, 'a'], [2, 1, 1, 'c']] }] }).registros.length ]);""")
    assert r == [1, 0, 3], r
    assert time.time() - t0 < 5


def test_B3_coluna_proto_e_constructor_nao_perde_dado():
    r = node("""const m = { grupos: [{ nome: '__proto__', cel: [[0, 1, 1, 'a']] }, { nome: 'constructor', cel: [[0, 2, 2, 'b'], [0, 3, 2, 'c'], [1, 5, 2, 'd'], [1, 6, 2, 'e']] },
      { nome: 'toString', cel: [[0, 2, 1, 'f'], [0, 3, 1, 'g'], [1, 5, 1, 'h'], [1, 6, 1, 'i']] }], tabela: [{}, {}] };
      const r = Core.linhasDoRegistro(m); saida({ cab: Object.keys(r.registros[0].cabecalho), v: r.registros[0].cabecalho['__proto__'], lin: r.registros[0].linhas[0], poluiu: ({}).a !== undefined });""")
    assert r["cab"] == ["__proto__"] and r["v"] == "a", r
    assert r["lin"] == [{"constructor": "b", "toString": "f"}, {"constructor": "c", "toString": "g"}], r["lin"]
    assert r["poluiu"] is False
