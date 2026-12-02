"""F-125 / V2.18b (CA-404, CA-405): macro Excel com o par Data + Hora e os intervalos com nome.
Roda excel/RaioX_Relatorio.bas no LibreOffice headless (oficina) com O.S. fictícias geradas aqui.
Rodar com o python do sistema (tem `uno`): /usr/bin/python3 -m pytest tests/test_macro_f125.py"""
import csv, datetime as dt, pathlib, random, shutil, statistics, sys
import pytest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "tests" / "oficina"))
pytestmark = pytest.mark.skipif(
    shutil.which("soffice") is None and not pathlib.Path("/usr/bin/soffice").exists(),
    reason="LibreOffice (soffice) nao instalado: a oficina da macro nao roda aqui")
openpyxl = pytest.importorskip("openpyxl")
pytest.importorskip("uno")
FMT = "%d/%m/%Y %H:%M"


def gerar(caminho, cod, prefixo, cols, n=24, seed=125):
    """cols: [(título, chave ab|ini|fim)]. Devolve o oráculo (lista de dicts com datetimes)."""
    rnd = random.Random(seed)
    base = dt.datetime(2026, 9, 1, 8, 0)
    regs = []
    for i in range(1, n + 1):
        ab = base + dt.timedelta(days=rnd.randint(0, 25), hours=rnd.randint(0, 9), minutes=rnd.choice([5, 20, 35, 50]))
        ini = ab + dt.timedelta(minutes=15 * rnd.randint(1, 40))
        fim = ini + dt.timedelta(minutes=15 * rnd.randint(1, 60))
        regs.append(dict(cod=f"{prefixo}-{i:04d}", ab=ab, ini=ini, fim=fim))
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow([cod] + [c[0] for c in cols] + ["Funcionário"])
        for i, r in enumerate(regs):
            w.writerow([r["cod"]] + [r[k].strftime(FMT) for _, k in cols] + [["Ana", "Bruno", "Carla"][i % 3]])
    return regs


def horas(regs, a, b):
    v = [(r[b] - r[a]).total_seconds() / 3600 for r in regs]
    return dict(media=statistics.mean(v), mediana=statistics.median(v), maior=max(v), n=len(v))


@pytest.fixture(scope="module")
def rel(tmp_path_factory):
    import macro_libreoffice
    d = tmp_path_factory.mktemp("f125")
    r1 = gerar(d / "os_rotulos.csv", "Código OS", "OS", [("Data/Hora Abertura", "ab"), ("Data Início", "ini"), ("Data Conclusão", "fim")])
    r2 = gerar(d / "os_neutras.csv", "Código", "NT", [("Data 3", "fim"), ("Data 1", "ab"), ("Data 2", "ini")], seed=7)
    saida = d / "relatorio.xlsx"
    macro_libreoffice.rodar(saida, extra_importacoes=[d / "os_rotulos.csv", d / "os_neutras.csv"], config=("Cliente Oficina", "Area"))
    return openpyxl.load_workbook(saida), r1, r2


def linhas_ind(wb):
    return [r for r in wb["Indicadores"].iter_rows(min_row=6, values_only=True) if r[0]]


def test_CA404_registros_com_par_data_e_hora(rel):
    wb, r1, _ = rel
    ws = wb["Registros"]
    cab = [c.value for c in ws[1]]
    assert "Data/Hora Abertura" in cab and "Hora Abertura" in cab, cab
    j = cab.index("Data/Hora Abertura")
    assert cab[j + 1] == "Hora Abertura", f"a Hora vem ao lado da Data: {cab}"
    assert "Hora Início" in cab and cab.index("Hora Início") == cab.index("Data Início") + 1, cab
    por_cod = {row[0]: row for row in ws.iter_rows(min_row=2, values_only=True)}
    for r in [r1[0], r1[7], r1[-1]]:
        row = por_cod[r["cod"]]
        d, h = row[j], row[j + 1]
        dia = d.date() if isinstance(d, dt.datetime) else d
        assert dia == r["ab"].date(), f"{r['cod']}: dia {d!r} != {r['ab'].date()}"
        if isinstance(d, dt.datetime):
            assert d.hour == 0 and d.minute == 0, "a Data mostra só o dia (a hora vai na coluna Hora)"
        assert str(h) == r["ab"].strftime("%H:%M"), f"{r['cod']}: hora {h!r} != {r['ab']:%H:%M}"


def _conferir(ind, nome, de, ate, est):
    """O bloco de um intervalo: a linha da média (com a origem) e, logo abaixo, mediana, maior e contagem."""
    chave_media = f"Média (horas) · de {de} até {ate}"
    i = next((k for k, r in enumerate(ind) if r[0] == nome and str(r[1]) == chave_media), None)
    assert i is not None, f"{nome!r} com '{chave_media}' ausente; blocos: {[(r[0], r[1]) for r in ind if str(r[1]).startswith('Média (horas)')]}"
    assert ind[i][2] == pytest.approx(est["media"], abs=0.05)
    det = {str(r[1]): r[2] for r in ind[i + 1:i + 4] if r[0] == nome}
    assert det.get("Mediana (horas)") == pytest.approx(est["mediana"], abs=0.05), det
    assert det.get("Maior (horas)") == pytest.approx(est["maior"], abs=0.05), det
    assert det.get("Registros com as duas datas") == est["n"], det


def test_CA405_intervalos_com_nome_pelos_rotulos(rel):
    wb, r1, _ = rel
    ind = linhas_ind(wb)
    _conferir(ind, "Tempo de atendimento", "Data/Hora Abertura", "Data Início", horas(r1, "ab", "ini"))
    _conferir(ind, "Tempo trabalhado", "Data Início", "Data Conclusão", horas(r1, "ini", "fim"))
    _conferir(ind, "Tempo até resolver", "Data/Hora Abertura", "Data Conclusão", horas(r1, "ab", "fim"))
    kpi = [r for r in ind if r[0] == "Tempo médio de atendimento"]
    assert kpi and kpi[0][2] == pytest.approx(horas(r1, "ab", "ini")["media"], abs=0.05), kpi


def test_CA405_datas_neutras_pela_ordem(rel):
    wb, _, r2 = rel
    ind = linhas_ind(wb)
    # o relatório de nomes neutros é outro grupo de datas (nunca juntas no mesmo registro com as de rótulo): a ordem decide
    nomes = {r[0] for r in ind}
    alvo = {("Data 1", "Data 2"): ("Tempo de atendimento", "ab", "ini"), ("Data 2", "Data 3"): ("Tempo trabalhado", "ini", "fim"),
            ("Data 1", "Data 3"): ("Tempo até resolver", "ab", "fim")}
    for (a, b), (base, ka, kb) in alvo.items():
        cands = [r for r in ind if str(r[1]) == f"Média (horas) · de {a} até {b}"]
        assert cands, f"sem intervalo de {a} até {b}; nomes: {sorted(nomes)}"
        assert cands[0][0] == base, f"{a}→{b}: nome {cands[0][0]!r}, esperava {base!r}"
        _conferir(ind, cands[0][0], a, b, horas(r2, ka, kb))
