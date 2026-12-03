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
    L = [['Pedido', 'Visita em', 'Cliente']]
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
    assert r['rot'] == ['Pedido', 'Visita em', 'Cliente'], r
    uso = json.loads(r['uso'])
    assert 'rot:visita' in uso['data'] and 'rot:pedido' in uso['tipo'], r['uso']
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
# F-106: palavra de rótulo genérico (lista permitida) pode coincidir com valor de célula ('Cliente 7'); o que não pode é nome
lista = set(json.load(open(%r, encoding='utf-8'))['rotulos_genericos'])
print(json.dumps(sorted((pist & vals) - lista)))
""" % (PROTO, os.path.join(RAIZ, 'tests'), os.path.join(RAIZ, 'src', 'memoria_carga.json'), os.path.join(RAIZ, 'tests', 'dados', 'v2', '*.csv'), os.path.join(RAIZ, 'src', 'livro_de_conceitos.json'))
    subprocess.run([sys.executable, '-I', os.path.join(RAIZ, 'tests', 'gerar_dados_v2.py')], check=True, capture_output=True)
    p = subprocess.run([sys.executable, '-c', prog], capture_output=True, text=True, timeout=300)
    assert p.returncode == 0, p.stderr[-2000:]
    assert json.loads(p.stdout) == []


# ---------------- B-1 / B-2 build ----------------
def build_em_copia(tmp, mexer_carga=None, mexer_livro=None):
    """Roda o build.py numa cópia (build.py + src/) com a carga/livro alterados; devolve (returncode, saída, index.html)."""
    dst = os.path.join(tmp, 'r')
    shutil.copytree(os.path.join(RAIZ, 'src'), os.path.join(dst, 'src'))
    shutil.copy(os.path.join(RAIZ, 'build.py'), dst)
    shutil.copytree(os.path.join(RAIZ, 'fontes'), os.path.join(dst, 'fontes'))   # F-144: o build embute as fontes
    for nome, mexer in (('memoria_carga.json', mexer_carga), ('livro_de_conceitos.json', mexer_livro)):
        if mexer:
            cam = os.path.join(dst, 'src', nome)
            txt = mexer(open(cam, encoding='utf-8').read())
            open(cam, 'w', encoding='utf-8').write(txt)
    p = subprocess.run([sys.executable, '-I', os.path.join(dst, 'build.py')], capture_output=True, text=True, timeout=120)
    idx = os.path.join(dst, 'index.html')
    return p.returncode, p.stdout + p.stderr, (open(idx, encoding='utf-8').read() if p.returncode == 0 and os.path.exists(idx) else None)


def carga_e_livro_do_index(html):
    """Lê, do index.html, os textos embutidos CARGA_TXT e LIVRO_TXT (avaliados pelo próprio JS) e confere o hash da CSP."""
    m = re.search(r"<script>(.*?)</script>\s*</body>", html, re.S) or re.search(r"<script>(.*)</script>", html, re.S)
    script = m.group(1)
    import base64, hashlib
    h = base64.b64encode(hashlib.sha256(script.encode('utf-8')).digest()).decode()
    linha = next(l for l in script.splitlines() if 'var CARGA_TXT = ' in l)
    js = linha + "\nconsole.log(JSON.stringify([CARGA_TXT, LIVRO_TXT]));"
    # F-138: por arquivo, como o test_f107.node (a linha com a carga e o livro passa dos 128 KB que o Linux aceita num argumento)
    import tempfile
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
        f.write(js)
    try:
        p = subprocess.run(['node', f.name], capture_output=True, text=True, timeout=60)
    finally:
        os.unlink(f.name)
    assert p.returncode == 0, p.stderr[-1000:]
    carga, livro = json.loads(p.stdout)
    return json.loads(carga), json.loads(livro), ("'sha256-%s'" % h) in html


@pytest.mark.parametrize('troca', ['NaN', 'Infinity', '-Infinity', 'true'])
def test_B1_build_recusa_carga_com_forca_nan_infinity_ou_bool(tmp_path, troca):
    def mexer(txt):
        c = json.loads(txt); f = next(iter(c['tipo'])); k = next(iter(c['tipo'][f]))
        return json.dumps(c, ensure_ascii=False).replace('"%s": {"%s": %s' % (f, k, json.dumps(c['tipo'][f][k])), '"%s": {"%s": %s' % (f, k, troca), 1)
    rc, saida, _ = build_em_copia(str(tmp_path), mexer_carga=mexer)
    assert rc != 0, f'o build aceitou força {troca}: {saida[-300:]}'


@pytest.mark.parametrize('campo,valor', [('versao', -1), ('versao', 1.5), ('aulas', True)])
def test_B1_build_recusa_versao_ou_aulas_que_nao_sao_inteiros(tmp_path, campo, valor):
    def mexer(txt):
        c = json.loads(txt); c[campo] = valor; return json.dumps(c, ensure_ascii=False)
    rc, saida, _ = build_em_copia(str(tmp_path), mexer_carga=mexer)
    assert rc != 0, f'o build aceitou {campo}={valor!r}'


def test_B1_build_normal_embute_a_carga_inteira_e_o_hash_bate(tmp_path):
    rc, saida, html = build_em_copia(str(tmp_path))
    assert rc == 0, saida
    carga, livro, hash_ok = carga_e_livro_do_index(html)
    assert carga == json.load(open(os.path.join(RAIZ, 'src', 'memoria_carga.json'), encoding='utf-8'))
    assert livro == json.load(open(os.path.join(RAIZ, 'src', 'livro_de_conceitos.json'), encoding='utf-8'))
    assert hash_ok


def test_B2_marcadores_dentro_da_carga_e_do_livro_nao_quebram_o_literal_nem_a_csp(tmp_path):
    def mexer_carga(txt):
        c = json.loads(txt); c['tipo']['regra:/*LIVRO*/null'] = {'Texto': 0.5}; c['tipo']["regra:'/*CSPHASH*/"] = {'Texto': 0.5}
        return json.dumps(c, ensure_ascii=False)
    def mexer_livro(txt):
        l = json.loads(txt); l['nota_de_teste'] = "/*CSPHASH*/ /*CARGA*/null */ </script> '"; return json.dumps(l, ensure_ascii=False)
    rc, saida, html = build_em_copia(str(tmp_path), mexer_carga=mexer_carga, mexer_livro=mexer_livro)
    assert rc == 0, saida
    carga, livro, hash_ok = carga_e_livro_do_index(html)
    assert carga['tipo']['regra:/*LIVRO*/null'] == {'Texto': 0.5} and "regra:'/*CSPHASH*/" in carga['tipo']
    assert livro['nota_de_teste'].startswith('/*CSPHASH*/')
    assert hash_ok, 'o hash da CSP não bate com o script embutido'


# ---------------- B-3 cargaValida ----------------
def test_B3_carga_valida_recusa_versao_aulas_ruins_conceito_fora_do_livro_e_carga_enorme():
    r = node(r"""
      const ok = { versao: 1, aulas: 2, tipo: { 'regra:Texto': { 'Texto': 1 } }, data: { 'regra:Outra': { 'Outra': 1 } } };
      const com = (k, v) => Object.assign({}, ok, { [k]: v });
      const muitas = {}; for (let i = 0; i < 50001; i++) muitas['rot:p' + i] = { 'Texto': 1 };
      saida({
        boa: Core.cerebro.cargaValida(ok),
        ruins: [com('versao', NaN), com('versao', -1), com('versao', Infinity), com('aulas', 1.5), com('aulas', -2),
                com('tipo', { 'rot:x': JSON.parse('{"__proto__": 1}') }), com('tipo', { 'rot:x': { 'Inventado': 1 } }),
                com('data', { 'rot:x': { 'Texto': 1 } }), com('tipo', muitas), 'x'.repeat(21 * 1024 * 1024)]
          .map(c => Core.cerebro.cargaValida(c)),
        nanTexto: Core.cerebro.cargaValida('{"versao": NaN, "tipo": {"a": {"Texto": 1}}, "data": {"a": {"Outra": 1}}}'),
        embutida: Core.cerebro.carga() });""", timeout=120)
    assert r['boa'] is True
    assert r['ruins'] == [False] * 10, r['ruins']
    assert r['nanTexto'] is False
    assert r['embutida']['embutida'] is True and r['embutida']['versao'] == json.load(open(os.path.join(RAIZ, 'src', 'memoria_carga.json')))['versao']


# ---------------- B-4 guardar ----------------
def test_B4_guardar_confere_conceito_e_forca():
    r = node(GUARDAR_TUDO.replace('function guardaTudo', 'function _nao_usado') + r"""
      const L = [['Pedido', 'Visita em', 'Cliente']];
      for (let i = 0; i < 10; i++) L.push([String(100 + i), String(10 + i) + '/03/2026', ['Ana', 'Bia'][i % 2]]);
      const m = Core.formula(L, 'a.csv'), c = Core.cerebro.pensar(m, { carga: null, hoje: 2026 }).find(x => x.parte === 'data');
      const g = (con, certo) => JSON.stringify(Core.cerebro.guardar({}, con, certo, true, m));
      const bom = JSON.parse(g(c, 'Nascimento'));
      saida({
        proto: g(c, '__proto__'), fora: g(c, 'Inventado'), tipoNaData: g(c, 'Texto'),
        conceitoRuim: g(Object.assign({}, c, { conceito: '__proto__' }), 'Nascimento'),
        forcaTexto: JSON.parse(g(Object.assign({}, c, { sinais: { 'rot:visita': '1' } }), 'Nascimento')),
        forcaInf: JSON.parse(g(Object.assign({}, c, { sinais: { 'rot:visita': Infinity } }), 'Nascimento')),
        bom: bom, proprio: Object.prototype.hasOwnProperty.call(bom.data['rot:visita'], 'Nascimento'),
        poluiu: ({}).polluted !== undefined || Object.prototype.hasOwnProperty('0') });""")
    for k in ('proto', 'fora', 'tipoNaData', 'conceitoRuim'):
        assert r[k] == '{}', (k, r[k])
    assert r['forcaTexto'].get('data', {}) == {} and r['forcaInf'].get('data', {}) == {}, r
    assert r['proprio'] and r['bom']['data']['rot:visita']['Nascimento'][0] > 0, r['bom']
    assert not r['poluiu']
