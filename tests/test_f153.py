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
    carregar(pg, "chamados.csv")
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    txt = pg.locator("#comDados").inner_text()
    assert "No prazo" not in txt and "Dentro de" not in txt, txt[:800]


def test_b_com_prazo_o_cartao_volta(pg):
    carregar(pg, "chamados.csv")
    config(pg, prazo=48)
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    assert "No prazo" in pg.locator("#comDados").inner_text()


def test_cef_tempo_diz_qual_tempo_e_o_periodo_e_quantos(pg):
    carregar(pg, "chamados.csv")
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    t = pg.locator("#composicao").inner_text()
    assert re.search(r"de \d\d/\d\d/\d{4} a \d\d/\d\d/\d{4}", t), t[:1500]
    assert "com as duas datas" in t and "tempo total até concluir" in t, t[:1500]   # Abertura → Conclusão


def test_d_quadro_de_tempo_tem_seletor(pg):
    carregar(pg, "chamados.csv")
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    if pg.locator("#cartaoTempo").count() == 0:
        return
    for rot in ["Por semana", "Por mês", "Por categoria", "Por dia", re.compile(r"^Por (?!faixa|semana|mês|categoria|dia)")]:
        pg.locator("#cartaoTempo").get_by_role("button", name=rot).click()
        pg.wait_for_timeout(300)
        assert "mediana" in pg.locator("#cartaoTempo").inner_text().lower()
    assert pg.locator("#cartaoTempo select[aria-label*='Situação']").count() == 1


def test_f154_renomear_o_tempo_e_blocos_com_periodo(pg):
    carregar(pg, "chamados.csv")
    abrir_painel(pg)
    pg.wait_for_timeout(500)
    campo = pg.get_by_label("Nome deste tempo")
    campo.fill("espera até concluir")
    campo.press("Enter")
    pg.wait_for_timeout(500)
    assert "espera até concluir" in pg.locator("#cartaoTempo").inner_text()
    assert "espera até concluir" in pg.locator("#composicao").inner_text()
    blocos = pg.locator("#comDados .card:not(#cartaoTempo)")
    assert blocos.count() >= 1
    sem = [i for i in range(blocos.count()) if blocos.nth(i).locator(".quemMede").count() == 0 and blocos.nth(i).is_visible() and blocos.nth(i).locator("h3").count() and "repetidos" not in blocos.nth(i).inner_text().lower() and blocos.nth(i).get_attribute("id") not in ("cardRel", "cardHist")]
    assert not sem, sem


def test_f152_montar_indicador_sem_formula(pg):
    carregar(pg, "chamados.csv")
    abrir_config(pg)
    pg.wait_for_timeout(300)
    box = pg.locator("#montaBox")
    box.get_by_role("button", name="Abertura", exact=True).click()
    box.get_by_role("button", name="Conclusão", exact=True).click()
    opc = box.locator("button[data-op=tempo]")
    assert opc.count() == 1
    import datetime as dt
    from test_relatorio_e1 import CHAMADOS, dh_
    d = [(dh_(r["Conclusão"]) - dh_(r["Abertura"])).total_seconds() / 86400 for r in CHAMADOS if r["Conclusão"] and r["Abertura"] and dh_(r["Conclusão"]) >= dh_(r["Abertura"])]
    esperado = sum(d) / len(d)
    prev = opc.locator(".prev").inner_text().replace(".", "").replace(",", ".")
    assert abs(float(prev) - esperado) < 0.06, (prev, esperado)
    opc.click()
    assert "total" in box.locator("#montaNome").input_value().lower() or "tempo" in box.locator("#montaNome").input_value().lower()
    assert box.locator(".quebra").count() >= 1 and "Por " in box.locator(".quebra").first.inner_text()
    box.locator("#montaNome").fill("Meu tempo de espera")
    box.locator("#montaSalvar").click()
    pg.wait_for_timeout(300)
    assert "Meu tempo de espera" in pg.locator("#listaContas").inner_text()


def test_f155_comparar_dois_valores_e_valor_tipico(pg):
    from test_relatorio_e1 import CHAMADOS, dh_
    import statistics
    carregar(pg, "chamados.csv")
    abrir_config(pg)
    pg.wait_for_timeout(300)
    box = pg.locator("#montaBox")
    box.get_by_role("button", name="Responsável", exact=True).click()
    cmp_ = box.locator("#montaComparar")
    assert cmp_.count() == 1
    sels = cmp_.locator("select")
    a, b = sels.nth(0).input_value(), sels.nth(1).input_value()
    assert a != b
    na = sum(1 for r in CHAMADOS if r["Responsável"] == a)
    nb = sum(1 for r in CHAMADOS if r["Responsável"] == b)
    linha = cmp_.locator("tbody tr").first.inner_text().replace("\t", " ")
    assert str(na) in linha.replace(".", "") and str(nb) in linha.replace(".", ""), (linha, na, nb)
    box.get_by_role("button", name="Limpar").click()
    box.get_by_role("button", name="Abertura", exact=True).click()
    box.get_by_role("button", name="Conclusão", exact=True).click()
    op = box.locator("button[data-op=tipico]")
    d = [(dh_(r["Conclusão"]) - dh_(r["Abertura"])).total_seconds() / 86400 for r in CHAMADOS if r["Conclusão"] and r["Abertura"] and dh_(r["Conclusão"]) >= dh_(r["Abertura"])]
    prev = float(op.locator(".prev").inner_text().replace(".", "").replace(",", "."))
    assert abs(prev - statistics.median(d)) < 0.06, (prev, statistics.median(d))


def test_f156_data_mais_numero_e_quebra_com_rotulo(pg):
    """F-156 (3): data + número = o número ao longo do tempo (mês a mês); a quebra por categoria diz 'espera típica'."""
    import csv
    from collections import defaultdict
    carregar(pg, "vendas.csv")
    abrir_config(pg)
    pg.wait_for_timeout(300)
    box = pg.locator("#montaBox")
    box.get_by_role("button", name="Data", exact=True).click()
    box.get_by_role("button", name="Valor", exact=True).click()
    op = box.locator("button[data-op=serie]")
    assert op.count() == 1
    op.click()
    ser = box.locator("#montaSerie")
    assert ser.count() == 1
    assert "soma de Valor" in ser.inner_text() and "entram" in ser.inner_text()
    soma = defaultdict(float)
    for r in csv.DictReader(open("tests/dados/vendas.csv", encoding="utf-8"), delimiter=";"):
        d, m, a = r["Data"].split("/")
        soma[f"{m}/{a}"] += float(r["Valor"].replace(",", "."))
    itens = ser.locator("li").all_inner_texts()
    assert len(itens) == len(soma), (len(itens), len(soma))
    for t in itens:
        k, v = t.split(": ")
        assert abs(float(v.replace(".", "").replace(",", ".")) - soma[k]) < 0.06, (t, soma[k])


def test_f156_quebra_do_tempo_diz_espera_tipica(pg):
    carregar(pg, "chamados.csv")
    abrir_config(pg)
    pg.wait_for_timeout(300)
    box = pg.locator("#montaBox")
    box.get_by_role("button", name="Abertura", exact=True).click()
    box.get_by_role("button", name="Conclusão", exact=True).click()
    box.locator("button[data-op=tipico]").click()
    t = box.locator(".quebra").first.inner_text()
    assert "espera típica" in t and "de " in t and " a " in t, t


def test_f156_nome_de_coluna_com_aspas_nao_vira_formula(pg, tmp_path):
    """Revisor (Médio): coluna com aspas no nome não pode virar fórmula injetada no montador."""
    f = tmp_path / "estranho.csv"
    f.write_text('Código;Data;"Va""lor";Valor\n' + "".join(f"X{i:03d};{i % 28 + 1:02d}/0{i % 6 + 1}/2026;{i};{i * 2},50\n" for i in range(1, 41)), encoding="utf-8")
    carregar(pg, f)
    abrir_config(pg)
    pg.wait_for_timeout(300)
    box = pg.locator("#montaBox")
    assert box.get_by_role("button", name='Va"lor', exact=True).count() == 0
    assert box.get_by_role("button", name="Valor", exact=True).count() <= 1
