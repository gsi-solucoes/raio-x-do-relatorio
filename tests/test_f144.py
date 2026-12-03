"""F-144: design final, tema "raio X redesenhado" (docs/04_design/). Régua do Galindo: as 5 telas IDÊNTICAS ao modelo.
Este arquivo (a) tira os prints do app (1360 px e 390 px, dados fictícios de tests/dados/) e do modelo para conferência
lado a lado em docs/04_design/comparacao/<tela>-app.png, <tela>-app-celular.png e <tela>-modelo.png, e (b) confere o tema
por regras automáticas (fundo, cartão, fontes, botão principal, vermelho só no Apagar, nada de Google Fonts)."""
import re, pathlib, random, datetime
import pytest
from conftest import URL, RAIZ, DADOS

DESIGN = RAIZ / "docs" / "04_design"
SAIDA = DESIGN / "comparacao"
JS_MODELO = (RAIZ / "tests" / "f144_modelo.js").read_text(encoding="utf-8")
TELAS = ["painel", "relatorio", "colunas", "config", "celular"]
MODELOS = {"painel": ("Painel", 1360), "relatorio": ("Relatorio", 1360), "colunas": ("Colunas", 1360),
           "config": ("Config", 1360), "celular": ("Celular", 390)}


def gera_pedidos():
    """Relatório fictício de compras com os números do modelo (139 pedidos; 6 fornecedores; 5 compradores; set 41, out 52, nov 46)."""
    rnd = random.Random(144)
    forn = [("Delta Insumos", 27, 11.7), ("Gama Distribuidora", 26, 14.6), ("Sigma Peças", 26, 14.9), ("Beta Materiais", 23, 13.0),
            ("Alfa Suprimentos", 22, 13.2), ("Ômega Atacado", 15, 11.0)]
    fs = [n for n, q, _ in forn for _ in range(q)]; rnd.shuffle(fs)
    meses = [9] * 41 + [10] * 52 + [11] * 46; rnd.shuffle(meses)
    comp = ["Diego Teste"] * 35 + ["Elisa Teste"] * 30 + ["Fabio Teste"] * 28 + ["Gisele Teste"] * 24 + ["Hugo Teste"] * 22; rnd.shuffle(comp)
    media = {n: m for n, _, m in forn}
    linhas = ["Pedido;Data do pedido;Data de entrega;Comprador;Fornecedor;Valor"]
    for i in range(139):
        d = min(25, max(2, round(rnd.gauss(media[fs[i]], 4)))) if i else 25
        ini = datetime.datetime(2026, meses[i], rnd.randint(1, 28), 9, 0)
        linhas.append(";".join(["PC%04d" % i, ini.strftime("%d/%m/%Y %H:%M"), (ini + datetime.timedelta(days=d)).strftime("%d/%m/%Y %H:%M"), comp[i], fs[i], "%d,00" % (500 + 13 * i)]))
    (DADOS / "pedidos.csv").write_text("\n".join(linhas), encoding="utf-8")


gera_pedidos()


def novo(browser, largura):
    c = browser.new_context(viewport={"width": largura, "height": 900}, accept_downloads=True, service_workers="allow")
    c.reqs = []
    c.on("request", lambda r: c.reqs.append(r.url))
    c.set_default_timeout(5000)
    pg = c.new_page()
    pg.goto(URL)
    pg.wait_for_timeout(800)
    return c, pg


def dados(pg, arquivo="pedidos.csv"):
    pg.get_by_text("Config", exact=True).first.click()
    pg.get_by_label("Cliente", exact=True).fill("Cliente Teste")
    pg.get_by_label("Área", exact=True).fill("Compras")
    pg.locator("#cfgPrazo").fill("360")           # 15 dias, como no modelo
    pg.get_by_text("Painel", exact=True).first.click()
    pg.locator("input[type=file]").first.set_input_files([str(DADOS / arquivo)])
    pg.wait_for_timeout(1000)


def confirmar(pg):
    pg.get_by_role("button", name="Confirmar", exact=True).first.click()
    pg.wait_for_timeout(900)
    pg.keyboard.press("Escape")          # fecha "O que você quer acompanhar?" (padrão do painel)
    pg.wait_for_timeout(300)


def monta(pg, tela):
    """Deixa o app na tela pedida."""
    if tela == "colunas":
        dados(pg)                         # a janela "Esta coluna é o quê?" abre sozinha
        return
    dados(pg)
    confirmar(pg)
    if tela in ("painel", "celular"):
        return
    if tela == "relatorio":
        pg.get_by_role("button", name="Gerar relatório", exact=True).click()
        pg.wait_for_timeout(1200)
    elif tela == "config":
        pg.get_by_text("Config", exact=True).first.click()
        pg.wait_for_timeout(400)


def tira(pg, caminho, full=False):
    SAIDA.mkdir(parents=True, exist_ok=True)
    pg.evaluate("() => document.activeElement && document.activeElement.blur && document.activeElement.blur()")
    pg.screenshot(path=str(caminho), full_page=full)   # só a 1ª tela (viewport), menos o relatório, que vai inteiro


@pytest.mark.parametrize("tela", TELAS)
def test_prints_do_modelo(browser, tela):
    nome, larg = MODELOS[tela]
    h = (DESIGN / f"{nome}.dc.html").read_text(encoding="utf-8")
    h = re.sub(r"<sc-for ", '<template data-sc="for" ', h).replace("</sc-for>", "</template>")
    h = re.sub(r"<sc-if ", '<template data-sc="if" ', h).replace("</sc-if>", "</template>")
    h = re.sub(r'<link[^>]+fonts\.googleapis[^>]*>', "", h)       # o modelo pede Google Fonts; aqui só a cópia embutida do app vale
    c = browser.new_context(viewport={"width": larg, "height": 900})
    pg = c.new_page()
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.set_content(h)
    pg.add_script_tag(content=JS_MODELO)
    pg.wait_for_timeout(400)
    assert not erros, erros
    tira(pg, SAIDA / f"{tela}-modelo.png", full=(tela == "relatorio"))
    c.close()


@pytest.mark.parametrize("tela", TELAS)
@pytest.mark.parametrize("larg,sufixo", [(1360, ""), (390, "-celular")])
def test_prints_do_app(browser, tela, larg, sufixo):
    if tela == "celular" and larg == 1360:
        pytest.skip("a tela Celular só existe em 390 px")
    c, pg = novo(browser, larg)
    monta(pg, tela)
    if tela == "colunas":
        assert pg.get_by_text("Esta coluna é o quê?").first.is_visible()
    nome = "celular-app.png" if tela == "celular" else f"{tela}-app{sufixo}.png"
    tira(pg, SAIDA / nome, full=(tela == "relatorio"))
    c.close()


# ---------------- conferências automáticas do tema ----------------
def rgb(pg, seletor, prop):
    return pg.evaluate("([s,p]) => getComputedStyle(document.querySelector(s))[p]", [seletor, prop])


@pytest.fixture()
def painel(browser):
    c, pg = novo(browser, 1360)
    monta(pg, "painel")
    yield pg
    c.close()


def test_fundo_do_body(painel):
    assert rgb(painel, "body", "backgroundColor") == "rgb(9, 19, 23)"
    assert "linear-gradient" in rgb(painel, "body", "backgroundImage")      # grade fina


def test_cartoes_borda_e_canto(painel):
    assert rgb(painel, "#cardRel", "borderTopColor") == "rgb(36, 69, 79)"
    assert rgb(painel, "#cardRel", "borderTopLeftRadius") == "14px"
    assert rgb(painel, ".card", "borderTopLeftRadius") == "14px"


def test_titulos_em_space_grotesk(painel):
    assert "Space Grotesk" in rgb(painel, "h1", "fontFamily")
    assert "Space Grotesk" in rgb(painel, ".kpi b", "fontFamily")
    ok = painel.evaluate("""async () => { await document.fonts.ready;
        return document.fonts.check("700 18px 'Space Grotesk'") && document.fonts.check("400 16px Inter"); }""")
    assert ok, "as fontes embutidas não carregaram"
    assert "Inter" in rgb(painel, "body", "fontFamily")


def test_botao_principal_ciano(painel):
    assert rgb(painel, "#gerarXlsx", "backgroundColor") == "rgb(34, 211, 238)"


def test_mostradores_redondos_na_composicao(painel):
    assert painel.locator("#cardMostradores .mostradorItem").count() == 3
    assert painel.locator("#cardMostradores .mostrador circle").count() >= 9
    assert painel.locator("#cartaoTempo .mostradorItem").count() == 0        # não repete no cartão "Tempo entre datas" de baixo


# ---------------- arrumação do modelo (Galindo, 03/12/2026, caminho 1) ----------------
def caixa(pg, seletor):
    b = pg.locator(seletor).first.bounding_box()
    assert b, seletor
    return b


def test_arrumacao_topo_a_direita(painel):
    pg = painel
    ab = [caixa(pg, "#" + i) for i in ("tPainel", "tRel", "tConfig")]
    assert ab[0]["x"] < ab[1]["x"] < ab[2]["x"] and abs(ab[0]["y"] - ab[2]["y"]) < 4          # abas lado a lado, nesta ordem
    carregar, gsi, marca = caixa(pg, "label.pick"), caixa(pg, "header.top .gsi"), caixa(pg, "header.top .marca")
    assert ab[2]["x"] + ab[2]["width"] <= carregar["x"] + 2 and carregar["x"] + carregar["width"] <= gsi["x"] + 2
    assert ab[0]["x"] > 680 and gsi["x"] > 1050                                               # abas, Carregar e GSI no lado direito
    assert marca["x"] < 60 and abs(marca["y"] - ab[0]["y"]) < 40                              # marca à esquerda, na mesma faixa
    assert pg.locator("header.top h1").inner_text().strip().lower() == "raio x do relatório"
    sub = pg.locator("header.top .subTopo").inner_text()
    assert "Compras" in sub and "Cliente Teste" in sub and "139 registros" in sub
    for i in ("tirarFotos", "apagarRecarregar", "cliSel", "btnAcomp"):                       # os demais botões continuam, na 2ª faixa
        assert pg.locator("#" + i).is_visible(), i
        assert caixa(pg, "#" + i)["y"] > carregar["y"] + carregar["height"] - 2, i


def test_arrumacao_painel_primeira_fileira(painel):
    pg = painel
    tempo, mostr = caixa(pg, "#cardTempoCat"), caixa(pg, "#cardMostradores")
    assert mostr["x"] > tempo["x"] + tempo["width"] - 2 and abs(mostr["y"] - tempo["y"]) < 4           # mostradores à direita do cartão de tempo
    assert pg.locator("#cardTempoCat .tcRow").count() == 6 and pg.locator("#cardTempoCat .cqFrase").count() == 1


def test_arrumacao_painel_segunda_fileira_e_faixa(painel):
    pg = painel
    tempo, kp, pe, mes = caixa(pg, "#cardTempoCat"), caixa(pg, "#cardKpis"), caixa(pg, "#cardPe"), caixa(pg, "#cardMes")
    assert kp["y"] >= tempo["y"] + tempo["height"] - 2                                                 # 2ª fileira abaixo da 1ª
    assert kp["x"] < pe["x"] < mes["x"] and abs(kp["y"] - pe["y"]) < 4 and abs(pe["y"] - mes["y"]) < 4
    assert pg.locator("#cardKpis .kpi").count() == 4 and pg.locator("#cardPe .peCol").count() == 6
    assert pg.locator("#kTotal b").inner_text() == "139" and pg.locator("#cardKpis #kTotal").count() == 1
    faixa, gerar = caixa(pg, "#faixaAjuda"), caixa(pg, "#gerarXlsx")
    assert faixa["y"] >= kp["y"] + kp["height"] - 2                                                    # faixa âmbar abaixo
    assert gerar["x"] > faixa["x"] + faixa["width"] * 0.7 and faixa["y"] <= gerar["y"] <= faixa["y"] + faixa["height"]   # "Gerar relatório" à direita, dentro da faixa
    assert "Preciso da sua ajuda" in pg.locator("#faixaAjuda").inner_text()


def test_arrumacao_sem_datas_a_grade_se_reacomoda(browser, tmp_path):
    c, pg = novo(browser, 1360)
    (tmp_path / "so_categoria.csv").write_text("Codigo;Setor;Comprador\n" + "\n".join("A%03d;Setor %d;Comp %d" % (i, i % 3, i % 4) for i in range(40)), encoding="utf-8")
    pg.locator("input[type=file]").first.set_input_files([str(tmp_path / "so_categoria.csv")])
    pg.wait_for_timeout(1000)
    confirmar(pg)
    assert pg.locator("#cardTempoCat").count() == 0 and pg.locator("#cardMostradores").count() == 0 and pg.locator("#cardMes").count() == 0
    assert pg.locator("#cardKpis").is_visible() and pg.locator("#cardPe").is_visible()
    c.close()


def test_arrumacao_celular_empilhada(browser):
    c, pg = novo(browser, 390)
    monta(pg, "celular")
    ys = [caixa(pg, s)["y"] for s in ("#cardKpis", "#cardMes", "#cardTempoCat", "#faixaAjuda .bocaPapel", "#gerarXlsx")]
    assert ys == sorted(ys) and len(set(ys)) == 5
    assert pg.locator("#cardKpis .kpi").count() == 4 and pg.locator("#cardMes .peColC").count() == 3
    assert pg.locator("#cardTempoCat .tcLin").count() == 6
    pg.locator("#celTroca").click()
    assert pg.locator("#cardTempoCat table").count() == 1
    assert pg.evaluate("() => document.documentElement.scrollWidth <= 390")
    c.close()


def test_arrumacao_relatorio_e_aba(painel):
    pg = painel
    pg.locator("#tRel").click()
    pg.wait_for_timeout(800)
    assert pg.locator("#relatorio").is_visible() and "on" in pg.locator("#tRel").get_attribute("class")
    assert pg.locator(".relCapa .relIdx a").count() >= 3                      # atalhos dentro da capa, como no modelo
    assert pg.locator("#relatorio").bounding_box()["width"] <= 1170
    pg.get_by_role("button", name="Voltar ao painel", exact=True).click()
    assert pg.locator("#painel").is_visible()


def test_arrumacao_config_em_grade(browser):
    c, pg = novo(browser, 1360)
    monta(pg, "config")
    xs = [caixa(pg, "#" + i) for i in ("cfgAparencia", "cfgRegras", "cfgAprendeu")]
    assert xs[0]["x"] < xs[1]["x"] < xs[2]["x"] and abs(xs[0]["y"] - xs[2]["y"]) < 4          # 1ª fileira: 3 cartões lado a lado
    dados_, extra = caixa(pg, "#cfgDados"), caixa(pg, "#cfgPedido")
    assert dados_["y"] > xs[0]["y"] + xs[0]["height"] - 2 and extra["y"] >= dados_["y"] - 2    # o que o app tem a mais vem depois
    assert pg.locator("#cfgHoje").inner_text().startswith("Hoje:")
    c.close()


JS_VERMELHOS = """() => {
  const ruim = (c) => { const m = /rgba?\\((\\d+), (\\d+), (\\d+)(?:, ([\\d.]+))?\\)/.exec(c || ''); if (!m) return false;
    const [r, g, b] = [+m[1], +m[2], +m[3]], a = m[4] === undefined ? 1 : +m[4]; return a > 0.05 && r > 180 && g < 110 && b < 130; };
  const achou = [];
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('#apagarTudo')) continue;
    const cs = getComputedStyle(e);
    for (const p of ['color', 'backgroundColor', 'borderTopColor', 'borderLeftColor', 'fill', 'stroke', 'outlineColor'])
      if (ruim(cs[p]) && cs.display !== 'none') achou.push(e.tagName + '#' + e.id + '.' + (e.getAttribute('class') || '') + ' ' + p + '=' + cs[p]);
  }
  return achou;
}"""


@pytest.mark.parametrize("tela", ["painel", "relatorio", "colunas", "config"])
def test_vermelho_so_no_apagar(browser, tela):
    c, pg = novo(browser, 1360)
    monta(pg, tela)
    assert pg.evaluate(JS_VERMELHOS) == []
    if tela == "config":
        assert pg.evaluate("() => { const m = /rgba?\\((\\d+), (\\d+), (\\d+)/.exec(getComputedStyle(document.querySelector('#apagarTudo')).color); return +m[1] > 200 && +m[2] < 200; }")
    c.close()


def test_sem_google_fonts(browser):
    assert "fonts.googleapis" not in (RAIZ / "index.html").read_text(encoding="utf-8")
    assert "fonts.googleapis" not in (RAIZ / "src" / "app.html").read_text(encoding="utf-8")
    c, pg = novo(browser, 1360)
    monta(pg, "painel")
    pg.get_by_role("button", name="Gerar relatório", exact=True).click()
    pg.wait_for_timeout(1000)
    assert [u for u in c.reqs if "googleapis" in u or "gstatic" in u] == []
    assert [u for u in c.reqs if not u.startswith(URL) and not u.startswith("data:") and not u.startswith("blob:")] == []
    c.close()


def test_marca_gsi_no_topo_e_na_capa(painel):
    assert painel.locator("header.top .gsiSel").inner_text() == "GSI"
    painel.get_by_role("button", name="Gerar relatório", exact=True).click()
    painel.wait_for_timeout(1000)
    assert painel.locator(".relCapa .gsiSel").count() == 1
