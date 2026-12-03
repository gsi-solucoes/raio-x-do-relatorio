"""F-102 (V2 E8, V2.8 e V2.9): OCR em outros idiomas e fotos pela câmera. CA-370, CA-371, CA-372; ⚖️ D-106.
Oráculo do CA-370: a própria tabela em inglês desenhada no teste (dados fictícios), comparada célula a célula na janela
'Conferir leitura'. Câmera: câmera falsa do Chrome (--use-fake-device-for-media-stream)."""
import pathlib, random, re, time
import pytest
from conftest import URL
from test_etapa1 import enviar, carregar
from test_etapa7b import grade
from test_etapa7c import esperar_conf, mostrar_tudo, LONGO

FONTE = next((f for f in ("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf") if pathlib.Path(f).exists()), None)
CAB = ["Code", "Customer", "Country", "Amount", "Status"]
CLIENTES = ["Northwind Traders", "Harbor Supply", "Maple Goods", "Silver Lake", "Bright Tools"]
PAISES = ["Canada", "Ireland", "England", "Scotland", "Wales"]
STATUS = ["Shipped", "Pending", "Delivered", "Returned"]


def tabela_ingles(n=20, semente=102):
    r = random.Random(semente)
    return [[f"E{i:04d}", r.choice(CLIENTES), r.choice(PAISES), f"{r.randint(10, 999)}.{r.randint(0, 99):02d}", r.choice(STATUS)] for i in range(1, n + 1)]


def foto_ingles(tmp_path, linhas):
    PIL = pytest.importorskip("PIL")
    from PIL import Image, ImageDraw, ImageFont
    if not FONTE:
        pytest.skip("sem fonte TrueType")
    fn = ImageFont.truetype(FONTE, 38)
    xs = [30, 260, 720, 1060, 1330]
    im = Image.new("L", (1700, 90 + 56 * (len(linhas) + 1)), 245)
    d = ImageDraw.Draw(im)
    y = 40
    for x, t in zip(xs, CAB):
        d.text((x, y), t, font=fn, fill=15)
    for row in linhas:
        y += 56
        for x, t in zip(xs, row):
            d.text((x, y), t, font=fn, fill=20)
    p = tmp_path / "sales_en.png"
    im.save(p)
    return p


@pytest.mark.skip(reason="F-141: caixa de idioma retirada; idioma automático (só português por ora, D-63 V2)")
def test_CA370_ingles_com_idioma_ingles_le_95_por_cento(ctx, page, tmp_path):
    linhas = tabela_ingles()
    arq = foto_ingles(tmp_path, linhas)
    page.locator("#ocrIdioma").select_option("eng")
    enviar(page, arq)
    d = esperar_conf(page, LONGO)
    mostrar_tudo(d)
    g = grade(d)
    cab = [g.get(f"Cabeçalho, coluna {j}", "") for j in range(1, 6)]
    assert cab == CAB, cab
    ok = sum(g.get(f"Linha {i}, {c}") == v for i, row in enumerate(linhas, 1) for c, v in zip(CAB, row))
    total = len(linhas) * len(CAB)
    assert ok / total >= 0.95, (ok, total)
    assert any(u.endswith("/vendor/ocr/lang/eng.traineddata.gz") for u in ctx.reqs), "o idioma inglês vem do próprio app"
    assert not [u for u in ctx.reqs if not u.startswith((URL.rstrip("/"), "data:", "blob:"))], "nada de outra origem (D-106)"


@pytest.mark.skip(reason="F-141: caixa de idioma retirada; idioma automático (só português por ora, D-63 V2)")
def test_idioma_lembrado_por_cliente(page):
    sel = page.locator("#ocrIdioma")
    assert sel.input_value() == "por", "português é o padrão"
    assert [o.strip() for o in sel.locator("option").all_inner_texts()] == ["Português", "Inglês", "Espanhol", "Português + Inglês"]
    sel.select_option("spa")
    page.reload(); page.wait_for_timeout(1000)
    assert page.locator("#ocrIdioma").input_value() == "spa"


# ---------------- câmera ----------------
def contexto_camera(browser, permitir):
    args = ["--no-sandbox", "--use-fake-device-for-media-stream"] + (["--use-fake-ui-for-media-stream"] if permitir else [])
    b = browser.browser_type.launch(executable_path="/usr/bin/google-chrome", args=args)
    c = b.new_context(viewport={"width": 1280, "height": 900}, permissions=["camera"] if permitir else [])
    c.set_default_timeout(6000)
    pg = c.new_page()
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.evaluate("""() => { window.__toasts = []; const t = document.querySelector('#toast');
      new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); }""")
    return b, pg


def test_CA371_tres_fotos_x_em_uma_e_le_duas_na_ordem(browser):
    b, pg = contexto_camera(browser, True)
    try:
        pg.get_by_role("button", name="Tirar fotos", exact=True).click()
        d = pg.locator("dialog").filter(has_text="Tirar fotos").first
        d.wait_for(state="visible")
        pg.wait_for_timeout(1500)   # a câmera falsa começa a mandar quadros
        for _ in range(3):
            d.get_by_role("button", name="+ Adicionar foto", exact=True).click()
            pg.wait_for_timeout(200)
        assert d.locator("#filaFotos img").count() == 3
        assert [a for a in d.locator("#filaFotos img").evaluate_all("els => els.map(e => e.alt)")] == ["Foto 1", "Foto 2", "Foto 3"]
        d.get_by_role("button", name="Tirar a foto 2", exact=True).click()
        assert d.locator("#filaFotos img").count() == 2
        d.get_by_role("button", name="Ler as fotos", exact=True).click()
        fim = time.time() + LONGO / 1000
        while time.time() < fim:
            ts = pg.evaluate("window.__toasts")
            if any("Lendo a foto 2 de 2" in t for t in ts) and not pg.locator("dialog").filter(has_text="Tirar fotos").count():
                break
            pg.wait_for_timeout(700)
        ts = [t for t in pg.evaluate("window.__toasts") if t.startswith("Lendo a foto")]
        ordem = [m.group(0) for t in ts for m in [re.search(r"\d+ de \d+", t)] if m]
        assert "1 de 2" in ordem and "2 de 2" in ordem and ordem.index("1 de 2") < ordem.index("2 de 2"), ts
        assert not any("de 3" in t for t in ts), ts
        assert pg.evaluate("[...document.querySelectorAll('video')].every(v => !v.srcObject || v.srcObject.getTracks().every(t => t.readyState === 'ended'))")
    finally:
        b.close()


def test_CA372_sem_permissao_avisa_e_escolher_arquivo_continua(browser):
    b, pg = contexto_camera(browser, False)
    try:
        pg.get_by_role("button", name="Tirar fotos", exact=True).click()
        fim = time.time() + 15
        while time.time() < fim and not any("Não consegui abrir a câmera" in t for t in pg.evaluate("window.__toasts")):
            pg.wait_for_timeout(300)
        assert any("Não consegui abrir a câmera" in t for t in pg.evaluate("window.__toasts")), pg.evaluate("window.__toasts")
        assert not pg.locator("dialog[open]").filter(has_text="Tirar fotos").count()
        carregar(pg, "vendas.csv")
        assert "500" in pg.locator("#kTotal b").inner_text()
    finally:
        b.close()


def test_app_js_sem_erro_de_sintaxe():
    """Regressão (F-102): um comentário no meio de uma linha de uma só função cortou o resto do app.js; o app inteiro parava."""
    import subprocess, os
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for f in ("app.js", "core.js"):
        p = subprocess.run(["node", "--check", os.path.join(raiz, "src", f)], capture_output=True, text=True)
        assert p.returncode == 0, (f, p.stderr[-800:])
