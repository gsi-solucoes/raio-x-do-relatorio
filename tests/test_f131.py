"""F-131 / V2.19 E19d: neurônio de tema (tabela inteira), neurônio de hierarquia (A dentro de B, com o achado das linhas que
fogem; base TANE) e família de palavras (recorte do OpenWordNet-PT, lembrança provisória). CA-421, CA-422; ⚖️ D-216, D-217.
Oráculo: as contas feitas aqui sobre dados fictícios gerados no próprio teste, sem olhar o código do app."""
import collections, json, os, re
from test_f104 import node

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FAMILIAS = os.path.join(RAIZ, 'src', 'familias_de_palavras.json')

CIDADES = ['Cidade %02d' % i for i in range(10)]
REGIAO_DA = {c: 'Região ' + 'ABCD'[i % 4] for i, c in enumerate(CIDADES)}
FOGEM = {17, 58, 101, 160}          # 4 de 200 linhas (2%): Cidade na Região de outra cidade -> 98% fiel


def linhas_hier(n=200):
    out = []
    for i in range(n):
        cid = CIDADES[i % 10]
        reg = REGIAO_DA[cid]
        if i in FOGEM:
            reg = 'Região ' + 'ABCD'[('ABCD'.index(reg[-1]) + 1) % 4]
        out.append({'Código': 'H%04d' % i, 'Cidade': cid, 'Região': reg, 'Vendedor': 'Pessoa %d' % (i % 3),
                    'Valor': '%d,00' % (100 + i % 37)})
    return out


def oraculo_hier(ls, a, b):
    """Conta TANE à mão: por valor de A, a maioria de B; foge quem não está na maioria."""
    por = collections.defaultdict(collections.Counter)
    for r in ls:
        if r[a] and r[b]:
            por[r[a]][r[b]] += 1
    fiel = sum(c.most_common(1)[0][1] for c in por.values())
    n = sum(sum(c.values()) for c in por.values())
    return fiel / n, n - fiel


def hier(ls, cols, extra=''):
    return node(f"saida(Core.cerebro.hierarquia({json.dumps(ls, ensure_ascii=False)}, {json.dumps(cols, ensure_ascii=False)} {extra}));")


# ---------------- CA-421 (núcleo): hierarquia, D-216 ----------------
def test_CA421_cidade_dentro_de_regiao_com_as_linhas_que_fogem():
    ls = linhas_hier()
    fiel, fogem = oraculo_hier(ls, 'Cidade', 'Região')
    assert round(fiel, 2) == 0.98 and fogem == 4
    h = hier(ls, ['Cidade', 'Região', 'Vendedor'])
    assert [(x['a'], x['b']) for x in h] == [('Cidade', 'Região')], h
    x = h[0]
    assert abs(x['fiel'] - fiel) < 1e-9 and x['fogem'] == 4 and x['achado'] is True
    assert sorted(x['linhas']) == sorted(FOGEM)
    assert x['abrir'] == 'Abrir Região por Cidade'
    assert x['frase'] == '4 registros com Cidade na Região diferente da maioria'


def test_D216_abaixo_de_95_nao_e_hierarquia():
    ls = linhas_hier()
    for i in range(0, 200, 15):       # mais 14 linhas fora: 18 de 200 = 91% fiel
        ls[i]['Região'] = 'Região ' + 'ABCD'[('ABCD'.index(REGIAO_DA[ls[i]['Cidade']][-1]) + 2) % 4]
    fiel, _ = oraculo_hier(ls, 'Cidade', 'Região')
    assert fiel < 0.95
    assert hier(ls, ['Cidade', 'Região']) == []


def test_D216_achado_so_ate_5_por_cento_do_total():
    # 100 linhas, Cidade->Região 96% fiel: 4 linhas fogem = 4% do total (até 5%) -> achado
    ls = linhas_hier(100)
    for r in ls:
        r['Região'] = REGIAO_DA[r['Cidade']]
    for i in (3, 27, 51, 77):
        ls[i]['Região'] = 'Região ' + 'ABCD'[('ABCD'.index(ls[i]['Região'][-1]) + 1) % 4]
    h = hier(ls, ['Cidade', 'Região'])
    assert h and h[0]['fogem'] == 4 and h[0]['achado'] is True
    # sem nenhuma linha que foge: hierarquia sim, achado não
    for r in ls:
        r['Região'] = REGIAO_DA[r['Cidade']]
    h = hier(ls, ['Cidade', 'Região'])
    assert h and h[0]['fogem'] == 0 and h[0]['achado'] is False and h[0]['linhas'] == []


def test_hierarquia_precisa_de_A_com_mais_valores_e_que_se_repetem():
    ls = linhas_hier()
    # B com um valor só não é hierarquia; A que nunca se repete (um valor por linha) não é hierarquia (seria sempre 100%)
    for r in ls:
        r['Pais'] = 'Brasil'
    assert all(x['b'] != 'Pais' for x in hier(ls, ['Cidade', 'Pais']))
    assert hier(ls, ['Código', 'Região']) == []
    # A e B com o mesmo número de valores (um para um): nenhum dentro do outro
    for r in ls:
        r['Sigla'] = 'S-' + r['Cidade'][-2:]
    assert hier(ls, ['Cidade', 'Sigla']) == []


def test_hierarquia_aceita_vazios_e_limita_o_trabalho():
    ls = linhas_hier()
    for i in range(0, 200, 9):
        ls[i]['Região'] = ''
    h = hier(ls, ['Cidade', 'Região'])
    fiel, fogem = oraculo_hier(ls, 'Cidade', 'Região')
    assert h and abs(h[0]['fiel'] - fiel) < 1e-9 and h[0]['fogem'] == fogem
    assert node("saida(Core.cerebro.hierarquia(null, null).length + Core.cerebro.hierarquia([], ['A']).length);") == 0


# ---------------- tema (tabela inteira) ----------------
def cena_e_papeis(cs, nome):
    js = (f"const cv = {json.dumps([{'n': n, 't': t} for n, t in cs], ensure_ascii=False)}, op = {{ nome: {json.dumps(nome)} }},"
          " r = Core.cerebro.cena(cv, op), ps = Core.cerebro.papeis(cv, r, op);"
          "saida({ cena: r.cena, certeza: r.certeza, firme: r.firme, tema: r.tema, pistas: r.pistas,"
          " papeis: Object.fromEntries(ps.map(p => [p.n, { papel: p.papel, certeza: p.certeza, pergunta: p.pergunta || null,"
          " opcoes: (p.opcoes || []).map(o => o.p), pistas: p.pistas, dic: !!p.dicionario }])) });")
    return node(js)


VENDA_COMPRADOR = [['Código', 'codigo'], ['Data', 'data'], ['Vendedor', 'categoria'], ['Comprador', 'categoria'],
                   ['Região', 'categoria'], ['Valor', 'numero']]


def test_tema_decide_a_coluna_duvidosa():
    # "Comprador" sozinho puxa para a cena de compra; o resto da tabela (nome, Vendedor, Região, Valor) diz venda (Sato)
    r = cena_e_papeis(VENDA_COMPRADOR, 'vendas')
    assert r['tema'] == 'venda' and r['cena'] == 'venda' and r['firme'], r
    assert any('tema' in p and 'Comprador' in p for p in r['pistas']), r['pistas']
    # numa tabela de compras, "Vendedor" é que é a duvidosa e fica na compra
    c = cena_e_papeis([['Código', 'codigo'], ['Comprador', 'categoria'], ['Vendedor', 'categoria'], ['Fornecedor', 'categoria'],
                       ['Valor', 'numero']], 'compras')
    assert c['cena'] == 'compra' and c['tema'] == 'compra' and c['firme'], c


# ---------------- CA-422 (família de palavras), D-217 ----------------
def test_CA422_comprador_e_quem_recebe_pela_familia_com_60_e_pergunta():
    r = cena_e_papeis(VENDA_COMPRADOR, 'vendas')
    p = r['papeis']['Comprador']
    assert p['papel'] == 'quem_recebe' and p['certeza'] == 0.6 and p['dic'], p
    assert p['pergunta'] and 'Comprador' in p['pergunta'] and '60%' in p['pergunta'], p
    assert p['opcoes'][0] == 'quem_recebe' and 'nenhum' in p['opcoes']
    assert any('OpenWordNet-PT' in x and 'Cliente' in x for x in p['pistas']), p['pistas']
    # lembrança provisória: com 60% o título fica neutro (sem verbo) até a pessoa confirmar
    js = ("saida([Core.cerebro.frase({ n: 'Comprador', cena: 'venda', papel: 'quem_recebe', certeza: 0.6 }, { tipo: 'dinheiro', nome: 'Valor' }),"
          " Core.cerebro.frase({ n: 'Comprador', cena: 'venda', papel: 'quem_recebe', certeza: 1, confirmado: true }, { tipo: 'dinheiro', nome: 'Valor' })]);")
    assert node(js) == ['Total de Valor por Comprador', 'Comprador que mais comprou']


def test_CA422_confirmar_vale_para_outro_relatorio_do_cliente():
    js = ("let u = Core.cerebro.usoVazio(); u = Core.cerebro.aprendePapel(u, 'Comprador', 'venda', 'quem_recebe'); u = Core.cerebro.usoLimpo(JSON.parse(JSON.stringify(u)));"
          "const cv = [{ n: 'Pedido', t: 'codigo' }, { n: 'Vendedor', t: 'categoria' }, { n: 'Comprador', t: 'categoria' }, { n: 'Total', t: 'numero' }],"
          " r = Core.cerebro.cena(cv, { nome: 'maio', uso: u }), ps = Core.cerebro.papeis(cv, r, { uso: u }), p = ps.find(x => x.n === 'Comprador');"
          "saida([r.cena, p.papel, p.certeza, p.confirmado, !!p.pergunta]);")
    assert node(js) == ['venda', 'quem_recebe', 1, True, False]


def test_familia_sem_parente_conhecido_nao_inventa():
    r = cena_e_papeis(VENDA_COMPRADOR + [['Turno', 'categoria']], 'vendas')
    assert r['papeis']['Turno']['papel'] is None and r['papeis']['Turno']['certeza'] == 0
    js = "saida([Core.cerebro.familia('Comprador'), Core.cerebro.familia('Turno'), Core.cerebro.familia(null)]);"
    fc, ft, fn = node(js)
    assert 'cliente' in fc and 'comprador' not in fc and ft == [] and fn == []


def test_D217_recorte_tem_no_maximo_300_palavras_e_a_licenca():
    d = json.load(open(FAMILIAS, encoding='utf-8'))
    assert 'OpenWordNet-PT' in d['fonte'] and d['licenca'] == 'CC BY-SA 3.0' and d['url'].startswith('https://')
    fams = d['familias']
    palavras = [w for f in fams for w in f]
    assert 0 < len(set(palavras)) <= 300
    assert all(isinstance(f, list) and len(f) >= 2 and all(isinstance(w, str) and w == w.lower() and ' ' not in w for w in f) for f in fams)
    proibidos = [x.strip().lower() for x in open(os.path.join(RAIZ, 'tests', 'termos_proibidos.txt'), encoding='utf-8') if x.strip() and not x.startswith('#')]
    assert not [p for p in proibidos if p in palavras]
    # a lembrança "Comprador ≈ Cliente" vem do dicionário (não do rótulo fixo da cena venda)
    livro = json.load(open(os.path.join(RAIZ, 'src', 'livro_de_conceitos.json'), encoding='utf-8'))
    assert not any('comprador'.startswith(r) for r in livro['cenas']['venda']['papeis']['quem_recebe']['rotulos'])
    assert any('comprador' in f and 'cliente' in f for f in fams)


def test_build_embute_o_recorte_no_index():
    html = open(os.path.join(RAIZ, 'index.html'), encoding='utf-8').read()
    assert '/*FAMILIAS*/' not in html and '"familias":[[' in html
    assert 'CC BY-SA 3.0' in html and 'OpenWordNet-PT' in html


# ---------------- na tela ----------------
from test_relatorio_e1 import pg, config, gerar, rel  # noqa: F401,E402
from test_etapa1 import carregar, abrir_painel  # noqa: E402


def csv_hier(tmp_path):
    p = tmp_path / 'vendas_por_cidade.csv'
    cab = ['Código', 'Cidade', 'Região', 'Vendedor', 'Valor']
    p.write_text('\n'.join([';'.join(cab)] + [';'.join(r[k] for k in cab) for r in linhas_hier()]), encoding='utf-8')
    return p


def test_CA421_painel_oferece_abrir_e_o_achado(pg, tmp_path):
    config(pg)
    carregar(pg, str(csv_hier(tmp_path)))
    abrir_painel(pg)
    card = pg.locator('.hierarquia')
    assert card.count() == 1, pg.locator('#blocos').inner_text()
    txt = card.inner_text()
    assert 'Cidade' in txt and 'Região' in txt and '98' in txt, txt
    assert '4 registros com Cidade na Região diferente da maioria' in txt, txt
    card.get_by_role('button', name='Abrir Região por Cidade', exact=True).click()
    pg.wait_for_timeout(300)
    tab = card.locator('table.abrirHier')
    assert tab.count() == 1
    linhas = [[c.strip() for c in l] for l in tab.evaluate("t => [...t.rows].slice(1).map(r => [...r.cells].map(c => c.textContent))")]
    ora = collections.Counter((r['Região'], r['Cidade']) for r in linhas_hier())
    assert {(l[0], l[1]): int(l[2]) for l in linhas} == dict(ora)
    # "Ver" abre a janela com as 4 linhas que fogem
    card.get_by_role('button', name=re.compile('^Ver os 4 registros')).click()
    pg.wait_for_timeout(400)
    cods = pg.evaluate("() => [...document.querySelectorAll('.jan td')].map(t => t.textContent.trim()).filter(x => /^H\\d{4}$/.test(x))")
    assert sorted(set(cods)) == sorted('H%04d' % i for i in FOGEM), cods
    assert not pg.erros, pg.erros


def test_CA421_achado_no_relatorio(pg, tmp_path):
    config(pg)
    carregar(pg, str(csv_hier(tmp_path)))
    gerar(pg)
    ach = pg.evaluate("() => window.__achados('vendas_por_cidade')")
    h = [a for a in ach if a['frase'].startswith('4 registros com Cidade na Região')]
    assert len(h) == 1 and sorted(h[0]['codigos']) == sorted('H%04d' % i for i in FOGEM), ach


def csv_comprador(tmp_path, nome, extra=False):
    p = tmp_path / nome
    cab = ['Código', 'Data', 'Vendedor', 'Comprador', 'Valor'] + (['Loja'] if extra else [])
    ls = [';'.join(cab)]
    for i in range(60):
        r = ['P%04d' % i, '%02d/0%d/2026' % (1 + i % 28, 1 + i % 6), 'Pessoa %d' % (i % 3), 'Freguês %d' % (i % 5), '%d,00' % (50 + i)]
        if extra:
            r.append('Loja %d' % (i % 2))
        ls.append(';'.join(r))
    p.write_text('\n'.join(ls), encoding='utf-8')
    return p


def test_CA422_pergunta_com_60_e_lembra_em_outro_relatorio(pg, tmp_path):
    config(pg)
    carregar(pg, str(csv_comprador(tmp_path, 'vendas_abril.csv')))
    abrir_painel(pg)
    perg = pg.locator('.pergPapel').filter(has_text='“Comprador”')
    assert perg.count() == 1, pg.locator('.bocaPapel').all_inner_texts()
    assert '60%' in perg.inner_text() and 'Cliente' in perg.inner_text(), perg.inner_text()
    assert perg.get_by_role('combobox').evaluate('s => s.options[s.selectedIndex].text') == 'quem compra'
    perg.get_by_role('button', name='Responder', exact=True).click()
    pg.wait_for_timeout(400)
    assert pg.locator('.pergPapel').filter(has_text='“Comprador”').count() == 0
    # outro relatório do mesmo cliente (outras colunas): já vem confirmado, sem pergunta
    carregar(pg, str(csv_comprador(tmp_path, 'vendas_maio.csv', extra=True)))
    abrir_painel(pg)
    sel = pg.locator('#fConj')
    if sel.count() and sel.is_visible():
        sel.select_option(label=[o for o in sel.evaluate("s => [...s.options].map(o => o.text)") if 'maio' in o][0])
        pg.wait_for_timeout(400)
    assert pg.locator('.pergPapel').filter(has_text='“Comprador”').count() == 0
    r = gerar(pg)
    assert 'Comprador que mais comprou' in r.inner_text(), r.inner_text()[:1500]


def test_sobre_tem_a_atribuicao(pg):
    s = pg.locator('#sobre')
    s.locator('summary').click()
    t = s.inner_text()
    assert 'OpenWordNet-PT' in t and 'CC BY-SA 3.0' in t and re.search(r'\d+ palavras', t), t
    assert s.locator('a[href^="https://creativecommons.org/licenses/by/4.0"]').count() == 1
