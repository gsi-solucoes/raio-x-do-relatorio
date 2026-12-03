"""F-140: botões "Marcar todas" e "Desmarcar todas" na janela "O que você quer acompanhar?"."""
import pytest
from conftest import URL, DADOS
from test_etapa1 import enviar, mapear_se_preciso


@pytest.fixture()
def janela(ctx):
    p = ctx.new_page()
    p.goto(URL)
    p.wait_for_timeout(800)
    enviar(p, DADOS / "vendas.csv")
    mapear_se_preciso(p)
    p.wait_for_selector("#dlgAcomp[open]")
    return p


def marcadas(p):
    return p.evaluate("[...document.querySelectorAll('#acompLista input[type=checkbox]')].filter(x => x.checked).length")


def total(p):
    return p.locator("#acompLista input[type=checkbox]").count()


def test_marcar_e_desmarcar_todas(janela):
    p = janela
    n = total(p)
    assert n > 1
    p.get_by_role("button", name="Marcar todas", exact=True).click()
    assert marcadas(p) == n
    p.get_by_role("button", name="Desmarcar todas", exact=True).click()
    assert marcadas(p) == 0


def test_marcar_todas_e_confirmar_leva_tudo_ao_painel(janela):
    p = janela
    n = total(p)
    p.get_by_role("button", name="Desmarcar todas", exact=True).click()
    p.get_by_role("button", name="Marcar todas", exact=True).click()
    p.locator("#acompOk").click()
    p.wait_for_selector("#dlgPainel[open]")
    assert p.locator("#painelLista li").count() == n
