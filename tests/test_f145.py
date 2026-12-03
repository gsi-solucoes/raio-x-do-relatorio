"""F-145: regressão de segurança dos parágrafos do relatório da F-138 (p.relTexto e "Para fechar").
1) XSS: HTML/script em nome de coluna e em valores de categoria aparece como TEXTO, sem nó img/script do dado e sem executar.
2) Excel: valor de categoria começando com = + @ nunca vira fórmula nas planilhas Resumo e Análises.
Dados 100% fictícios, gerados em pasta temporária."""
import csv
from openpyxl import load_workbook
from test_relatorio_e1 import (pg, config, gerar, exportar_excel, rel)  # noqa: F401
from test_etapa1 import carregar

IMG = '<img src=x onerror="window.__xss=1">'
SCR = "<script>window.__xss=1</script>"
HYP = '=HYPERLINK("http://x","y")'


def gera_csv(caminho, col_extra, categorias):
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";", quoting=csv.QUOTE_MINIMAL)
        w.writerow(["Código", "Data", "Cliente", "Valor", "Situação", col_extra])
        for i in range(1, 31):
            w.writerow([f"Z{i:03d}", f"{(i % 28) + 1:02d}/10/2026", categorias[(i * 7) % len(categorias)], f"{i * 10},50",
                        "Pendente" if i % 3 else "Entregue", categorias[i % len(categorias)]])


def carrega_e_gera(pg, arq):
    config(pg)
    carregar(pg, str(arq))
    return gerar(pg)


def test_F145_xss_nos_paragrafos_do_relatorio(pg, tmp_path):
    arq = tmp_path / "xss145.csv"
    gera_csv(arq, IMG + SCR, [IMG, IMG, SCR, "Normal B"])
    pg.evaluate("() => { window.__xss = undefined; }")
    carrega_e_gera(pg, arq)
    pg.wait_for_timeout(500)
    textos = pg.evaluate("() => [...document.querySelectorAll('#relCorpo p.relTexto')].map(p => p.textContent)")
    assert len(textos) >= 3, textos
    assert any("<img" in t for t in textos), "o HTML do dado deve aparecer como texto nos parágrafos: " + repr(textos)
    assert "Para fechar" in " ".join(textos)
    # nenhum nó img/script vindo do dado dentro do relatório
    nos = pg.evaluate("""() => [...document.querySelectorAll('#relCorpo img, #relCorpo script')].map(n => n.outerHTML)""")
    assert nos == [], nos
    assert pg.evaluate("() => typeof window.__xss") == "undefined"
    assert pg.dialogos == [], pg.dialogos


def test_F145_excel_sem_formula_nos_paragrafos(pg, tmp_path):
    arq = tmp_path / "formula145.csv"
    gera_csv(arq, "Grupo", [HYP, "+SOMA(1;1)", "@cmd", "Normal"])
    carrega_e_gera(pg, arq)
    xl = tmp_path / "f145.xlsx"
    exportar_excel(pg).save_as(str(xl))
    wb = load_workbook(xl)
    achou = False
    for nome in ("Resumo", "Análises"):
        ws = wb[nome]
        for linha in ws.iter_rows():
            for c in linha:
                if c.value is None:
                    continue
                assert c.data_type != "f", (nome, c.coordinate, c.value)
                if isinstance(c.value, str) and c.value.startswith(("=", "+", "@")):
                    achou = True
                    assert c.data_type in ("s", "inlineStr"), (nome, c.coordinate, c.data_type, c.value)
    assert achou or any("HYPERLINK" in str(c.value) for ws in (wb["Resumo"], wb["Análises"])
                        for l in ws.iter_rows() for c in l if c.value), \
        "o valor perigoso deveria aparecer como texto em alguma célula"
