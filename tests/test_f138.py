"""F-138 / V2.20: Relatório com mais escrita. Cada parte ganha um parágrafo em linguagem simples, escrito pelo cérebro
(Core.cerebro.escrita, frases-modelo do livro, cena e papéis): abertura, o que os números significam, comparação com o
período anterior, destaques, pontos de atenção e "Para fechar"; tudo também no Excel exportado. CA-424 a CA-431.
Oráculo: contas em Python sobre tests/dados (fictícios), sem olhar o código do app. Relógio fixo em 28/11/2026 12:00."""
import collections
import json
import math
import os
import re
import shutil
import statistics
import tempfile
from openpyxl import load_workbook
from test_relatorio_e1 import (pg, abrir_relatorio, secao, rel, config, gerar, exportar_excel, br, val, d_,  # noqa: F401
                               VENDAS, VENDAS_OK, CHAMADOS, HOJE, em_aberto)
from test_etapa1 import carregar
from test_f132 import node, SRC, LIVRO

JS_TEXTOS = """(titulo) => {
  const reg = [...document.querySelectorAll('section')].find(s => s.getAttribute('aria-label') === 'Relatório');
  const h = [...reg.querySelectorAll('h3')].find(x => x.textContent.trim() === titulo);
  return h ? [...h.closest('section').querySelectorAll('p.relTexto')].map(p => p.textContent) : null;
}"""


def textos(pg, titulo):
    t = pg.evaluate(JS_TEXTOS, titulo)
    assert t is not None, f"parte sem heading {titulo!r}"
    return t


def fd(d):
    return d.strftime("%d/%m/%Y")


def p_js(a, b):
    """Core.compara: Math.round(|a-b|/b*1000)/10, com vírgula."""
    return br(math.floor(abs(a - b) / b * 1000 + 0.5) / 10, 1) + "%"


# ---------------- CA-424: abertura ----------------
def test_CA424_abertura_no_resumo(pg):
    abrir_relatorio(pg)
    t = textos(pg, "Resumo executivo")
    assert len(t) == 1, t
    ds = sorted(d_(r["Data"]) for r in VENDAS if r["Data"])
    assert t[0].startswith(f"Este relatório reúne 500 vendas do arquivo “vendas”, de {fd(ds[0])} a {fd(ds[-1])}."), t[0]
    assert "Cada linha é uma venda." in t[0], t[0]
    assert "a comparação com" in t[0] and "quem se destaca" in t[0], t[0]
    # o parágrafo vem antes das frases do resumo (a lista)
    assert pg.evaluate("""() => { const p = document.querySelector('#relCorpo p.relTexto'), ol = p.closest('section').querySelector('ol');
      return !!(p.compareDocumentPosition(ol) & Node.DOCUMENT_POSITION_FOLLOWING); }""")


# ---------------- CA-425: o que os números significam ----------------
def test_CA425_paragrafo_dos_numeros(pg):
    abrir_relatorio(pg)
    t = " ".join(textos(pg, "Números principais"))
    v = [val(r["Valor"]) for r in VENDAS_OK]
    canc = sum(1 for r in VENDAS if r["Situação"] == "Cancelado")
    assert canc > 0
    assert "Ao todo são 500 vendas." in t, t
    assert f"A soma de Valor é R$ {br(sum(v))} (sem os {canc} cancelados)." in t, t
    med, media = statistics.median(v), sum(v) / len(v)
    assert f"O valor típico de uma venda é R$ {br(med)}" in t and f"a média é R$ {br(media)}" in t, t
    if media > 1.2 * med:
        assert "poucos valores altos puxam a média para cima" in t, t
    elif media < 0.8 * med:
        assert "poucos valores baixos puxam a média para baixo" in t, t
    else:
        assert "nenhum grupo pequeno de valores puxa a média" in t, t
    ab = [r for r in VENDAS if em_aberto(r["Situação"])]
    assert f"{len(ab)} ainda estão em aberto" in t, t


# ---------------- CA-426: comparação com o período anterior ----------------
def test_CA426_comparacao_com_o_mes_anterior(pg):
    abrir_relatorio(pg)
    t = " ".join(textos(pg, "Números principais"))
    meses = collections.Counter(d_(r["Data"]).strftime("%Y-%m") for r in VENDAS if r["Data"] and d_(r["Data"]) <= HOJE)
    ult = max(meses)
    a, m = int(ult[:4]), int(ult[5:])
    ant = f"{a - 1}-12" if m == 1 else f"{a}-{m - 1:02d}"
    rot = lambda k: k[5:] + "/" + k[:4]
    nA = sum(1 for r in VENDAS if r["Data"] and d_(r["Data"]).strftime("%Y-%m") == ult)
    nP = sum(1 for r in VENDAS if r["Data"] and d_(r["Data"]).strftime("%Y-%m") == ant)
    assert nP > 0
    var = "o mesmo número" if nA == nP else p_js(nA, nP) + (" a mais" if nA > nP else " a menos")
    esperado = f"Comparando {rot(ult)} com {rot(ant)}: entraram {nA} vendas, {var} ({nP} vendas em {rot(ant)})."
    assert esperado in t, (esperado, t)
    sA = sum(val(r["Valor"]) for r in VENDAS_OK if d_(r["Data"]).strftime("%Y-%m") == ult)
    sP = sum(val(r["Valor"]) for r in VENDAS_OK if d_(r["Data"]).strftime("%Y-%m") == ant)
    assert f"A soma de Valor passou de R$ {br(sP)} para R$ {br(sA)}" in t, t


def test_CA426_sem_data_diz_que_nao_compara(pg, tmp_path):
    arq = tmp_path / "simples.csv"
    arq.write_text("Código;Nota\nS001;primeira\nS002;segunda\nS003;terceira\n", encoding="utf-8")
    config(pg)
    carregar(pg, str(arq))
    from test_relatorio_e1 import mapear_se_preciso, fechar_acompanhar
    mapear_se_preciso(pg); fechar_acompanhar(pg)
    gerar(pg)
    ab = textos(pg, "Resumo executivo")[0]
    assert "o arquivo não tem coluna de data, por isso não há período" in ab and " de 0" not in ab, ab
    t = " ".join(textos(pg, "Números principais"))
    assert "O arquivo não tem coluna de data, por isso o relatório não compara com um período anterior." in t, t
    assert "Comparando" not in t and "Em aberto" not in t and "Soma de" not in t, t
    assert pg.erros == [], pg.erros


# ---------------- CA-427: destaques ----------------
def test_CA427_destaque_do_vendedor_e_dos_meses(pg):
    abrir_relatorio(pg)
    tot = collections.defaultdict(float)
    for r in VENDAS_OK:
        tot[r["Vendedor"]] += val(r["Valor"])
    top = sorted(tot.items(), key=lambda x: (-x[1], x[0]))[0]
    soma = sum(tot.values())
    t = " ".join(textos(pg, "Vendedor que mais vendeu"))
    esperado = f"Primeiro lugar em “Vendedor que mais vendeu”: {top[0]}, com R$ {br(top[1])} ({br(top[1] / soma * 100, 1)}% do total)."
    assert esperado in t, (esperado, t)
    meses = collections.Counter(d_(r["Data"]).strftime("%Y-%m") for r in VENDAS if r["Data"])
    ks = sorted(meses)
    mx = ks[0]; mn = ks[0]
    for k in ks:
        if meses[k] > meses[mx]:
            mx = k
        if meses[k] < meses[mn]:
            mn = k
    rot = lambda k: k[5:] + "/" + k[:4]
    t = " ".join(textos(pg, "Vendas por mês (pela data da venda)"))
    assert f"O mês em que entraram mais vendas foi {rot(mx)} ({meses[mx]}); o com menos foi {rot(mn)} ({meses[mn]})." in t, t
    v = [val(r["Valor"]) for r in VENDAS_OK]
    t = " ".join(textos(pg, "Valor: como os valores se distribuem"))
    assert f"uma venda típica tem Valor perto de R$ {br(statistics.median(v))}" in t, t
    assert f"vão de R$ {br(min(v))} a R$ {br(max(v))}" in t, t


# ---------------- CA-428: outro ramo e pendências ----------------
def test_CA428_chamados_sem_palavra_de_venda_e_pendencias(pg):
    abrir_relatorio(pg, "chamados.csv", prazo=24)
    todos = pg.evaluate("() => [...document.querySelectorAll('#relCorpo p.relTexto')].map(p => p.textContent)")
    assert len(todos) >= 5, todos
    assert not re.search(r"\bvend|\bcompr", " ".join(todos), re.I), todos
    n = sum(1 for r in CHAMADOS if em_aberto(r["Situação"]))
    t = " ".join(textos(pg, "Pendências por idade"))
    assert t.startswith(f"Dos {n} chamados em aberto, "), t
    assert "(prazo da Config)" in t and "O mais antigo espera há " in t, t
    abrir_relatorio(pg)
    assert " A mais antiga espera há " in " ".join(textos(pg, "Pendências por idade"))   # concordância pela cena (venda)


# ---------------- CA-429: pontos de atenção e fechamento ----------------
def test_CA429_atencao_e_para_fechar(pg):
    abrir_relatorio(pg)
    ach = pg.evaluate("() => window.__achados('vendas')")
    assert ach, "vendas.csv deveria ter achados"
    t = " ".join(textos(pg, "O que o Raio X encontrou"))
    assert t.startswith(f"Pontos de atenção: o Raio X separou {len(ach)} coisa"), t
    assert f"a começar por “{ach[0]['titulo']}”" in t, t
    f = textos(pg, "Para fechar")
    assert len(f) == 1 and f[0].startswith("Para fechar: 500 vendas, de "), f
    assert "Pontos de atenção:" in f[0] and "Primeiro lugar em “" in f[0] and "Comparando " in f[0], f[0]
    ind = secao(pg, "O que tem neste relatório")["plano"]
    assert "Para fechar" not in ind, ind
    # fica depois das partes e antes do "Como ler"
    ordem = pg.evaluate("() => [...document.querySelectorAll('#relCorpo > section > h3')].map(h => h.textContent.trim())")
    assert ordem.index("Para fechar") == len(ordem) - 2 and ordem[-1] == "Como ler este relatório", ordem


# ---------------- CA-430: Excel ----------------
def test_CA430_excel_com_os_paragrafos(pg, tmp_path):
    abrir_relatorio(pg)
    tela = {t: textos(pg, t) for t in ["Resumo executivo", "Números principais", "Para fechar", "Vendedor que mais vendeu",
                                         "Vendas por mês (pela data da venda)"]}
    arq = tmp_path / "r.xlsx"
    exportar_excel(pg).save_as(str(arq))
    wb = load_workbook(arq)
    col = lambda ws: [c for (c,) in ws.iter_rows(min_col=1, max_col=1, values_only=True) if isinstance(c, str)]
    R, A = col(wb["Resumo"]), col(wb["Análises"])
    for t in tela["Resumo executivo"] + tela["Números principais"]:
        assert t in R, ("parágrafo ausente no Resumo", t[:80])
    assert "Para fechar" in R and R[R.index("Para fechar") + 1] == tela["Para fechar"][0], R[-5:]
    assert R.index(tela["Resumo executivo"][0]) < R.index(tela["Números principais"][0]) < R.index("Para fechar")
    for t in tela["Vendedor que mais vendeu"] + tela["Vendas por mês (pela data da venda)"]:
        assert t in A, ("parágrafo ausente em Análises", t[:80])


# ---------------- CA-431: núcleo, honestidade ----------------
VERBOS = sorted({v for c in LIVRO["cenas"].values() for p in c["papeis"].values() for v in p.get("verbo", [])})


def test_CA431_sem_fatos_nada_se_afirma():
    r = node("saida(['abertura', 'numeros', 'meses', 'distribuicao', 'destaque', 'pendencias', 'fechamento', 'xyz'].map(p => Core.cerebro.escrita(p, {})).concat([Core.cerebro.escrita('meses', null)]));")
    assert r == [""] * 9, r
    r = node("saida([Core.cerebro.escrita('comparacao', {}), Core.cerebro.escrita('atencao', {})]);")
    assert r == ["Não há um período anterior com dados para comparar.",
                 "Nenhum ponto de atenção: as regras do Raio X não acharam nada fora do comum."], r


def test_CA431_sem_papel_sem_verbo():
    js = """const E = Core.cerebro.escrita, f = { plural: 'registros', um: 'registro', cena: { firme: false, nome: 'registro', artigo: 'o' } };
      const tit = Core.cerebro.frase({ n: 'Categoria A', cena: 'registro', papel: null, certeza: 0 }, { tipo: 'soma', nome: 'Número 1' });
      saida([tit, E('destaque', Object.assign({ titulo: tit, lider: 'A1', valor: '150,00', pct: '25,0%', k80: 3, n: 4 }, f)),
        E('abertura', Object.assign({ nome: 'neutro', n: 60, periodo: '', semData: true, filtro: 'sem filtros', partes: [] }, f)),
        E('numeros', Object.assign({ n: 60, medidas: [{ nome: 'Número 1', total: '780,00', mediana: '13,00', media: '13,00', mediaN: 13, medianaN: 13, cancN: 0 }] }, f))]);"""
    tit, dest, ab, num = node(js)
    assert tit == "Total de Número 1 por Categoria A"
    assert dest == "Primeiro lugar em “Total de Número 1 por Categoria A”: A1, com 150,00 (25,0% do total).", dest
    assert "Cada linha é" not in ab, ab   # sem cena firme não diz o que é cada linha
    assert "O valor típico de um registro é 13,00" in num and "nenhum grupo pequeno" in num, num
    for t in (dest, ab, num):
        for v in VERBOS:
            assert not re.search(r"\b" + re.escape(v) + r"\b", t), (v, t)


def test_CA431_concentracao_so_nos_extremos():
    js = """const E = Core.cerebro.escrita, b = { titulo: 'T', lider: 'X', valor: '1', pct: '50,0%' };
      saida([E('destaque', Object.assign({ k80: 1, n: 10 }, b)), E('destaque', Object.assign({ k80: 7, n: 10 }, b)),
        E('destaque', Object.assign({ k80: 4, n: 10 }, b)), E('destaque', Object.assign({ k80: 1, n: 4 }, b))]);"""
    a, b, c, d = node(js)
    assert a.endswith("O total está concentrado: 1 de 10 já faz 80% dele."), a
    assert b.endswith("O total está espalhado: são precisos 7 de 10 para chegar a 80% dele."), b
    assert c == d == "Primeiro lugar em “T”: X, com 1 (50,0% do total).", (c, d)


def test_CA431_modelos_vem_do_livro():
    assert set(LIVRO["frases_do_relatorio"]) == set(node("saida(Object.keys(Core.cerebro.MODELOS_TXT));"))
    assert "_frases_do_relatorio" in LIVRO
    tmp = tempfile.mkdtemp()
    try:
        for f in os.listdir(SRC):
            shutil.copy(os.path.join(SRC, f), tmp)
        lv = json.loads(json.dumps(LIVRO))
        lv["frases_do_relatorio"]["total"] = "No total: {qtd}."
        json.dump(lv, open(os.path.join(tmp, "livro_de_conceitos.json"), "w", encoding="utf-8"), ensure_ascii=False)
        js = "saida(Core.cerebro.escrita('numeros', { n: 7, plural: 'chamados', um: 'chamado' }));"
        assert node(js) == "Ao todo são 7 chamados."
        assert node(js, tmp) == "No total: 7 chamados."
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
