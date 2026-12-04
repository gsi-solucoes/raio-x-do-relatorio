"""F-85: aceite da etapa E3 da tela Relatório, gráficos novos (especificação 9c.10, R-160 a R-162, CA-250 a CA-259).
Escrito SÓ a partir da especificação. Oráculos em Python sobre tests/dados/vendas.csv e chamados.csv.
Relógio do navegador fixo em 28/11/2026 12:00 (fixture pg da E1).

Leitura literal da 9c.10 usada aqui:
 S1 cada gráfico novo é um elemento role="img" com aria-label "<Forma>: <título do bloco/parte>";
 S2 cada pedaço (fatia, ponto, bolha) é um elemento DENTRO dele com aria-label "<nome>: <valor>" e tabindex 0;
 S3 o texto do centro (rosca, velocímetro) é texto do próprio SVG;
 S4 "clicar abre a janela" = a janela de registros com "(<n>)" no título (como as barras);
 S5 valor negativo em Rosca/Radar/Bolhas cai em barras com aviso "<Forma> não mostra valores negativos: mostrando barras"
    (pendência B-2 da E3, ⚖️ decisão provisória do POP).
"""
import re, json, math, datetime, collections
import pytest
from conftest import URL
from test_relatorio_e1 import (pg, config, abrir_relatorio, gerar, rel, editar, concluir, controles, br, pct, d_, dh_,
                               val, em_aberto, le_csv, carregar, abrir_painel, abrir_config, enviar, mapear_se_preciso)
from test_etapa1 import backup, codigos_no_backup
from test_etapa2 import abrir_janela_r51, marcar, confirmar, fechar_seu_painel
from test_etapa6 import (edicao, sel, escolhido, opcoes, texto_cartao, heading, reabrir, restaurar, excel,
                         titulos_planilha)

VENDAS = le_csv("vendas.csv")
VENDAS_OK = [r for r in VENDAS if r["Situação"] != "Cancelado"]   # V2.19 E19a: cancelados ficam fora das somas e médias (CA-414)
CHAMADOS = le_csv("chamados.csv")
REGIOES = sorted({r["Região"] for r in VENDAS})
CLIENTES = sorted({r["Cliente"] for r in VENDAS})
CONT_REG = collections.Counter(r["Região"] for r in VENDAS)

TOTAL, SIT, CLI, REG = "Total de registros", "% por Situação", "Por Cliente", "Por Região"
VREG, VCLI, MES, TEMPO = "Valor por Região", "Valor por Cliente", "Evolução por mês (Data)", "Tempo entre duas datas"
TODOS_V = [TOTAL, SIT, CLI, REG, VREG, VCLI, MES]


# ---------------- auxiliares ----------------
def painel(page, nomes=TODOS_V, arquivo="vendas.csv"):
    abrir_janela_r51(page, arquivo)
    marcar(page, nomes)
    confirmar(page)
    fechar_seu_painel(page)
    abrir_painel(page)


def forma(page, bloco, nome):
    """Em Editar layout, muda a Forma do bloco e conclui a edição."""
    edicao(page)
    sel(page, bloco, "Forma").select_option(label=nome)
    page.wait_for_timeout(300)
    edicao(page, False)


def grafico(page, forma_, titulo):
    g = page.locator(f'[role="img"][aria-label="{forma_}: {titulo}"]').locator("visible=true")
    assert g.count() >= 1, f"sem gráfico {forma_}: {titulo}"
    return g.first


def pedacos(g):
    """aria-label dos pedaços dentro do gráfico (S2)."""
    return g.evaluate("""s => [...s.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label'))""")


def textos_svg(g):
    return g.evaluate("""s => [...s.querySelectorAll('text')].map(t => t.textContent.trim())""")


def janela_n(page, n):
    page.wait_for_timeout(500)
    j = page.locator("[role=dialog]:visible").last
    assert j.is_visible()
    t = j.inner_text()
    assert f"({n})" in t, (n, t[:200])
    j.get_by_role("button", name="Fechar").first.click()
    page.wait_for_timeout(200)


def abre_pedaco(g, rotulo):
    p = g.locator(f'[aria-label="{rotulo}"]')
    assert p.count() == 1, rotulo
    assert p.get_attribute("tabindex") == "0"
    p.dispatch_event("click")


def sem_rolagem(page):
    return page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")


def filtro_categoria(page, campo, valor):
    abrir_painel(page)
    if not page.get_by_role("combobox", name="Campo categoria").is_visible():
        page.get_by_text("Filtros", exact=True).locator("visible=true").first.click()
    page.get_by_role("combobox", name="Campo categoria").select_option(label=campo)
    page.wait_for_timeout(200)
    page.get_by_role("combobox", name="Valor", exact=True).select_option(label=valor)
    page.wait_for_timeout(400)


def filtro_de_ate(page, de, ate):
    abrir_painel(page)
    if not page.get_by_role("combobox", name="Período").is_visible():
        page.get_by_text("Filtros", exact=True).locator("visible=true").first.click()
    page.get_by_role("combobox", name="Período").select_option(label="De–até")
    page.get_by_label("De", exact=True).fill(de)
    page.get_by_label("Até", exact=True).fill(ate)
    page.wait_for_timeout(500)


def somas(regs, campo):
    s = collections.defaultdict(float)
    n = collections.Counter()
    for r in regs:
        s[r[campo]] += val(r["Valor"])
        n[r[campo]] += 1
    return s, n


# ---------------- CA-250 ----------------
def test_CA250_formas_permitidas_vendas(pg):
    painel(pg)
    edicao(pg)
    assert opcoes(sel(pg, CLI, "Forma")) == ["Barras", "Pizza", "Rosca", "Radar", "Tabela"]
    assert opcoes(sel(pg, VREG, "Forma")) == ["Barras", "Pizza", "Rosca", "Radar", "Bolhas", "Tabela"]
    assert opcoes(sel(pg, MES, "Forma")) == ["Barras", "Linha", "Área", "Pizza", "Rosca", "Tabela"]
    assert opcoes(sel(pg, SIT, "Forma")) == ["Barras", "Pizza", "Rosca", "Radar", "Velocímetro", "Tabela"]
    assert opcoes(sel(pg, TOTAL, "Forma")) == ["Número"]


def test_CA250_formas_permitidas_chamados(pg):
    painel(pg, [TOTAL, TEMPO], "chamados.csv")
    edicao(pg)
    assert opcoes(sel(pg, TEMPO, "Forma")) == ["Número", "Velocímetro"]
    assert escolhido(sel(pg, TEMPO, "Forma")) == "Número"
    assert opcoes(sel(pg, TOTAL, "Forma")) == ["Número"]


# ---------------- CA-251 ----------------
def test_CA251_rosca_por_regiao(pg):
    painel(pg, [TOTAL, REG])
    forma(pg, REG, "Rosca")
    g = grafico(pg, "Rosca", REG)
    esperado = sorted(f"{r}: {CONT_REG[r]}" for r in REGIOES)
    assert sorted(pedacos(g)) == esperado
    assert "500" in textos_svg(g)
    r0 = REGIOES[0]
    abre_pedaco(g, f"{r0}: {CONT_REG[r0]}")
    janela_n(pg, CONT_REG[r0])


# ---------------- CA-252 ----------------
def test_CA252_rosca_com_mais_de_8_fatias_vira_barras(pg):
    painel(pg, [TOTAL, CLI])
    assert len(CLIENTES) == 10
    forma(pg, CLI, "Rosca")
    t = texto_cartao(pg, CLI)
    assert "Rosca com mais de 8 fatias: mostrando barras" in t
    assert pg.locator(f'[role="img"][aria-label="Rosca: {CLI}"]').count() == 0


# ---------------- CA-253 ----------------
P_CONC = sum(1 for r in VENDAS if not em_aberto(r["Situação"])) / len(VENDAS) * 100


def test_CA253_velocimetro_situacao_com_meta(pg):
    conc = [r for r in VENDAS if r["Situação"] in ("Entregue", "Cancelado")]
    assert len(conc) == sum(1 for r in VENDAS if not em_aberto(r["Situação"]))
    p = br(P_CONC, 1)
    assert P_CONC < 90
    painel(pg, [TOTAL, SIT])
    forma(pg, SIT, "Velocímetro")
    g = grafico(pg, "Velocímetro", SIT)
    assert f"{p}% de 90%" in textos_svg(g), textos_svg(g)
    falta = br(90 - P_CONC, 1)
    assert re.search(rf"faltam {re.escape(falta)} (pontos )?para a meta", texto_cartao(pg, SIT)), texto_cartao(pg, SIT)
    abre_pedaco(g, pedacos(g)[0])
    janela_n(pg, len(conc))


def test_CA253_velocimetro_sem_meta(pg):
    config(pg, meta="")
    painel(pg, [TOTAL, SIT])
    forma(pg, SIT, "Velocímetro")
    g = grafico(pg, "Velocímetro", SIT)
    tx = textos_svg(g)
    assert f"{br(P_CONC, 1)}%" in tx, tx
    assert not any(" de " in t for t in tx), tx
    assert "faltam" not in texto_cartao(pg, SIT)


def test_velocimetro_tempo_entre_duas_datas(pg):
    durs = []
    for r in CHAMADOS:
        if r["Abertura"] and r["Conclusão"]:
            a, b = dh_(r["Abertura"]), dh_(r["Conclusão"])
            if b >= a:
                durs.append((b - a).total_seconds())
    p = sum(1 for d in durs if d <= 24 * 3600) / len(durs) * 100
    config(pg, prazo=24)
    painel(pg, [TOTAL, TEMPO], "chamados.csv")
    forma(pg, TEMPO, "Velocímetro")
    g = grafico(pg, "Velocímetro", TEMPO)
    tx = textos_svg(g)
    assert f"{br(p, 1)}% de 90%" in tx, tx
    abre_pedaco(g, pedacos(g)[0])
    janela_n(pg, sum(1 for d in durs if d <= 24 * 3600))


# ---------------- CA-254 ----------------
def test_CA254_radar_por_regiao_e_filtro_com_2_regioes(pg):
    painel(pg, [TOTAL, REG])
    forma(pg, REG, "Radar")
    g = grafico(pg, "Radar", REG)
    tx = textos_svg(g)
    for r in REGIOES:
        assert r in tx, (r, tx)
    assert sorted(pedacos(g)) == sorted(f"{r}: {CONT_REG[r]}" for r in REGIOES)
    # um dia com exatamente 2 regiões (oráculo)
    por_dia = collections.defaultdict(set)
    for r in VENDAS:
        por_dia[d_(r["Data"])].add(r["Região"])
    dia = min(d for d, s in por_dia.items() if len(s) == 2)
    filtro_de_ate(pg, dia.isoformat(), dia.isoformat())
    assert "Radar precisa de 3 a 10 grupos: mostrando barras" in texto_cartao(pg, REG)
    assert pg.locator(f'[role="img"][aria-label="Radar: {REG}"]').count() == 0


# ---------------- CA-255 ----------------
def test_CA255_area_por_mes(pg):
    meses = collections.Counter((d_(r["Data"]).year, d_(r["Data"]).month) for r in VENDAS)
    esperado = [f"{m:02d}/{a}: {meses[(a, m)]}" for a, m in sorted(meses)]
    painel(pg, [TOTAL, MES])
    forma(pg, MES, "Área")
    g = grafico(pg, "Área", MES)
    assert pedacos(g) == esperado
    assert g.locator("polygon, path").count() >= 1      # a área preenchida
    a, m = sorted(meses)[-1]
    abre_pedaco(g, f"{m:02d}/{a}: {meses[(a, m)]}")
    janela_n(pg, meses[(a, m)])


# ---------------- CA-256 ----------------
def test_CA256_bolhas_valor_por_cliente(pg):
    s, nok = somas(VENDAS_OK, "Cliente")
    n = collections.Counter(r["Cliente"] for r in VENDAS)      # registros = todos; média e total só dos não cancelados
    painel(pg, [TOTAL, VCLI])
    forma(pg, VCLI, "Bolhas")
    g = grafico(pg, "Bolhas", VCLI)
    esperado = sorted(f"{c}: {n[c]} registros, média {br(s[c] / nok[c])}, total {br(s[c])}" for c in CLIENTES)
    assert sorted(pedacos(g)) == esperado
    raios = g.evaluate("""s => Object.fromEntries([...s.querySelectorAll('[aria-label]')].map(e => [e.getAttribute('aria-label').split(':')[0], +e.getAttribute('r')]))""")
    assert sorted(raios, key=lambda c: -raios[c]) == sorted(CLIENTES, key=lambda c: -s[c])
    k = [raios[c] ** 2 / s[c] for c in CLIENTES]
    assert max(k) / min(k) < 1.02, k                     # área proporcional à soma
    c0 = CLIENTES[0]
    abre_pedaco(g, f"{c0}: {n[c0]} registros, média {br(s[c0] / nok[c0])}, total {br(s[c0])}")
    janela_n(pg, n[c0])
    filtro_categoria(pg, "Cliente", c0)
    assert "Bolhas precisam de pelo menos 2 grupos: mostrando barras" in texto_cartao(pg, VCLI)
    assert pg.locator(f'[role="img"][aria-label="Bolhas: {VCLI}"]').count() == 0


# ---------------- CA-257 ----------------
def test_CA257_forma_volta_depois_de_recarregar_e_de_backup(pg, tmp_path):
    painel(pg, [TOTAL, REG, VCLI])
    edicao(pg)
    sel(pg, REG, "Forma").select_option(label="Rosca")
    sel(pg, VCLI, "Forma").select_option(label="Bolhas")
    edicao(pg, False)
    reabrir(pg)
    grafico(pg, "Rosca", REG)
    grafico(pg, "Bolhas", VCLI)
    _, txt = backup(pg)
    abrir_config(pg)
    pg.get_by_role("button", name="Apagar todos os dados").click()
    pg.get_by_role("button", name="Apagar", exact=True).click()
    pg.wait_for_timeout(500)
    restaurar(pg, txt, "Substituir")
    abrir_painel(pg)
    grafico(pg, "Rosca", REG)
    grafico(pg, "Bolhas", VCLI)
    edicao(pg)
    assert escolhido(sel(pg, REG, "Forma")) == "Rosca"
    assert escolhido(sel(pg, VCLI, "Forma")) == "Bolhas"
    edicao(pg, False)
    wb = excel(pg, tmp_path)
    assert titulos_planilha(wb) == [TOTAL, REG, VCLI]
    vals = " ".join(str(c.value) for row in wb["Painel"].iter_rows() for c in row if c.value is not None)
    for r in REGIOES:
        assert r in vals


# ---------------- CA-258 ----------------
def test_CA258_relatorio_regiao_quem_concentra_rosca(pg):
    s, _ = somas(VENDAS_OK, "Região")
    n = CONT_REG                                            # a janela do pedaço lista todos os registros da região
    abrir_relatorio(pg)
    editar(pg)
    f = controles(pg, "Região que mais vendeu").get_by_label("Forma", exact=True)
    assert opcoes(f) == ["Barras", "Pizza", "Rosca", "Radar", "Tabela"]
    f.select_option(label="Rosca")
    pg.wait_for_timeout(300)
    concluir(pg)
    g = grafico(pg, "Rosca", "Região que mais vendeu")
    assert sorted(pedacos(g)) == sorted(f"{r}: R$ {br(s[r])}" for r in REGIOES)   # V2.19 E19b (H-01): dinheiro com R$
    assert "R$ " + br(sum(s.values())) in textos_svg(g)
    r0 = REGIOES[0]
    abre_pedaco(g, f"{r0}: R$ {br(s[r0])}")
    janela_n(pg, n[r0])


def test_relatorio_entrou_por_mes_formas_e_area(pg):
    abrir_relatorio(pg)
    editar(pg)
    f = controles(pg, "Vendas por mês (pela data da venda)").get_by_label("Forma", exact=True)
    assert opcoes(f) == ["Barras", "Linha", "Área", "Pizza", "Rosca", "Tabela"]
    f.select_option(label="Área")
    pg.wait_for_timeout(300)
    concluir(pg)
    meses = collections.Counter((d_(r["Data"]).year, d_(r["Data"]).month) for r in VENDAS)
    g = grafico(pg, "Área", "Vendas por mês (pela data da venda)")
    assert pedacos(g) == [f"{m:02d}/{a}: {meses[(a, m)]}" for a, m in sorted(meses)]


def test_relatorio_entrou_e_saiu_area_duas_series(pg):
    abrir_relatorio(pg, "chamados.csv")
    editar(pg)
    f = controles(pg, "Chamados por mês (entrada pela data de abertura, saída pela data de conclusão)").get_by_label("Forma", exact=True)
    assert opcoes(f) == ["Barras", "Linha", "Área", "Tabela"]
    f.select_option(label="Área")
    pg.wait_for_timeout(300)
    concluir(pg)
    ent = collections.Counter((dh_(r["Abertura"]).year, dh_(r["Abertura"]).month) for r in CHAMADOS if r["Abertura"])
    g = grafico(pg, "Área", "Chamados por mês (entrada pela data de abertura, saída pela data de conclusão)")
    p = pedacos(g)
    for (a, m), k in ent.items():
        assert f"{m:02d}/{a} Entrou: {k}" in p, (a, m, k)
    assert any(" Saiu: " in x for x in p)


def test_relatorio_tempo_entre_duas_datas_velocimetro(pg):
    abrir_relatorio(pg, "chamados.csv", prazo=24)
    editar(pg)
    f = controles(pg, "Tempo entre duas datas").get_by_label("Forma", exact=True)
    assert opcoes(f) == ["Número", "Velocímetro"]
    f.select_option(label="Velocímetro")
    pg.wait_for_timeout(300)
    concluir(pg)
    g = grafico(pg, "Velocímetro", "Tempo entre duas datas")
    assert any(re.fullmatch(r"\d+,\d% de 90%", t) for t in textos_svg(g)), textos_svg(g)


# ---------------- CA-259 ----------------
def test_CA259_teclado_tab_e_enter_abrem_a_janela(pg):
    painel(pg, [TOTAL, REG])
    forma(pg, REG, "Rosca")
    heading(pg, REG)[0].focus()
    alvo = None
    for _ in range(12):
        pg.keyboard.press("Tab")
        lab = pg.evaluate("document.activeElement && document.activeElement.getAttribute('aria-label')")
        if lab and re.fullmatch(r".+: \d+", lab) and lab.split(": ")[0] in REGIOES:
            alvo = lab
            break
    assert alvo, "Tab não chegou a um pedaço da rosca"
    pg.keyboard.press("Enter")
    janela_n(pg, CONT_REG[alvo.split(": ")[0]])


def test_CA259_390px_sem_rolagem_lateral(browser):
    c = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
    c.set_default_timeout(4000)
    page = c.new_page()
    page.goto(URL)
    page.wait_for_timeout(800)
    try:
        painel(page)
        edicao(page)
        for b, f in [(REG, "Rosca"), (CLI, "Radar"), (MES, "Área"), (VCLI, "Bolhas"), (SIT, "Velocímetro"), (VREG, "Radar")]:
            sel(page, b, "Forma").select_option(label=f)
            page.wait_for_timeout(200)
        edicao(page, False)
        for f, t in [("Rosca", REG), ("Radar", CLI), ("Área", MES), ("Bolhas", VCLI), ("Velocímetro", SIT), ("Radar", VREG)]:
            grafico(page, f, t)
        assert sem_rolagem(page), "rolagem horizontal no Painel em 390 px"
        gerar(page)
        editar(page)
        controles(page, "Região que mais vendeu").get_by_label("Forma", exact=True).select_option(label="Radar")
        page.wait_for_timeout(200)
        controles(page, "Cliente que mais comprou").get_by_label("Forma", exact=True).select_option(label="Radar")
        page.wait_for_timeout(200)
        concluir(page)
        grafico(page, "Radar", "Região que mais vendeu")
        assert sem_rolagem(page), "rolagem horizontal no Relatório em 390 px"
    finally:
        c.close()


# ---------------- B-2: valor negativo; rótulo com HTML ----------------
def _csv(tmp_path, nome, linhas):
    arq = tmp_path / nome
    arq.write_text("\n".join(linhas), encoding="utf-8")
    return arq


def test_B2_valor_negativo_cai_em_barras(pg, tmp_path):
    linhas = ["Código;Data;Região;Valor"]
    # mais de 20 valores distintos: senão Valor não é reconhecido como número (palpites, core.js)
    vals = {"Norte Teste": [-40 - k for k in range(6)], "Sul Teste": [20 + k for k in range(6)],
            "Leste Teste": [50 + k for k in range(6)], "Oeste Teste": [80 + k for k in range(6)]}
    i = 0
    for g, vs in vals.items():
        for v in vs:
            i += 1
            linhas.append(f"N{i:03d};{i:02d}/10/2026;{g};{v},00")
    arq = _csv(tmp_path, "negativos.csv", linhas)
    painel(pg, [TOTAL, VREG], str(arq))
    for f in ("Rosca", "Radar", "Bolhas"):
        forma(pg, VREG, f)
        t = texto_cartao(pg, VREG)
        assert f"{f} não mostra valores negativos: mostrando barras" in t, (f, t)
        assert pg.locator(f'[role="img"][aria-label="{f}: {VREG}"]').count() == 0
    assert not pg.erros, pg.erros


def test_rotulo_com_html_vira_texto_nos_graficos_novos(pg, tmp_path):
    xss = "<img src=x onerror=alert(1)>"
    linhas = ["Código;Data;Região;Valor"]
    grupos = [xss, "Sul Teste", "Leste Teste", xss] + ["Sul Teste", "Leste Teste", "Oeste Teste"] * 7  # 25 valores distintos
    for i, g in enumerate(grupos, 1):
        linhas.append(f"X{i:03d};{i:02d}/10/2026;{g};{i * 10},00")
    arq = _csv(tmp_path, "xss.csv", linhas)
    painel(pg, [TOTAL, REG, VREG], str(arq))
    forma(pg, REG, "Radar")
    g = grafico(pg, "Radar", REG)
    assert any(t.startswith(xss[:11]) for t in textos_svg(g)), textos_svg(g)    # nome longo é encurtado no eixo
    assert f"{xss}: 2" in pedacos(g)
    forma(pg, VREG, "Bolhas")
    g = grafico(pg, "Bolhas", VREG)
    assert any(p.startswith(xss + ": 2 registros") for p in pedacos(g))
    forma(pg, REG, "Rosca")
    grafico(pg, "Rosca", REG)
    assert pg.locator("img[src='x']").count() == 0
    assert not pg.dialogos
    assert not pg.erros, pg.erros


def test_backup_com_forma_desconhecida_e_rejeitado(pg):
    painel(pg, [TOTAL, REG])
    forma(pg, REG, "Rosca")
    _, txt = backup(pg)
    b = json.loads(txt)
    cj = list(b["layout"].keys())[0]
    assert any(i["forma"] == "rosca" for i in b["layout"][cj]["itens"])
    for i in b["layout"][cj]["itens"]:
        i["forma"] = "<script>"
    restaurar(pg, json.dumps(b), None)
    assert pg.get_by_role("button", name="Substituir", exact=True).count() == 0
    assert "Nada foi alterado" in pg.locator("body").inner_text()
    abrir_painel(pg)
    grafico(pg, "Rosca", REG)          # nada mudou
