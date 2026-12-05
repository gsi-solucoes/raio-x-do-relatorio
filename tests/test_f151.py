"""F-151 (Galindo, 04/12/2026): na edição do relatório, cada KPI pode ser escondido; escondido some da tela e do Excel."""
from openpyxl import load_workbook
from test_relatorio_e1 import abrir_relatorio, editar, concluir, exportar_excel


def rotulos(page):
    return page.evaluate("() => [...document.querySelector('#relatorio .relNums').querySelectorAll('.kpi > span')].map(s => s.textContent.trim())")


def test_esconder_kpi_do_relatorio(page, tmp_path):
    abrir_relatorio(page)
    antes = rotulos(page)
    assert "Total de registros" in antes, antes
    editar(page)
    page.get_by_role("button", name="Esconder Total de registros").click()
    page.wait_for_timeout(400)
    concluir(page)
    page.wait_for_timeout(400)
    depois = rotulos(page)
    assert "Total de registros" not in depois and len(depois) == len(antes) - 1, (antes, depois)
    d = exportar_excel(page, None)
    p = tmp_path / "r.xlsx"; d.save_as(str(p))
    ws = load_workbook(p)["Resumo"]
    assert not any(c.value == "Total de registros" for row in ws.iter_rows() for c in row), "KPI escondido foi para o Excel"
    editar(page)                                      # e volta: Mostrar
    page.get_by_role("button", name="Mostrar Total de registros").click()
    page.wait_for_timeout(400)
    concluir(page)
    assert "Total de registros" in rotulos(page)


def test_f156_relatorio_e_excel_dizem_registros_e_periodo(page, tmp_path):
    """F-156 (2): cada parte do Relatório e do Excel diz quantos registros entraram e o período."""
    import re
    abrir_relatorio(page)
    partes = page.locator("#relatorio section.relParte[id^=rel-p]")
    n = partes.count()
    assert n >= 3
    sem = [i for i in range(n) if not re.search(r"entram|registros|de \d\d/\d\d/\d{4} a ", partes.nth(i).inner_text())]
    assert not sem, sem
    assert re.search(r"de \d\d/\d\d/\d{4} a \d\d/\d\d/\d{4}", page.locator("#relatorio").inner_text())
    d = exportar_excel(page, None)
    p = tmp_path / "r.xlsx"; d.save_as(str(p))
    wb = load_workbook(p)
    txt = " ".join(str(c.value) for nm in ("Resumo", "Análises") for row in wb[nm].iter_rows() for c in row if c.value)
    assert len(re.findall(r"entram", txt)) >= 2 and re.search(r"de \d\d/\d\d/\d{4} a \d\d/\d\d/\d{4}", txt), txt[:300]
