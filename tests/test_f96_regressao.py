"""F-96: regressão do B-6 da revisão da F-106 (docs/04_seguranca/revisao-f106.md).
B-6: memória do uso que já existia (gravada antes da regra, importada ou editada à mão) com pista de rótulo que fere a regra
não pode pesar em `pensar` nem ser salva de novo por `guardar`.
  - Regra do USO (D-112, só no aparelho): palavra que aparece em célula do arquivo do momento nunca pesa.
  - Regra da CARGA/lista (guardar sem proprios): rot:/viz: fora da lista permitida é descartada do uso recebido.
Roda só em Node (sem navegador)."""
import json
from test_f104 import node


def linhas_com_nome_na_celula():
    L = [['Pedido', 'Fulano', 'Valor']]
    for i in range(12):
        L.append([str(1000 + i), ['Fulano Souza', 'Cicrana Lima'][i % 2], 'R$ %d,50' % (50 + i)])
    return L


def linhas_so_rotulo_proprio():
    L = [['Pedido', 'Zorgado', 'Valor']]
    for i in range(12):
        L.append([str(1000 + i), ['Norte', 'Sul'][i % 2], 'R$ %d,50' % (50 + i)])
    return L


USO_FORTE = {'tipo': {'rot:fulano': {'Número': [20, True]}, 'rot:zorgado': {'Número': [20, True]}}, 'data': {}}


def pensar_js(linhas, uso):
    return ("const m = Core.formula(%s, 'a.csv'); saida(Core.cerebro.pensar(m, { uso: %s, hoje: 2026 })"
            ".map(c => [c.grupo, c.conceito, c.certeza, c.prova]));") % (json.dumps(linhas), json.dumps(uso))


def test_B6_pista_com_palavra_que_aparece_em_celula_nao_pesa_em_pensar():
    com = node(pensar_js(linhas_com_nome_na_celula(), USO_FORTE))
    sem = node(pensar_js(linhas_com_nome_na_celula(), None))
    assert com == sem, "rot:fulano pesou, mas 'Fulano' aparece em célula deste arquivo"


def test_B6_rotulo_proprio_sem_valor_na_celula_continua_pesando_no_uso_D112():
    com = node(pensar_js(linhas_so_rotulo_proprio(), USO_FORTE))
    sem = node(pensar_js(linhas_so_rotulo_proprio(), None))
    assert com != sem, "o uso (só no aparelho) pode aprender rótulo próprio do cliente (D-112)"


def test_B6_guardar_descarta_pista_de_rotulo_fora_da_lista_do_uso_recebido():
    js = ("const m = Core.formula(%s, 'g.csv');"
          "const c = Core.cerebro.pensar(m, { carga: null, uso: null, hoje: 2026 }).find(x => x.parte === 'tipo');"
          "const u = Core.cerebro.guardar({ tipo: { 'rot:fulano': { 'Texto': [1, true] }, 'viz:souza': { 'Texto': [1, true] } }, data: {} },"
          " c, c.conceito, true, m);"
          "saida(JSON.stringify(u).toLowerCase());") % json.dumps([['Mês', 'Vendas', 'Total']] + [['%02d/2026' % (i % 9 + 1), 'R$ %d,50' % (100 + i), 'R$ %d,50' % (200 + i)] for i in range(10)])
    u = node(js)
    assert 'fulano' not in u and 'souza' not in u, u
    assert 'rot:mes' in u, u           # o que está na lista continua sendo guardado


def test_B6_prototipo_python_ignora_pista_de_palavra_que_e_celula_e_guardar_limpa_fora_da_lista():
    import os, sys
    proto = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs', 'pesquisa', 'descoberta-de-padroes', 'prototipo')
    sys.path.insert(0, proto)
    import formula as F, cerebro as C
    mapa = F.montar(F.preparar(linhas_com_nome_na_celula()), 'a.csv')
    m0, m1 = C.Memoria(), C.Memoria()
    m1.uso['tipo']['rot:fulano']['Número'] = [20, True]
    _, a = C.pensar(None, m0, mapa)
    _, b = C.pensar(None, m1, mapa)
    assert [(c['grupo'], c['conceito'], c['certeza']) for c in a] == [(c['grupo'], c['conceito'], c['certeza']) for c in b]
    m1.guardar('tipo', {'rot:pedido': 1.0}, 'Texto', 'Texto', True, vocab={'pedido'})
    assert 'rot:fulano' not in m1.uso['tipo']
