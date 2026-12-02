"""F-128 / V2.19 E19a: canceladas fora das somas e médias (H-07) e jeito de somar de cada número (CA-414, CA-415).
Oráculo: soma das linhas não canceladas de tests/dados/vendas.csv, calculada aqui, sem olhar o código do app."""
import csv, os, re
from test_f104 import node

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV = os.path.join(os.environ.get('RAIOX_DADOS') or os.path.join(RAIZ, 'tests', 'dados'), 'vendas.csv')  # F-127


def vendas():
    with open(CSV, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f, delimiter=';'))


def num(x):
    return float(x.replace('.', '').replace(',', '.'))


def test_oraculo_vendas_tem_cancelados():
    L = vendas()
    can = [r for r in L if r['Situação'] == 'Cancelado']
    assert len(can) == 142 and sum(num(r['Valor']) for r in L) > sum(num(r['Valor']) for r in L if r['Situação'] != 'Cancelado')


def test_cancelado_pelo_vocabulario_D214():
    js = ("saida(['Cancelado','CANCELADA','Desfeito','estornado','Anulada','Devolvido','Entregue','Pendente','',null].map(v => Core.cancelado(v))"
          ".concat([Core.cancelado('Perdido', ['perdido']), Core.cancelado('Perdido')]));")
    assert node(js) == [True] * 6 + [False] * 4 + [True, False]


def test_jeito_de_somar_D215():
    js = ("saida([['Preço unitário',['10,5','20']],['% desconto',['5','10','15']],['Taxa',['1']],['Nota',['9']],['Saldo',['1']],['Estoque',['3']],"
          "['Valor',['10','20','30']],['Quantidade',['1','2','3']],['Desconto',['5','10','15']],['Margem',['10','20','30','40']]]"
          ".map(([r, v]) => Core.jeitoSomar(r, v)));")
    assert node(js) == ['nunca', 'nunca', 'nunca', 'nunca', 'media', 'media', 'soma', 'soma', 'nunca', 'soma']


# ---------------- no navegador ----------------
from test_etapa1 import carregar, abrir_painel  # noqa: F401
from test_etapa2 import abrir_janela_r51, marcar, confirmar, exemplo, linha  # noqa: F401
from test_v2_e2 import pg  # noqa: F401


def br(x):
    return f"{x:,.2f}".replace(',', 'X').replace('.', ',').replace('X', '.')


def painel_texto(pg):
    return re.sub(r'\s+', ' ', pg.inner_text('body'))


def test_CA414_soma_de_valor_sem_cancelados_e_cancelados_a_parte(pg):
    L = vendas()
    ok = sum(num(r['Valor']) for r in L if r['Situação'] != 'Cancelado')
    can = [r for r in L if r['Situação'] == 'Cancelado']
    abrir_janela_r51(pg, 'vendas.csv')
    t = exemplo(pg, 'Valor (soma, média e mediana)')
    assert f"Soma: {br(ok)}" in t, (t, br(ok))
    marcar(pg, ['Valor (soma, média e mediana)'])
    confirmar(pg)
    pg.wait_for_timeout(300)
    t = painel_texto(pg)
    assert f"Soma: {br(ok)}" in t
    assert f"Cancelados: {len(can)}, R$ {br(sum(num(r['Valor']) for r in can))}" in t


def test_CA414_marcar_outro_valor_como_cancelado_muda_as_contas(pg):
    L = vendas()
    ok = sum(num(r['Valor']) for r in L if r['Situação'] not in ('Cancelado', 'Pendente'))
    abrir_janela_r51(pg, 'vendas.csv')
    marcar(pg, ['Valor (soma, média e mediana)'])
    confirmar(pg)
    if pg.locator('#dlgPainel[open]').count():
        pg.locator('#painelFechar').click()
    pg.get_by_text('Config', exact=True).first.click()
    pg.locator('#cfgCanc').fill('Pendente')
    pg.get_by_text('Painel', exact=True).first.click()
    pg.wait_for_timeout(300)
    assert f"Soma: {br(ok)}" in painel_texto(pg)


def test_CA415_preco_unitario_e_percentual_nao_somam(pg, tmp_path):
    p = tmp_path / 'itens.csv'
    linhas = ['Código;Produto;Preço unitário;% desconto;Qtde']
    for i in range(40):
        linhas.append(f"I{i:04d};Item {i % 5};{10 + i},50;{i % 20};{1 + i % 4}")
    p.write_text('\n'.join(linhas), encoding='utf-8')
    abrir_janela_r51(pg, str(p))
    for nome in ('Preço unitário', '% desconto'):
        assert linha(pg, f'{nome} (média, mínimo e máximo)').count() > 0
        assert linha(pg, f'{nome} (soma, média e mediana)').count() == 0
        t = exemplo(pg, f'{nome} (média, mínimo e máximo)')
        assert 'Média:' in t and 'Mínimo:' in t and 'Máximo:' in t and 'Soma' not in t
    marcar(pg, ['Preço unitário (média, mínimo e máximo)', '% desconto (média, mínimo e máximo)'])
    confirmar(pg)
    pg.wait_for_timeout(300)
    t = painel_texto(pg)
    assert 'Soma de Preço unitário' not in t and 'Soma de % desconto' not in t
    assert 'Mínimo:' in t
