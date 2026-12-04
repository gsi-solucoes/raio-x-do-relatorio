"""F-130 / V2.19 E19c: painel claro. H-03 gráfico OU tabela ("Ver como tabela"), H-04 seletor "de quem" na distribuição,
H-05 número da barra nunca coberto, H-02 "Atrasados" com a origem do prazo e a sugestão pelos dados. CA-417 a CA-420.
Oráculo: contas em Python sobre tests/dados (não olham o código do app). Relógio fixo em 28/11/2026 12:00."""
import math
import re
import statistics
import pytest
from openpyxl import load_workbook
from test_relatorio_e1 import (pg, abrir_relatorio, secao, rel, config, gerar, exportar_excel, br, val, VENDAS_OK, CHAMADOS,  # noqa: F401
                               atrasados_chamados, dh_, em_aberto)
from test_etapa1 import carregar, abrir_painel

QUADROS = ["Vendas por mês (pela data da venda)", "Vendedor que mais vendeu", "Cliente que mais comprou", "Região que mais vendeu"]

JS_VISTA = """(titulo) => {
  const reg = [...document.querySelectorAll('section')].find(s => s.getAttribute('aria-label') === 'Relatório');
  const h = [...reg.querySelectorAll('h3')].find(x => x.textContent.trim() === titulo);
  const sec = h.closest('section');
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const tabelas = [...sec.querySelectorAll('table')].filter(vis).length;
  const graf = [...sec.querySelectorAll('svg.barrasSvg, .bars, .relGraf2, .linha svg, .graf svg')].filter(vis).length;
  const bots = [...sec.querySelectorAll('button')].filter(vis).map(b => b.textContent.trim()).filter(t => /^Ver como/.test(t));
  return { tabelas, graf, bots };
}"""


def vista(pg, t):
    return pg.evaluate(JS_VISTA, t)


def botao_vista(pg, t):
    s = pg.locator("section.relParte", has=pg.get_by_role("heading", name=t, exact=True))
    return s.get_by_role("button", name=re.compile(r"^Ver como"))


# ---------------- CA-417 (H-03): gráfico ou tabela ----------------
def test_CA417_nunca_grafico_e_tabela_juntos_e_botao_alterna(pg):
    abrir_relatorio(pg)
    for t in QUADROS:
        v = vista(pg, t)
        assert v["graf"] >= 1 and v["tabelas"] == 0, (t, v)          # começa pelo gráfico
        assert v["bots"] == ["Ver como tabela"], (t, v)
        botao_vista(pg, t).click()
        v = vista(pg, t)
        assert v["tabelas"] >= 1 and v["graf"] == 0, (t, v)
        assert v["bots"] == ["Ver como gráfico"], (t, v)
        botao_vista(pg, t).click()
        v = vista(pg, t)
        assert v["graf"] >= 1 and v["tabelas"] == 0, (t, v)


def test_CA417_tabela_traz_o_que_o_grafico_nao_mostra(pg):
    abrir_relatorio(pg)
    t = "Vendedor que mais vendeu"
    # no gráfico: % do total e % acumulado vão junto, em texto
    s = secao(pg, t)
    assert "% do total" in s["plano"] and "acumulado" in s["plano"], s["plano"][:400]
    botao_vista(pg, t).click()
    s = secao(pg, t)
    cab = s["tabelas"][0]["linhas"][0]
    assert cab == ["Vendedor", "Soma de Valor", "% do total", "% acumulado"], cab


def test_CA417_excel_continua_com_a_tabela(pg, tmp_path):
    abrir_relatorio(pg)
    # mesmo com todos os quadros no gráfico, o Excel tem a tabela inteira
    arq = tmp_path / "r.xlsx"
    exportar_excel(pg).save_as(str(arq))
    wb = load_workbook(arq)
    achou = False
    for ws in wb.worksheets:
        if not ws.title.startswith("Análises"):
            continue
        for row in ws.iter_rows(values_only=True):
            if row and row[:1] == ("Vendedor",) and "% acumulado" in row:
                achou = True
    assert achou, "tabela de Vendedor (com % acumulado) ausente no Excel"


# ---------------- CA-418 (H-04): de quem ----------------
def totais_por(campo):
    ac = {}
    for r in VENDAS_OK:
        ac[r[campo]] = ac.get(r[campo], 0) + val(r["Valor"])
    return ac


def test_CA418_de_quem_por_vendedor(pg):
    abrir_relatorio(pg)
    t = "Valor: como os valores se distribuem"
    sel = pg.locator("section.relParte", has=pg.get_by_role("heading", name=t, exact=True)).get_by_label("De quem", exact=True)
    ops = sel.locator("option").all_inner_texts()
    assert any(o.startswith("cada ") for o in ops) and "por Vendedor" in ops, ops
    sel.select_option(label="por Vendedor")
    pg.wait_for_timeout(300)
    tot = totais_por("Vendedor")
    v = list(tot.values())
    p = secao(pg, t)["plano"]
    for rot, x in [("Média", sum(v) / len(v)), ("Mínimo", min(v)), ("Máximo", max(v))]:
        i = p.index(rot) + len(rot)
        assert "R$ " + br(x) in p[i:i + 40], (rot, br(x), p[:300])
    s = secao(pg, t)
    mai = sorted(tot.items(), key=lambda kv: (-kv[1], kv[0]))[:5]
    men = sorted(tot.items(), key=lambda kv: (kv[1], kv[0]))[:5]
    for rot, esp in [("5 maiores", mai), ("5 menores", men)]:
        tab = s["tabelas"][0 if rot == "5 maiores" else 1]["linhas"]
        assert tab[0][0] == "Vendedor" and len(tab) == 6, tab
        assert [l[0] for l in tab[1:]] == [e[0] for e in esp], (rot, tab)
        assert [l[-1] for l in tab[1:]] == ["R$ " + br(e[1]) for e in esp], (rot, tab)
    # a frase diz de quem fala
    assert "Vendedor" in p
    # voltar a "cada venda" traz as 5 maiores vendas
    sel.select_option(index=0)
    pg.wait_for_timeout(300)
    s2 = secao(pg, t)
    assert s2["tabelas"][0]["linhas"][0][0] == "Código"


# ---------------- CA-419 (H-05): número da barra nunca coberto ----------------
JS_CAIXAS = """() => {
  const res = [];
  const cruza = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  document.querySelectorAll('svg.barrasSvg').forEach(svg => {
    const W = innerWidth;
    svg.querySelectorAll('g').forEach(g => {
      const rects = [...g.querySelectorAll('rect')].filter(r => r.getAttribute('fill') === '#2563eb');
      const txts = [...g.querySelectorAll('text')];
      if (!rects.length || txts.length < 2) return;
      const barra = rects[0].getBoundingClientRect(), num = txts[txts.length - 1].getBoundingClientRect(), nome = txts[0].getBoundingClientRect();
      if (barra.width === 0) return;
      res.push({ tipo: 'svg', num: txts[txts.length - 1].textContent, cobre: cruza(barra, num) || cruza(nome, num), fora: num.right > W + 0.5 || num.left < -0.5 });
    });
  });
  document.querySelectorAll('.bars .bar, .relGraf2 .bar').forEach(b => {
    const i = b.querySelector('i'), n = b.querySelector('b');
    if (!i || !n) return;
    const a = i.getBoundingClientRect(), c = n.getBoundingClientRect();
    if (c.width === 0) return;
    res.push({ tipo: 'html', num: n.textContent, cobre: cruza(a, c), fora: c.right > innerWidth + 0.5 || c.left < -0.5 });
  });
  return res;
}"""


@pytest.mark.parametrize("largura", [360, 768, 1366])
def test_CA419_numero_da_barra_nunca_coberto(pg, largura):
    pg.set_viewport_size({"width": largura, "height": 900})
    abrir_relatorio(pg)
    cx = pg.evaluate(JS_CAIXAS)
    svgs = [c for c in cx if c["tipo"] == "svg"]
    assert len(svgs) >= 10, len(cx)
    ruins = [c for c in cx if c["cobre"] or c["fora"]]
    assert not ruins, (largura, ruins[:5])
    # o painel (barras em HTML), com o relatório fechado
    rel(pg).get_by_role("button", name="Voltar ao painel", exact=True).click()
    pg.wait_for_timeout(300)
    cx = pg.evaluate(JS_CAIXAS)
    assert any(c["tipo"] == "html" for c in cx)
    ruins = [c for c in cx if c["cobre"] or c["fora"]]
    assert not ruins, (largura, ruins[:5])


# ---------------- CA-420 (H-02): atraso com origem ----------------
def mediana_resolver_h():
    d = [(dh_(r["Conclusão"]) - dh_(r["Abertura"])).total_seconds() / 3600 for r in CHAMADOS if r["Conclusão"]]
    return statistics.median(d)


def numeros(pg):
    return secao(pg, "Números principais")["plano"]


def test_CA420_atrasados_diz_o_prazo_e_a_config(pg):
    abrir_relatorio(pg, arquivo="chamados.csv", prazo=24)
    p = numeros(pg)
    assert re.search(r"Atrasados.*?mais de 24 h em aberto.*?prazo da Config", p), p[:900]


def test_CA420_todos_atrasados_avisa_e_sugere_sem_trocar_sozinho(pg):
    abrir_relatorio(pg, arquivo="chamados.csv", prazo=24)
    abertos = sum(1 for r in CHAMADOS if em_aberto(r["Situação"]))
    assert atrasados_chamados(24) == abertos      # pré-condição do dado: todos os em aberto estão atrasados
    sug = math.ceil(mediana_resolver_h())
    p = numeros(pg)
    assert re.search(r"Todos os \d+ registros? em aberto est(ão|a) atrasad", p) or re.search(r"Todos os [^.]*em aberto est[^.]*atrasad", p), p[:1200]
    assert re.search(rf"[Ss]ugest[^.]*\b{sug} h\b", p), (sug, p[:1200])
    # nada muda sem a pessoa aceitar: o prazo continua 24 h e o número de atrasados é o mesmo
    assert re.search(rf"\b{abertos} atrasados \(mais de 24 h em aberto\)", p)
    rel(pg).get_by_role("button", name="Voltar ao painel", exact=True).click()
    gerar(pg)
    # aceitar: o botão aplica a sugestão na Config
    pg_rel = rel(pg)
    pg_rel.get_by_role("button", name=re.compile(rf"^Usar {sug} h")).click()
    pg.wait_for_timeout(500)
    p2 = numeros(pg)
    assert atrasados_chamados(sug) != 0 and re.search(rf"\b{atrasados_chamados(sug)} atrasados \(mais de {sug} h em aberto\)", p2), p2[:900]


def test_CA420_sem_todos_atrasados_nao_avisa(pg):
    abrir_relatorio(pg, arquivo="chamados.csv", prazo=720)
    assert atrasados_chamados(720) not in (0, sum(1 for r in CHAMADOS if em_aberto(r["Situação"])))
    p = numeros(pg)
    assert "Todos os" not in p and "ugest" not in p, p[:900]
