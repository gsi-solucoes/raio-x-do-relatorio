"""F-129 / V2.19 E19b: livro de cenas e papéis, neurônio de papel das categorias (pergunta única e memória) e a boca do painel
falando pelo cérebro (frases-modelo; todo número diz unidade, sobre o quê e a conta). CA-411, CA-412, CA-413, CA-416, CA-423.
Oráculo: o gabarito da especificação (V2.19) e as contas feitas aqui sobre tests/dados, sem olhar o código do app."""
import csv, json, os, re
from test_f104 import node

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DADOS = os.environ.get('RAIOX_DADOS') or os.path.join(RAIZ, 'tests', 'dados')  # F-127

VENDAS_COLS = [['Código', 'codigo'], ['Data', 'data'], ['Cliente', 'categoria'], ['Região', 'categoria'], ['Vendedor', 'categoria'],
               ['Valor', 'numero'], ['Situação', 'situacao']]
CHAMADOS_COLS = [['Código', 'codigo'], ['Abertura', 'data'], ['Conclusão', 'data'], ['Categoria', 'categoria'],
                 ['Responsável', 'categoria'], ['Situação', 'situacao']]
NEUTRO_COLS = [['Código', 'codigo'], ['Categoria A', 'categoria'], ['Categoria B', 'categoria'], ['Número 1', 'numero']]


def cols(cs):
    return json.dumps([{'n': n, 't': t} for n, t in cs], ensure_ascii=False)


def cena_e_papeis(cs, nome, extra=''):
    js = (f"const cv = {cols(cs)}, op = {{ nome: {json.dumps(nome)} {extra} }}, r = Core.cerebro.cena(cv, op), ps = Core.cerebro.papeis(cv, r, op);"
          "saida({ cena: r.cena, certeza: r.certeza, firme: r.firme, papeis: Object.fromEntries(ps.map(p => [p.n, [p.papel, p.certeza, !!p.pergunta]])),"
          " din: ps.map(p => Core.cerebro.frase(p, { tipo: 'dinheiro', nome: 'Valor' })), cont: ps.map(p => Core.cerebro.frase(p, { tipo: 'contagem' })) });")
    return node(js)


# ---------------- CA-423 (núcleo): cena e papéis como no gabarito ----------------
def test_CA423_cena_e_papeis_de_vendas():
    r = cena_e_papeis(VENDAS_COLS, 'vendas')
    assert r['cena'] == 'venda' and r['certeza'] >= 0.75 and r['firme']
    assert {k: v[0] for k, v in r['papeis'].items()} == {'Cliente': 'quem_recebe', 'Região': 'onde', 'Vendedor': 'quem_faz'}
    assert not any(v[2] for v in r['papeis'].values())   # certeza alta: nenhuma pergunta
    assert r['din'] == ['Cliente que mais comprou', 'Região que mais vendeu', 'Vendedor que mais vendeu']


def test_CA423_cena_e_papeis_de_chamados_sem_palavra_de_venda():
    r = cena_e_papeis(CHAMADOS_COLS, 'chamados')
    assert r['cena'] == 'chamado' and r['certeza'] >= 0.75
    assert {k: v[0] for k, v in r['papeis'].items()} == {'Categoria': 'o_que', 'Responsável': 'quem_faz'}
    assert r['cont'] == ['Categoria com mais chamados', 'Responsável que mais atendeu chamados']
    assert not any(re.search(r'vend|compr', t, re.I) for t in r['cont'])


def test_CA423_jeito_de_somar_como_no_gabarito():
    js = "saida([['Preço unitário',['1','2']],['%',['5%','10%','20%']],['Saldo',['1']],['Valor',['10','20']]].map(([r, v]) => Core.jeitoSomar(r, v)));"
    assert node(js) == ['nunca', 'nunca', 'media', 'soma']


def test_CA423_sem_papel_nunca_usa_verbo_D213():
    r = cena_e_papeis(NEUTRO_COLS, 'neutro')
    assert r['cena'] == 'registro' and not r['firme']   # nenhuma cena passa de 50%
    assert all(v[0] is None and v[2] for v in r['papeis'].values())   # sem papel e com pergunta
    js = ("const f = [];"
          "f.push(Core.cerebro.frase({ n: 'Categoria A', cena: 'registro', papel: null, certeza: 0 }, { tipo: 'soma', nome: 'Número 1' }));"
          "f.push(Core.cerebro.frase({ n: 'Vendedor', cena: 'venda', papel: 'quem_faz', certeza: 0.5 }, { tipo: 'dinheiro', nome: 'Valor' }));"
          "f.push(Core.cerebro.frase({ n: 'Setor', cena: 'chamado', papel: null, certeza: 0 }, { tipo: 'contagem' }));"
          "saida(f);")
    f = node(js)
    assert f == ['Total de Número 1 por Categoria A', 'Total de Valor por Vendedor', 'Total de chamados por Setor']
    livro = json.load(open(os.path.join(RAIZ, 'src', 'livro_de_conceitos.json'), encoding='utf-8'))
    verbos = {v for c in livro['cenas'].values() for p in c['papeis'].values() for v in (p.get('verbo') or [])}
    assert not any(v in x.split() for x in f for v in verbos)


def test_D213_abaixo_de_75_titulo_neutro_e_pergunta():
    # "Canal" numa venda firme não tem papel conhecido no rótulo -> pergunta com os papéis da cena; título neutro
    cs = VENDAS_COLS + [['Turno', 'categoria']]
    r = cena_e_papeis(cs, 'vendas')
    assert r['papeis']['Turno'] == [None, 0, True]
    assert r['din'][-1] == 'Total de Valor por Turno'


def test_pergunta_do_papel_com_os_verbos_da_cena():
    js = (f"const cv = {cols(VENDAS_COLS + [['Consultor do cliente', 'categoria']])}, r = Core.cerebro.cena(cv, {{ nome: 'vendas' }}), ps = Core.cerebro.papeis(cv, r);"
          "saida(ps.filter(p => p.pergunta).map(p => [p.pergunta, p.opcoes.map(o => o.p)]));")
    assert node(js) == [['“Consultor do cliente” é quem vende ou quem compra?', ['quem_faz', 'quem_recebe', 'nenhum']]]


def test_titulos_por_mes_e_primeiros():
    js = (f"const v = Core.cerebro.cena({cols(VENDAS_COLS)}, {{ nome: 'vendas' }}), c = Core.cerebro.cena({cols(CHAMADOS_COLS)}, {{ nome: 'chamados' }}),"
          f" n = Core.cerebro.cena({cols(NEUTRO_COLS)}, {{ nome: 'neutro' }});"
          "saida([Core.cerebro.porMes(v, 'Data'), Core.cerebro.porMes(c, 'Abertura'), Core.cerebro.porMes(n, 'Data', 'registros'),"
          " Core.cerebro.fraseTop({ n: 'Cliente', cena: 'venda', papel: 'quem_recebe', certeza: 0.8 }, { tipo: 'dinheiro', nome: 'Valor' }, 3, '35,2%'),"
          " Core.cerebro.fraseTop({ n: 'Categoria', cena: 'chamado', papel: 'o_que', certeza: 0.8 }, { tipo: 'contagem' }, 3, '40,0%')]);")
    assert node(js) == ['Vendas por mês (pela data da venda)', 'Chamados por mês (pela data de abertura)', 'Registros por mês (pela coluna Data)',
                        'Os 3 que mais compraram (Cliente) fazem 35,2% da soma de Valor.', 'Os 3 primeiros de Categoria fazem 40,0% dos chamados.']


def test_resposta_muda_a_cena_e_o_titulo():
    r = cena_e_papeis(NEUTRO_COLS, 'neutro', ", respostas: { [Core.norm('Categoria A')]: { c: 'venda', p: 'quem_faz' } }")
    assert r['cena'] == 'venda' and r['papeis']['Categoria A'] == ['quem_faz', 1, False]


def test_memoria_do_papel_no_cerebro_do_cliente():
    js = ("let u = Core.cerebro.usoVazio(); u = Core.cerebro.aprendePapel(u, 'Categoria A', 'venda', 'quem_faz');"
          "u = Core.cerebro.aprendePapel(u, 'Categoria B', 'inventada', 'quem_faz'); u = Core.cerebro.aprendePapel(u, 'Categoria C', 'venda', 'nenhum');"
          "const limpo = Core.cerebro.usoLimpo(JSON.parse(JSON.stringify(u))), sujo = Core.cerebro.usoLimpo({ papeis: { 'x<y': { c: 'venda', p: 'quem_faz' }, 'OK': { c: 'venda', p: 'roubar' } } });"
          f"const cv = {cols(NEUTRO_COLS)}, r = Core.cerebro.cena(cv, {{ nome: 'n', uso: limpo }}), ps = Core.cerebro.papeis(cv, r, {{ uso: limpo }});"
          "saida([limpo.papeis, Core.cerebro.papelAprendido(limpo, 'categoria a'), sujo.papeis || null, r.cena, ps[0].daMemoria === true, ps[1].papel]);")
    pap, ap, sujo, cena, mem, b = node(js)
    assert pap == {'CATEGORIA A': {'c': 'venda', 'p': 'quem_faz'}, 'CATEGORIA C': {'c': 'venda', 'p': 'nenhum'}}
    assert ap == {'c': 'venda', 'p': 'quem_faz'} and sujo is None and cena == 'venda' and mem


def test_livro_tem_cenas_sem_dado_de_ramo_fixo():
    livro = json.load(open(os.path.join(RAIZ, 'src', 'livro_de_conceitos.json'), encoding='utf-8'))
    cs = livro['cenas']
    for k in ('venda', 'compra', 'chamado', 'ordem_de_servico', 'entrega', 'pagamento', 'estoque', 'registro'):
        assert k in cs and cs[k]['papeis'], k
    assert all('verbo' not in p for p in cs['registro']['papeis'].values())
    proibidos = [x.strip().lower() for x in open(os.path.join(RAIZ, 'tests', 'termos_proibidos.txt'), encoding='utf-8') if x.strip() and not x.startswith('#')]
    txt = json.dumps(cs, ensure_ascii=False).lower()
    assert not [p for p in proibidos if p in txt]


# ---------------- na tela ----------------
from test_relatorio_e1 import (pg, abrir_relatorio, secao, titulos, tabela, concentra, br, val, VENDAS_OK, CHAMADOS,  # noqa: F401
                               config, gerar, rel)
from test_etapa1 import carregar, abrir_painel


def plano_rel(pg):
    return re.sub(r'\s+', ' ', rel(pg).inner_text())


def test_CA411_titulos_de_venda(pg):
    abrir_relatorio(pg)
    ts = titulos(pg)
    for t in ('Vendedor que mais vendeu', 'Cliente que mais comprou', 'Região que mais vendeu', 'Vendas por mês (pela data da venda)'):
        assert t in ts, (t, ts)
    assert not any('quem concentra' in t or t.startswith('Entrou por mês') for t in ts), ts
    # dinheiro com R$ e contagem com a unidade
    s = secao(pg, 'Vendedor que mais vendeu')
    g = concentra(VENDAS_OK, 'Vendedor', 'Valor')
    linhas = tabela(s, cabecalho=['Vendedor', 'Soma de Valor', '% do total', '% acumulado'])[1:]
    assert linhas[0][0] == g[0][0] and linhas[0][1] == 'R$ ' + br(g[0][1]), (linhas[0], g[0])
    assert 'que mais venderam (Vendedor) fazem' in s['plano']
    p = plano_rel(pg)
    assert 'O relatório tem 500 vendas' in p
    m = secao(pg, 'Vendas por mês (pela data da venda)')
    assert tabela(m, cabecalho=['Mês', 'Vendas'])
    # painel: a frase-modelo com a unidade ("62 vendas")
    pg.get_by_role('button', name='Voltar ao painel', exact=True).click()
    pg.wait_for_timeout(300)
    fr = pg.locator('.bocaFrase').all_inner_texts()
    cli = {}
    for r in __import__('test_relatorio_e1').VENDAS:
        cli[r['Cliente']] = cli.get(r['Cliente'], 0) + 1
    top = sorted(cli.items(), key=lambda kv: (-kv[1], kv[0]))[0]
    assert f"Cliente com mais compras: {top[0]} ({top[1]} vendas)" in fr, fr


def test_CA412_chamados_com_o_verbo_do_atendimento(pg):
    abrir_relatorio(pg, arquivo='chamados.csv')
    ts = titulos(pg)
    assert 'Categoria com mais chamados' in ts and 'Responsável que mais atendeu chamados' in ts, ts
    assert any(t.startswith('Chamados por mês (entrada pela data de abertura') for t in ts), ts
    assert not any(re.search(r'vend|compr', t, re.I) for t in ts), ts
    s = secao(pg, 'Categoria com mais chamados')
    g = concentra(CHAMADOS, 'Categoria')
    assert tabela(s, cabecalho=['Categoria', 'Chamados', '% do total', '% acumulado'])[1][0] == g[0][0]
    assert 'dos chamados.' in s['plano']
    assert not re.search(r'\bvend|\bcompr', plano_rel(pg), re.I)


def neutro(tmp_path):
    p = tmp_path / 'neutro.csv'
    linhas = ['Código;Categoria A;Categoria B;Número 1']
    for i in range(60):
        linhas.append(f"N{i:04d};A{i % 4};B{i % 3};{10 + i % 7}")
    p.write_text('\n'.join(linhas), encoding='utf-8')
    return p


def test_CA413_nomes_neutros_pergunta_e_lembra(pg, tmp_path):
    config(pg)
    carregar(pg, str(neutro(tmp_path)))
    abrir_painel(pg)
    card = pg.locator('.bocaPapel')
    assert card.count() == 1 and 'Preciso da sua ajuda' in card.inner_text()
    assert 'Categoria A' in card.inner_text()
    r = gerar(pg)
    assert 'Total de Número 1 por Categoria A' in titulos(pg), titulos(pg)
    pg.get_by_role('button', name='Voltar ao painel', exact=True).click()
    pg.wait_for_timeout(300)
    perg = pg.locator('.pergPapel').filter(has_text='“Categoria A”')
    perg.get_by_role('combobox').select_option(label='quem vende (venda)')
    assert 'Categoria A que mais vendeu' in perg.inner_text()   # a conclusão pronta, antes de responder
    perg.get_by_role('button', name='Responder', exact=True).click()
    pg.wait_for_timeout(400)
    assert pg.locator('.pergPapel').filter(has_text='“Categoria A”').count() == 0   # pergunta uma vez
    gerar(pg)
    assert 'Categoria A que mais vendeu (soma de Número 1)' in titulos(pg), titulos(pg)
    pg.reload()
    pg.wait_for_timeout(1000)
    gerar(pg)
    assert 'Categoria A que mais vendeu (soma de Número 1)' in titulos(pg), titulos(pg)


def test_CA416_cada_numero_diz_de_onde_vem(pg):
    abrir_relatorio(pg)
    s = rel(pg).locator('section').filter(has=pg.get_by_role('heading', name='Números principais', exact=True)).first
    kp = s.locator('.kpi')
    assert kp.count() >= 5
    for i in range(kp.count()):
        d = kp.nth(i).locator('.deOnde')
        assert d.count() == 1, kp.nth(i).inner_text()
        t = d.inner_text()
        assert ' · sobre: ' in t and ' · conta: ' in t and 'todas as 500 vendas' in t, t
    assert 'R$ · sobre:' in s.inner_text() and 'conta: soma de Valor, sem os 142 cancelados' in s.inner_text()
    for tit in ('Vendedor que mais vendeu', 'Vendas por mês (pela data da venda)'):
        assert 'sobre: todas as 500 vendas' in secao(pg, tit)['plano'] and 'conta: ' in secao(pg, tit)['plano'], tit
    # com filtro de região ligado, a frase cita o filtro
    pg.get_by_role('button', name='Voltar ao painel', exact=True).click()
    pg.wait_for_timeout(300)
    pg.locator('#filtros summary').click()
    pg.locator('#fCat').select_option('Região')
    pg.wait_for_timeout(200)
    pg.locator('#fVal').select_option('Sul')
    pg.wait_for_timeout(300)
    gerar(pg)
    n = sum(1 for r in __import__('test_relatorio_e1').VENDAS if r['Região'] == 'Sul')
    t = rel(pg).locator('.deOnde').first.inner_text()
    assert f'as {n} vendas com o filtro: só região Sul' in t, t
