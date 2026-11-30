"""Monta o index.html: src/app.html + src/core.js + src/app.js num único script embutido (/*CORE*/).
V2 (F-95): a carga de fora do cérebro (src/memoria_carga.json, gerada na sala de aula) e o livro de conceitos
(src/livro_de_conceitos.json) entram no core como texto JSON (marcadores /*CARGA*/ e /*LIVRO*/), lidos com JSON.parse.
A versão (VERSAO) e o hash do script para a CSP saem do próprio conteúdo."""
import base64, hashlib, json
from pathlib import Path
raiz = Path(__file__).parent


def json_embutido(nome, checar):
    """JSON do src/ compactado e virado literal de texto JS seguro dentro de <script> (sem '<', sem U+2028/2029)."""
    dados = json.loads((raiz / 'src' / nome).read_text(encoding='utf-8'))
    assert checar(dados), f'src/{nome} com formato errado: o build não segue'
    txt = json.dumps(dados, ensure_ascii=False, separators=(',', ':'))
    lit = txt.replace('\\', '\\\\').replace("'", "\\'")             # aspas simples: o JSON quase não precisa de escape
    lit = lit.replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    assert '\n' not in lit and '\r' not in lit
    return "'" + lit + "'"


eh = lambda o: isinstance(o, dict)
carga = json_embutido('memoria_carga.json', lambda c: eh(c) and all(
    eh(c.get(p)) and c[p] and all(eh(cs) and all(isinstance(w, (int, float)) for w in cs.values()) for cs in c[p].values())
    for p in ('tipo', 'data')))
livro = json_embutido('livro_de_conceitos.json', lambda l: eh(l) and eh(l.get('tipos_de_campo')) and eh(l.get('tipos_de_data'))
                      and isinstance(l.get('ordem_natural_das_datas'), list))
app = (raiz / 'src/app.html').read_text(encoding='utf-8')
core = '\n'.join(l for l in (raiz / 'src/core.js').read_text(encoding='utf-8').splitlines() if 'module.exports' not in l)
assert core.count('/*CARGA*/null') == 1 and core.count('/*LIVRO*/null') == 1, 'marcadores /*CARGA*/ e /*LIVRO*/ precisam aparecer uma vez'
core = core.replace('/*CARGA*/null', carga).replace('/*LIVRO*/null', livro)
js = (raiz / 'src/app.js').read_text(encoding='utf-8')
assert app.count('/*CORE*/') == 1, 'marcador /*CORE*/ precisa aparecer uma vez'
versao = hashlib.sha256((core + js + app).encode()).hexdigest()[:10]
script = core + '\nconst VERSAO = "' + versao + '";\n' + js
h = base64.b64encode(hashlib.sha256(script.encode('utf-8')).digest()).decode()
out = app.replace('/*CORE*/', script).replace('/*CSPHASH*/', h)
(raiz / 'index.html').write_text(out, encoding='utf-8')
print('index.html gerado, versão', versao)
