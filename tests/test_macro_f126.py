"""F-126 (observação da revisão F-125): Data inválida vinda de fórmula no CSV ("=1+1") não pode virar data 0 nem hora 00:00
na macro Excel; a Data e a Hora ficam vazias nesse registro, e os outros registros continuam com a data e a hora certas.
Rodar com o python do sistema (tem `uno`): /usr/bin/python3 -m pytest tests/test_macro_f126.py"""
import csv, datetime as dt, pathlib, shutil, sys
import pytest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "tests" / "oficina"))
pytestmark = pytest.mark.skipif(
    shutil.which("soffice") is None and not pathlib.Path("/usr/bin/soffice").exists(),
    reason="LibreOffice (soffice) nao instalado: a oficina da macro nao roda aqui")
openpyxl = pytest.importorskip("openpyxl")
pytest.importorskip("uno")

VALOR_HOSTIL = {"FX-0002": "=2+3", "FX-0005": "+7", "FX-0007": "@SOMA(1)"}
HOSTIS = {"FX-0002": "=1+1", "FX-0004": "=0", "FX-0006": "+3", "FX-0008": "-2"}


@pytest.fixture(scope="module")
def wb(tmp_path_factory):
    import macro_libreoffice
    d = tmp_path_factory.mktemp("f126")
    base = dt.datetime(2026, 9, 1, 8, 0)
    with open(d / "os_formula.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Código OS", "Data/Hora Abertura", "Data Conclusão", "Valor", "Funcionário"])
        for i in range(1, 13):
            cod = f"FX-{i:04d}"
            ab = base + dt.timedelta(days=i, hours=i % 5, minutes=20)
            fim = ab + dt.timedelta(hours=3, minutes=15)
            w.writerow([cod, HOSTIS.get(cod, ab.strftime("%d/%m/%Y %H:%M")), fim.strftime("%d/%m/%Y %H:%M"), VALOR_HOSTIL.get(cod, "10,50"), "Ana"])
    saida = d / "relatorio.xlsx"
    macro_libreoffice.rodar(saida, extra_importacoes=[d / "os_formula.csv"], config=("Cliente Oficina", "Area"))
    return openpyxl.load_workbook(saida)


def test_data_de_formula_fica_vazia_e_nao_vira_data_0(wb):
    ws = wb["Registros"]
    cab = [c.value for c in ws[1]]
    j = cab.index("Data/Hora Abertura")
    assert cab[j + 1] == "Hora Abertura", cab
    por_cod = {row[0]: row for row in ws.iter_rows(min_row=2, values_only=True) if str(row[0]).startswith("FX-")}
    assert set(HOSTIS) <= set(por_cod), sorted(por_cod)
    for cod in HOSTIS:
        d, h = por_cod[cod][j], por_cod[cod][j + 1]
        assert d in (None, ""), f"{cod}: a Data de fórmula virou {d!r}"
        assert h in (None, ""), f"{cod}: a Hora de fórmula virou {h!r}"
    # os registros bons continuam com dia e hora
    ok = por_cod["FX-0003"]
    dia = ok[j].date() if isinstance(ok[j], dt.datetime) else ok[j]
    assert dia == dt.date(2026, 9, 4) and str(ok[j + 1]) == "11:20", (ok[j], ok[j + 1])


def test_valor_de_formula_fica_vazio(wb):
    ws = wb["Registros"]
    cab = [c.value for c in ws[1]]
    k = cab.index("Valor")
    por_cod = {row[0]: row for row in ws.iter_rows(min_row=2, values_only=True) if str(row[0]).startswith("FX-")}
    for cod in VALOR_HOSTIL:
        assert por_cod[cod][k] in (None, ""), f"{cod}: o Valor de fórmula virou {por_cod[cod][k]!r}"
    assert por_cod["FX-0003"][k] == pytest.approx(10.5)


def test_nenhuma_celula_de_registros_vira_formula(wb):
    for row in wb["Registros"].iter_rows(min_row=2):
        for c in row:
            assert c.data_type != "f", f"{c.coordinate} saiu como fórmula: {c.value!r}"
