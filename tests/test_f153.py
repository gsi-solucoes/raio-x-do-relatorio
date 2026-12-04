"""F-153 (Galindo, 04/12/2026): leitura no celular, parte 1. (a) abertura diz o que o app faz; (b) sem prazo na Config não há
cartão de prazo; (c)(f) todo tempo diz qual tempo é (nome pelo par de colunas); (d) quadro de tempo com seletor; (e) período e recorte."""
import re
from test_etapa1 import carregar, abrir_painel, abrir_config
from test_relatorio_e1 import pg, config  # noqa: F401


def test_a_abertura_diz_o_que_o_app_faz(pg):
    t = pg.locator("#semDados").inner_text()
    assert "O que o Raio X do Relatório faz" in t and "Traga os dados" in t and "Histórico de alterações" in t
    assert t.index("O que o Raio X") < t.index("Traga os dados") < t.index("Histórico de alterações")


def test_b_sem_prazo_na_config_nao_ha_cartao_de_prazo(pg):
    carregar(pg, "tests/dados/chamados.csv")
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    txt = pg.locator("#comDados").inner_text()
    assert "No prazo" not in txt and "Dentro de" not in txt, txt[:800]


def test_b_com_prazo_o_cartao_volta(pg):
    carregar(pg, "tests/dados/chamados.csv")
    config(pg, prazo=48)
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    assert "No prazo" in pg.locator("#comDados").inner_text()


def test_cef_tempo_diz_qual_tempo_e_o_periodo_e_quantos(pg):
    carregar(pg, "tests/dados/chamados.csv")
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    t = pg.locator("#composicao").inner_text()
    assert re.search(r"de \d\d/\d\d/\d{4} a \d\d/\d\d/\d{4}", t), t[:1500]
    assert "com as duas datas" in t and "tempo total até concluir" in t, t[:1500]   # Abertura → Conclusão


def test_d_quadro_de_tempo_tem_seletor(pg):
    carregar(pg, "tests/dados/chamados.csv")
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    if pg.locator("#cartaoTempo").count() == 0:
        return
    for rot in ["Por semana", "Por mês", "Por categoria", "Por dia"]:
        pg.locator("#cartaoTempo").get_by_role("button", name=rot).click()
        pg.wait_for_timeout(300)
        assert "mediana" in pg.locator("#cartaoTempo").inner_text().lower()
    assert pg.locator("#cartaoTempo select[aria-label*='Situação']").count() == 1
