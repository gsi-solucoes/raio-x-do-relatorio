"""F-126: pendências da revisão de segurança da F-125 (docs/04_seguranca/revisao-f125.md): B-1 e B-2.
B-2 em Node (núcleo sem tela): a corrida em Core.memoria.salvar com a ponte lenta. B-1 no código do app (o cache da 2ª volta
é interno à página e não aparece na tela)."""
import os, re
from test_f107 import node, base

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


# ---------------- B-2 ----------------
def test_B2_trocar_de_cliente_durante_a_gravacao_nao_poe_a_memoria_do_A_no_B():
    """Prova do Revisor: ponte lenta, definir({}) no meio (troca para o cliente B) e o B não pode ficar com o intervalo do A."""
    js = ("(async () => { let solta; const gravados = []; Core.memoria.liga(u => new Promise(ok => { gravados.push(u); solta = ok; }));"
          "Core.memoria.definir(null); const a = Core.cerebro.aprendeIntervalo(Core.memoria.uso(), 'DATA ABERTURA', 'DATA FIM', 'Segredo A');"
          "const p = Core.memoria.salvar(a); await null;"
          "Core.memoria.definir({});"                                  # troca de cliente enquanto o IndexedDB grava
          "solta(); await p;"
          "saida({ gravouA: gravados.length === 1, noB: JSON.stringify(Core.memoria.uso()).indexOf('Segredo A') >= 0 }); })();")
    assert node(js) == {'gravouA': True, 'noB': False}


def test_B2_sem_troca_de_cliente_a_gravacao_continua_valendo():
    js = ("(async () => { let solta; Core.memoria.liga(u => new Promise(ok => { solta = ok; }));"
          "const p = Core.memoria.salvar(%s); await null; solta(); const r = await p;"
          "saida({ ok: Core.memoria.uso() === r, n: r.respostas }); })();") % __import__('json').dumps(base({'respostas': 5}))
    assert node(js) == {'ok': True, 'n': 5}


# ---------------- B-1 ----------------
def _corpo(src, inicio):
    i = src.index(inicio)
    return src[i:src.index('\n}\n', i)]


def test_B1_cache_da_2a_volta_e_limpo_ao_trocar_de_cliente_apagar_e_restaurar():
    src = open(os.path.join(RAIZ, 'src', 'app.js'), encoding='utf-8').read()
    assert 'cacheSV.clear()' in _corpo(src, 'async function cliCarregar()'), 'troca de cliente'
    assert 'cacheSV.clear()' in _corpo(src, 'async function aplicarBackup('), 'restaurar backup'
    apagar = [ln for ln in src.splitlines() if 'await IDB.histClear()' in ln and 'regs = []' in ln]
    assert apagar and all(re.search(r'regs = \[\];[^;]*;\s*cacheSV\.clear\(\)', ln) for ln in apagar), 'apagar dados'
