"""F-104 (M-2): paridade permanente entre o cérebro do app (src/core.js) e o protótipo Python
(docs/pesquisa/descoberta-de-padroes/prototipo/), que é o que a sala de aula treina. A regra é dura: para o mesmo arquivo,
`Core.formula` e `Core.cerebro.pensar` (sem carga e com a carga) dão exatamente o que dão `formula.montar` e
`cerebro.pensar` do Python. Qualquer otimização do core tem que manter 0 diferença aqui.

Casos: os CSV de tests/dados/v2 (tests/gerar_dados_v2.py), dois casos fixos (duas chaves, ordem trocada), casos
aleatórios com semente fixa (tabela, ficha, bagunça) e tabelas LARGAS (15 a 60 colunas, com buracos), que exercitam o
alinhamento do cabeçalho (R13/R14), onde fica a otimização da F-104.
O comparador JS é tests/paridade_v2.js. Roda só em Python + Node (sem navegador)."""
import csv, datetime, io, json, glob, os, random, subprocess, sys, tempfile
from collections import Counter
import pytest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROTO = os.path.join(RAIZ, 'docs', 'pesquisa', 'descoberta-de-padroes', 'prototipo')
V2 = os.path.join(RAIZ, 'tests', 'dados', 'v2')
sys.path.insert(0, PROTO)
import formula as F, cerebro as C   # noqa: E402

CARGA = json.load(open(os.path.join(PROTO, 'memoria_carga.json'), encoding='utf-8'))


def linhas_de(caminho):
    bruto = open(caminho, 'rb').read()
    for enc in ("utf-8-sig", "cp1252", "latin1"):
        try:
            txt = bruto.decode(enc); break
        except UnicodeDecodeError:
            continue
    sep = max([",", ";", "\t", "|"], key=lambda s: txt[:20000].count(s))
    return [[c.strip() for c in l] for l in csv.reader(io.StringIO(txt), delimiter=sep)]


def referencia(nome, ls):
    mapa = F.montar(F.preparar(ls), nome)
    gs = [{'nome': g['nome'], 'tipo_maioria': g['tipo_maioria'], 'ctx': bool(g['ctx']), 'n': len(g['cel']),
           'qd': g.get('qual_data'), 'viz_perto': [list(x) for x in (g.get('viz_perto') or Counter()).most_common()],
           'codigo_de': g.get('codigo_de'), 'marcadas': len(g.get('marcadas', [])), 'aviso': g.get('aviso'),
           'preenchido': round(g.get('preenchido', 0), 6), 'valores': [c[3] for c in g['cel']]} for g in mapa['grupos']]
    r = {'registros': mapa['registros'], 'como': mapa.get('como'), 'grupos': gs, 'datas': mapa.get('datas'),
         'totais': mapa.get('totais'), 'sem_id': mapa.get('sem_id'), 'notas': mapa.get('notas'),
         'colunas_sujeira': mapa.get('colunas_sujeira'), 'rotulos_de_coluna': mapa.get('rotulos_de_coluna')}
    for k, cg in (('zero', None), ('carga', CARGA)):
        _, cs = C.pensar(None, C.Memoria(cg), mapa)
        r[k] = [{'parte': c['parte'], 'grupo': c['grupo'], 'conceito': c['conceito'], 'certeza': round(c['certeza'], 9),
                 'boca': c['boca'], 'prova': c['prova'], 'sc': c.get('senso_critico', []), 'sinais': c['sinais']} for c in cs]
    return r


def casos_fixos():
    arqs = {os.path.basename(a): linhas_de(a) for a in sorted(glob.glob(V2 + '/*.csv'))}
    cl = ["Ana", "Bruno", "Carla", "Davi", "Eva"]
    linhas = [["Pedido", "Série", "Cliente", "Valor"]]
    for i in range(30):
        linhas.append([f"OS-{1000 + i * 7}", f"QRT{3000 + i * 13:04d}X", cl[i % 5], f"{50 + i * 3},90"])
    arqs['duas_chaves.csv'] = linhas
    base = datetime.datetime(2026, 3, 2, 8, 0); linhas = [["Pedido", "Cliente", "Abertura", "Encerramento"]]
    for i in range(40):
        cedo = base + datetime.timedelta(days=i, hours=i % 5); tarde = cedo + datetime.timedelta(days=3, hours=2)
        a, e = (tarde, cedo) if i < 38 else (cedo, tarde)
        linhas.append([str(2000 + i), cl[i % 5], a.strftime("%d/%m/%Y %H:%M"), e.strftime("%d/%m/%Y %H:%M")])
    arqs['ordem_trocada.csv'] = linhas
    return arqs


POOL = ['', 'Ana', 'Bruno', 'R$ 864', '31', '10/02/2026', '1/2/26', '2026-01-01 10:00:00', '05/03/2026 14:', 'Total', 'Total:', '5', '12',
        '1,5', '3.4', 'Cliente:', 'CLIENTE: Ana', 'CLIENTE: Bia', 'Setor: Norte', 'x', 'ABC123', 'QRT0001X', '12:30', '1:05',
        'obs longa com muitas palavras aqui mesmo', 'Valor', 'Valor:', '1.234,56', 'R$ 12,30', 'Data Abertura', 'Encerramento',
        'Execução', 'Técnico', 'Previsão', 'Nascimento', '01/01/1980', '15/06/1975', 'OS-1001', 'OS-1002', 'Bloco A', '-', '***']
CAB = ['Pedido', 'Cliente', 'Abertura', 'Encerramento', 'Valor', 'Qtde', 'Obs', 'Setor', 'Início', 'Execução', 'Placa', 'Nascimento', 'Prazo']


def caso(rnd):
    """O mesmo gerador do comparador da F-95 (tabela, ficha, bagunça)."""
    k = rnd.random(); L = []
    if k < 0.5:
        cab = rnd.sample(CAB, rnd.randint(2, 7)); cols = []
        for _ in cab:
            cols.append(rnd.choice([lambda i: str(1000 + i * rnd.randint(1, 3)), lambda i: rnd.choice(['Ana', 'Bruno', 'Carla', 'Davi']),
                                    lambda i: '%02d/%02d/2026 %02d:%02d' % (rnd.randint(1, 28), rnd.randint(1, 12), rnd.randint(0, 23), rnd.choice([0, 15, 30])),
                                    lambda i: '%d,%02d' % (rnd.randint(1, 900), rnd.randint(0, 99)), lambda i: str(rnd.randint(1, 9)),
                                    lambda i: rnd.choice(POOL), lambda i: '%02d/%02d/19%02d' % (rnd.randint(1, 28), rnd.randint(1, 12), rnd.randint(40, 99))]))
        if rnd.random() < 0.3: L.append(['Relatório geral'])
        L.append(cab); n = rnd.randint(3, 40)
        for i in range(n):
            if rnd.random() < 0.05: L.append([])
            if rnd.random() < 0.05: L.append(['Total', str(i)])
            L.append([f(i) if rnd.random() > 0.05 else '' for f in cols])
        if rnd.random() < 0.3: L.append(['Total', str(n)])
        if rnd.random() < 0.2: L.append(['Emitido por sistema'])
    elif k < 0.8:
        n = rnd.randint(3, 25)
        rots = rnd.sample(['Pedido:', 'Cliente:', 'Abertura:', 'Encerramento:', 'Valor:', 'Obs:', 'Técnico:', 'Placa:'], rnd.randint(2, 6))
        for i in range(n):
            par = []
            for r in rots:
                v = {'Pedido:': str(500 + i), 'Cliente:': rnd.choice(['Ana', 'Bia', 'Caio']), 'Abertura:': '%02d/03/2026' % rnd.randint(1, 28),
                     'Encerramento:': '%02d/04/2026' % rnd.randint(1, 28), 'Valor:': 'R$ %d,%02d' % (rnd.randint(1, 999), rnd.randint(0, 99)),
                     'Obs:': rnd.choice(POOL), 'Técnico:': rnd.choice(['Zé', 'Lu']), 'Placa:': 'ABC%04d' % rnd.randint(0, 9999)}[r]
                par += [r, v]
                if len(par) >= rnd.choice([2, 4, 6]): L.append(par); par = []
            if par: L.append(par)
            if rnd.random() < 0.7: L.append([])
    else:
        for i in range(rnd.randint(0, 30)):
            L.append([rnd.choice(POOL) for _ in range(rnd.randint(0, 6))])
    return L


def caso_largo(rnd):
    """Tabela larga com cabeçalho em cima: valores repetidos entre colunas e buracos, para o custo de conteúdo (R14)."""
    nc = rnd.randint(15, 60)
    cab = [CAB[j % len(CAB)] + ('' if j < len(CAB) else ' %d' % j) for j in range(nc)]
    gera = [rnd.choice([lambda i: str(1000 + i * 7), lambda i: rnd.choice(['Ana', 'Bruno', 'Carla']),
                        lambda i: '%02d/03/2026 10:00' % rnd.randint(1, 28), lambda i: '%d,%02d' % (rnd.randint(1, 900), rnd.randint(0, 99)),
                        lambda i: str(rnd.randint(1, 9)), lambda i: rnd.choice(POOL[:12])]) for _ in range(nc)]
    L = [cab]
    for i in range(rnd.randint(8, 40)):
        L.append([f(i) if rnd.random() > rnd.choice([0.02, 0.1, 0.3]) else '' for f in gera])
    return L


def casos_aleatorios():
    arqs = {}
    for semente, qtd in ((5, 400), (7, 400), (11, 400)):
        rnd = random.Random(semente)
        for i in range(qtd):
            arqs['fuzz_%d_%d' % (semente, i)] = caso(rnd)
    rnd = random.Random(104)
    for i in range(30):
        arqs['largo_%d' % i] = caso_largo(rnd)
    return arqs


def rodar(arqs, tolera_erro_python):
    ref = {}
    for nome, ls in arqs.items():
        try:
            ref[nome] = referencia(nome, ls)
        except Exception:
            if not tolera_erro_python:
                raise
            # o Python quebrou neste caso aleatório: fica de fora (o JS só não pode quebrar, ver abaixo)
    dados = {'hoje': datetime.datetime.now().year, 'carga': CARGA, 'arqs': {k: arqs[k] for k in ref}, 'ref': ref}
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as f:
        json.dump(dados, f, ensure_ascii=False); caminho = f.name
    try:
        p = subprocess.run(['node', os.path.join(RAIZ, 'tests', 'paridade_v2.js'), RAIZ, caminho], capture_output=True, text=True, timeout=600)
    finally:
        os.unlink(caminho)
    assert p.returncode == 0, p.stderr[-2000:]
    return json.loads(p.stdout)


@pytest.fixture(scope='module', autouse=True)
def dados_v2():
    subprocess.run([sys.executable, '-I', os.path.join(RAIZ, 'tests', 'gerar_dados_v2.py')], check=True, capture_output=True)


def test_paridade_arquivos_de_teste_v2():
    arqs = casos_fixos()
    assert len(arqs) >= 50, 'faltam os dados de tests/dados/v2 (tests/gerar_dados_v2.py)'
    r = rodar(arqs, tolera_erro_python=False)
    assert r['casos'] == len(arqs)
    assert r['difs'] == 0, r['exemplos']


def test_paridade_casos_aleatorios_com_semente_fixa():
    arqs = casos_aleatorios()
    r = rodar(arqs, tolera_erro_python=True)
    assert r['casos'] >= 0.95 * len(arqs), r['casos']
    assert r['difs'] == 0, r['exemplos']
