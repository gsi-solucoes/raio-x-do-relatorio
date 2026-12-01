"""F-115 / V2.16 "Tabelas e colunas pelo uso": aceite CA-380 a CA-383 (especificacao-v2.md, V2.16).
Escrito SÓ a partir da especificação; não lê src/. Dados fictícios.

CONTRATO (a especificação não define; os testes localizam assim)
 R1  Tabela de "Registros" = a primeira <table> depois do título de texto exato "Registros" no Painel (ou dentro de um
     elemento com aria-label "Registros"). Cada coluna = <th>.
 R2  Quadro de rolagem de uma tabela = o ancestral mais próximo da <table> com overflow auto/scroll (x ou y). Ele tem
     altura limitada: clientHeight < scrollHeight com muitas linhas; scrollWidth > clientWidth com muitas colunas; e
     cabe na janela (getBoundingClientRect dentro da viewport). Cabeçalho fixo = <th> com position sticky.
 R3  Título editável: clique no <th> abre um campo de texto (textbox) com o nome atual; fill + Enter confirma.
 R4  Dentro de cada <th> há botões com nome acessível "Mover para a esquerda", "Mover para a direita" e "Tirar coluna"
     (×). O <th> é arrastável (draggable=true); o arrastar é feito com drag_to do Playwright.
 R5  Botão "Mostrar colunas tiradas" na tela de Registros devolve as colunas tiradas.
 R6  Janela do painel de um quadro: clique em "Total de registros" (como CA-93); a tabela fica dentro do diálogo.
 R7  Nome da coluna "Ordem de Serviço · 2" é o que a ficha de O.S. (F-111) gera para a descrição do serviço.
 R8  O formato lembrado é o localStorage 'raiox_fmt'; recarregar = page.reload().
"""
import re
import pytest
from openpyxl import load_workbook
from conftest import URL
from test_etapa1 import carregar, abrir_painel, gerar_excel, abrir_xlsx
from test_f111 import ficha_sem_dois_pontos
from test_v2_e3 import csv_tmp
from test_v2_e1 import norm

NOME_OS2 = "Ordem de Serviço · 2"
NOVO = "Descrição do serviço"
COLS_382 = ["Setor", "Data Final", "Código", "Data Pedido", "Observações", "Tipo"]


# ---------------- apoio ----------------
def tabela_registros(page):
    a = page.locator('[aria-label="Registros"] table')
    if a.count():
        return a.first
    return page.locator('xpath=(//*[normalize-space(text())="Registros"]/following::table)[1]')


def ths(page):
    return tabela_registros(page).locator("th")


def ordem(page, nomes):
    """Posição de cada nome (por conteúdo do <th>) -> lista dos nomes na ordem em que aparecem."""
    textos = [norm(t) for t in ths(page).all_inner_texts()]
    achados = []
    for n in nomes:
        pos = [i for i, t in enumerate(textos) if norm(n) in t]
        assert pos, f"coluna {n!r} não aparece em Registros: {textos}"
        achados.append((pos[0], n))
    return [n for _, n in sorted(achados)]


def csv_382(tmp_path, n=20):
    linhas = [COLS_382]
    for i in range(n):
        linhas.append([["Obras", "Copa", "Portaria"][i % 3], "%02d/11/2026" % (10 + i % 15), "C%04d" % (100 + i),
                       "%02d/11/2026" % (1 + i % 9), "nota %d" % i if i % 10 == 0 else "", ["Elétrica", "Hidráulica"][i % 2]])
    return csv_tmp(tmp_path, "pedidos_v216.csv", linhas)


def ficha_csv(tmp_path, n=60):
    return csv_tmp(tmp_path, "fichas_os_v216.csv", ficha_sem_dois_pontos(n))


def largo_csv(tmp_path, ncols=30, n=60):
    linhas = [["Código"] + ["Campo longo número %d" % c for c in range(ncols)]]
    for i in range(n):
        linhas.append(["C%04d" % i] + ["valor %d-%d" % (i, c) for c in range(ncols)])
    return csv_tmp(tmp_path, "largo_v216.csv", linhas)


def quadro(page, tabela):
    """Mede o quadro de rolagem (R2) do ancestral mais próximo da tabela."""
    # correção do coordenador (F-115): "Registros" fica no fim do Painel; rola a página até o quadro antes de medir
    tabela.evaluate("""t => { let e = t.parentElement; while (e && e !== document.body) { const s = getComputedStyle(e);
      if (/(auto|scroll)/.test(s.overflowX) || /(auto|scroll)/.test(s.overflowY)) { e.scrollIntoView({block: 'start'}); return; } e = e.parentElement; } }""")
    return tabela.evaluate("""t => {
      let e = t.parentElement;
      while (e && e !== document.body) {
        const s = getComputedStyle(e);
        if (/(auto|scroll)/.test(s.overflowX) || /(auto|scroll)/.test(s.overflowY)) {
          const r = e.getBoundingClientRect();
          const th = t.querySelector('th');
          return {achou: true, ox: s.overflowX, oy: s.overflowY, ch: e.clientHeight, sh: e.scrollHeight,
                  cw: e.clientWidth, sw: e.scrollWidth, top: r.top, left: r.left, bottom: r.bottom, right: r.right,
                  vw: innerWidth, vh: innerHeight, sticky: th ? getComputedStyle(th).position : ''};
        }
        e = e.parentElement;
      }
      return {achou: false};
    }""")


def confere_quadro(q, vertical=True, horizontal=False):
    assert q["achou"], "a tabela não está dentro de um quadro com overflow auto/scroll"
    assert re.search(r"auto|scroll", q["ox"]) and re.search(r"auto|scroll", q["oy"]), q
    if vertical:
        assert q["ch"] < q["sh"], f"altura não limitada (clientHeight {q['ch']} >= scrollHeight {q['sh']})"
    if horizontal:
        assert q["sw"] > q["cw"], f"sem barra horizontal no quadro: {q}"
    assert q["top"] >= -1 and q["left"] >= -1 and q["bottom"] <= q["vh"] + 1 and q["right"] <= q["vw"] + 1, \
        f"o quadro não cabe na janela (barras fora da área visível): {q}"
    assert q["sticky"] == "sticky", f"cabeçalho não fica fixo ao rolar (position={q['sticky']!r})"


def botao_th(page, titulo, nome):
    return ths(page).filter(has_text=titulo).first.get_by_role("button", name=nome)


def mover(page, titulo, nome):
    botao_th(page, titulo, nome).click()
    page.wait_for_timeout(300)


def renomear(page, de, para):
    ths(page).filter(has_text=de).first.click()
    campo = page.get_by_role("textbox").filter(has=page.locator(":scope")).first if False else None
    c = ths(page).filter(has=page.get_by_role("textbox")).first.get_by_role("textbox")
    assert c.count() == 1, "clicar no título deve abrir um campo de texto"
    c.fill(para)
    c.press("Enter")
    page.wait_for_timeout(400)


def textos_xlsx(wb):
    out = []
    for ws in wb.worksheets:
        for row in ws.iter_rows(values_only=True):
            out += [str(v) for v in row if v is not None]
    return out


# ---------------- CA-380 ----------------
def test_CA380_registros_da_ficha_tem_quadro_com_as_duas_barras(page, tmp_path):
    carregar(page, ficha_csv(tmp_path))
    abrir_painel(page)
    confere_quadro(quadro(page, tabela_registros(page)), vertical=True)


def test_CA380_registros_largo_tem_barra_horizontal_dentro_do_quadro(page, tmp_path):
    carregar(page, largo_csv(tmp_path))
    abrir_painel(page)
    confere_quadro(quadro(page, tabela_registros(page)), vertical=True, horizontal=True)


def test_CA380_janela_do_quadro_do_painel_tem_as_barras_sem_rolar_ate_o_fim(page, tmp_path):
    carregar(page, ficha_csv(tmp_path))
    abrir_painel(page)
    page.get_by_text("Total de registros").first.click()
    page.wait_for_timeout(500)
    jan = page.locator("dialog, [role=dialog]").filter(has=page.locator("table")).first
    assert jan.count() == 1, "a janela do quadro deveria ter uma tabela"
    confere_quadro(quadro(page, jan.locator("table").first), vertical=True)


def test_CA380_janela_do_quadro_largo_tem_barra_horizontal_no_quadro(page, tmp_path):
    carregar(page, largo_csv(tmp_path))
    abrir_painel(page)
    page.get_by_text("Total de registros").first.click()
    page.wait_for_timeout(500)
    jan = page.locator("dialog, [role=dialog]").filter(has=page.locator("table")).first
    confere_quadro(quadro(page, jan.locator("table").first), vertical=True, horizontal=True)


def test_CA380_planilha_montada_na_confirmacao_tem_quadro_com_rolagem(page, tmp_path):
    from test_v2_e3 import abrir, reg, PLAN
    abrir(page, largo_csv(tmp_path))
    q = quadro(page, reg(page, PLAN).locator("table").first)
    assert q["achou"] and re.search(r"auto|scroll", q["ox"] + q["oy"]), q
    assert q["right"] <= q["vw"] + 1 and q["bottom"] <= q["vh"] + 1 or q["sh"] > q["ch"], q


# ---------------- CA-381 ----------------
def test_CA381_renomear_vale_no_painel_no_excel_e_no_proximo_arquivo(page, tmp_path):
    carregar(page, ficha_csv(tmp_path, 20))
    abrir_painel(page)
    assert ths(page).filter(has_text=NOME_OS2).count() == 1
    renomear(page, NOME_OS2, NOVO)
    assert ths(page).filter(has_text=NOVO).count() == 1
    assert ths(page).filter(has_text=NOME_OS2).count() == 0
    # painel (corpo da página inteira) usa o nome novo
    assert NOVO in page.inner_text("body") and NOME_OS2 not in page.inner_text("body")
    # Excel gerado
    wb = abrir_xlsx(gerar_excel(page), tmp_path)
    tx = textos_xlsx(wb)
    assert NOVO in tx and NOME_OS2 not in tx, "o Excel deveria usar o nome novo da coluna"
    # formato lembrado
    fmt = page.evaluate("localStorage.getItem('raiox_fmt')") or ""
    assert NOVO in fmt
    # outro arquivo do mesmo formato já vem com o nome novo
    page.reload()
    page.wait_for_timeout(800)
    carregar(page, csv_tmp(tmp_path, "fichas_os_outro.csv", ficha_sem_dois_pontos(15)))
    abrir_painel(page)
    assert ths(page).filter(has_text=NOVO).count() == 1, "formato igual deveria vir com o nome novo"
    assert ths(page).filter(has_text=NOME_OS2).count() == 0


def test_CA381_nome_novo_aparece_no_relatorio_da_tela(page, tmp_path):
    carregar(page, ficha_csv(tmp_path, 20))
    abrir_painel(page)
    renomear(page, NOME_OS2, NOVO)
    page.get_by_role("button", name="Gerar relatório", exact=True).click()
    page.wait_for_timeout(500)
    assert NOVO in page.inner_text("body")
    assert NOME_OS2 not in page.inner_text("body")


# ---------------- CA-382 ----------------
def test_CA382_ordem_automatica_em_registros(page, tmp_path):
    carregar(page, csv_382(tmp_path))
    abrir_painel(page)
    esperado = ["Código", "Data Pedido", "Data Final", "Setor", "Tipo", "Observações"]
    assert ordem(page, COLS_382) == esperado


def test_CA382_ordem_automatica_na_planilha_montada(page, tmp_path):
    from test_v2_e3 import abrir, titulos_planilha
    abrir(page, csv_382(tmp_path))
    tit = [norm(t) for t in titulos_planilha(page)]
    pos = {n: next(i for i, t in enumerate(tit) if norm(n) in t) for n in COLS_382}
    assert sorted(pos, key=pos.get) == ["Código", "Data Pedido", "Data Final", "Setor", "Tipo", "Observações"]


def test_CA382_ordem_automatica_vale_no_excel(page, tmp_path):
    carregar(page, csv_382(tmp_path))
    wb = abrir_xlsx(gerar_excel(page), tmp_path)
    achou = False
    for ws in wb.worksheets:
        for row in ws.iter_rows(values_only=True):
            cel = [norm(str(v)) for v in row if v is not None]
            if all(any(norm(n) == c for c in cel) for n in COLS_382):
                idx = [cel.index(norm(n)) for n in ["Código", "Data Pedido", "Data Final", "Setor", "Tipo", "Observações"]]
                assert idx == sorted(idx), cel
                achou = True
    assert achou, "não achei a linha de cabeçalho com as 6 colunas no Excel"


# ---------------- CA-383 ----------------
def test_CA383_botoes_mover_levam_tipo_para_a_2a_posicao_e_valem_depois_de_recarregar(page, tmp_path):
    arq = csv_382(tmp_path)
    carregar(page, arq)
    abrir_painel(page)
    assert ordem(page, COLS_382) == ["Código", "Data Pedido", "Data Final", "Setor", "Tipo", "Observações"]
    for _ in range(3):
        mover(page, "Tipo", "Mover para a esquerda")
    assert ordem(page, COLS_382) == ["Código", "Tipo", "Data Pedido", "Data Final", "Setor", "Observações"]
    mover(page, "Tipo", "Mover para a direita")
    mover(page, "Tipo", "Mover para a esquerda")
    page.reload()
    page.wait_for_timeout(800)
    abrir_painel(page)
    assert ordem(page, COLS_382) == ["Código", "Tipo", "Data Pedido", "Data Final", "Setor", "Observações"], \
        "a ordem manual deveria ficar depois de recarregar"
    # D-172: carregar de novo o mesmo formato mantém a ordem manual
    carregar(page, arq)
    abrir_painel(page)
    assert ordem(page, COLS_382) == ["Código", "Tipo", "Data Pedido", "Data Final", "Setor", "Observações"]


def test_CA383_arrastar_tipo_para_a_2a_posicao(page, tmp_path):
    carregar(page, csv_382(tmp_path))
    abrir_painel(page)
    ths(page).filter(has_text="Tipo").first.drag_to(ths(page).filter(has_text="Data Pedido").first)
    page.wait_for_timeout(400)
    assert ordem(page, COLS_382)[1] == "Tipo", ordem(page, COLS_382)


def test_CA383_x_em_setor_some_de_registros_painel_e_excel_e_mostrar_devolve(page, tmp_path):
    carregar(page, csv_382(tmp_path))
    abrir_painel(page)
    botao_th(page, "Setor", "Tirar coluna").click()
    page.wait_for_timeout(400)
    assert ths(page).filter(has_text="Setor").count() == 0
    # painel: nenhum quadro/filtro "Setor" fora da própria tela de colunas tiradas
    corpo = page.locator("body").inner_text()
    assert "Obras" not in corpo or "Setor" not in corpo, "dados e nome da coluna tirada ainda aparecem"
    wb = abrir_xlsx(gerar_excel(page), tmp_path)
    assert "Setor" not in textos_xlsx(wb), "coluna tirada não pode ir ao Excel"
    # o dado não foi apagado: volta
    abrir_painel(page)
    page.get_by_role("button", name="Mostrar colunas tiradas").click()
    page.wait_for_timeout(400)
    assert ths(page).filter(has_text="Setor").count() == 1
    wb2 = abrir_xlsx(gerar_excel(page), tmp_path)
    assert "Setor" in textos_xlsx(wb2)


def test_CA383_coluna_tirada_continua_tirada_depois_de_recarregar_e_entra_no_backup(page, tmp_path):
    carregar(page, csv_382(tmp_path))
    abrir_painel(page)
    botao_th(page, "Setor", "Tirar coluna").click()
    page.wait_for_timeout(400)
    page.reload()
    page.wait_for_timeout(800)
    abrir_painel(page)
    assert ths(page).filter(has_text="Setor").count() == 0
    from test_etapa1 import backup
    _, texto = backup(page)
    assert "Setor" in texto, "o backup deve guardar a coluna tirada (esconde, não apaga)"


# ---------------- ordem manual/nomes entram no backup ----------------
def test_CA383_ordem_e_nome_novo_entram_no_backup(page, tmp_path):
    carregar(page, csv_382(tmp_path))
    abrir_painel(page)
    mover(page, "Tipo", "Mover para a esquerda")
    renomear(page, "Setor", "Área")
    from test_etapa1 import backup
    _, texto = backup(page)
    assert "Área" in texto


# ---------------- CA-380: cabeçalho fixo ao rolar (reforço do Galindo, 01/12) ----------------
JS_ROLAR = """(t) => {
  let e = t.parentElement;
  while (e && e !== document.body) {
    const s = getComputedStyle(e);
    if (/(auto|scroll)/.test(s.overflowX) || /(auto|scroll)/.test(s.overflowY)) break;
    e = e.parentElement;
  }
  const th = t.querySelector('th'), ths = [...t.querySelectorAll('th')];
  const tds = [...t.querySelectorAll('tbody tr:first-child td')];
  const medir = () => {
    const c = e.getBoundingClientRect(), r = th.getBoundingClientRect();
    return {dentro: r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.left >= c.left - 1 && r.left < c.right,
            top: r.top - c.top};
  };
  const out = {};
  e.scrollTop = 0; e.scrollLeft = 0;
  const antes = medir();
  e.scrollTop = e.scrollHeight;
  out.vertical = medir(); out.scrollTop = e.scrollTop; out.antes = antes;
  e.scrollTop = 0;
  e.scrollLeft = Math.floor((e.scrollWidth - e.clientWidth) / 2);
  out.scrollLeft = e.scrollLeft;
  out.alinhado = ths.slice(0, tds.length).map((h, i) => Math.abs(h.getBoundingClientRect().left - tds[i].getBoundingClientRect().left) <= 2 ||
                  Math.abs(h.getBoundingClientRect().right - tds[i].getBoundingClientRect().right) <= 2 ||
                  (h.getBoundingClientRect().left <= tds[i].getBoundingClientRect().left + 2 && h.getBoundingClientRect().right >= tds[i].getBoundingClientRect().right - 2) ||
                  (tds[i].getBoundingClientRect().left <= h.getBoundingClientRect().left + 2 && tds[i].getBoundingClientRect().right >= h.getBoundingClientRect().right - 2));
  return out;
}"""


def confere_cabecalho_fixo(r, horizontal):
    assert r["scrollTop"] > 0, "o quadro não rolou na vertical (altura não limitada?)"
    assert r["vertical"]["dentro"], f"depois de rolar para baixo o cabeçalho saiu do quadro: {r}"
    assert abs(r["vertical"]["top"] - r["antes"]["top"]) <= 2, f"cabeçalho não ficou no topo (sticky top 0): {r}"
    if horizontal:
        assert r["scrollLeft"] > 0, "o quadro não rolou na horizontal"
        assert all(r["alinhado"]), f"depois de rolar na horizontal, o título não acompanha a coluna: {r['alinhado']}"


def test_CA380_cabecalho_fixo_ao_rolar_em_registros_da_ficha(page, tmp_path):
    carregar(page, ficha_csv(tmp_path))
    abrir_painel(page)
    confere_cabecalho_fixo(tabela_registros(page).evaluate(JS_ROLAR), horizontal=False)


def test_CA380_cabecalho_fixo_ao_rolar_em_registros_largo(page, tmp_path):
    carregar(page, largo_csv(tmp_path))
    abrir_painel(page)
    confere_cabecalho_fixo(tabela_registros(page).evaluate(JS_ROLAR), horizontal=True)


def test_CA380_cabecalho_fixo_ao_rolar_na_janela_do_quadro(page, tmp_path):
    carregar(page, largo_csv(tmp_path))
    abrir_painel(page)
    page.get_by_text("Total de registros").first.click()
    page.wait_for_timeout(500)
    jan = page.locator("dialog, [role=dialog]").filter(has=page.locator("table")).first
    confere_cabecalho_fixo(jan.locator("table").first.evaluate(JS_ROLAR), horizontal=True)


def test_CA380_cabecalho_fixo_ao_rolar_na_planilha_montada(page, tmp_path):
    from test_v2_e3 import abrir, reg, PLAN
    abrir(page, largo_csv(tmp_path))
    r = reg(page, PLAN).locator("table").first.evaluate(JS_ROLAR)
    assert r["vertical"]["dentro"], r
    assert r["scrollLeft"] == 0 or all(r["alinhado"]), r
