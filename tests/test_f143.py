"""F-143 (homologação 03/12/2026): cérebro em compras e tela do papel. O Galindo carregou um relatório de pedidos com Comprador,
Fornecedor e Setor: (a) ficou em ~71% na cena compra e "Comprador" só foi lembrado pelo dicionário; (b) a pergunta "é quem, onde
ou o quê?" abriu com "quem vende" já escolhido sem o cérebro saber; (c) tempos de 317 h apareceram como "317 h 00 min" e não em
dias; (d) Cancelado virou o destaque "Maior soma" em "Valor por Situação" / "% por Situação" (decisão provisória ⚖️ no POP).
Oráculo: dados fictícios gerados aqui (pedidos_compras.csv) e contas em Python, sem olhar o código do app."""
import collections
import datetime
import json
import re

import pytest

from test_f104 import node
from test_relatorio_e1 import pg, config, gerar, rel  # noqa: F401
from test_etapa1 import carregar, enviar, mapear_se_preciso, abrir_painel

CAB = ['Pedido', 'Data do pedido', 'Data de entrega', 'Comprador', 'Fornecedor', 'Setor', 'Situação', 'Valor']
COLS = [['Pedido', 'codigo'], ['Data do pedido', 'data'], ['Data de entrega', 'data'], ['Comprador', 'categoria'],
        ['Fornecedor', 'categoria'], ['Setor', 'categoria'], ['Situação', 'situacao'], ['Valor', 'numero']]
NOME = 'pedidos_compras'
# 10 por ciclo: Cancelado 5 (o mais frequente e de maior soma), Entregue 3, Em aberto 1, Aprovado 1
SITS = ['Cancelado', 'Cancelado', 'Entregue', 'Entregue', 'Cancelado', 'Em aberto', 'Cancelado', 'Entregue', 'Aprovado', 'Cancelado']


def linhas(horas=(300, 317, 340), cancel='Cancelado', n=60):
    base = datetime.datetime(2026, 9, 1, 8, 0)
    out = []
    for i in range(n):
        dp = base + datetime.timedelta(days=i, hours=i % 5)
        de = dp + datetime.timedelta(hours=horas[i % len(horas)])
        sit = SITS[i % 10].replace('Cancelado', cancel)
        out.append({'Pedido': 'PC%04d' % i, 'Data do pedido': dp.strftime('%d/%m/%Y %H:%M'), 'Data de entrega': de.strftime('%d/%m/%Y %H:%M'),
                    'Comprador': 'Comprador %d' % (i % 4), 'Fornecedor': 'Fornecedor %d' % (i % 6), 'Setor': 'Setor %d' % (i % 3),
                    'Situação': sit, 'Valor': '%d,00' % (1000 + 37 * i)})
    return out


def csv_pedidos(tmp_path, nome=NOME + '.csv', **kw):
    p = tmp_path / nome
    p.write_text('\n'.join([';'.join(CAB)] + [';'.join(r[k] for k in CAB) for r in linhas(**kw)]), encoding='utf-8')
    return p


def mediana_h(horas, n=60):
    v = sorted(horas[i % len(horas)] for i in range(n))
    return (v[n // 2 - 1] + v[n // 2]) / 2


HM = re.compile(r'\b(\d+) h \d\d min')


def horas_altas(txt):
    """Tempos escritos em horas com 48 h ou mais (o que a F-143 proíbe)."""
    return [m.group(0) for m in HM.finditer(txt) if int(m.group(1)) >= 48]


# ---------------- (a) cena compra com 75% ou mais; Comprador pelo livro ----------------
JS_CENA = """([cs, nome]) => { const cv = cs.map(([n, t]) => ({ n, t })), op = { nome, uso: Core.memoria.uso() }, r = Core.cerebro.cena(cv, op);
  const ps = Core.cerebro.papeis(cv, r, op);
  return { cena: r.cena, certeza: r.certeza, firme: r.firme,
           papeis: Object.fromEntries(ps.map(p => [p.n, { cena: p.cena, papel: p.papel, certeza: p.certeza, dic: !!p.dicionario, pistas: p.pistas }])) }; }"""


def test_F143a_nucleo_pedidos_ficam_na_cena_compra_com_75():
    js = (f"const cv = {json.dumps([{'n': n, 't': t} for n, t in COLS], ensure_ascii=False)}, op = {{ nome: '{NOME}' }},"
          " r = Core.cerebro.cena(cv, op), ps = Core.cerebro.papeis(cv, r, op), c = ps.find(p => p.n === 'Comprador');"
          "saida({ cena: r.cena, certeza: r.certeza, firme: r.firme, c: c && { cena: c.cena, papel: c.papel, certeza: c.certeza, dic: !!c.dicionario, pistas: c.pistas } });")
    r = node(js)
    assert r['cena'] == 'compra' and r['certeza'] >= 0.75 and r['firme'], r
    c = r['c']
    assert c and c['cena'] == 'compra' and c['papel'] == 'quem_faz' and c['certeza'] >= 0.75, c
    # pelo livro de conceitos (rótulo da cena compra), não pela lembrança do dicionário
    assert not c['dic'] and not any('dicionário' in p for p in c['pistas']), c
    assert any('rótulo' in p and 'Comprador' in p for p in c['pistas']), c


def test_F143a_tela_pedidos_ficam_na_cena_compra_com_75(pg, tmp_path):
    config(pg)
    carregar(pg, str(csv_pedidos(tmp_path)))
    abrir_painel(pg)
    # o cérebro do app (com a carga da escola e a memória do uso), com as colunas do relatório
    r = pg.evaluate(JS_CENA, [COLS, NOME])
    assert r['cena'] == 'compra' and r['certeza'] >= 0.75 and r['firme'], r
    c = r['papeis']['Comprador']
    assert c['cena'] == 'compra' and c['papel'] == 'quem_faz' and not c['dic'], c
    assert any('rótulo' in p and 'Comprador' in p for p in c['pistas']), c
    # na tela: nada de perguntar o papel de Comprador; se o cartão aparecer, diz 75% ou mais de que são compras
    assert pg.locator('.pergPapel').filter(has_text='“Comprador”').count() == 0, pg.locator('.bocaPapel').all_inner_texts()
    card = pg.locator('.bocaPapel')
    if card.count():
        m = re.search(r'certeza (\d+)% de que (.+?)\)', card.inner_text())
        assert m and int(m.group(1)) >= 75 and 'compras' in m.group(2), card.inner_text()[:300]
    assert pg.erros == [], pg.erros


# ---------------- (b) pergunta abre vazia quando o cérebro não sabe ----------------
def opcao_escolhida(perg):
    return perg.get_by_role('combobox').evaluate('s => s.options[s.selectedIndex].text')


def csv_vendas_comprador(tmp_path):
    p = tmp_path / 'vendas_abril.csv'
    ls = ['Código;Data;Vendedor;Comprador;Valor'] + ['P%04d;%02d/0%d/2026;Pessoa %d;Freguês %d;%d,00' % (i, 1 + i % 28, 1 + i % 6, i % 3, i % 5, 50 + i)
                                                    for i in range(60)]
    p.write_text('\n'.join(ls), encoding='utf-8')
    return p


def test_F143b_pergunta_abre_vazia_sem_sugestao_e_com_ela_quando_ha(pg, tmp_path):
    config(pg)
    # caso contrário (guarda): "Comprador" numa tabela de vendas tem sugestão de verdade (dicionário, 60%) e ela continua escolhida
    carregar(pg, str(csv_vendas_comprador(tmp_path)))
    abrir_painel(pg)
    perg = pg.locator('.pergPapel').filter(has_text='“Comprador”')
    assert perg.count() == 1, pg.locator('.bocaPapel').all_inner_texts()
    assert opcao_escolhida(perg) == 'quem compra', opcao_escolhida(perg)
    # sem sugestão: o cérebro não sabe o que é Turno nem Equipe -> a pergunta abre em "escolha…"
    p = tmp_path / 'planilha.csv'
    p.write_text('\n'.join(['Código;Data;Turno;Equipe;Valor'] +
                           ['T%03d;%02d/10/2026;Turno %d;Equipe %d;%d,00' % (i, 1 + i % 28, i % 3, i % 4, 100 + i) for i in range(40)]),
                 encoding='utf-8')
    carregar(pg, str(p))
    abrir_painel(pg)
    pergs = pg.locator('.pergPapel').filter(has_text='é quem, onde ou o quê?')
    assert pergs.count() >= 1, pg.locator('.bocaPapel').all_inner_texts()
    for i in range(pergs.count()):
        q = pergs.nth(i)
        esc = opcao_escolhida(q)
        assert re.match(r'^escolha', esc, re.I), (q.locator('p').first.inner_text(), esc)
    # escolher de verdade continua possível: as opções de papel seguem na lista
    ops = pergs.first.get_by_role('combobox').evaluate('s => [...s.options].map(o => o.text)')
    assert any(o.startswith('quem vende') for o in ops) and 'nenhum destes' in ops, ops
    assert pg.erros == [], pg.erros


def test_F143b_pedidos_nenhuma_pergunta_vem_com_quem_vende(pg, tmp_path):
    config(pg)
    carregar(pg, str(csv_pedidos(tmp_path)))
    abrir_painel(pg)
    pergs = pg.locator('.pergPapel')
    for i in range(pergs.count()):
        q = pergs.nth(i)
        if 'é quem, onde ou o quê?' in q.inner_text():
            assert re.match(r'^escolha', opcao_escolhida(q), re.I), (q.locator('p').first.inner_text(), opcao_escolhida(q))
        assert not opcao_escolhida(q).startswith('quem vende'), (q.locator('p').first.inner_text(), opcao_escolhida(q))


# ---------------- (c) acima de 48 h em dias; abaixo, em horas ----------------
def test_F143c_acima_de_48h_em_dias_abaixo_em_horas_no_painel_e_no_relatorio(pg, tmp_path):
    config(pg)
    # guarda: abaixo de 48 h continua em horas (mediana 30 h, maior 40 h)
    curtas = (20, 30, 40)
    assert mediana_h(curtas) == 30
    carregar(pg, str(csv_pedidos(tmp_path, nome='pedidos_rapidos.csv', horas=curtas)))
    abrir_painel(pg)
    painel = pg.locator('#blocos').inner_text()
    assert 'Mediana: 30 h 00 min' in painel and 'Maior: 40 h 00 min' in painel, re.findall(r'(?:Mediana|Maior): [^\n·]+', painel)
    texto = gerar(pg).inner_text()
    assert '30 h 00 min' in texto, re.findall(r'.{50}\d+ h \d\d min.{10}', texto)[:3]
    # acima de 48 h: em dias (317 h = 13 dias e 5 h -> "13 dias"), no painel e no relatório
    longas = (300, 317, 340)
    assert mediana_h(longas) == 317 and 13 < 317 / 24 < 13.5
    carregar(pg, str(csv_pedidos(tmp_path, horas=longas)))
    abrir_painel(pg)
    painel = pg.locator('#blocos').inner_text()
    assert 'Mediana: 13 dias' in painel, re.findall(r'Mediana: [^\n·]+', painel)
    assert horas_altas(painel) == [], horas_altas(painel)[:6]
    texto = gerar(pg).inner_text()
    assert re.search(r'\b13 dias\b', texto), re.findall(r'.{50}\d+ h \d\d min.{10}', texto)[:3]
    assert horas_altas(texto) == [], horas_altas(texto)[:6]
    assert pg.erros == [], pg.erros


# ---------------- (d) Cancelado fora do destaque "Maior soma" (⚖️ no POP) ----------------
@pytest.mark.parametrize('cancel', ['Cancelado', 'Cancelada'])
def test_F143d_maior_soma_e_maior_parte_nao_caem_em_cancelado(pg, tmp_path, cancel):
    ls = linhas(cancel=cancel)
    soma, cont = collections.defaultdict(float), collections.Counter()
    for r in ls:
        soma[r['Situação']] += float(r['Valor'].replace(',', '.'))
        cont[r['Situação']] += 1
    # sem a regra, o destaque cairia em Cancelado (é o de maior soma e o mais frequente)
    assert max(soma, key=soma.get) == cancel and cont.most_common(1)[0][0] == cancel
    outras = {k: v for k, v in soma.items() if k != cancel}
    top_soma = max(outras, key=outras.get)
    top_cont = max((k for k in cont if k != cancel), key=lambda k: cont[k])
    assert top_soma == top_cont == 'Entregue'
    config(pg)
    enviar(pg, str(csv_pedidos(tmp_path, cancel=cancel)))
    mapear_se_preciso(pg)
    pg.wait_for_timeout(300)
    itens = dict(pg.evaluate("() => [...document.querySelectorAll('#acompLista li')].map(li => [li.querySelector('.acNome').textContent, li.querySelector('.acEx').textContent])"))
    pg.locator('#acompCancela').click()
    vs, ps = itens.get('Valor por Situação'), itens.get('% por Situação')
    assert vs and ps, itens
    assert vs.startswith('Maior soma: ' + top_soma + ' ('), vs
    assert cancel not in vs, vs
    assert ps.startswith(top_cont + ':'), ps
    # no painel, a frase de destaque do cartão "Valor por Situação" (se o cartão estiver lá) também não aponta o cancelado
    abrir_painel(pg)
    for t in pg.evaluate("""() => [...document.querySelectorAll('#blocos .card')].filter(c => { const h = c.querySelector('h3');
        return h && /^(Valor por Situação|% por Situação)$/.test(h.textContent.trim()); }).map(c => c.innerText.split('\\n').slice(0, 3).join(' '))"""):
        assert not re.search(r': ' + cancel + r' \(', t), t
