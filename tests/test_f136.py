"""F-136: destravar o aprendizado (a correção da pessoa vale mesmo com a carga forte, ⚖️ D-244) e "Conhecimento de
fábrica: versão N" na Config (espec. V2.10)."""
import json, os, subprocess, sys
from test_etapa1 import abrir_config
from test_f107 import node

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROTO = os.path.join(RAIZ, "docs", "pesquisa", "descoberta-de-padroes", "prototipo")
CARGA = json.load(open(os.path.join(RAIZ, "src", "memoria_carga.json"), encoding="utf-8"))


def test_config_mostra_a_versao_do_conhecimento_de_fabrica(page):
    abrir_config(page)
    t = page.locator("#infoFabrica").inner_text()
    aulas = f"{CARGA['aulas']:,}".replace(",", ".")
    assert t == f"Conhecimento de fábrica: versão {CARGA['versao']} ({aulas} aulas na sala de aula da GSI)", t


def test_app_correcao_firme_da_pessoa_vence_a_escola_e_apagar_desfaz():
    js = """let txt = 'Código;Cliente;Última Visita\\n'; for (let i = 1; i <= 30; i++) txt += 'C' + i + ';Cliente ' + (i % 5) + ';' + String(1 + i % 27).padStart(2, '0') + '/10/2026\\n';
      const B = Core.cerebro, rows = Core.parseCSV(txt), m = Core.formula(rows.rows || rows, 'visitas.csv');
      let u = B.usoVazio(); const a = B.pensar(m, { uso: u }).find(c => c.parte === 'data');
      for (let i = 0; i < 6; i++) u = B.guardar(u, a, 'Abertura / pedido', true, m) || u;
      const d = B.pensar(m, { uso: u }).find(c => c.grupo === a.grupo && c.parte === 'data');
      saida({ antes: a.conceito, depois: d.conceito, apagado: B.pensar(m, { uso: B.usoVazio() }).find(c => c.grupo === a.grupo && c.parte === 'data').conceito });"""
    assert node(js) == {"antes": "Outra", "depois": "Abertura / pedido", "apagado": "Outra"}


def test_oraculo_do_cerebro_da_escola_passa_inteiro_com_a_carga_do_app():
    """O oráculo (teste_cerebro.py) é o que a sala de aula usa para aprovar carga nova; o D reprovava ~60% das aulas."""
    r = subprocess.run([sys.executable, "-I", os.path.join(PROTO, "teste_cerebro.py")], capture_output=True, text=True, timeout=600)
    assert r.returncode == 0 and "TUDO OK" in r.stdout, r.stdout[-1500:]


def test_cerebro_da_escola_correcao_firme_vence_carga_forte():
    """Regressão (F-136): no cerebro.py a carga, que só cresce com as aulas, passava por cima da correção da pessoa."""
    js = r'''
import sys, json; sys.path.insert(0, %r)
import cerebro as C
m = C.carregar_memoria()
m.fora['data']['rot:visita']['Outra'] = 25.0   # escola forte (as cargas candidatas da VM chegavam a isso)
s = {'rot:visita': 1.0, 'raiz:visit': 0.0}
antes = C._decidir(m.lembrar('data', s))[0][0][0]
for _ in range(6): m.guardar('data', s, 'Abertura / pedido', antes, pela_pessoa=True, vocab={'visita'})
depois = C._decidir(m.lembrar('data', s))[0][0][0]
m.apagar_o_que_aprendeu(); apagado = C._decidir(m.lembrar('data', s))[0][0][0]
print(json.dumps([antes, depois, apagado]))''' % PROTO
    r = subprocess.run([sys.executable, "-I", "-c", js], capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr[-800:]
    antes, depois, apagado = json.loads(r.stdout.strip().splitlines()[-1])
    assert antes == "Outra" and depois == "Abertura / pedido" and apagado == "Outra", (antes, depois, apagado)
