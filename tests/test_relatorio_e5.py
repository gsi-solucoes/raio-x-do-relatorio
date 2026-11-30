"""F-87: aceite da etapa E5 da tela Relatório, PDF (especificação 9c.9, R-159, CA-280 a CA-284).
Escrito SÓ a partir da especificação. Relógio do navegador fixo em 28/11/2026 12:00 (fixture pg da E1).

Leituras literais adotadas:
 L1 "window.print chamado 1 vez": o teste troca window.print por um espião (depois do app carregado) que guarda o
    document.title do instante da chamada; título esperado RaioX_VENDAS_2026-11-28 (nome do relatório em maiúsculas, sem extensão).
 L2 "depois volta o título normal": document.title depois da chamada == document.title de antes do Exportar.
 L3 "o Formato não aparece com PDF": ao marcar a opção PDF na janela, o select Formato fica invisível (conferido antes de Exportar).
 L4 "1ª página só a capa": a 1ª página tem o heading da capa (Relatório vendas) e nenhum outro heading de parte; o PDF tem >= 2 páginas.
 L5 "headings das partes visíveis": todos os headings da tela Relatório (fora do modo edição) com a parte Pendências por idade escondida,
    exceto o da capa já conferido na página 1, aparecem no texto do PDF (espaços normalizados).
 L6 "rodapé em toda página": o texto de cada página (pdftotext, espaços normalizados) contém "Gerado em:" e "Fonte: vendas (500 registros)".
 L7 "rótulos dos gráficos": todo texto de <text> dos SVG do relatório, e cada nome de região do CSV, estão no texto do PDF;
    e o relatório não usa <img> nem <canvas> (vetor).
 L8 PDF gerado pelo Playwright (page.pdf, mídia print) e lido com pdftotext (poppler); sem o leitor, pytest.skip.
"""
import re, shutil, subprocess
import pytest
from test_relatorio_e1 import (pg, abrir_relatorio, titulos, editar, concluir, controles, le_csv)
from test_etapa2 import dlg

VENDAS = le_csv("vendas.csv")
REGIOES = sorted({r["Região"] for r in VENDAS})
ESCONDIDA = "Pendências por idade"
NOME_PDF = "RaioX_VENDAS_2026-11-28"


def norm(s):
    return re.sub(r"\s+", " ", s)


def paginas_pdf(page, tmp_path, nome="rel.pdf", bruto=False):
    if not shutil.which("pdftotext"):
        pytest.skip("pdftotext (poppler) não instalado: sem leitor de PDF")
    f = tmp_path / nome
    f.write_bytes(page.pdf(format="A4", print_background=True))
    txt = subprocess.run(["pdftotext", "-layout", str(f), "-"], capture_output=True, text=True, check=True).stdout
    pags = txt.split("\f")
    if pags and not pags[-1].strip():
        pags = pags[:-1]
    return pags if bruto else [norm(p) for p in pags]


def preparar(pg):
    """Relatório de vendas com 'Pendências por idade' escondida (CA-212), fora do modo edição."""
    abrir_relatorio(pg)
    editar(pg)
    controles(pg, ESCONDIDA).get_by_role("button", name="Esconder", exact=True).click()
    concluir(pg)
    assert ESCONDIDA not in titulos(pg)


def espiao_print(pg):
    pg.evaluate("""() => { window.__prints = []; window.print = () => window.__prints.push(document.title); }""")


# ---------------- CA-280 ----------------
def test_CA280_exportar_pdf_chama_print_com_titulo(pg):
    abrir_relatorio(pg)
    espiao_print(pg)
    antes = pg.title()
    pg.get_by_role("button", name="Exportar arquivo", exact=True).click()
    j = dlg(pg, "Tipo de arquivo")
    j.wait_for(state="visible")
    assert j.get_by_role("radio", name="PDF").count() == 1, "opção PDF ausente na janela Exportar arquivo"
    j.get_by_role("radio", name="PDF").check()
    pg.wait_for_timeout(200)
    assert not j.get_by_label("Formato", exact=True).is_visible(), "Formato não deve aparecer com PDF"
    j.get_by_role("button", name="Exportar", exact=True).click()
    pg.wait_for_timeout(800)
    chamadas = pg.evaluate("window.__prints")
    assert chamadas == [NOME_PDF], chamadas
    assert pg.title() == antes, (pg.title(), antes)
    assert "Na janela que abrir, escolha “Salvar como PDF”." in pg.inner_text("body")


# ---------------- CA-281 ----------------
def confere_281(pg, tmp_path):
    ts = titulos(pg)
    capa = next(t for t in ts if t == "Relatório vendas")
    partes = [t for t in ts if t != capa]
    assert partes and ESCONDIDA not in ts
    brutas = paginas_pdf(pg, tmp_path, bruto=True)
    pags = [norm(p) for p in brutas]
    assert len(pags) >= 2, f"PDF com {len(pags)} página(s): a capa deve ficar sozinha na 1ª"
    assert capa in pags[0], pags[0][:200]
    # heading = linha inteira da página (a capa tem "Registros de … a …", CA-201, que não é a parte "Registros")
    linhas1 = {norm(l).strip() for l in brutas[0].splitlines()}
    for t in partes:
        assert t not in linhas1, f"heading de parte {t!r} na 1ª página (só a capa)"
    tudo = " ".join(pags)
    for t in partes:
        assert t in tudo, f"heading {t!r} ausente do texto do PDF"
    for proibido in ["Voltar ao painel", "Editar relatório", "Exportar arquivo", ESCONDIDA]:
        assert proibido not in tudo, f"{proibido!r} apareceu no PDF"
    assert not re.search(r"\bSubir\b", tudo), "botão Subir no PDF"
    return pags


def test_CA281_pdf_capa_sozinha_headings_e_sem_controles(pg, tmp_path):
    preparar(pg)
    confere_281(pg, tmp_path)


# ---------------- CA-282 ----------------
def test_CA282_rodape_em_toda_pagina(pg, tmp_path):
    abrir_relatorio(pg)
    pags = paginas_pdf(pg, tmp_path)
    assert len(pags) >= 2
    for i, p in enumerate(pags, 1):
        assert "Gerado em:" in p, f"página {i} sem 'Gerado em:'"
        assert "Fonte: vendas (500 registros)" in p, f"página {i} sem a fonte"


# ---------------- CA-283 ----------------
def test_CA283_rotulos_dos_graficos_no_texto_do_pdf(pg, tmp_path):
    abrir_relatorio(pg)
    graficos = pg.evaluate("""() => { const reg=[...document.querySelectorAll('section')].find(s=>s.getAttribute('aria-label')==='Relatório');
      return {svgs:reg.querySelectorAll('svg').length,
              raster:reg.querySelectorAll('img,canvas').length,
              textos:[...new Set([...reg.querySelectorAll('svg text')].map(t=>t.textContent.trim()).filter(Boolean))]}; }""")
    assert graficos["svgs"] >= 1, "nenhum gráfico SVG no relatório"
    assert graficos["raster"] == 0, "gráfico como imagem (img/canvas) em vez de vetor"
    tudo = " ".join(paginas_pdf(pg, tmp_path))
    for r in REGIOES:
        assert r in tudo, f"região {r!r} fora do texto do PDF"
    for t in graficos["textos"]:
        assert norm(t) in tudo, f"rótulo de gráfico {t!r} fora do texto do PDF"


# ---------------- CA-284 ----------------
def test_CA284_pdf_offline_igual(ctx, pg, tmp_path):
    preparar(pg)
    on = confere_281(pg, tmp_path)
    ctx.set_offline(True)
    try:
        off = confere_281(pg, tmp_path)
    finally:
        ctx.set_offline(False)
    assert len(on) == len(off), (len(on), len(off))
    assert on[0] == off[0]


# ---------------- regressão M-1 da revisão da E5 ----------------
def test_M1_pdf_no_modo_edicao_nao_leva_parte_escondida_nem_campos(pg, tmp_path):
    """PDF tirado com o Relatório em modo edição (Exportar ou Ctrl+P) sai igual ao de fora da edição."""
    preparar(pg)
    editar(pg)                                   # fica em modo edição: a parte escondida existe, mais clara
    pg.evaluate("() => window.dispatchEvent(new Event('beforeprint'))")   # o que o navegador faz no Ctrl+P
    pg.wait_for_timeout(300)
    tudo = " ".join(paginas_pdf(pg, tmp_path, "edicao.pdf"))
    for proibido in [ESCONDIDA, "Título do relatório", "Texto do resumo executivo", "Concluir edição"]:
        assert proibido not in tudo, f"{proibido!r} apareceu no PDF tirado em modo edição"
    assert "Relatório vendas" in tudo
    espiao_print(pg)
    editar(pg)
    pg.get_by_role("button", name="Exportar arquivo", exact=True).click()
    j = dlg(pg, "Tipo de arquivo")
    j.get_by_role("radio", name="PDF").check()
    j.get_by_role("button", name="Exportar", exact=True).click()
    pg.wait_for_timeout(500)
    assert pg.get_by_role("button", name="Editar relatório", exact=True).is_visible(), "Exportar PDF deve sair do modo edição"
    assert not pg.erros, pg.erros
