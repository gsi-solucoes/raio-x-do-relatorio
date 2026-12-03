"""Monta o index.html: src/app.html + src/core.js + src/app.js num único script embutido (/*CORE*/).
V2 (F-95): a carga de fora do cérebro (src/memoria_carga.json, gerada na sala de aula) e o livro de conceitos
(src/livro_de_conceitos.json) entram no core como texto JSON (marcadores /*CARGA*/ e /*LIVRO*/), lidos com JSON.parse.
A versão (VERSAO) e o hash do script para a CSP saem do próprio conteúdo."""
import base64, hashlib, json, math, re
from pathlib import Path
raiz = Path(__file__).parent


def sem_constante(nome):
    raise ValueError(f'{nome} não é JSON válido no navegador')    # F-104 (B-1): NaN, Infinity e -Infinity param o build


def json_embutido(nome, checar):
    """JSON do src/ compactado e virado literal de texto JS seguro dentro de <script> (sem '<', sem '/', sem U+2028/2029)."""
    dados = json.loads((raiz / 'src' / nome).read_text(encoding='utf-8'), parse_constant=sem_constante)
    assert checar(dados), f'src/{nome} com formato errado: o build não segue'
    txt = json.dumps(dados, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    lit = txt.replace('\\', '\\\\').replace("'", "\\'")             # aspas simples: o JSON quase não precisa de escape
    lit = lit.replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    lit = lit.replace('/', '\\/')                                   # F-104 (B-2): nenhum /* (marcador ou comentário) no literal
    assert '\n' not in lit and '\r' not in lit
    return "'" + lit + "'"


eh = lambda o: isinstance(o, dict)
forca = lambda w: type(w) in (int, float) and math.isfinite(w)          # F-104 (B-1): bool não é força
inteiro = lambda c, k: k not in c or (type(c[k]) is int and c[k] >= 0)  # versao e aulas: inteiros >= 0
livro = json_embutido('livro_de_conceitos.json', lambda l: eh(l) and eh(l.get('tipos_de_campo')) and eh(l.get('tipos_de_data'))
                      and isinstance(l.get('ordem_natural_das_datas'), list)
                      and isinstance(l.get('rotulos_genericos'), list) and all(type(x) is str for x in l['rotulos_genericos']))
# F-106 (M-4): lista permitida das palavras que a carga pode levar como pista rot:/viz: (nunca nome de pessoa)
GENERICOS = set(json.loads((raiz / 'src' / 'livro_de_conceitos.json').read_text(encoding='utf-8'))['rotulos_genericos'])
pista_ok = lambda f: not f.startswith(('rot:', 'viz:')) or f.split(':', 1)[1] in GENERICOS
carga = json_embutido('memoria_carga.json', lambda c: eh(c) and inteiro(c, 'versao') and inteiro(c, 'aulas') and all(
    eh(c.get(p)) and c[p] and all(pista_ok(f) and eh(cs) and all(forca(w) for w in cs.values()) for f, cs in c[p].items())
    for p in ('tipo', 'data')))
# F-131 (V2.19 E19d, ⚖️ D-217): recorte do OpenWordNet-PT (família de palavras), até 300 palavras, com fonte e licença
familias = json_embutido('familias_de_palavras.json', lambda d: eh(d) and 'OpenWordNet-PT' in str(d.get('fonte')) and d.get('licenca') == 'CC BY-SA 3.0'
                         and isinstance(d.get('familias'), list) and all(isinstance(f, list) and len(f) >= 2 and all(type(w) is str for w in f) for f in d['familias'])
                         and len({w for f in d['familias'] for w in f}) <= 300)
app = (raiz / 'src/app.html').read_text(encoding='utf-8')
# F-144: fontes embutidas (OFL, subconjunto latin, woff2 do @fontsource), base64 num @font-face: o app é offline, nada de Google Fonts
FONTES = [('Inter', w, f'inter-latin-{w}-normal.woff2') for w in (400, 500, 600, 700, 800)] + \
         [('Space Grotesk', w, f'space-grotesk-latin-{w}-normal.woff2') for w in (500, 700)]
# o texto base64 pode, por acaso, conter um termo que os testes proíbem (tests/termos_proibidos.txt, sem diferenciar maiúsculas):
# quebra a sequência com "\<nova linha>", que dentro de aspas do CSS some e não muda o dado
TERMOS = [t.strip().lower() for t in (raiz / 'tests/termos_proibidos.txt').read_text(encoding='utf-8').splitlines() if t.strip()] \
    if (raiz / 'tests/termos_proibidos.txt').exists() else ['hev']


def face(n, w, a):
    b = base64.b64encode((raiz / 'fontes' / a).read_bytes()).decode()
    pos = [m.start() + 1 for t in TERMOS for m in re.finditer(re.escape(t), b.lower())]
    for k in sorted(set(pos), reverse=True):
        b = b[:k] + '\\\n' + b[k:]
    return "@font-face{font-family:'%s';font-style:normal;font-weight:%d;font-display:swap;src:url(\"data:font/woff2;base64,%s\") format('woff2')}" % (n, w, b)


faces = ''.join(face(n, w, a) for n, w, a in FONTES)
assert not [t for t in TERMOS if t in faces.lower()], 'termo proibido dentro das fontes embutidas'
assert app.count('/*FONTES*/') == 1, 'marcador /*FONTES*/ precisa aparecer uma vez no src/app.html'
app = app.replace('/*FONTES*/', faces)
core = '\n'.join(l for l in (raiz / 'src/core.js').read_text(encoding='utf-8').splitlines() if 'module.exports' not in l)
assert all(core.count('/*%s*/null' % k) == 1 for k in ('CARGA', 'LIVRO', 'FAMILIAS')), 'marcadores /*CARGA*/, /*LIVRO*/ e /*FAMILIAS*/ precisam aparecer uma vez'
core = re.sub(r'/\*(CARGA|LIVRO|FAMILIAS)\*/null', lambda m: {'CARGA': carga, 'LIVRO': livro, 'FAMILIAS': familias}[m.group(1)], core)   # uma passada só (B-2)
assert '/*CARGA*/' not in core and '/*LIVRO*/' not in core and '/*FAMILIAS*/' not in core
js = (raiz / 'src/app.js').read_text(encoding='utf-8')
assert app.count('/*CORE*/') == 1 and app.count('/*CSPHASH*/') == 1, 'marcadores /*CORE*/ e /*CSPHASH*/ precisam aparecer uma vez'
versao = hashlib.sha256((core + js + app).encode()).hexdigest()[:10]
import datetime as _dt
data_v = (_dt.datetime.now(_dt.timezone.utc) - _dt.timedelta(hours=3)).strftime('%d/%m/%Y %Hh%M')   # F-90: data/hora da versão (Brasília)
script = core + '\nconst VERSAO = "' + versao + '", VERSAO_DATA = "' + data_v + '";\n' + js
h = base64.b64encode(hashlib.sha256(script.encode('utf-8')).digest()).decode()
assert '/*CSPHASH*/' not in script and '/*CORE*/' not in script, 'o script não pode ter marcador do app.html'
out = re.sub(r'/\*(CORE|CSPHASH)\*/', lambda m: script if m.group(1) == 'CORE' else h, app)      # uma passada só (B-2)
(raiz / 'index.html').write_text(out, encoding='utf-8')
print('index.html gerado, versão', versao)
# F-135 (revisão F-102, B-3): o cache do OCR no aparelho leva no nome a "impressão" dos arquivos de vendor/ocr/ (SHA256.txt).
# Mudou um arquivo de idioma ou do leitor -> nome novo -> o sw.js apaga o cache velho na ativação e baixa de novo.
if (raiz / 'sw.js').exists() and (raiz / 'vendor/ocr/SHA256.txt').exists():   # cópia parcial do projeto (testes do build): pula
    sw = (raiz / 'sw.js').read_text(encoding='utf-8')
    ocr_v = 'raiox-ocr-' + hashlib.sha256((raiz / 'vendor/ocr/SHA256.txt').read_bytes()).hexdigest()[:10]
    assert len(re.findall(r"OCR = 'raiox-ocr-[0-9a-z-]*'", sw)) == 1, "sw.js precisa de OCR = 'raiox-ocr-…' uma vez"
    sw2 = re.sub(r"OCR = 'raiox-ocr-[0-9a-z-]*'", "OCR = '" + ocr_v + "'", sw)
    if sw2 != sw:
        (raiz / 'sw.js').write_text(sw2, encoding='utf-8')
    print('sw.js: cache do OCR', ocr_v)
