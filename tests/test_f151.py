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
