"""F-141 (pedido do Galindo na homologação): o idioma da leitura de foto é automático, sem caixa no topo (D-63 V2)."""
import pathlib
from test_etapa1 import enviar
from test_etapa7b import grade
from test_etapa7c import esperar_conf, mostrar_tudo, LONGO

DADOS = pathlib.Path(__file__).parent / "dados"


def test_f141_sem_caixa_de_idioma_no_topo(page):
    assert page.locator("#lOcrIdioma").count() == 0
    assert page.locator("#ocrIdioma").count() == 0
    assert "Idioma do documento" not in page.locator("body").inner_text()


def test_f141_foto_e_lida_igual_a_antes_sem_perguntar_idioma(page):
    enviar(page, DADOS / "vendas_foto_1.jpg")
    d = esperar_conf(page, LONGO)
    assert "Linhas lidas: 30" in d.inner_text()
    mostrar_tudo(d)
    g = grade(d)
    assert len({k.split(", ")[1] for k in g if k.startswith("Linha 1, ")}) == 7


def test_f141_leitura_fraca_em_portugues_tenta_ingles_e_nao_pergunta(ctx, page, tmp_path):
    from PIL import Image, ImageFilter
    from test_f102 import foto_ingles, tabela_ingles, CAB
    linhas = tabela_ingles()
    p = foto_ingles(tmp_path, linhas)
    Image.open(p).convert("L").filter(ImageFilter.GaussianBlur(2.6)).save(p)   # desfocada: português sai com confiança média < 75
    enviar(page, p)
    d = esperar_conf(page, LONGO)
    mostrar_tudo(d)
    g = grade(d)
    ok = sum(g.get(f"Linha {i}, {c}") == v for i, row in enumerate(linhas, 1) for c, v in zip(CAB, row))
    assert any(u.endswith("/vendor/ocr/lang/eng.traineddata.gz") for u in ctx.reqs), "leitura fraca deve tentar o inglês"
    assert ok / (len(linhas) * len(CAB)) >= 0.5, ok


def test_f141_foto_boa_em_portugues_nao_faz_segunda_leitura(ctx, page):
    enviar(page, DADOS / "vendas_foto_1.jpg")
    esperar_conf(page, LONGO)
    assert not any(u.endswith("/vendor/ocr/lang/eng.traineddata.gz") for u in ctx.reqs)
