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


# ---------- tela e gravação (CA-409) e painel do trabalho (CA-410) ----------
from test_etapa1 import enviar, fechar_acompanhar, abrir_painel, backup  # noqa: E402
from test_v2_e2 import pg  # noqa: E402,F401

NOMES = ["FULANO TESTE", "CICLANO TESTE", "BELTRANO TESTE", "DEUTRANO TESTE"]


def ficha_trabalho(caminho, n=12):
    """Ficha fictícia de O.S. com título, cabeçalho e linhas Colaborador | Início | Fim (a O.S. 1005 tem uma linha sem Fim).
    Devolve {código: [(colaborador, início datetime, fim datetime | None)]}."""
    base, L, ora = dt.datetime(2026, 9, 1, 8, 0), [], {}
    for i in range(n):
        cod, ab = str(1001 + i), base + dt.timedelta(days=i)
        L += ["ORDEM DE SERVIÇO,,,", "O.S.,Abertura,Cliente,Situação",
              f"{cod},{ab:{F}},{['ALFA', 'BETA', 'GAMA'][i % 3]},{'CONCLUÍDA' if i % 4 else 'ABERTA'}", "Colaborador,Início,Fim,"]
        t, ora[cod] = ab, []
        for k in range(1 + i % 3):
            ini = t + dt.timedelta(minutes=30 * (1 + (i + k) % 3))
            fim = ini + dt.timedelta(minutes=30 * (1 + (2 * i + k) % 5))
            t = fim
            nome = NOMES[(i + k) % 4]
            sem_fim = i == 4 and k == 0
            L.append(f"{nome},{ini:{F}},{'' if sem_fim else fim.strftime(F)},")
            ora[cod].append((nome, ini, None if sem_fim else fim))
        L.append(",,,")
    pathlib.Path(caminho).write_text("\n".join(L) + "\n", encoding="utf-8")
    return ora


def tela_de_colunas(pg):
    d = pg.locator("dialog[open]").filter(has_text="Planilha montada").first
    d.wait_for(timeout=8000)
    return d


def confirmar_colunas(pg):
    tela_de_colunas(pg).get_by_role("button", name="Confirmar", exact=True).click()
    pg.wait_for_timeout(1200)
    fechar_acompanhar(pg)


def test_CA409_tela_corrigi_sozinho_e_conjunto_das_linhas(pg, tmp_path):
    arq = tmp_path / "ficha_os.csv"
    ora = ficha_trabalho(arq)
    enviar(pg, arq)
    d = tela_de_colunas(pg)
    txt = d.inner_text()
    for nome in ["O.S.", "Abertura", "Cliente", "Situação"]:
        g = d.get_by_role("group", name=f"Corrigi sozinho: {nome}")
        assert g.count() == 1, (nome, txt[:1500])
        assert "Porque" in g.inner_text() and "nome da coluna" in g.inner_text()
    assert "ORDEM DE SERVIÇO · 1 (2)" not in d.locator("#colPlan").inner_text()
    confirmar_colunas(pg)
    opcoes = pg.locator("#fConj option").evaluate_all("os => os.map(o => o.textContent)")
    assert "ficha_os" in opcoes and "ficha_os · linhas" in opcoes, opcoes
    _, b = backup(pg)
    bk = json.loads(b)
    cj = bk["conjs"]["ficha_os · linhas"]
    campos = {k["n"]: k for k in cj["campos"]}
    assert campos["Linha do registro"]["t"] == "codigo" and "Registro" in campos, campos
    assert campos["Início"]["t"] == "data" and campos["Fim"]["t"] == "data", campos
    assert any(k["t"] == "hora" and k.get("par") == "Início" for k in cj["campos"]), cj["campos"]
    linhas = [r for r in bk["registros"] if r["conjunto"] == "ficha_os · linhas"]
    total = sum(len(v) for v in ora.values())
    assert len(linhas) == total, (len(linhas), total)
    por = {r["codigo"]: r["v"] for r in linhas}
    for cod, ls in ora.items():
        for i, (nome, ini, fim) in enumerate(ls):
            v = por[f"{cod} · {i + 1}"]
            assert v["Registro"] == cod and v["Colaborador"] == nome, v
            assert v["Início"] == ini.strftime("%Y-%m-%dT%H:%M"), v
            assert v.get("Fim", "") == (fim.strftime("%Y-%m-%dT%H:%M") if fim else ""), v
    principal = {r["codigo"]: r["v"] for r in bk["registros"] if r["conjunto"] == "ficha_os"}
    assert set(principal) == set(ora), sorted(principal)                    # o registro continua (D-210), código = O.S.
    assert principal["1002"]["Colaborador"] == "; ".join(n for n, _, _ in ora["1002"]), principal["1002"]
    assert {k["n"] for k in bk["conjs"]["ficha_os"]["campos"]} >= {"O.S.", "Abertura", "Cliente", "Situação"}
    # carregar de novo não duplica
    enviar(pg, arq)
    pg.wait_for_timeout(1200)
    fechar_acompanhar(pg)
    _, b2 = backup(pg)
    bk2 = json.loads(b2)
    assert len([r for r in bk2["registros"] if r["conjunto"] == "ficha_os · linhas"]) == total
    assert len([r for r in bk2["registros"] if r["conjunto"] == "ficha_os"]) == len(ora)
    # nova carga com um Fim mudado: a linha de mesma posição é atualizada (D-210) e entra no histórico
    _, ini0, fim0 = ora["1002"][1]
    novo = fim0 + dt.timedelta(minutes=30)
    arq.write_text(arq.read_text(encoding="utf-8").replace(f"{ini0:{F}},{fim0:{F}}", f"{ini0:{F}},{novo:{F}}"), encoding="utf-8")
    enviar(pg, arq)
    pg.wait_for_timeout(1200)
    fechar_acompanhar(pg)
    _, b3 = backup(pg)
    bk3 = json.loads(b3)
    v = {r["codigo"]: r["v"] for r in bk3["registros"] if r["conjunto"] == "ficha_os · linhas"}
    assert len(v) == total and v["1002 · 2"]["Fim"] == novo.strftime("%Y-%m-%dT%H:%M"), v["1002 · 2"]
    hl = [x for h in bk3["historico"] if h["conjunto"] == "ficha_os · linhas" for x in h["linhas"]]
    assert any(x[0] == "1002 · 2" and x[1] == "Fim" for x in hl), hl
    assert not pg.erros, pg.erros


def test_CA409_desfazer_volta_o_nome_e_ensina(pg, tmp_path):
    arq = tmp_path / "ficha_os.csv"
    ficha_trabalho(arq)
    enviar(pg, arq)
    d = tela_de_colunas(pg)
    d.get_by_role("button", name="Desfazer a correção de Abertura").click()
    pg.wait_for_timeout(400)
    d = tela_de_colunas(pg)
    assert d.get_by_role("group", name="Corrigi sozinho: Abertura").count() == 0
    assert d.get_by_role("group", name="Corrigi sozinho: Cliente").count() == 1
    assert "ORDEM DE SERVIÇO · 2" in d.locator("#colPlan").inner_text()
    confirmar_colunas(pg)
    _, b = backup(pg)
    bk = json.loads(b)
    nomes = {k["n"] for k in bk["conjs"]["ficha_os"]["campos"]}
    assert "ORDEM DE SERVIÇO · 2" in nomes and "Cliente" in nomes, nomes
    assert bk["memoria"].get("rotulos") == {"ABERTURA": "v"}, bk["memoria"].get("rotulos")
    assert any(f.get("corr", {}).get("desfeitas") == ["ORDEM DE SERVIÇO · 2"] for f in bk["fmts"].values()), bk["fmts"]


def horas_trabalho(ora):
    v = [(f - i).total_seconds() / 3600 for ls in ora.values() for (_, i, f) in ls if f]
    import statistics
    return statistics.mean(v), statistics.median(v), max(v)


def durs(texto):
    import re
    out = []
    for m in re.finditer(r"(?:(\d+)\s*d\s*)?(\d+)\s*h(?:\s*(\d+)\s*min)?|(\d+)\s*min", texto):
        if m.group(4):
            out.append(int(m.group(4)) / 60)
        else:
            out.append(int(m.group(1) or 0) * 24 + int(m.group(2)) + int(m.group(3) or 0) / 60)
    return out


def test_CA410_painel_do_trabalho(pg, tmp_path):
    arq = tmp_path / "ficha_os.csv"
    ora = ficha_trabalho(arq)
    enviar(pg, arq)
    confirmar_colunas(pg)
    abrir_painel(pg)
    if not pg.locator("#fConj").is_visible():
        pg.locator("#filtros summary").click()                  # o seletor "Relatório" fica em Filtros
    pg.get_by_role("combobox", name="Relatório", exact=True).select_option(label="ficha_os · linhas")
    pg.wait_for_timeout(800)
    q = pg.locator('[aria-label="Tempo trabalhado (por Linha do registro)"]')
    assert q.count() == 1, pg.locator("[aria-label^='Tempo']").evaluate_all("e => e.map(x => x.getAttribute('aria-label'))")
    t = " ".join(q.first.inner_text().split())
    media, mediana, maior = horas_trabalho(ora)
    import re
    got = [durs(re.search(p + r":\s*([^·]+)", t).group(1))[0] for p in ("Média", "Mediana", "Maior")]
    for g, e in zip(got, (media, mediana, maior)):
        assert abs(g - e) <= 0.5, (got, (media, mediana, maior), t)
    q.first.get_by_role("button", name="Por que esse nome").click()
    assert "linha de serviço" in q.first.inner_text()
    p = pg.locator('[aria-label="Tempo trabalhado por Colaborador"]')
    assert p.count() == 1, pg.locator("[aria-label^='Tempo']").evaluate_all("e => e.map(x => x.getAttribute('aria-label'))")
    import statistics
    for nome in NOMES:
        v = [(f - i).total_seconds() / 3600 for ls in ora.values() for (n, i, f) in ls if n == nome and f]
        li = p.first.locator("li").filter(has_text=nome).first
        txt = li.inner_text()
        m = [durs(re.search(k + r"\s+([^·]+)", txt).group(1))[0] for k in ("média", "mediana", "maior")]
        assert abs(m[0] - statistics.mean(v)) <= 0.5 and abs(m[1] - statistics.median(v)) <= 0.5 and abs(m[2] - max(v)) <= 0.5, (nome, m, v)
    # backup -> apagar tudo -> restaurar: o relatório "· linhas" volta com o trabalho
    from test_v2_e2 import apagar_tudo, restaurar
    _, b = backup(pg)
    assert json.loads(b)["conjs"]["ficha_os · linhas"]["trabalho"]["pessoa"] == "Colaborador"
    apagar_tudo(pg)
    restaurar(pg, b)
    abrir_painel(pg)
    if not pg.locator("#fConj").is_visible():
        pg.locator("#filtros summary").click()
    pg.get_by_role("combobox", name="Relatório", exact=True).select_option(label="ficha_os · linhas")
    pg.wait_for_timeout(800)
    assert pg.locator('[aria-label="Tempo trabalhado por Colaborador"]').count() == 1
    assert not pg.erros, pg.erros


def test_D239_coluna_com_nome_de_verdade_nao_vira_rotulo(tmp_path):
    """Regressão (achada na F-127): na ficha "rótulo | valor" (test_v2_e3), Situação é sempre "NÃO ATENDIDO" e Solicitante vem
    logo abaixo, na mesma coluna; a 2ª volta trocava "Solicitante" por "NÃO ATENDIDO". Coluna com nome dado pelo arquivo fica."""
    from test_v2_e3 import arquivo_fichas_os
    p = pathlib.Path(arquivo_fichas_os(tmp_path))
    r = node("const fs = require('fs'); const rows = Core.parseCSV(fs.readFileSync(%s, 'utf8'));"
             "const m = Core.formula(rows.rows || rows, 'f.csv'); saida(Core.linhasDoRegistro(m).correcoes);" % json.dumps(str(p)))
    assert r == [], r
