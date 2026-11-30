"""F-106: M-4 e B-5 da revisão da F-104 (docs/04_seguranca/revisao-f104.md).
M-4: em tabela cruzada (Mês; Fulano Beltrano; Cicrana Souza; Total) o nome de pessoa é rótulo de coluna e entrava na memória.
Agora só palavra de uma LISTA PERMITIDA (livro_de_conceitos.json, "rotulos_genericos") pode virar pista rot:/viz: na memória do
uso, na carga da sala de aula, na carga embutida (cargaValida) e no build. B-5: o vocabulário não fica mais em cache velho."""
import json, os, subprocess, sys
import pytest
from test_f104 import node, build_em_copia, GUARDAR_TUDO, PROTO, RAIZ

NOMES = ['fulano', 'beltrano', 'cicrana', 'souza']


def cruzada():
    L = [['Mês', 'Fulano Beltrano', 'Cicrana Souza', 'Total']]
    for i in range(10):
        a, b = 100 + i * 7, 80 + i * 3
        L.append(['%02d/2026' % (i % 9 + 1), 'R$ %d,50' % a, 'R$ %d,00' % b, 'R$ %d,50' % (a + b)])
    return L


def genericos():
    L = [['Mês', 'Vendas', 'Total']]
    for i in range(10):
        L.append(['%02d/2026' % (i % 9 + 1), 'R$ %d,50' % (100 + i), 'R$ %d,50' % (200 + i)])
    return L


def test_M4_tabela_cruzada_com_nome_de_pessoa_no_rotulo_nao_guarda_nenhum_nome():
    r = node(GUARDAR_TUDO + "saida(guardaTudo(%s, true));" % json.dumps(cruzada()))
    assert any('Fulano' in n for n in r['nomes']), r            # a fórmula continua igual: o nome é o rótulo da coluna
    uso = r['uso'].lower()
    assert not any(n in uso for n in NOMES), r['uso']
    v = node("saida(Core.cerebro.vocabulario(Core.formula(%s, 'c.csv')));" % json.dumps(cruzada()))
    assert not any(n in v for n in NOMES) and 'total' in v, v


def test_M4_rotulo_generico_de_negocio_continua_guardado():
    r = node(GUARDAR_TUDO + "saida(guardaTudo(%s, true));" % json.dumps(genericos()))
    uso = json.loads(r['uso'])
    assert 'rot:total' in uso['tipo'] and 'rot:mes' in uso['tipo'], r['uso']
    v = node("saida(Core.cerebro.vocabulario(Core.formula(%s, 'g.csv')));" % json.dumps(genericos()))
    assert {'vendas', 'total', 'mes'} <= set(v), v


def test_M4_prototipo_python_vocabulario_e_aprender_so_com_a_lista():
    prog = r"""
import sys, json
sys.path.insert(0, %r)
import formula as F, cerebro as C
saida = {}
for nome, L in (('cruzada', json.loads(%r)), ('genericos', json.loads(%r))):
    mapa = F.montar(F.preparar(L), nome + '.csv')
    vocab = C.vocabulario_guardavel(mapa)
    mem = C.Memoria(); _, cs = C.pensar(None, mem, mapa)
    for c in cs:
        outro = next(x for x in (C.TIPOS if c['parte'] == 'tipo' else C.PAPEIS) if x != c['conceito'])
        mem.guardar(c['parte'], c['sinais'], outro, c['conceito'], True, vocab=vocab)
        mem.aprender(c['parte'], c['sinais'], outro, c['conceito'], c['certeza'], vocab=vocab)
    saida[nome] = [sorted(vocab), json.dumps(mem.uso, ensure_ascii=False).lower(), json.dumps(mem.para_json(), ensure_ascii=False).lower()]
# carga antiga com nome de pessoa: carregar descarta a pista fora da lista
m = C.Memoria({'versao': 1, 'aulas': 1, 'tipo': {'rot:fulano': {'Texto': 1.0}, 'viz:souza': {'Texto': 1.0}, 'rot:total': {'Texto': 1.0}}, 'data': {'rot:fulano': {'Outra': 1.0}}})
saida['carregada'] = json.dumps(m.para_json(), ensure_ascii=False)
print(json.dumps(saida))
""" % (PROTO, json.dumps(cruzada()), json.dumps(genericos()))
    p = subprocess.run([sys.executable, '-I', '-c', prog], capture_output=True, text=True, timeout=120)
    assert p.returncode == 0, p.stderr[-2000:]
    r = json.loads(p.stdout.strip().splitlines()[-1])
    for nome in ('cruzada', 'genericos'):
        for n in NOMES:
            assert n not in r[nome][0] and n not in r[nome][1] and n not in r[nome][2], (nome, n)
    assert {'vendas', 'total', 'mes'} <= set(r['genericos'][0]), r['genericos'][0]
    assert 'rot:total' in r['genericos'][2] or 'rot:total' in r['genericos'][1]
    assert 'fulano' not in r['carregada'] and 'souza' not in r['carregada'] and 'rot:total' in r['carregada'], r['carregada']


def test_M4_carga_valida_recusa_pista_rot_ou_viz_fora_da_lista():
    r = node(r"""
      const base = (t, d) => ({ versao: 1, aulas: 1, tipo: Object.assign({ 'regra:Texto': { 'Texto': 1 } }, t), data: Object.assign({ 'regra:Outra': { 'Outra': 1 } }, d) });
      saida({
        ok: Core.cerebro.cargaValida(base({ 'rot:total': { 'Texto': 1 }, 'viz:valor': { 'Texto': 1 }, 'raiz:abert': { 'Texto': 1 } }, {})),
        rotNome: Core.cerebro.cargaValida(base({ 'rot:fulano': { 'Texto': 1 } }, {})),
        vizNome: Core.cerebro.cargaValida(base({}, { 'viz:souza': { 'Outra': 1 } })),
        livre: Core.cerebro.cargaValida(base({ 'rot:zorgado': { 'Texto': 1 } }, {})) });""")
    assert r == {'ok': True, 'rotNome': False, 'vizNome': False, 'livre': False}, r


@pytest.mark.parametrize('pista', ['rot:fulano', 'viz:souza'])
def test_M4_build_recusa_carga_com_pista_fora_da_lista(tmp_path, pista):
    def mexer(txt):
        c = json.loads(txt); c['tipo'][pista] = {'Texto': 0.5}
        return json.dumps(c, ensure_ascii=False)
    rc, saida, _ = build_em_copia(str(tmp_path), mexer_carga=mexer)
    assert rc != 0, f'o build aceitou {pista}: {saida[-300:]}'


def test_M4_carga_embutida_e_o_livro_cumprem_a_regra():
    carga = json.load(open(os.path.join(RAIZ, 'src', 'memoria_carga.json'), encoding='utf-8'))
    livro = json.load(open(os.path.join(RAIZ, 'src', 'livro_de_conceitos.json'), encoding='utf-8'))
    lista = livro['rotulos_genericos']
    assert isinstance(lista, list) and lista and all(isinstance(x, str) and x == x.lower() and len(x) >= 3 for x in lista)
    for n in NOMES + ['alves', 'bruno', 'marta', 'rocha']:
        assert n not in lista
    for p in ('tipo', 'data'):
        for f in carga[p]:
            if f.startswith(('rot:', 'viz:')):
                assert f.split(':', 1)[1] in lista, f


# ---------------- B-5 o vocabulário acompanha o mapa (sem cache velho) ----------------
def test_B5_vocabulario_acompanha_o_mapa_alterado():
    r = node(r"""
      const m = Core.formula(%s, 'g.csv');
      const antes = Core.cerebro.vocabulario(m);
      m.rotulos_de_coluna.push('Status');                       // rótulo novo, palavra da lista
      const depois = Core.cerebro.vocabulario(m);
      const g = m.grupos.find(x => !x.ctx && x.cel && x.cel.length); g.cel[0][3] = 'total';   // 'total' passa a ser valor de célula
      const sem = Core.cerebro.vocabulario(m);
      saida({ antes: antes, depois: depois, sem: sem });""" % json.dumps(genericos()))
    assert 'status' not in r['antes'] and 'status' in r['depois'], r
    assert 'total' in r['depois'] and 'total' not in r['sem'], r


def test_B5_guardar_com_mapa_grande_continua_rapido():
    r = node(r"""
      const L = [['Pedido', 'Valor', 'Total', 'Cliente', 'Setor', 'Abertura', 'Encerramento', 'Status', 'Obs', 'Qtde']];
      for (let i = 0; i < 100000; i++) L.push([String(1000 + i), (50 + i % 900) + ',10', (60 + i % 700) + ',20', 'Cliente ' + (i % 50), 'Setor ' + (i % 4),
        String(1 + i % 28).padStart(2, '0') + '/03/2026', String(1 + (i + 3) % 28).padStart(2, '0') + '/03/2026', i % 2 ? 'Aberto' : 'Fechado', '', String(1 + i % 9)]);
      const t = Date.now(), m = Core.formula(L, 'g.csv'); let u = {};
      Core.cerebro.pensar(m, { carga: null, hoje: 2026 }).forEach(c => { u = Core.cerebro.guardar(u, c, c.conceito, true, m); });
      saida({ ms: Date.now() - t, rot: Object.keys(u.tipo || {}).filter(f => f.startsWith('rot:')).length });""", timeout=600)
    assert r['rot'] > 0 and r['ms'] <= 8000, r
