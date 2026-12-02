"""F-127 (B-1 da revisão F-126): o cabeçalho das abas Dados e Registros da macro é sempre texto (formato "@"), também nas
colunas de Data e Valor; senão, no Excel, um cabeçalho "=1+9" vindo do arquivo virava fórmula. No LibreOffice o texto já
ficava texto, então o teste confere o FORMATO da célula do cabeçalho (antes era o de data/número da coluna).
Rodar com o python do sistema (tem `uno`): /usr/bin/python3 -m pytest tests/test_macro_f127.py --noconftest"""
import csv, datetime as dt, pathlib, shutil, sys
import pytest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "tests" / "oficina"))
pytestmark = pytest.mark.skipif(
    shutil.which("soffice") is None and not pathlib.Path("/usr/bin/soffice").exists(),
    reason="LibreOffice (soffice) nao instalado: a oficina da macro nao roda aqui")
openpyxl = pytest.importorskip("openpyxl")
pytest.importorskip("uno")


@pytest.fixture(scope="module")
def wb(tmp_path_factory):
    import macro_libreoffice
    d = tmp_path_factory.mktemp("f127")
    base = dt.datetime(2026, 9, 1, 8, 0)
    with open(d / "cab_formula.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Código OS", "Data/Hora Abertura", "Valor", "=1+9", "Funcionário"])
        for i in range(1, 9):
            ab = base + dt.timedelta(days=i, hours=i % 5, minutes=20)
            w.writerow([f"CF-{i:04d}", ab.strftime("%d/%m/%Y %H:%M"), "10,50", "x", "FULANO TESTE"])
    saida = d / "relatorio.xlsx"
    macro_libreoffice.rodar(saida, extra_importacoes=[d / "cab_formula.csv"], config=("Cliente Oficina", "Area"))
    return openpyxl.load_workbook(saida)


def test_cabecalho_da_aba_registros_e_texto(wb):
    ws = wb["Registros"]
    cab = [c for c in ws[1] if c.value not in (None, "")]
    nomes = [c.value for c in cab]
    assert "Data/Hora Abertura" in nomes and "Valor" in nomes, nomes
    fora = [(c.value, c.number_format) for c in cab if c.number_format != "@"]
    assert not fora, f"cabeçalho com formato de data/número: {fora}"
    assert all(c.data_type != "f" for c in cab), [(c.value, c.data_type) for c in cab]
