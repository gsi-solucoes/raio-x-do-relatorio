"""F-142 (pedido do Galindo na homologação): depois de carregar, o app abre o Painel no relatório que acabou de entrar."""
from test_etapa1 import enviar, mapear_se_preciso, fechar_acompanhar, abrir_config, abrir_painel


def painel_visivel(page):
    return page.locator("#painel").is_visible() and not page.locator("#config").is_visible()


def carrega_da_config(page, arq):
    abrir_config(page)
    assert page.locator("#config").is_visible()
    enviar(page, arq)
    mapear_se_preciso(page)
    fechar_acompanhar(page)


def test_f142_carregar_na_config_abre_o_painel(page):
    carrega_da_config(page, "vendas.csv")
    assert painel_visivel(page)
    assert page.locator("#fConj").input_value() != ""


def test_f142_com_dois_relatorios_fica_o_ultimo_carregado(page):
    carrega_da_config(page, "vendas.csv")
    primeiro = page.locator("#fConj").input_value()
    carrega_da_config(page, "chamados.csv")
    assert painel_visivel(page)
    segundo = page.locator("#fConj").input_value()
    assert segundo != primeiro
    assert "chamado" in page.locator("#fConj").evaluate("e => e.selectedOptions[0].textContent").lower()
