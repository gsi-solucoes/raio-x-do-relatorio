"""F-108: Baixos da revisão da F-107 (docs/04_seguranca/revisao-f107.md): B-10, B-11 (Node) e B-12 (navegador)."""
import json, os, shutil, subprocess, tempfile
import pytest
from test_f107 import node, CORE

ANTIGO_M5 = 'dc7a06a'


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
    # B-14 (revisão F-108): o core antigo vai para uma pasta temporária, com o livro de conceitos ao lado; nunca em src/
    with tempfile.TemporaryDirectory() as d:
        shutil.copy(os.path.join(os.path.dirname(CORE), 'livro_de_conceitos.json'), d)
        with open(os.path.join(d, 'core_antigo.js'), 'w') as f:
            f.write(antigo.stdout)
        prog = os.path.join(d, 'prog.js')
        with open(prog, 'w') as g:
            g.write("const Core = require(%s); const saida = x => console.log(JSON.stringify(x));\n%s"
                    % (json.dumps(os.path.join(d, 'core_antigo.js')), JS_200_MARCAS))
        p = subprocess.run(['node', prog], capture_output=True, text=True, timeout=120)
    assert p.returncode == 0, p.stderr[-1500:]
    assert json.loads(p.stdout.strip().splitlines()[-1])['ms'] >= 1000


# ---------------- B-10 ----------------
def test_B10_tipo_com_muitas_chaves_le_no_maximo_um_numero_fixo_delas():
    """B-13 (revisão F-108): conta as leituras com um Proxy em vez de cronometrar (sem instabilidade de tempo)."""
    js = ("const T = {}; for (let i = 0; i < 300000; i++) T['rot:x' + i] = { 'Número': 0 }; let lidas = 0;"
          "const W = new Proxy(T, { get(t, k, r) { if (typeof k === 'string' && k.startsWith('rot:')) lidas++; return Reflect.get(t, k, r); } });"
          "const o = Core.cerebro.usoLimpo({ versao: 1, tipo: W, data: {}, regras: [], candidatas: [], respostas: 0 });"
          "saida({ lidas, n: Object.keys(o.tipo).length });")
    r = node(js)
    assert r['lidas'] <= 20000, r


def test_B10_tipo_com_milhoes_de_chaves_invalidas_nao_trava():
    js = ("const W = {}; for (let i = 0; i < 2000000; i++) W['rot:x' + i] = { 'Número': 0 };"
          "const t = Date.now(); const o = Core.cerebro.usoLimpo({ versao: 1, tipo: W, data: {}, regras: [], candidatas: [], respostas: 0 });"
          "saida({ ms: Date.now() - t, n: Object.keys(o.tipo).length });")
    r = node(js)
    assert r['ms'] < 3000, r   # a enumeração das chaves é linear (o Node lista todas no for…in); o teto de leitura vem no teste acima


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


# ---------------- B-12 (navegador) ----------------
from test_f107 import (pg, dados_v2_e2, carregar, aprender, passo, regra_zorgado, abrir_config, apagar_tudo, backup,  # noqa: F401,E402
                       restaurar, aprende_cliente, nr, linhas_memoria)

FALHA = "() => { IDB.memPut = () => Promise.reject(new Error('sem espaço')); }"


def _backup_com_memoria(pg):
    # F-99: "Alfa" agora é um cliente novo (vazio); os registros entram depois, no próprio Alfa
    aprende_cliente(pg, "Alfa")
    carregar(pg, "vendas.csv")
    _, b = backup(pg)
    return b


def test_B12_somar_com_falha_de_gravacao_da_memoria_avisa_e_segue_com_o_resto(pg):
    b = _backup_com_memoria(pg)
    apagar_tudo(pg)
    n0 = pg.evaluate("regs.length")
    pg.evaluate(FALHA)
    abrir_config(pg)
    with pg.expect_file_chooser() as fc:
        pg.get_by_role("button", name="Restaurar backup").click()
    fc.value.set_files([{"name": "b.json", "mimeType": "application/json", "buffer": b.encode()}])
    pg.wait_for_timeout(500)
    pg.get_by_role("button", name="Somar", exact=True).click()
    pg.wait_for_timeout(1000)
    assert pg.evaluate("regs.length") > n0, "o resto do backup não foi somado"
    assert pg.get_by_text("Não consegui gravar o que o Raio X aprendeu").count() >= 1
    assert not pg.erros, pg.erros


def test_B12_apagar_uma_regra_com_falha_de_gravacao_avisa_e_mantem_a_regra(pg):
    carregar(pg, "vendas.csv")
    aprende_cliente(pg, "Alfa")
    abrir_config(pg)
    antes = nr(pg)
    pg.evaluate(FALHA)
    pg.get_by_role("button", name="Apagar", exact=True).first.click()
    pg.wait_for_timeout(300)
    bt = pg.locator("dialog, [role=dialog]").last.get_by_role("button", name="Apagar", exact=True)
    if bt.count() and bt.first.is_visible():
        bt.first.click()
    pg.wait_for_timeout(800)
    assert nr(pg) == antes
    assert pg.get_by_text("Não consegui apagar a regra").count() >= 1
    assert not pg.erros, pg.erros


def test_B12_substituir_com_falha_ao_gravar_deixa_a_memoria_vazia_nunca_a_antiga(pg):
    b = _backup_com_memoria(pg)
    aprende_cliente(pg, "Beta")
    assert nr(pg) >= 1
    pg.evaluate(FALHA)
    restaurar(pg, b)
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") == 0, "a memória antiga voltou"
    assert not pg.erros, pg.erros
