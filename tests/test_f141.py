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
