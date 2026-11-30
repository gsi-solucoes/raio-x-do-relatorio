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


# ---------------- M-3 valor de célula não vai para a memória nem para a carga ----------------
PROTO = os.path.join(RAIZ, 'docs', 'pesquisa', 'descoberta-de-padroes', 'prototipo')
NOME_FICTICIO = ['fulano', 'beltrano']


def linhas_titulo_repetido():
    """Relatório agrupado: o nome de uma pessoa fictícia sozinho na linha antes de cada registro (vira título de bloco)."""
    L = []
    for i in range(10):
        L.append(['Cliente Fulano Beltrano'])
        L.append([str(1000 + i), '%02d/03/2026' % (10 + i), 'R$ %d,90' % (50 + i), 'Setor %d' % (i % 3)])
    return L


def linhas_com_cabecalho():
    L = [['Pedido', 'Zorgado em', 'Cliente']]
    for i in range(10):
        L.append([str(100 + i), '%02d/03/2026' % (10 + i), ['Ana', 'Bia'][i % 2]])
    return L


GUARDAR_TUDO = r"""
function guardaTudo(L, comMapa) {
  const m = Core.formula(L, 'arq.csv'); let u = {};
  Core.cerebro.pensar(m, { carga: null, hoje: 2026 }).forEach(c => {
    u = Core.cerebro.guardar(u, c, c.conceito, true, comMapa ? m : undefined);
    const outro = (c.parte === 'tipo' ? ['Texto', 'Número'] : ['Outra', 'Nascimento']).find(x => x !== c.conceito);
    u = Core.cerebro.guardar(u, c, outro, true, comMapa ? m : undefined);     // correção da pessoa
  });
  return { uso: JSON.stringify(u), rot: m.rotulos_de_coluna, nomes: m.grupos.map(g => g.nome) };
}
"""


def test_M3_titulo_de_bloco_com_nome_de_pessoa_nao_vai_para_a_memoria_do_uso():
    r = node(GUARDAR_TUDO + "saida(guardaTudo(%s, true));" % json.dumps(linhas_titulo_repetido()))
    assert any('Fulano' in n for n in r['nomes']), r            # a fórmula continua igual: o título dá nome ao grupo
    assert r['rot'] == [], r
    uso = r['uso'].lower()
    assert not any(n in uso for n in NOME_FICTICIO), r['uso']


def test_M3_sem_mapa_guardar_nao_leva_palavra_do_arquivo():
    r = node(GUARDAR_TUDO + "saida(guardaTudo(%s, false));" % json.dumps(linhas_com_cabecalho()))
    assert 'rot:' not in r['uso'] and 'viz:' not in r['uso'], r['uso']


def test_M3_rotulo_de_coluna_continua_sendo_aprendido():
    r = node(GUARDAR_TUDO + "saida(guardaTudo(%s, true));" % json.dumps(linhas_com_cabecalho()))
    assert r['rot'] == ['Pedido', 'Zorgado em', 'Cliente'], r
    uso = json.loads(r['uso'])
    assert 'rot:zorgado' in uso['data'] and 'rot:pedido' in uso['tipo'], r['uso']
    assert 'ana' not in r['uso'].lower() and 'bia' not in r['uso'].lower()


def test_M3_prototipo_python_guardar_e_aprender_so_com_vocabulario_de_rotulo():
    """A sala de aula usa o protótipo: nem a memória do uso nem a carga (aprender) levam o nome do título de bloco."""
    prog = r"""
import sys, json
sys.path.insert(0, %r)
import formula as F, cerebro as C
L = json.loads(%r)
for vocab_do_arquivo in (True, False):
    mapa = F.montar(F.preparar(L), 'arq.csv')
    vocab = C.vocabulario_guardavel(mapa) if vocab_do_arquivo else None
    mem = C.Memoria()
    _, cs = C.pensar(None, mem, mapa)
    for c in cs:
        outro = next(x for x in (C.TIPOS if c['parte'] == 'tipo' else C.PAPEIS) if x != c['conceito'])
        mem.guardar(c['parte'], c['sinais'], outro, c['conceito'], True, vocab=vocab)
        mem.aprender(c['parte'], c['sinais'], outro, c['conceito'], c['certeza'], vocab=vocab)
    print(json.dumps([mapa['rotulos_de_coluna'], json.dumps(mem.uso, ensure_ascii=False), json.dumps(mem.para_json(), ensure_ascii=False)]))
""" % (PROTO, json.dumps(linhas_titulo_repetido()))
    p = subprocess.run([sys.executable, '-c', prog], capture_output=True, text=True, timeout=120)
    assert p.returncode == 0, p.stderr[-2000:]
    for linha in p.stdout.strip().splitlines():
        rot, uso, carga = json.loads(linha)
        assert rot == []
        for n in NOME_FICTICIO:
            assert n not in uso.lower() and n not in carga.lower(), (n, uso[:300], carga[:300])


@pytest.mark.xfail(strict=True, reason='a carga atual (F-95) foi treinada antes do M-3 e tem nomes fictícios da sala de aula '
                   '(ana, bruno, alves...): refazer na F-103 com aula.py passando vocab=vocabulario_guardavel(mapa)')
def test_M3_carga_embutida_sem_palavra_de_valor_de_celula_dos_dados_de_teste():
    """V2.11 estendido à carga: nenhuma pista rot:/viz: da carga é palavra de valor de célula dos dados de teste v2."""
    prog = r"""
import sys, json, glob
sys.path.insert(0, %r); sys.path.insert(0, %r)
import formula as F
from test_v2_paridade import linhas_de
c = json.load(open(%r, encoding='utf-8'))
pist = {f.split(':', 1)[1] for p in ('tipo', 'data') for f in c[p] if f.startswith(('rot:', 'viz:'))}
vals = set()
for arq in glob.glob(%r):
    m = F.montar(F.preparar(linhas_de(arq)), arq)
    for g in m['grupos']:
        for cc in g['cel']: vals.update(F._tokens(str(cc[3])))
print(json.dumps(sorted(pist & vals)))
""" % (PROTO, os.path.join(RAIZ, 'tests'), os.path.join(RAIZ, 'src', 'memoria_carga.json'), os.path.join(RAIZ, 'tests', 'dados', 'v2', '*.csv'))
    subprocess.run([sys.executable, '-I', os.path.join(RAIZ, 'tests', 'gerar_dados_v2.py')], check=True, capture_output=True)
    p = subprocess.run([sys.executable, '-c', prog], capture_output=True, text=True, timeout=300)
    assert p.returncode == 0, p.stderr[-2000:]
    assert json.loads(p.stdout) == []
