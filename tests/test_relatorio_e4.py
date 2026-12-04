"""F-86: aceite da etapa E4 da tela Relatório, Excel visual (especificação 9c.8, CA-260 a CA-271).
Escrito SÓ a partir da especificação (9c.8 e os CAs). Oráculos em Python sobre tests/dados/vendas.csv e chamados.csv.
Relógio do navegador fixo em 28/11/2026 12:00. Excel lido com openpyxl; PDF pelo LibreOffice sem tela (CA-271).

Cada arquivo .xlsx é gerado uma vez por módulo (fixture `arq`, cenário lazy) e reaproveitado pelos testes:
 v     config (Área Teste / Cliente Teste 01) + vendas + painel confirmado + Gerar relatório + Exportar (Excel);
 edit  o mesmo, mas editado: título e observação de "Valor: como os valores se distribuem", "Pendências por idade"
       e "Do seu painel" escondidas;
 c     config + chamados, relatório padrão;
 tudo  config + vendas e chamados (painel confirmado nos dois) + formato "Tudo numa planilha".

Leitura literal usada aqui (onde a especificação deixa dúvida):
 L1  "última coluna usada" (CA-261) = última coluna que tem VALOR; a mescla A2:F2 não conta como coluna usada.
 L2  "O que tem neste arquivo" (CA-261): uma linha por planilha, exceto a própria Capa; o texto da coluna A é
     o nome da planilha e o link interno, `#'<planilha>'!A1`, é lido de hyperlink.target (começa com `#`) ou
     de hyperlink.location (sem o `#`).
 L3  Cartão (CA-263): o rótulo (fonte 9, fundo EEF3FB, borda de cima média 1F6FEB) fica na linha de cima e o
     número (fonte >= 14, negrito, fundo EEF3FB) na célula logo abaixo; a borda de cima é lida no RÓTULO.
 L4  Barra (CA-264): o número n é o do Valor quando o Valor é número; em "% por Situação" é a contagem da situação.
     A barra de dados é lida em ws.conditional_formatting (type dataBar, cor 1F6FEB); "sem gradiente" é conferido
     no XML da planilha (gradient="0"). O formato que esconde o número é `;;;`.
 L5  Zebrado: em tabela com 2 ou mais linhas de dados, linhas vizinhas alternam; uma delas tem fundo F4F6FB e a
     outra não. Cabeçalho = células com fundo 1F6FEB, letra branca e negrito.
 L6  Registros: o cabeçalho é a linha com fundo 1F6FEB; autoFilter cobre cabeçalho + todos os registros
     (A<h>:<última coluna><h+n>); cabeçalho congelado = freeze_panes na linha h+1.
 L7  `Como ler este relatório`: "nenhuma altura de linha fixa pequena" = nas linhas a partir da 5, height ausente
     ou >= 30; wrap_text vale para TODA célula de texto da planilha, inclusive as da faixa do topo.
 L8  Tudo numa planilha (CA-270): depois de Capa e `Como ler este relatório` vêm, em qualquer ordem entre si mas
     com o Resumo antes das Análises do mesmo relatório, as 4 planilhas Resumo/Análises; depois
     `Painel - vendas`, `Painel - chamados` e `Tudo` (a ordem do CA-45).
 L9  CA-271: "nenhuma página em branco entre a capa e o resumo" = nenhuma página sem texto desde a página 1
     até a primeira página (depois da 1ª) que traz a linha `Resumo` sozinha (título A2 da planilha Resumo).
 L10 Cores de aba (9c.8): Capa 0F2A4A; Resumo, Análises e Painel 1F6FEB; registros 5B6683.
"""
import statistics
import re, os, io, shutil, zipfile, subprocess, datetime, collections
import pytest
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter
from conftest import URL
from test_relatorio_e1 import (config, abrir_relatorio, gerar, rel, editar, concluir, controles, br, val,
                               le_csv, abrir_painel, exportar_excel, secao, titulos, d_, dh_, AGORA)
from test_etapa2 import abrir_janela_r51, marcar, confirmar, fechar_seu_painel
from test_etapa1 import enviar, mapear_se_preciso

VENDAS = le_csv("vendas.csv")
VENDAS_OK = [r for r in VENDAS if r["Situação"] != "Cancelado"]   # V2.19 E19a: cancelados ficam fora das somas e médias (CA-414)
CHAMADOS = le_csv("chamados.csv")
AREA_CLI = "Área Teste · Cliente Teste 01"
A1_REL = "vendas · Área Teste · Cliente Teste 01"
ESCURO, DESTAQUE, CARTAO, ZEBRA, BORDA, APAGADO = "0F2A4A", "1F6FEB", "EEF3FB", "F4F6FB", "DFE4EF", "5B6683"   # cores das ABAS (9c.8)
# F-148 (Galindo, 04/12/2026, ⚖️ D-265): o arquivo com a cara do app, fundo escuro; cores e tamanhos das células
FAIXA, CAB, CARTAO, ZEBRA, CIANO, NUM, TINTA = "0F2228", "10272F", "11262D", "143039", "22D3EE", "67E8F9", "E8FBFD"
PAINEL_V = ["Total de registros", "% por Situação", "Por Cliente", "Valor por Região"]
T_VAL = "Valor: como os valores se distribuem"
ANALISES = ["Pendências por idade", "Os 10 mais antigos em aberto", "Vendas por mês (pela data da venda)", T_VAL,
            "Cliente que mais comprou", "Região que mais vendeu", "Vendedor que mais vendeu"]
COMO = "Como ler este relatório"


# ---------------- leitura do Excel ----------------
def _rgb(cor):
    if cor is None:
        return None
    v = getattr(cor, "rgb", None)
    return v[-6:].upper() if isinstance(v, str) else None


def fundo(c):
    f = c.fill
    if f is None or f.fill_type is None:
        return None
    return _rgb(f.fgColor)


def letra(c):
    return _rgb(c.font.color) if c.font is not None else None


def fmt(c):
    return (c.number_format or "").replace("\\", "").lower()


def valores_usados(ws, min_row=1):
    return [(c.row, c.column, c.value) for row in ws.iter_rows(min_row=min_row) for c in row if c.value is not None]


def ultima_coluna_usada(ws, min_row=1):
    return max((c for _, c, _ in valores_usados(ws, min_row)), default=0)


def achar_linha(ws, texto, col=1, a_partir=1):
    for r in range(a_partir, ws.max_row + 1):
        v = ws.cell(r, col).value
        if isinstance(v, str) and v.strip() == texto:
            return r
    return None


def destino(c):
    h = c.hyperlink
    if h is None:
        return None
    t = (h.target or "") or (h.location or "")
    return t.lstrip("#")


def planilhas_registros(wb):
    return [ws for ws in wb.worksheets if ws.title in ("vendas", "chamados")]


def linha_cabecalho(ws, nome_col="Código"):
    for r in range(1, 12):
        if ws.cell(r, 1).value == nome_col:
            return r
    pytest.fail(f"cabeçalho {nome_col!r} não achado nas 11 primeiras linhas de {ws.title}")


def tabelas_barra(ws):
    """[(esq, col_barra, r1, r2, cabecalho)] de cada coluna `Barra`: r1..r2 = linhas de dados na coluna Barra."""
    out = []
    for row in ws.iter_rows():
        for c in row:
            if c.value == "Barra":
                esq = c.column
                while esq > 1 and ws.cell(c.row, esq - 1).value is not None:
                    esq -= 1
                r = c.row + 1
                while ws.cell(r, esq).value is not None:
                    r += 1
                cab = [ws.cell(c.row, k).value for k in range(esq, c.column + 1)]
                out.append((esq, c.column, c.row + 1, r - 1, cab))
    return out


def databars(ws):
    """[(conjunto de faixas 'C10:C20', regra)] das regras dataBar."""
    out = []
    for cf in ws.conditional_formatting:
        for regra in cf.rules:
            if regra.type == "dataBar":
                out.append(({str(x) for x in cf.sqref.ranges}, regra))
    return out


def tabelas_com_cabecalho(ws, min_row=5):
    """[(linha_cab, col_esq, ncols, [linhas de dados])] a partir das células com fundo 1F6FEB."""
    out = []
    for row in ws.iter_rows(min_row=min_row):
        cab = [c for c in row if fundo(c) == CAB]
        if not cab:
            continue
        esq, r = cab[0].column, cab[0].row
        dados = []
        k = r + 1
        while ws.cell(k, esq).value is not None:
            dados.append(k)
            k += 1
        out.append((r, esq, len(cab), dados))
    return out


def texto_pdf(xlsx, pasta):
    if shutil.which("soffice") is None or shutil.which("pdftotext") is None:
        pytest.skip("soffice/pdftotext não instalados nesta máquina: CA-271 precisa do LibreOffice sem tela")
    perfil = pasta / "perfil_lo"
    r = subprocess.run(["soffice", f"-env:UserInstallation=file://{perfil}", "--headless", "--convert-to", "pdf",
                        "--outdir", str(pasta), str(xlsx)], capture_output=True, text=True, timeout=240)
    pdf = pasta / (xlsx.stem + ".pdf")
    assert pdf.exists(), (r.stdout[-300:], r.stderr[-300:])
    t = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, timeout=120).stdout
    return t.split("\f")


# ---------------- geração (lazy, uma vez por módulo) ----------------
class Arq:
    def __init__(self, browser, pasta):
        self.browser, self.pasta, self.cache = browser, pasta, {}

    def get(self, chave):
        if chave not in self.cache:
            self.cache[chave] = getattr(self, "_" + chave)()
        return self.cache[chave]

    def wb(self, chave):
        return self.get(chave)["wb"]

    def _pagina(self):
        c = self.browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True,
                                     service_workers="allow")
        c.set_default_timeout(6000)
        p = c.new_page()
        p.clock.set_fixed_time(AGORA)
        p.goto(URL)
        p.wait_for_timeout(800)
        p.dialogos = []
        p.on("dialog", lambda d: (p.dialogos.append(d.message), d.dismiss()))
        return c, p

    def _salvar(self, p, chave, formato=None, **extra):
        d = exportar_excel(p, formato)
        caminho = self.pasta / f"{chave}.xlsx"
        d.save_as(str(caminho))
        out = {"path": caminho, "nome": d.suggested_filename, "wb": load_workbook(caminho)}
        out.update(extra)
        return out

    def _tela(self, p):
        s = secao(p, "Cliente que mais comprou") if "Cliente que mais comprou" in titulos(p) else None
        return {
            "titulos": titulos(p),
            "resumo": secao(p, "Resumo executivo")["itens"],
            "numeros": secao(p, "Números principais")["plano"],
            "achados": secao(p, "O que o Raio X encontrou")["itens"],
            "conc": s["tabelas"][0]["linhas"] if s and s["tabelas"] else None,
            "como": secao(p, COMO)["plano"],
        }

    def _painel_v(self, p):
        config(p)
        abrir_janela_r51(p, "vendas.csv")
        marcar(p, PAINEL_V)
        confirmar(p)
        fechar_seu_painel(p)
        gerar(p)

    def _v(self):
        c, p = self._pagina()
        self._painel_v(p)
        tela = self._tela(p)
        out = self._salvar(p, "v", tela=tela)
        c.close()
        return out

    def _edit(self):
        c, p = self._pagina()
        self._painel_v(p)
        editar(p)
        g = controles(p, T_VAL)
        g.get_by_label("Título", exact=True).fill("Valores do período")
        g.get_by_label("Observação", exact=True).fill("Observação de teste 01")
        controles(p, "Pendências por idade").get_by_role("button", name="Esconder", exact=True).click()
        controles(p, "Do seu painel").get_by_role("button", name="Esconder", exact=True).click()
        concluir(p)
        tela = self._tela(p)
        out = self._salvar(p, "edit", tela=tela)
        c.close()
        return out

    def _c(self):
        c, p = self._pagina()
        abrir_relatorio(p, "chamados.csv")
        out = self._salvar(p, "c")
        c.close()
        return out

    def _tudo(self):
        c, p = self._pagina()
        config(p)
        abrir_janela_r51(p, "vendas.csv")
        marcar(p, ["Total de registros", "Por Cliente"])
        confirmar(p)
        fechar_seu_painel(p)
        enviar(p, "chamados.csv")
        mapear_se_preciso(p)
        abrir_janela_r51_ja_aberta(p)
        marcar(p, ["Total de registros", "% por Situação"])
        confirmar(p)
        fechar_seu_painel(p)
        out = self._salvar(p, "tudo", formato="Tudo numa planilha")
        c.close()
        return out

    def _pdf(self):
        return texto_pdf(self.get("v")["path"], self.pasta)


def abrir_janela_r51_ja_aberta(p):
    from test_etapa2 import dlg, JANELA
    dlg(p, JANELA).wait_for(state="visible")


@pytest.fixture(scope="module")
def arq(browser, tmp_path_factory):
    return Arq(browser, tmp_path_factory.mktemp("e4"))


# ---------------- verificações reaproveitadas ----------------
def confere_faixa_do_topo(ws, a1_contem, nome):
    """CA-262: A1, A2, A3 e nenhum conteúdo antes da linha 5."""
    a1, a2, a3 = ws["A1"], ws["A2"], ws["A3"]
    assert isinstance(a1.value, str) and a1_contem in a1.value, (ws.title, a1.value)
    assert a2.value == nome, (ws.title, a2.value)
    assert fundo(a2) == FAIXA, (ws.title, fundo(a2))
    assert letra(a2) == TINTA, (ws.title, letra(a2))
    assert isinstance(a3.value, str) and a3.value.startswith("Período: "), (ws.title, a3.value)
    assert a3.font.i, (ws.title, "A3 deve ser itálico")
    for r in range(1, 5):
        for c in range(2, ws.max_column + 1):
            assert ws.cell(r, c).value is None, (ws.title, ws.cell(r, c).coordinate, ws.cell(r, c).value)
    assert all(ws.cell(4, c).value is None for c in range(1, ws.max_column + 1)), (ws.title, "linha 4 vazia")


def celulas_de_texto(ws):
    return [(c.row, str(c.value)) for row in ws.iter_rows() for c in row if isinstance(c.value, str)]


def num_br(txt):
    """Texto pt-BR da tela -> número (aceita %, R$, sinal); None se não for número."""
    t = txt.replace("−", "-").replace("R$", "").replace("%", "").strip()
    if not re.fullmatch(r"-?[\d.]+(,\d+)?", t):
        return None
    return float(t.replace(".", "").replace(",", "."))


def mesma_celula(cel, txt):
    """A célula do Excel mostra o mesmo que o texto da tela (número, percentual, data ou texto)."""
    v = cel.value
    txt = re.sub(r"\s+", " ", txt).strip()
    if isinstance(v, (datetime.datetime, datetime.date)):
        return txt.startswith(v.strftime("%d/%m/%Y"))
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        x = num_br(txt)
        return x is not None and (abs(v - x) <= 0.006 or abs(v * 100 - x) <= 0.06)
    return re.sub(r"\s+", " ", str(v or "")).strip() == txt or (num_br(txt) is not None and num_br(str(v)) == num_br(txt))


# ======================= CA-260 =======================
def test_CA260_ordem_das_planilhas_vendas(arq):
    assert arq.wb("v").sheetnames == ["Capa", COMO, "Resumo", "Análises", "Painel", "vendas"], arq.wb("v").sheetnames


def test_CA260_sem_escolha_de_painel_resumo_e_analises_antes_dos_registros(arq):
    n = arq.wb("c").sheetnames
    assert n[:4] == ["Capa", COMO, "Resumo", "Análises"], n
    assert n[-1] == "chamados" and n.index("Análises") < n.index("chamados"), n


# ======================= CA-261 =======================
def test_CA261_capa_topo_e_rotulos(arq):
    ws = arq.wb("v")["Capa"]
    assert ws["A1"].value == AREA_CLI, ws["A1"].value
    assert ws["A2"].value == "Relatório vendas", ws["A2"].value
    assert ws["A2"].font.sz >= 18 and ws["A2"].font.b, (ws["A2"].font.sz, ws["A2"].font.b)
    assert fundo(ws["A2"]) == FAIXA, fundo(ws["A2"])
    assert ws.row_dimensions[2].height is not None and ws.row_dimensions[2].height >= 30, ws.row_dimensions[2].height
    ult = ultima_coluna_usada(ws)
    for col in range(1, ult + 1):
        assert any(c == col for _, c, _ in valores_usados(ws)), f"coluna {get_column_letter(col)} totalmente vazia"
    larg = ws.column_dimensions["A"].width
    assert larg is not None and 14 <= larg <= 40, larg
    for rotulo in ["Período", "Filtros", "Gerado em", "Fonte"]:
        r = achar_linha(ws, rotulo)
        assert r is not None, f"rótulo {rotulo!r} ausente na Capa"
        assert ws.cell(r, 2).value not in (None, ""), f"{rotulo!r} sem valor à direita"
    assert str(ws.cell(achar_linha(ws, "Período"), 2).value).startswith("Registros de ")
    assert "28/11/2026 12:" in str(ws.cell(achar_linha(ws, "Gerado em"), 2).value)
    assert "vendas" in str(ws.cell(achar_linha(ws, "Fonte"), 2).value)


def test_CA261_capa_faixa_e_estilo_da_9c8(arq):
    ws = arq.wb("v")["Capa"]
    assert ws["A1"].font.sz == 11 and letra(ws["A1"]) == NUM, (ws["A1"].font.sz, letra(ws["A1"]))
    assert "A2:F2" in {str(m) for m in ws.merged_cells.ranges}, ws.merged_cells.ranges
    assert str(ws["A3"].value).startswith("Registros de "), ws["A3"].value
    assert fundo(ws["A3"]) == FAIXA, fundo(ws["A3"])


def test_CA261_capa_o_que_tem_neste_arquivo_com_link_interno(arq):
    wb = arq.wb("v")
    ws = wb["Capa"]
    r0 = achar_linha(ws, "O que tem neste arquivo")
    assert r0 is not None, "sem 'O que tem neste arquivo'"
    nomes, r = [], r0 + 1
    while ws.cell(r, 1).value not in (None, ""):
        c = ws.cell(r, 1)
        nomes.append(c.value)
        assert destino(c) == f"'{c.value}'!A1", (c.value, c.hyperlink and (c.hyperlink.target, c.hyperlink.location))
        assert c.value in wb.sheetnames, c.value
        assert isinstance(ws.cell(r, 2).value, str) and ws.cell(r, 2).value.strip(), f"sem frase para {c.value}"
        r += 1
    assert nomes == [n for n in wb.sheetnames if n != "Capa"], nomes
    assert ws.cell(achar_linha(ws, "vendas"), 2).value == "A lista dos registros considerados."


# ======================= CA-262 =======================
def test_CA262_resumo_analises_e_painel(arq):
    wb = arq.wb("v")
    for nome in ["Resumo", "Análises", "Painel"]:
        confere_faixa_do_topo(wb[nome], A1_REL, nome)


def test_CA262_demais_planilhas_menos_a_capa(arq):
    wb = arq.wb("v")
    for nome in [COMO, "vendas"]:
        confere_faixa_do_topo(wb[nome], A1_REL, nome)


def test_CA262_faixa_mesclada_altura_e_destaque(arq):
    wb = arq.wb("v")
    for nome in ["Resumo", "Análises", "Painel", COMO, "vendas"]:
        ws = wb[nome]
        ult = ultima_coluna_usada(ws, 5)
        mesclas = [m for m in ws.merged_cells.ranges if m.min_row == 2 and m.min_col == 1]
        assert mesclas and mesclas[0].max_col >= ult, (nome, [str(m) for m in ws.merged_cells.ranges], ult)
        assert ws.row_dimensions[2].height is not None and ws.row_dimensions[2].height >= 24, (nome, ws.row_dimensions[2].height)
        assert ws["A2"].font.b, nome
        assert ws["A1"].font.sz == 11 and letra(ws["A1"]) == NUM, (nome, ws["A1"].font.sz, letra(ws["A1"]))


def test_CA262_substitui_r81_nos_ca41_45_50_a2_nao_e_mais_relatorio_dois_pontos(arq):
    ws = arq.wb("v")["Painel"]
    assert ws["A2"].value == "Painel" and not str(ws["A2"].value).startswith("Relatório:")
    assert "vendas" in ws["A1"].value


# ======================= CA-263 =======================
def cartoes(ws):
    """[(rótulo_cel, valor_cel)] dos cartões: valor = fonte >= 14, negrito, fundo EEF3FB; rótulo = célula de cima."""
    out = []
    for row in ws.iter_rows(min_row=5):
        for c in row:
            if c.value is not None and fundo(c) == CARTAO and c.font.b and (c.font.sz or 0) >= 14 and c.row > 5:
                out.append((ws.cell(c.row - 1, c.column), c))
    return out


def test_CA263_resumo_frases_do_resumo_da_tela_na_mesma_ordem(arq):
    ws = arq.wb("v")["Resumo"]
    itens = arq.get("v")["tela"]["resumo"]
    assert len(itens) >= 3, itens
    textos = [t for _, t in celulas_de_texto(ws)]
    pos = []
    for it in itens:
        i = next((k for k, t in enumerate(textos) if it.strip() in t), None)
        assert i is not None, f"frase da tela ausente no Resumo: {it!r}"
        pos.append(i)
    assert pos == sorted(pos), (pos, itens)


def test_CA263_resumo_cartoes_numeros_principais(arq):
    ws = arq.wb("v")["Resumo"]
    plano = arq.get("v")["tela"]["numeros"]
    cs = cartoes(ws)
    rotulos = [r.value for r, _ in cs]
    for esperado in ["Total de registros", "Soma de Valor", "Mediana de Valor"]:
        assert esperado in rotulos, (esperado, rotulos)
    v = [val(r["Valor"]) for r in VENDAS_OK]
    por_rotulo = {r.value: c.value for r, c in cs}
    assert por_rotulo["Total de registros"] == 500
    assert abs(por_rotulo["Soma de Valor"] - sum(v)) <= 0.01, por_rotulo["Soma de Valor"]
    ordenado = sorted(v)
    med = statistics.median(ordenado)
    assert abs(por_rotulo["Mediana de Valor"] - med) <= 0.01, por_rotulo["Mediana de Valor"]
    idx = []
    for rot, c in sorted(cs, key=lambda p: (p[1].row, p[1].column)):
        assert rot.value in plano, f"rótulo {rot.value!r} não está na tela"
        idx.append(plano.index(rot.value))
        depois = plano[plano.index(rot.value) + len(rot.value):][:80]
        x = c.value
        cand = [str(x)] if isinstance(x, str) else ([br(x, 0), str(x)] if float(x).is_integer() else [br(x), br(x, 1)])
        assert any(t in depois for t in cand), (rot.value, x, depois)
        assert (rot.font.sz or 0) == 11, (rot.value, rot.font.sz)
        assert fundo(rot) == CARTAO, (rot.value, fundo(rot))
        assert rot.border.top.style == "medium" and _rgb(rot.border.top.color) == CIANO, \
            (rot.value, rot.border.top.style, rot.border.top.color)
    assert idx == sorted(idx), ("ordem dos cartões diferente da tela", idx)


def test_CA263_resumo_achados_titulo_e_frase(arq):
    ws = arq.wb("v")["Resumo"]
    itens = arq.get("v")["tela"]["achados"]
    assert itens, "a tela de vendas deveria ter achados (E2)"
    todo = re.sub(r"\s+", " ", " ".join(t for _, t in celulas_de_texto(ws)))
    for it in itens:
        for linha in it.splitlines():
            linha = re.sub(r"\s+", " ", linha).strip()
            if linha and linha != "Ver os registros":
                assert linha in todo, f"achado da tela ausente no Resumo: {linha!r}"


def test_CA263_analises_partes_visiveis_titulo_observacao_em_italico(arq):
    ws = arq.wb("v")["Análises"]
    tela = arq.get("v")["tela"]["titulos"]
    esperados = [t for t in tela if t in ANALISES]
    assert len(esperados) >= 5, esperados
    linhas = []
    for t in esperados:
        r = achar_linha(ws, t, a_partir=linhas[-1] + 1 if linhas else 5)
        assert r is not None, f"título {t!r} ausente (ou fora de ordem) em Análises"
        linhas.append(r)
        obs = ws.cell(r + 1, 1)
        assert isinstance(obs.value, str) and obs.value.strip() and obs.font.i, (t, obs.value, obs.font.i)
    for fora in ["Resumo executivo", "Números principais", "Registros", COMO]:
        assert achar_linha(ws, fora) is None, f"{fora!r} não é parte de Análises"


def test_CA263_analises_editadas_titulo_e_observacao_novos(arq):
    ws = arq.wb("edit")["Análises"]
    r = achar_linha(ws, "Valores do período")
    assert r is not None and achar_linha(ws, T_VAL) is None
    obs = ws.cell(r + 1, 1)
    assert "Observação de teste 01" in str(obs.value) and obs.font.i, (obs.value, obs.font.i)


def test_CA263_analises_cliente_quem_concentra_linha_a_linha(arq):
    ws = arq.wb("v")["Análises"]
    conc = arq.get("v")["tela"]["conc"]
    assert conc and len(conc) >= 3, conc
    cab = [c for c in conc[0] if c and c != "Barra"]
    r0 = achar_linha(ws, "Cliente que mais comprou")
    assert r0 is not None
    rc = next((r for r in range(r0 + 1, r0 + 8) if ws.cell(r, 1).value == cab[0]), None)
    assert rc is not None, f"cabeçalho {cab} não achado depois do título"
    cab_x = [c.value for c in ws[rc] if c.value not in (None, "Barra")]
    assert cab_x == cab, (cab_x, cab)
    colunas = [k + 1 for k, c in enumerate(ws[rc]) if c.value not in (None, "Barra")]
    for i, linha_tela in enumerate(conc[1:], start=1):
        tela_vals = [t for t, h in zip(linha_tela, conc[0]) if h and h != "Barra"]
        assert ws.cell(rc + i, 1).value is not None, f"linha {i} ausente no Excel"
        for col, txt in zip(colunas, tela_vals):
            assert mesma_celula(ws.cell(rc + i, col), txt), (i, col, ws.cell(rc + i, col).value, txt)


# ======================= CA-264 =======================
def todos_os_arquivos(arq):
    return {k: arq.wb(k) for k in ["v", "edit", "c", "tudo"]}


def test_CA264_nenhuma_celula_com_bloco_cheio(arq):
    for chave, wb in todos_os_arquivos(arq).items():
        for ws in wb.worksheets:
            for _, t in celulas_de_texto(ws):
                assert "█" not in t, (chave, ws.title)


def test_CA264_coluna_barra_numeros_e_databar_no_intervalo_exato(arq):
    achou = 0
    for chave, wb in todos_os_arquivos(arq).items():
        for ws in wb.worksheets:
            tabs = tabelas_barra(ws)
            esperadas = set()
            for esq, col, r1, r2, cab in tabs:
                achou += 1
                L = get_column_letter(col)
                faixa = f"{L}{r1}:{L}{r2}"
                esperadas.add(faixa)
                for r in range(r1, r2 + 1):
                    c = ws.cell(r, col)
                    assert isinstance(c.value, (int, float)) and not isinstance(c.value, bool), (chave, ws.title, c.coordinate, c.value)
                    assert fmt(c) == ";;;", (chave, ws.title, c.coordinate, c.number_format)
                if len(cab) >= 3 and cab[1] == "Valor":
                    for r in range(r1, r2 + 1):
                        vcel = ws.cell(r, col - 1).value
                        if isinstance(vcel, (int, float)):
                            assert abs(vcel - ws.cell(r, col).value) <= 0.006, (ws.title, r, vcel, ws.cell(r, col).value)
            dbs = databars(ws)
            achadas = set().union(*[s for s, _ in dbs]) if dbs else set()
            assert achadas == esperadas, (chave, ws.title, achadas, esperadas)
            for _, regra in dbs:
                assert _rgb(regra.dataBar.color) == CIANO, (chave, ws.title, regra.dataBar.color)
    assert achou >= 3, "esperava ao menos 3 tabelas com coluna Barra (Painel e Análises)"


def test_CA264_barra_de_situacao_usa_a_contagem(arq):
    ws = arq.wb("v")["Painel"]
    r = achar_linha(ws, "% por Situação")
    assert r is not None
    cont = collections.Counter(x["Situação"] for x in VENDAS)
    r += 1
    assert [ws.cell(r, k).value for k in (1, 2, 3)] == ["Categoria", "Valor", "Barra"], [c.value for c in ws[r]][:4]
    r += 1
    n = 0
    while ws.cell(r, 1).value is not None:
        assert ws.cell(r, 3).value == cont[ws.cell(r, 1).value], (ws.cell(r, 1).value, ws.cell(r, 3).value)
        r += 1
        n += 1
    assert n == len(cont)


def test_CA264_dataBar_sem_gradiente_no_xml(arq):
    with zipfile.ZipFile(arq.get("v")["path"]) as z:
        xmls = [z.read(n).decode("utf-8") for n in z.namelist() if n.startswith("xl/worksheets/sheet")]
    com_barra = [x for x in xmls if "<dataBar" in x]
    assert com_barra, "nenhuma planilha com dataBar"
    for x in com_barra:
        assert 'gradient="0"' in x, "dataBar com gradiente (esperado gradient=\"0\")"


def test_CA264_cabecalhos_destaque_e_linhas_zebradas(arq):
    wb = arq.wb("v")
    for nome in ["Análises", "Painel", "vendas"]:
        ws = wb[nome]
        tabs = tabelas_com_cabecalho(ws)
        assert tabs, f"{nome}: nenhum cabeçalho de tabela com fundo {CAB}"
        for r, esq, n, dados in tabs:
            for c in range(esq, esq + n):
                cel = ws.cell(r, c)
                assert letra(cel) == CIANO and cel.font.b, (nome, cel.coordinate, letra(cel), cel.font.b)
            fundos = [fundo(ws.cell(k, esq)) == ZEBRA for k in dados]
            if len(fundos) >= 2:
                assert any(fundos), (nome, r, "nenhuma linha zebrada")
                for a, b in zip(fundos, fundos[1:]):
                    assert a != b, (nome, r, "linhas vizinhas devem alternar")


def test_CA264_registros_com_autofiltro_e_cabecalho_congelado(arq):
    for chave, esperado_n in [("v", 500), ("c", 300)]:
        wb = arq.wb(chave)
        regs = planilhas_registros(wb)
        assert len(regs) == 1, wb.sheetnames
        ws = regs[0]
        h = linha_cabecalho(ws)
        assert fundo(ws.cell(h, 1)) == CAB
        ref = ws.auto_filter.ref
        assert ref, f"{ws.title}: sem autoFilter"
        a = re.fullmatch(r"([A-Z]+)(\d+):([A-Z]+)(\d+)", ref)
        assert a and a.group(1) == "A" and int(a.group(2)) == h and int(a.group(4)) == h + esperado_n, (ref, h)
        assert ws.freeze_panes is not None and int(re.sub(r"\D", "", ws.freeze_panes)) == h + 1, (ws.freeze_panes, h)


def test_CA264_todas_as_planilhas_com_cor_de_aba(arq):
    for chave, wb in todos_os_arquivos(arq).items():
        for ws in wb.worksheets:
            assert ws.sheet_properties.tabColor is not None, (chave, ws.title)


def test_CA264_cor_de_aba_por_tipo_9c8(arq):
    wb = arq.wb("v")
    esperado = {"Capa": ESCURO, "Resumo": DESTAQUE, "Análises": DESTAQUE, "Painel": DESTAQUE, "vendas": APAGADO}
    for nome, cor_ in esperado.items():
        assert _rgb(wb[nome].sheet_properties.tabColor) == cor_, (nome, wb[nome].sheet_properties.tabColor)


# ======================= CA-265 =======================
def test_CA265_como_ler_largura_110_e_quebra_de_texto(arq):
    ws = arq.wb("v")[COMO]
    assert ws.column_dimensions["A"].width == 110, ws.column_dimensions["A"].width
    textos = celulas_de_texto(ws)
    assert len(textos) >= 8, "esperava uma linha por parte visível"
    for r, t in textos:
        c = [x for x in ws[r] if isinstance(x.value, str) and str(x.value) == t][0]
        assert c.alignment.wrap_text is True, (c.coordinate, t[:40])
    for r in range(5, ws.max_row + 1):
        h = ws.row_dimensions[r].height
        assert h is None or h >= 30, (r, h)


# ======================= CA-266 =======================
def coluna(ws, nome):
    h = linha_cabecalho(ws)
    for c in range(1, ws.max_column + 1):
        if ws.cell(h, c).value == nome:
            return h, c
    pytest.fail(f"coluna {nome!r} ausente em {ws.title}")


def test_CA266_vendas_data_so_com_dia(arq):
    ws = arq.wb("v")["vendas"]
    h, col = coluna(ws, "Data")
    por_codigo = {r["Código"]: d_(r["Data"]) for r in VENDAS}
    for r in range(h + 1, h + 501):
        c = ws.cell(r, col)
        assert isinstance(c.value, datetime.datetime), (c.coordinate, c.value)
        assert fmt(c) == "dd/mm/yyyy", (c.coordinate, c.number_format)
        assert c.value.date() == por_codigo[ws.cell(r, 1).value], (c.coordinate, c.value)


def test_CA266_chamados_abertura_com_hora(arq):
    ws = arq.wb("c")["chamados"]
    h, col = coluna(ws, "Abertura")
    por_codigo = {r["Código"]: dh_(r["Abertura"]) for r in CHAMADOS}
    n = 0
    for r in range(h + 1, h + 301):
        c = ws.cell(r, col)
        assert isinstance(c.value, datetime.datetime), (c.coordinate, c.value)
        assert fmt(c) == "dd/mm/yyyy hh:mm", (c.coordinate, c.number_format)
        assert c.value == por_codigo[ws.cell(r, 1).value], (c.coordinate, c.value)
        n += 1
    assert n == 300


# ======================= CA-267 =======================
def test_CA267_vendas_valor_numero_com_duas_casas(arq):
    ws = arq.wb("v")["vendas"]
    h, col = coluna(ws, "Valor")
    por_codigo = {r["Código"]: val(r["Valor"]) for r in VENDAS}
    achou_323 = False
    for r in range(h + 1, h + 501):
        c = ws.cell(r, col)
        assert isinstance(c.value, (int, float)) and not isinstance(c.value, bool), (c.coordinate, c.value)
        assert c.number_format == "#,##0.00", (c.coordinate, c.number_format)
        assert abs(c.value - por_codigo[ws.cell(r, 1).value]) < 1e-9, (c.coordinate, c.value)
        achou_323 = achou_323 or abs(c.value - 323.9) < 1e-9
    assert achou_323, "o valor 323,90 (V00010) deveria virar o número 323.9"


# ======================= CA-268 =======================
def test_CA268_parte_escondida_some_do_excel(arq):
    wb = arq.wb("edit")
    assert "Painel" not in wb.sheetnames, wb.sheetnames
    assert wb.sheetnames[:4] == ["Capa", COMO, "Resumo", "Análises"], wb.sheetnames
    for nome in ["Análises", COMO]:
        for _, t in celulas_de_texto(wb[nome]):
            assert "Pendências por idade" not in t, (nome, t[:80])
    assert achar_linha(wb["Análises"], "Valores do período") is not None
    capa = wb["Capa"]
    assert achar_linha(capa, "Painel") is None, "o índice da Capa ainda lista a planilha Painel"


def test_CA268_so_a_parte_escondida_sai_resto_continua(arq):
    ws = arq.wb("edit")["Análises"]
    assert achar_linha(ws, "Cliente que mais comprou") is not None
    como_tela = arq.get("edit")["tela"]["como"]
    assert "Pendências por idade" not in como_tela


# ======================= CA-269 =======================
def verifica_arquivo(caminho, wb):
    with zipfile.ZipFile(caminho) as z:
        nomes = z.namelist()
        assert "xl/vbaProject.bin" not in nomes
        assert not any(n.startswith("xl/charts/") for n in nomes), [n for n in nomes if n.startswith("xl/charts/")]
        for n in nomes:
            if n.endswith(".rels"):
                for m in re.finditer(r"<Relationship\b[^>]*>", z.read(n).decode("utf-8")):
                    tag = m.group(0)
                    if "/hyperlink" in tag:
                        alvo = re.search(r'Target="([^"]*)"', tag).group(1)
                        assert alvo.startswith("#"), (n, alvo)
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for c in row:
                assert c.data_type != "f", (ws.title, c.coordinate, c.value)
                if c.hyperlink is not None:
                    h = c.hyperlink
                    assert (h.target or "").startswith("#") or (not h.target and h.location), (ws.title, c.coordinate, h.target)


@pytest.mark.parametrize("chave", ["v", "edit", "c", "tudo"])
def test_CA269_sem_formula_macro_grafico_e_links_internos(arq, chave):
    a = arq.get(chave)
    verifica_arquivo(a["path"], a["wb"])


# ======================= CA-270 =======================
def test_CA270_tudo_numa_planilha_resumo_e_analises_por_relatorio(arq):
    n = arq.wb("tudo").sheetnames
    assert n[:2] == ["Capa", COMO], n
    quatro = ["Resumo - vendas", "Análises - vendas", "Resumo - chamados", "Análises - chamados"]
    assert set(n[2:6]) == set(quatro), n
    assert n.index("Resumo - vendas") < n.index("Análises - vendas"), n
    assert n.index("Resumo - chamados") < n.index("Análises - chamados"), n
    assert n[6:] == ["Painel - vendas", "Painel - chamados", "Tudo"], n


def test_CA270_cada_resumo_tem_o_cabecalho_do_proprio_relatorio(arq):
    wb = arq.wb("tudo")
    for rel_ in ["vendas", "chamados"]:
        for tipo in ["Resumo", "Análises"]:
            ws = wb[f"{tipo} - {rel_}"]
            assert str(ws["A1"].value).startswith(f"{rel_} · "), (ws.title, ws["A1"].value)
            assert str(ws["A3"].value).startswith("Período: "), (ws.title, ws["A3"].value)
            assert len(ws.title) <= 31


# ======================= CA-271 =======================
def test_CA271_pdf_pelo_libreoffice_titulo_inteiro_e_sem_pagina_em_branco(arq):
    paginas = arq.get("pdf")
    assert paginas and "Relatório vendas" in re.sub(r"\s+", " ", paginas[0]), paginas[0][:300]
    fim = next((i for i, p in enumerate(paginas) if i > 0 and re.search(r"(?m)^\s*Resumo\s*$", p)), None)
    assert fim is not None, "nenhuma página (depois da capa) com o título `Resumo`"
    for i in range(fim + 1):
        assert paginas[i].strip(), f"página {i + 1} em branco entre a capa e o resumo"


# ======================= pontos da 9c.8 sem CA próprio, ligados ao CA-264 / CA-263 =======================
def test_CA264_nome_do_arquivo_e_mesmo_do_ca98(arq):
    nome = arq.get("v")["nome"]
    assert re.fullmatch(r"RaioX_[A-Z0-9_]+_2026-11-28\.xlsx", nome), nome


def test_F148_cara_do_app_fundo_escuro_letra_maior_tabelas_centralizadas(arq):
    """F-148 (Galindo, 04/12/2026): o Excel exportado tem a cara do app; letra legível; tabela centralizada."""
    wb = arq.wb("v")
    for ws in wb.worksheets:
        for row in ws.iter_rows(min_row=1, max_row=min(ws.max_row, 300)):
            for c in row:
                if c.value is None:
                    continue
                assert fundo(c) in (FAIXA, CAB, CARTAO, ZEBRA, "091317"), (ws.title, c.coordinate, fundo(c))   # nada de fundo branco
                assert (c.font.sz or 0) >= 11, (ws.title, c.coordinate, c.font.sz)
                if fundo(c) == CAB or (c.border.left.style and c.border.right.style and c.border.top.style and c.border.bottom.style):
                    assert c.alignment.horizontal == "center", (ws.title, c.coordinate, c.alignment.horizontal)
