"""F-108: Baixos da revisão da F-107 (docs/04_seguranca/revisao-f107.md): B-10, B-11 (Node) e B-12 (navegador)."""
import json, os, subprocess, tempfile
import pytest
from test_f107 import node, CORE
from test_f104 import CORE as _CORE  # noqa: F401

ANTIGO_M5 = 'dc7a06a'


def _tempo(corpo, core=None):
    return node(corpo)


# ---------------- B-11 (M-5, testes mais fortes) ----------------
JS_200_MARCAS = ("const m = []; for (let j = 0; j < 200; j++) m.push((0xa00000 + j).toString(16));"
                 "const c = []; for (let i = 0; i < 100000; i++) c.push({ parte: 'tipo', pistas: ['rot:p' + i], cara: 'cara:numero', conceito: 'Número', arquivos: m });"
                 "const t = Date.now(); const o = Core.cerebro.usoLimpo({ versao: 1, tipo: {}, data: {}, regras: [], candidatas: c, respostas: 0 });"
                 "saida({ ms: Date.now() - t, n: o.candidatas.length, marcas: o.candidatas.length ? o.candidatas[0].arquivos.length : 0 });")


def test_B11_100_mil_candidatas_com_200_marcas_distintas_cada_em_menos_de_1s():
    r = node(JS_200_MARCAS)
    assert r['ms'] < 1000, r
    assert r['n'] <= 200 and r['marcas'] == 200, r


def test_B11_1_milhao_de_marcas_em_um_item_montadas_no_node():
    js = ("const m = []; for (let i = 0; i < 1000000; i++) m.push((i + 1).toString(16));"
          "const u = { versao: 1, tipo: {}, data: {}, candidatas: [], respostas: 0, regras: [{ parte: 'tipo', pistas: ['rot:total'], cara: 'cara:numero', conceito: 'Número', acertos: 1, correcoes: 0, estado: 'provisória', arquivos: m }] };"
          "const t = Date.now(); const o = Core.cerebro.usoLimpo(u);"
          "saida({ ms: Date.now() - t, reg: o.regras.length, marcas: o.regras[0].arquivos.length });")
    r = node(js)
    assert r['ms'] < 1000 and r['reg'] == 1 and r['marcas'] == 200, r


def test_B11_o_caso_200_marcas_falha_no_core_antigo():
    """Prova de que o teste protege: no core de antes da F-107 ele passa de 1 s."""
    antigo = subprocess.run(['git', 'show', ANTIGO_M5 + ':src/core.js'], capture_output=True, text=True,
                            cwd=os.path.dirname(CORE) or '.')
    if antigo.returncode != 0:
        pytest.skip('commit antigo indisponível')
    with tempfile.NamedTemporaryFile('w', suffix='.js', dir=os.path.dirname(CORE), prefix='_core_antigo_', delete=False) as f:   # na pasta do core (ele acha o livro de conceitos ao lado)
        f.write(antigo.stdout)
    try:
        prog = "const Core = require(%s); const saida = x => console.log(JSON.stringify(x));\n%s" % (json.dumps(f.name), JS_200_MARCAS)
        with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as g:
            g.write(prog)
        p = subprocess.run(['node', g.name], capture_output=True, text=True, timeout=120)
        os.unlink(g.name)
    finally:
        os.unlink(f.name)
    assert p.returncode == 0, p.stderr[-1500:]
    assert json.loads(p.stdout.strip().splitlines()[-1])['ms'] >= 1000


# ---------------- B-10 ----------------
def test_B10_tipo_com_milhoes_de_chaves_invalidas_valida_em_menos_de_1s():
    js = ("const W = {}; for (let i = 0; i < 3000000; i++) W['rot:x' + i] = { 'Número': 0 };"
          "const t = Date.now(); const o = Core.cerebro.usoLimpo({ versao: 1, tipo: W, data: {}, regras: [], candidatas: [], respostas: 0 });"
          "saida({ ms: Date.now() - t, n: Object.keys(o.tipo).length });")
    r = node(js)
    assert r['ms'] < 1000, r


def test_B10_chaves_internas_demais_por_pista_tambem_param():
    js = ("const W = {}; const w = {}; for (let k = 0; k < 200; k++) w['k' + k] = [1, false]; for (let i = 0; i < 300000; i++) W['rot:p' + i] = w;"
          "const t = Date.now(); const o = Core.cerebro.usoLimpo({ versao: 1, tipo: W, data: {}, regras: [], candidatas: [], respostas: 0 });"
          "saida({ ms: Date.now() - t, n: Object.keys(o.tipo).length });")
    r = node(js)
    assert r['ms'] < 1000, r


def test_B10_memoria_normal_continua_igual():
    js = ("const W = {}; for (let i = 0; i < 100; i++) W['rot:p' + i] = { 'Número': [0.5, true], 'Texto': [-1, false] };"
          "const o = Core.cerebro.usoLimpo({ versao: 1, tipo: W, data: {}, regras: [], candidatas: [], respostas: 0 });"
          "saida({ n: Object.keys(o.tipo).length, v: o.tipo['rot:p7'] });")
    r = node(js)
    assert r['n'] == 100 and r['v']['Número'] == [0.5, True], r
