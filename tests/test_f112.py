"""F-112: pendências das revisões da F-110 (B-20, B-21, B-22) e da F-111 (I-1)."""
import re, sys, os, zipfile
from conftest import RAIZ
from test_f104 import node
from test_etapa1 import enviar
from test_f110 import dois_arquivos, CONTA, PROTO
from test_v2_e1 import SOZINHO, AJUDA


def zip_de(tmp_path, nome, entradas):
    p = tmp_path / nome
    with zipfile.ZipFile(p, "w", zipfile.ZIP_DEFLATED) as z:
        for n, t in entradas.items():
            z.writestr(n, t)
    return p


def csv_texto(n, ini=0):
    return "Pedido;Valor\n" + "\n".join("%d;%d,50" % (ini + i, i % 90) for i in range(n)) + "\n"


# ---------------- B-20: o teto de bytes conta o que o zip vira, não o zip comprimido ----------------
def test_B20_zip_conta_o_tamanho_descomprimido(page, tmp_path):
    z = zip_de(tmp_path, "um.zip", {"a.csv": csv_texto(40000), "b.csv": csv_texto(40000, 900000)})   # ~0,6 MB cada, zip de poucos KB
    assert z.stat().st_size < 800000
    page.evaluate("() => { TETO_ENVIO_BYTES = 800000; }")
    enviar(page, z)
    page.get_by_text(re.compile(r"b\.csv ficou de fora.*somados")).first.wait_for(state="attached", timeout=20000)


def test_B20_zip_dentro_do_teto_entra_normalmente(page, tmp_path):
    z = zip_de(tmp_path, "um.zip", {"a.csv": csv_texto(50), "b.csv": csv_texto(50, 9000)})
    enviar(page, z)
    page.wait_for_timeout(1500)
    assert not re.search(r"ficou de fora", page.locator("#toast").text_content() or "")


# ---------------- B-21: um arquivo sozinho com muitas linhas entra como antes ----------------
def test_B21_csv_sozinho_com_mais_de_600_mil_linhas_entra(page, tmp_path):
    p = tmp_path / "unico.csv"
    p.write_text(csv_texto(650000), encoding="utf-8")
    enviar(page, p)
    page.get_by_text(re.compile(f"{SOZINHO}|{AJUDA}|650\\.?000 lidos")).first.wait_for(state="attached", timeout=90000)
    assert not re.search(r"ficou de fora", page.locator("#toast").text_content() or "")


# ---------------- B-22: mapaIds olha só a amostra para escolher a coluna ----------------
def test_B22_mapaIds_nao_varre_todas_as_colunas_do_arquivo_inteiro(page, tmp_path):
    a, b = dois_arquivos(tmp_path, 30000, 30)
    page.evaluate("() => { window.__t = 0; const t0 = Core.t; Core.t = function () { window.__t++; return t0.apply(this, arguments); }; }")
    enviar(page, a, b)
    page.get_by_text(re.compile(f"{SOZINHO}|{AJUDA}")).first.wait_for(state="visible", timeout=90000)
    n = page.evaluate("() => window.__t")
    # medido: antes da correção 7,99 milhões; depois 6,49 milhões (o resto vem do cruzamento e da importação)
    assert n <= 7200000, f"Core.t chamado {n} vezes: mapaIds varre os arquivos inteiros"


# ---------------- I-1: ficha irregular não derruba Core.formula ----------------
ROWS_I1 = """
const L=['Alfa','Beta','Gama','Delta'];
let rows=[];
for (let i=0;i<50;i++) rows.push(['', L[0], '', 'v'+i, '', L[1], 'x'+(i%3)],['',L[2],'',L[3],'',L[1],'Alfa']);
for (let i=0;i<50;i++) rows.push(['Situação','NÃO ATENDIDO','Tipo',['Beta','Alfa'][i%2]]);
"""


def test_I1_ficha_irregular_nao_lanca_erro_no_core():
    r = node(ROWS_I1 + "const m = Core.formula(rows, 'x.csv'); saida({ok: true, reg: m.registros});")
    assert r["ok"]


def test_I1_prototipo_python_igual_ao_core():
    sys.path.insert(0, PROTO)
    import formula as F
    js = node(ROWS_I1 + "const m = Core.formula(rows, 'x.csv'); saida({reg: m.registros, g: m.grupos.map(g => g.nome)});")
    L = ['Alfa', 'Beta', 'Gama', 'Delta']
    rows = []
    for i in range(50):
        rows += [['', L[0], '', 'v%d' % i, '', L[1], 'x%d' % (i % 3)], ['', L[2], '', L[3], '', L[1], 'Alfa']]
    for i in range(50):
        rows.append(['Situação', 'NÃO ATENDIDO', 'Tipo', ['Beta', 'Alfa'][i % 2]])
    m = F.montar(F.preparar(rows), 'x.csv')
    assert m['registros'] == js['reg'] and [g['nome'] for g in m['grupos']] == js['g']


# ---------------- B-23 (revisão da F-112): arquivo sozinho também tem teto, com aviso próprio ----------------
def test_B23_arquivo_sozinho_acima_do_teto_proprio_fica_de_fora_com_aviso(page, tmp_path):
    p = tmp_path / "enorme.csv"
    p.write_text(csv_texto(3000), encoding="utf-8")
    page.evaluate("() => { TETO_ARQUIVO_LINHAS = 2000; }")
    enviar(page, p)
    page.get_by_text(re.compile(r"enorme\.csv ficou de fora.*grande demais")).first.wait_for(state="attached", timeout=20000)
