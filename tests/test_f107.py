"""F-107: pendências da revisão de segurança da F-96 (docs/04_seguranca/revisao-f96.md): M-5, M-6, B-8, B-9 (B-7 só no POP).
M-5 e B-9 em Node (núcleo sem tela); M-6 e B-8 no navegador (IndexedDB, loja `memoria`)."""
import json, pytest
import os, subprocess, tempfile
from test_f104 import node as _node, CORE


def node(js, timeout=120):
    """Como test_f104.node, mas o programa vai por arquivo (as entradas hostis passam do limite de argumento do Node)."""
    prog = "const Core = require(%s); const saida = x => console.log(JSON.stringify(x));\n%s" % (json.dumps(CORE), js)
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as f:
        f.write(prog)
    try:
        p = subprocess.run(['node', f.name], capture_output=True, text=True, timeout=timeout)
    finally:
        os.unlink(f.name)
    assert p.returncode == 0, p.stderr[-2000:]
    return json.loads(p.stdout.strip().splitlines()[-1])


from test_v2_e2 import (pg, dados_v2_e2, carregar, aprender, passo, regra_zorgado, abrir_config, apagar_tudo, backup, restaurar)  # noqa: F401


def base(extra):
    return {'versao': 1, 'tipo': {}, 'data': {}, 'regras': [], 'candidatas': [], 'respostas': 0, **extra}


REGRA = {'parte': 'tipo', 'pistas': ['rot:total'], 'cara': 'cara:numero', 'conceito': 'Número', 'acertos': 1, 'correcoes': 0, 'estado': 'provisória'}


def tempo_js(uso):
    return ("const u = %s; const t = Date.now(); const o = Core.cerebro.usoLimpo(u); saida({ ms: Date.now() - t, "
            "reg: o.regras.length, cand: o.candidatas.length, marcas: [...o.regras, ...o.candidatas].map(r => r.arquivos.length) });") % json.dumps(uso)


# ---------------- M-5 ----------------
def test_M5_40_mil_marcas_em_um_item_valida_em_menos_de_1s():
    marcas = ['%x' % (i + 1) for i in range(40000)]
    r = node(tempo_js(base({'regras': [{**REGRA, 'arquivos': marcas}]})))
    assert r['ms'] < 1000, r
    assert r['reg'] == 1 and max(r['marcas']) <= 200, r


def test_M5_100_mil_candidatas_com_marcas_valida_em_menos_de_1s():
    js = ("const c = []; for (let i = 0; i < 100000; i++) c.push({ parte: 'tipo', pistas: ['rot:p' + i], cara: 'cara:numero', conceito: 'Número',"
          " arquivos: ['a1','b2','c3','d4'] });"
          "const t = Date.now(); const o = Core.cerebro.usoLimpo({ versao: 1, tipo: {}, data: {}, regras: [], candidatas: c, respostas: 0 });"
          "saida({ ms: Date.now() - t, n: o.candidatas.length });")
    r = node(js)
    assert r['ms'] < 1000, r
    assert r['n'] <= 200, r


def test_M5_item_com_mais_de_8_pistas_e_recusado_sem_custo():
    pistas = ['rot:p%d' % i for i in range(60000)]
    r = node(tempo_js(base({'regras': [{**REGRA, 'pistas': pistas, 'arquivos': []}]})))
    assert r['ms'] < 1000 and r['reg'] == 0, r


def test_M5_so_os_ultimos_200_arquivos_ficam_sem_repetidos():
    marcas = ['%x' % i for i in range(1, 501)] + ['%x' % i for i in range(480, 501)]
    js = "const o = Core.cerebro.usoLimpo(%s); saida(o.regras[0].arquivos);" % json.dumps(base({'regras': [{**REGRA, 'arquivos': marcas}]}))
    a = node(js)
    assert len(a) == len(set(a)) and len(a) <= 200 and '%x' % 500 in a and '1' not in a, a


# ---------------- B-9 ----------------
@pytest.mark.parametrize('cara', ['cara:<img src=x onerror=alert(1)>', 'cara:x"y', 'ano:<b>', 'cara:' + 'a' * 39, 'qualquer', 'cara:Número!'])
def test_B9_cara_fora_do_formato_esperado_recusa_a_regra(cara):
    js = "const o = Core.cerebro.usoLimpo(%s); saida([o.regras.length, o.candidatas.length]);" % json.dumps(
        base({'regras': [{**REGRA, 'cara': cara, 'arquivos': []}], 'candidatas': [{**REGRA, 'cara': cara, 'arquivos': []}]}))
    assert node(js) == [0, 0]


@pytest.mark.parametrize('cara', ['cara:numero', 'cara:data', 'cara:None', 'ano:recente', 'ano:decadas_atras', 'cara:moeda'])
def test_B9_caras_que_o_cerebro_gera_continuam_valendo(cara):
    js = "const o = Core.cerebro.usoLimpo(%s); saida(o.regras.length);" % json.dumps(base({'regras': [{**REGRA, 'cara': cara, 'arquivos': []}]}))
    assert node(js) == 1


@pytest.mark.parametrize('pista', ['rot:<b>x</b>', 'rot:a"b', "rot:a'b", 'rot:a<b', 'rot:a&b', 'rot:a;b'])
def test_B9_pista_com_caractere_fora_de_letras_e_numeros_some_da_regra_e_do_vocabulario(pista):
    uso = base({'regras': [{**REGRA, 'pistas': [pista], 'arquivos': []}], 'tipo': {pista: {'Número': [5, True]}, 'rot:total': {'Número': [5, True]}}})
    o = node("saida(Core.cerebro.usoLimpo(%s));" % json.dumps(uso))
    assert o['regras'] == [] and list(o['tipo']) == ['rot:total'], o


def test_B9_salvar_so_troca_a_memoria_em_uso_depois_de_gravar_com_sucesso():
    js = ("(async () => { const antes = Core.memoria.uso(); Core.memoria.liga(async () => { throw new Error('cota'); });"
          "const novo = Core.cerebro.usoLimpo(%s); let erro = null; try { await Core.memoria.salvar(novo); } catch (e) { erro = e.message; }"
          "saida({ erro, igual: Core.memoria.uso() === antes }); })();") % json.dumps(base({'respostas': 7}))
    assert node(js) == {'erro': 'cota', 'igual': True}


def test_B9_salvar_com_sucesso_troca_e_devolve_o_uso():
    js = ("(async () => { let gravado = null; Core.memoria.liga(async u => { gravado = u; });"
          "const r = await Core.memoria.salvar(%s); saida({ ok: Core.memoria.uso() === r && gravado === r, n: r.respostas }); })();") % json.dumps(base({'respostas': 7}))
    assert node(js) == {'ok': True, 'n': 7}


# ---------------- M-6 e B-8 (navegador) ----------------
# F-99 (V2 E5, D-153/D-154): o cliente agora é explícito (abas). "Mudar de cliente" = abrir a aba dele (ou criá-lo);
# apagar e substituir valem para o cliente aberto e levam as sobras de memória de nomes antigos; os outros clientes ficam.
from test_v2_e5 import novo_cliente, ir_para, nomes_das_abas  # noqa: E402


def muda_cliente(pg, nome):
    if nome in nomes_das_abas(pg):
        ir_para(pg, nome)
    else:
        novo_cliente(pg, nome)


def linhas_memoria(pg):
    return pg.evaluate("() => new Promise((ok, no) => { const r = indexedDB.open('gos_hist'); r.onsuccess = () => { const q = r.result.transaction('memoria').objectStore('memoria').count();"
                       " q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }; r.onerror = () => no(r.error); })")


def aprende_cliente(pg, nome, n=4):
    muda_cliente(pg, nome)
    uso = aprender(pg, [passo(k) for k in range(1, n)], salvar=True)
    assert regra_zorgado(pg, uso)
    return uso


def nr(pg):
    return pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length")


def test_M6_apagar_todos_os_dados_limpa_a_memoria_do_cliente_aberto_e_nao_a_dos_outros(pg):
    carregar(pg, "vendas.csv")
    aprende_cliente(pg, "Alfa")
    aprende_cliente(pg, "Beta")
    assert linhas_memoria(pg) >= 2
    apagar_tudo(pg)
    assert nr(pg) == 0
    muda_cliente(pg, "Beta")
    assert nr(pg) == 0
    muda_cliente(pg, "Alfa")
    assert nr(pg) >= 1, "apagar no Beta levou a memória do Alfa (D-153)"
    assert not pg.erros, pg.erros


def test_M6_apagar_o_que_aprendeu_limpa_a_memoria_do_cliente_aberto_e_nao_a_dos_outros(pg):
    carregar(pg, "vendas.csv")
    aprende_cliente(pg, "Alfa")
    aprende_cliente(pg, "Beta")
    abrir_config(pg)
    pg.locator("#apagarAprendeu").click()
    pg.get_by_role("button", name="Apagar", exact=True).click()
    pg.wait_for_timeout(600)
    assert nr(pg) == 0
    muda_cliente(pg, "Alfa")
    assert nr(pg) >= 1
    assert not pg.erros, pg.erros


def test_M6_restaurar_substituir_troca_so_a_memoria_do_cliente_aberto(pg):
    carregar(pg, "vendas.csv")
    aprende_cliente(pg, "Alfa")
    _, b = backup(pg)
    muda_cliente(pg, "Beta")
    restaurar(pg, b)
    assert nr(pg) >= 1, "a memória do backup não veio"
    assert linhas_memoria(pg) <= 3, "sobrou linha que não é de nenhum cliente (Meu cliente, Alfa e Beta)"
    muda_cliente(pg, "Alfa")
    assert nr(pg) >= 1
    assert not pg.erros, pg.erros


def test_B8_cliente_novo_sem_memoria_nao_herda_a_do_anterior(pg):
    carregar(pg, "vendas.csv")
    aprende_cliente(pg, "Alfa")
    muda_cliente(pg, "Gama")
    assert nr(pg) == 0, "o cliente novo começou com a memória do anterior"
    muda_cliente(pg, "Alfa")
    assert nr(pg) >= 1, "a memória do Alfa deveria continuar guardada"
    assert not pg.erros, pg.erros
