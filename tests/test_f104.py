"""F-104: pendências da revisão de segurança da V2 E1 (docs/04_seguranca/revisao-v2-e1.md): M-1, M-2, M-3, B-1 a B-4.
Testes de regressão em Node (o core sem tela) e no build. A saída do cérebro tem que continuar idêntica à do protótipo
Python: isso é o tests/test_v2_paridade.py."""
import json, os, re, shutil, subprocess, sys, tempfile
import pytest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CORE = os.path.join(RAIZ, 'src', 'core.js')


def node(js, timeout=120):
    """Roda JS no Node com `Core` carregado de src/core.js; devolve o JSON impresso por `saida(x)`."""
    prog = "const Core = require(%s); const saida = x => console.log(JSON.stringify(x));\n%s" % (json.dumps(CORE), js)
    p = subprocess.run(['node', '-e', prog], capture_output=True, text=True, timeout=timeout)
    assert p.returncode == 0, p.stderr[-2000:]
    return json.loads(p.stdout.strip().splitlines()[-1])


# ---------------- M-2 desempenho (a fórmula era cúbica no número de colunas) ----------------
GERADOR = r"""
function gerar(n, nc) {
  const nomes = ['Ana', 'Bruno', 'Carla', 'Davi', 'Eva'], rot = ['Pedido', 'Cliente', 'Abertura', 'Valor', 'Qtde', 'Obs', 'Setor', 'Encerramento'];
  const cab = []; for (let j = 0; j < nc; j++) cab.push(rot[j % 8] + (j >= 8 ? ' ' + j : ''));
  const L = [cab];
  for (let i = 0; i < n; i++) {
    const l = [];
    for (let j = 0; j < nc; j++) {
      const k = j % 8;
      l.push(k === 0 ? String(1000 + i * 7 + j) : k === 1 ? nomes[(i + j) % 5] : k === 2 || k === 7 ? String(1 + (i + j) % 28).padStart(2, '0') + '/03/2026 10:00'
        : k === 3 ? (50 + (i * j) % 900) + ',' + String((i + j) % 100).padStart(2, '0') : k === 4 ? String(1 + (i + j) % 9) : k === 5 ? (i % 3 ? 'obs ' + (i % 7) : '') : 'Setor ' + ((i + j) % 4));
    }
    L.push(l);
  }
  return L;
}
function medir(n, nc, vezes) {
  let melhor = Infinity, m, cs;
  for (let v = 0; v < vezes; v++) {
    const L = gerar(n, nc), t = Date.now();
    m = Core.formula(L, 'largo.csv'); cs = Core.cerebro.pensar(m, { carga: null, hoje: 2026 });
    melhor = Math.min(melhor, Date.now() - t);
  }
  return { ms: melhor, registros: m.registros, grupos: m.grupos.length, conclusoes: cs.length };
}
"""


def test_M2_300_linhas_por_300_colunas_em_ate_3_segundos():
    r = node(GERADOR + "saida(medir(300, 300, 2));", timeout=600)
    assert r['registros'] == 300 and r['grupos'] == 300, r
    assert r['ms'] <= 3000, f"300 × 300 levou {r['ms']} ms (meta: 3 s; antes da F-104 passava de 2 min)"


def test_M2_100_mil_linhas_por_10_colunas_em_ate_5_segundos():
    r = node(GERADOR + "saida(medir(100000, 10, 2));", timeout=600)
    assert r['registros'] == 100000 and r['grupos'] == 10, r
    assert r['ms'] <= 5000, f"100 mil × 10 levou {r['ms']} ms (meta: 5 s; antes da F-104, uns 21 s)"


def test_M2_mascara_nova_igual_a_regex_antiga_em_todos_os_codigos():
    """A máscara (letra -> A, dígito -> 9) virou laço por unidade UTF-16; tem que dar o mesmo que as duas regex antigas."""
    txt = open(CORE, encoding='utf-8').read()
    m = re.search(r"\n    function mascara\(t\) \{\n.*?\n    \}\n", txt, re.S)
    assert m, 'não achei a função mascara no core'
    r = node(m.group(0) + r"""
      const velha = t => t.replace(/[A-Za-zÀ-ú]/g, 'A').replace(/\d/g, '9');
      let tudo = ''; for (let c = 0; c < 0x10000; c++) tudo += String.fromCharCode(c);
      const amostras = [tudo, '', 'OS-1001', 'R$ 1.234,56', 'Ação Çé ×÷ ú û', '10/02/2026 14:30', '😀a1'];
      saida(amostras.every(s => mascara(s) === velha(s)));""")
    assert r is True


# ---------------- M-1 coluna chamada __proto__ ----------------
def test_M1_coluna_proto_continua_na_tabela_e_nao_troca_o_prototipo():
    r = node(r"""
      const L = [['Código', '__proto__', 'constructor', 'Data']];
      for (let i = 0; i < 12; i++) L.push([String(1000 + i), 'Setor ' + (i % 3 + 1), 'Obra ' + (i % 2), String(10 + i) + '/03/2026']);
      const m = Core.formula(L, 'proto.csv'), lin = m.tabela[0];
      saida({ grupos: m.grupos.map(g => g.nome), chaves: Object.keys(lin), proto: lin['__proto__'],
              ehArray: Array.isArray(Object.getPrototypeOf(lin)), json: Object.keys(JSON.parse(JSON.stringify(lin))),
              poluiu: ({}).polluted !== undefined });""")
    assert r['grupos'] == ['Código', '__proto__', 'constructor', 'Data'], r
    assert sorted(r['chaves']) == sorted(r['grupos']), r
    assert r['proto'] == ['Setor 1'], r
    assert not r['ehArray'] and sorted(r['json']) == sorted(r['grupos']) and not r['poluiu'], r
