"""F-144: design final, tema "raio X redesenhado" (docs/04_design/). Régua do Galindo: as 5 telas IDÊNTICAS ao modelo.
Este arquivo (a) tira os prints do app (1360 px e 390 px, dados fictícios de tests/dados/) e do modelo para conferência
lado a lado em docs/04_design/comparacao/<tela>-app.png, <tela>-app-celular.png e <tela>-modelo.png, e (b) confere o tema
por regras automáticas (fundo, cartão, fontes, botão principal, vermelho só no Apagar, nada de Google Fonts)."""
import re, pathlib
import pytest
from conftest import URL, RAIZ, DADOS

DESIGN = RAIZ / "docs" / "04_design"
SAIDA = DESIGN / "comparacao"
JS_MODELO = (RAIZ / "tests" / "f144_modelo.js").read_text(encoding="utf-8")
TELAS = ["painel", "relatorio", "colunas", "config", "celular"]
MODELOS = {"painel": ("Painel", 1360), "relatorio": ("Relatorio", 1360), "colunas": ("Colunas", 1360),
           "config": ("Config", 1360), "celular": ("Celular", 390)}


def novo(browser, largura):
    c = browser.new_context(viewport={"width": largura, "height": 900}, accept_downloads=True, service_workers="allow")
    c.reqs = []
    c.on("request", lambda r: c.reqs.append(r.url))
    c.set_default_timeout(5000)
    pg = c.new_page()
    pg.goto(URL)
    pg.wait_for_timeout(800)
    return c, pg


def dados(pg, arquivo="chamados.csv"):
    pg.get_by_text("Config", exact=True).first.click()
    pg.get_by_label("Cliente", exact=True).fill("Cliente Teste")
    pg.get_by_label("Área", exact=True).fill("Compras")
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


def tira(pg, caminho, so_janela=False):
    SAIDA.mkdir(parents=True, exist_ok=True)
    pg.screenshot(path=str(caminho), full_page=True)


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
    tira(pg, SAIDA / f"{tela}-modelo.png")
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
    tira(pg, SAIDA / nome)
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


def test_mostradores_redondos_no_cartao_de_tempo(painel):
    assert painel.locator("#cartaoTempo .mostradorItem").count() == 3
    assert painel.locator("#cartaoTempo .mostrador circle").count() >= 9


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
