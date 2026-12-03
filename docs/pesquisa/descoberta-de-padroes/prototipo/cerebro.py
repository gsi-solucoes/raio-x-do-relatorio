"""CÉREBRO do Raio X — prova no protótipo (F-93, concepção V2 seções 2 e 3).

As partes (concepção V2, "Como o cérebro funciona"):
  Olhos       formula.montar: abre o arquivo e faz o mapa (grupos/colunas, vizinhos, linha do tempo). Não decide.
  Neurônios   neuronios_tipo / neuronios_data: cada um olha UMA pista e dá um sinal (0 a 1).
              As 23 regras da fórmula entram como um neurônio ("regra:X"): o cérebro começa sabendo o que elas sabem.
  Ligações    Memoria.peso(f, conceito): força de cada pista para cada conclusão. O aprendizado mora aqui.
  Lembrar     só busca as ligações das pistas que acenderam (carga de fora + uso).
  Raciocínio  soma sinal × força; a certeza é a fatia do primeiro colocado (softmax).
  Senso crítico  confere com as provas (datas: uma por papel, ordem no tempo). Se não bate, pensa de novo.
  Boca        certeza >= limiar → "Já identifiquei sozinho"; abaixo → "Preciso da sua ajuda" (com a conclusão pronta).
  Memória     longa = carga de fora (sala de aula) + uso (o que a pessoa confirmou, firme; o que ele concluiu sozinho,
              provisório com peso menor). Curta = o arquivo de agora (papéis de data já usados).
  Escola      aprender(): exercício com gabarito ajusta as ligações (fica na oficina: gsi-oficina/sala-de-aula/).

Sem IA de fora, sem rede, sem nada do caso de origem. Só Python padrão (o mesmo desenho vai para JavaScript no app).
"""
import json, os, re, math, copy, sys
from collections import Counter, defaultdict

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import formula as F

LIVRO = json.load(open(os.path.join(AQUI, 'livro_de_conceitos.json'), encoding='utf-8'))
TIPOS = list(LIVRO['tipos_de_campo'])
PAPEIS = list(LIVRO['tipos_de_data'])
ORDEM = {p: i for i, p in enumerate(LIVRO['ordem_natural_das_datas'])}
LIMIAR = LIVRO['limiar_de_certeza']
PESO_REGRA = 4.0          # o neurônio das regras começa forte: no dia zero o cérebro concorda com a fórmula
PESO_RAIZ = 1.0           # raiz do livro de conceitos → papel da data
FIRME_MIN, FIRME_TETO = 1.0, 3.0   # F-136: correção firme da pessoa (soma sinal × força) que passa à frente da escola
PROVISORIO = 0.3          # lembrança do que ele concluiu sozinho, até alguém conferir
CONF_REGRA = {'alta': 1.0, 'média': 0.6, 'baixa': 0.3}

VAZIAS = set(LIVRO.get('palavras_vazias', []))
# F-106 (M-4): LISTA PERMITIDA das palavras que a memória (uso e carga) pode guardar como pista rot:/viz:. Vem do livro de
# conceitos ("rotulos_genericos"): rótulos genéricos de negócio, nunca nome de pessoa. Fora dela, nada de rot:/viz: é guardado.
GENERICOS = frozenset(LIVRO.get('rotulos_genericos', []))
def tokens(t):
    return [tk for tk in F._tokens(t or '') if tk not in VAZIAS]

def raiz_de(tk):
    for papel, raizes in LIVRO['tipos_de_data'].items():
        for r in raizes:
            if tk.startswith(r) or (len(tk) <= 4 and r.startswith(tk)): return r, papel
    return None, None

def sem_nome(g):
    return (g['nome'] or '').startswith('Grupo ') and 'sem nome' in (g['nome'] or '')

# ---------------- NEURÔNIOS ----------------
def neuronios_tipo(g, total):
    vals = [c[3] for c in g['cel']]; n = len(vals); dist = len(set(vals))
    s = {'regra:' + F.sugerir_tipo(g, total): 1.0, 'cara:' + str(g['tipo_maioria']): 1.0}
    r = dist / n if n else 0
    s['repete:' + ('nunca' if r >= .95 else 'quase_nunca' if r >= .9 else 'pouco' if r > .5 else 'muito')] = 1.0
    s['preenche:' + ('sempre' if n >= .9 * total else 'metade' if n >= .5 * total else 'pouco')] = 1.0
    if any(re.search(r'\d[.,]\d', v) for v in vals): s['tem_decimal'] = 1.0
    if n and all(re.search(r',\d{2}$', v) for v in vals): s['centavos'] = 1.0
    if g.get('codigo_de'): s['apelido_de_categoria'] = 1.0
    if not sem_nome(g):
        for tk in tokens(g['nome']): s['rot:' + tk] = 1.0
    else: s['sem_rotulo'] = 1.0
    for v, _ in (g.get('viz_perto') or Counter()).most_common(2):
        for tk in tokens(v): s['viz:' + tk] = max(s.get('viz:' + tk, 0), 0.5)
    return s

def _linha_do_tempo(nome, notas):
    antes = [n for n in notas if n['antes'] == nome]; depois = [n for n in notas if n['depois'] == nome]
    s = {}
    if antes and not depois: s['tempo:a_mais_antiga'] = 1.0
    if depois and not antes: s['tempo:a_mais_recente'] = 1.0
    if antes and depois: s['tempo:no_meio'] = 1.0
    if any(n['seg'] <= 86400 for n in antes): s['tempo:comeco_de_par_curto'] = 1.0
    if any(n['seg'] <= 86400 for n in depois): s['tempo:fim_de_par_curto'] = 1.0
    if not antes and not depois: s['tempo:sem_par'] = 1.0
    return s

def _datas_por_registro(g):
    d = {}
    for c in g['cel']:
        dt = F.para_data(c[3])
        if dt: d.setdefault(c[0], dt)
    return d

def neuronios_tempo(datas):
    """Linha do tempo entre as datas do mesmo arquivo: décadas antes (nascimento), ordem misturada (previsão/prazo)."""
    por = {g['nome']: _datas_por_registro(g) for g in datas}; out = {g['nome']: {} for g in datas}
    for a in datas:
        for b in datas:
            if a is b: continue
            A, B = por[a['nome']], por[b['nome']]; com = [r for r in A if r in B]
            if len(com) < 5: continue
            dif = sorted((B[r] - A[r]).days for r in com); med = dif[len(dif) // 2]
            fr = sum(1 for x in dif if x >= 0) / len(dif)
            if med >= 3650: out[a['nome']]['tempo:decadas_antes_de_outra'] = 1.0
            if 0.1 < fr < 0.9: out[a['nome']]['tempo:ordem_misturada_com_outra'] = 1.0
    return out

def neuronios_data(g, notas):
    q = g.get('qual_data') or {'sig': '?', 'conf': 'baixa'}
    s = {'regra:' + q['sig']: CONF_REGRA.get(q['conf'], 0.3)}
    if not sem_nome(g):
        for tk in tokens(g['nome']):
            r, _ = raiz_de(tk); s[('raiz:' + r) if r else ('rot:' + tk)] = 1.0
    else: s['sem_rotulo'] = 1.0
    for v, _ in (g.get('viz_perto') or Counter()).most_common(2):
        for tk in tokens(v):
            r, _ = raiz_de(tk); f = ('vizraiz:' + r) if r else ('viz:' + tk)
            s[f] = max(s.get(f, 0), 0.5)
    if any(F._bate(F._tokens(v), F.SERVICO) for v in (g.get('viz_todos') or {})): s['servico_perto'] = 1.0
    s.update(_linha_do_tempo(g['nome'], notas))
    anos = sorted(d.year for d in _datas_por_registro(g).values())
    if anos:                                   # cara do valor: o ano diz muito (nascimento fica décadas atrás)
        med = anos[len(anos) // 2]; hoje = F.datetime.now().year
        s['ano:decadas_atras' if med <= hoje - 15 else 'ano:recente'] = 1.0
    return s

# ---------------- O QUE A MEMÓRIA PODE GUARDAR (F-104, M-3) ----------------
def vocabulario_guardavel(mapa):
    """Palavras dos RÓTULOS DE COLUNA do arquivo (mapa['rotulos_de_coluna'], da fórmula) que estão na LISTA PERMITIDA
    (GENERICOS, F-106 M-4), menos qualquer palavra que apareça em valor de célula de algum grupo. Título de bloco (pode ser
    nome de cliente), valores e nome de pessoa em rótulo de tabela cruzada nunca entram (V2.11). Sem cache: sempre do mapa atual."""
    v = {tk for r in (mapa or {}).get('rotulos_de_coluna') or [] for tk in tokens(r)} & GENERICOS
    for g in (mapa or {}).get('grupos', []):
        if not v: break
        for c in g['cel']: v.difference_update(F._tokens(str(c[3])))
    return v

def guardavel(f, vocab):
    """rot:/viz: só com palavra do vocabulário (vocab None = nenhuma) E da lista permitida; as demais pistas não são palavra do arquivo."""
    if f.startswith(('rot:', 'viz:')):
        w = f.split(':', 1)[1]
        return vocab is not None and w in vocab and w in GENERICOS
    return True

def pista_permitida(f):
    """Pista de carga: rot:/viz: só com palavra da lista permitida (F-106); as demais não levam palavra do arquivo."""
    return not f.startswith(('rot:', 'viz:')) or f.split(':', 1)[1] in GENERICOS

# ---------------- MEMÓRIA (ligações) ----------------
class Memoria:
    """Longa: 'fora' (carga da sala de aula) + 'uso' (no aparelho). Curta: dentro de pensar()."""
    def __init__(self, carga=None):
        self.fora = {'tipo': defaultdict(dict), 'data': defaultdict(dict)}
        self.uso = {'tipo': defaultdict(dict), 'data': defaultdict(dict)}   # f -> conceito -> [peso, firme]
        for t in TIPOS: self.fora['tipo']['regra:' + t][t] = PESO_REGRA
        for p in PAPEIS: self.fora['data']['regra:' + p][p] = PESO_REGRA
        for p, raizes in LIVRO['tipos_de_data'].items():
            for r in raizes: self.fora['data']['raiz:' + r][p] = PESO_RAIZ
        self.aulas = 0
        if carga: self.carregar(carga)

    def peso(self, parte, f, c):
        w = self.fora[parte].get(f, {}).get(c, 0.0)
        u = self.uso[parte].get(f, {}).get(c)
        if u: w += u[0] * (1.0 if u[1] else PROVISORIO)
        return w

    def lembrar(self, parte, sinais):          # só o que serve para estas pistas
        cands = TIPOS if parte == 'tipo' else PAPEIS
        placar = {c: sum(sv * self.peso(parte, f, c) for f, sv in sinais.items()) for c in cands}
        # F-136 (⚖️ D-244, concepção V2: "a correção da pessoa vale"): resposta FIRME da pessoa nestas mesmas pistas fica acima
        # da melhor da escola, com margem que cresce com as correções (teto FIRME_TETO). Sem isso a carga, que só cresce com as
        # aulas, passava por cima da correção e o oráculo D reprovava quase toda aula. "Apagar o que aprendeu" desfaz.
        firme = {}
        for f, sv in sinais.items():
            if sv <= 0: continue
            for c, u in self.uso[parte].get(f, {}).items():
                if u[1] and u[0] > 0 and c in placar: firme[c] = firme.get(c, 0.0) + sv * u[0]
        if firme:
            c, v = max(firme.items(), key=lambda kv: (kv[1], kv[0]))
            if v >= FIRME_MIN:
                outros = [w for k, w in placar.items() if k != c]
                placar[c] = max(placar[c], (max(outros) if outros else 0.0) + min(v, FIRME_TETO))
        return placar

    # Escola: exercício com gabarito ajusta as ligações da carga de fora
    def aprender(self, parte, sinais, certo, achou, certeza, taxa=None, vocab=None):
        taxa = taxa if taxa is not None else float(os.environ.get("CEREBRO_TAXA", "0.5"))
        """Correção proporcional: cada ligação muda na medida do quanto a certeza errou (o certo sobe, os outros descem).
        F-104 (M-3): rot:/viz: só entram na carga se a palavra está em vocab = vocabulario_guardavel(mapa) do arquivo."""
        W = self.fora[parte]
        _, prob = _decidir(self.lembrar(parte, sinais))
        for f, sv in sinais.items():
            if not guardavel(f, vocab): continue
            for c, p in prob.items():
                d = taxa * sv * ((1.0 if c == certo else 0.0) - p)
                if abs(d) > 1e-4: W[f][c] = W[f].get(c, 0) + d
        if achou != certo: return 'errou'
        return 'acertou com dúvida' if certeza < LIMIAR else 'acertou'

    # Uso: a pessoa confirmou ou corrigiu (firme) / ele concluiu sozinho (provisório)
    def guardar(self, parte, sinais, certo, achou, pela_pessoa, vocab=None):
        """Guarda o que vale para ESTE vocabulário (rótulo e vizinhos), não as pistas gerais (essas são da escola).
        F-104 (M-3): rot:/viz: só com palavra de vocab = vocabulario_guardavel(mapa) do arquivo."""
        for p in ('tipo', 'data'):                         # F-96 (B-6): uso antigo com rot:/viz: fora da lista permitida é descartado
            for f in [f for f in self.uso[p] if not pista_permitida(f)]: del self.uso[p][f]
        U = self.uso[parte]
        for f, sv in sinais.items():
            if not f.startswith(('rot:', 'raiz:', 'viz:', 'vizraiz:')) or not guardavel(f, vocab): continue
            e = U[f].setdefault(certo, [0.0, False])
            e[0] += sv; e[1] = e[1] or pela_pessoa
            if pela_pessoa and achou != certo:
                e2 = U[f].setdefault(achou, [0.0, True]); e2[0] -= 0.5 * sv; e2[1] = True

    def vista_do_arquivo(self, mapa):
        """F-96 (B-6, D-112): o uso do momento ignora rot:/viz: cuja palavra aparece em célula deste arquivo (sem apagar nada do uso)."""
        palavras = {f.split(':', 1)[1] for p in ('tipo', 'data') for f in self.uso[p] if f.startswith(('rot:', 'viz:'))}
        if not palavras or not mapa: return self
        em_celula = set()
        for g in mapa.get('grupos', []):
            for c in g['cel']: em_celula.update(F._tokens(str(c[3])))
        if not (palavras & em_celula): return self
        v = copy.copy(self)
        v.uso = {p: defaultdict(dict, {f: cs for f, cs in self.uso[p].items() if not (f.startswith(('rot:', 'viz:')) and f.split(':', 1)[1] in em_celula)}) for p in ('tipo', 'data')}
        return v

    def apagar_o_que_aprendeu(self):
        self.uso = {'tipo': defaultdict(dict), 'data': defaultdict(dict)}

    def para_json(self):
        limpa = lambda W: {f: {c: round(w, 3) for c, w in cs.items() if abs(w) >= 0.001} for f, cs in W.items() if any(abs(w) >= 0.001 for w in cs.values())}
        return {'versao': 1, 'aulas': self.aulas, 'tipo': limpa(self.fora['tipo']), 'data': limpa(self.fora['data'])}

    def carregar(self, carga):
        self.aulas = carga.get('aulas', 0)
        for parte in ('tipo', 'data'):
            # F-106 (M-4): pista rot:/viz: fora da lista permitida é descartada (carga antiga com nome de pessoa)
            self.fora[parte] = defaultdict(dict, {f: dict(cs) for f, cs in carga.get(parte, {}).items() if pista_permitida(f)})

# ---------------- RACIOCÍNIO, SENSO CRÍTICO, BOCA ----------------
def _decidir(placar):
    ordem = sorted(placar.items(), key=lambda kv: -kv[1])
    m = max(placar.values()); ex = {c: math.exp(v - m) for c, v in placar.items()}; tot = sum(ex.values())
    return ordem, {c: ex[c] / tot for c in placar}

def _prova(mem, parte, sinais, conceito):
    contrib = sorted(((sv * mem.peso(parte, f, conceito), f) for f, sv in sinais.items()), reverse=True)
    return [f for v, f in contrib if v > 0][:3]

def pensar(caminho, mem, mapa=None):
    """Age → lembra → pensa → confere → entrega. Devolve o mapa (olhos) e as conclusões."""
    if mapa is None: mapa = F.montar(F.ler(caminho)[0], caminho)                  # Olhos
    total = mapa['registros']; notas = mapa.get('datas', [])
    mem = mem.vista_do_arquivo(mapa)                                            # B-6: uso sem palavra que é valor de célula
    out = []
    for g in mapa['grupos']:
        if g['ctx'] or not g['cel']: continue
        s = neuronios_tipo(g, total)                                            # Neurônios
        placar = mem.lembrar('tipo', s)                                         # Lembrar
        ordem, prob = _decidir(placar)                                          # Raciocínio
        c = ordem[0][0]
        out.append({'grupo': g['nome'], 'parte': 'tipo', 'conceito': c, 'certeza': prob[c], 'sinais': s,
                    'prova': _prova(mem, 'tipo', s, c), 'grupo_ref': g})
    datas = [g for g in mapa['grupos'] if g['tipo_maioria'] == 'data' and not g['ctx'] and g.get('qual_data')]
    nt = neuronios_tempo(datas)
    cd = []
    for g in datas:
        s = neuronios_data(g, notas); s.update(nt[g['nome']]); placar = mem.lembrar('data', s); ordem, prob = _decidir(placar)
        cd.append({'grupo': g['nome'], 'parte': 'data', 'conceito': ordem[0][0], 'certeza': prob[ordem[0][0]], 'sinais': s,
                   'placar': ordem, 'prob': prob, 'grupo_ref': g, 'senso_critico': []})
    _senso_critico_datas(cd, notas)                                             # Senso crítico
    for c in cd: c['prova'] = _prova(mem, 'data', c['sinais'], c['conceito'])
    out += cd
    ID = 'Código (identifica o registro)'                                       # Senso crítico: um identificador por registro
    ids = [c for c in out if c['parte'] == 'tipo' and c['conceito'] == ID]
    for c in ids[1:]:
        c['conceito'] = 'Código'; c['certeza'] = min(c['certeza'], 0.9)
        c.setdefault('senso_critico', []).append('"%s" já identifica o registro; este é outro código' % ids[0]['grupo'])
    for c in out:                                                               # Senso crítico: discorda das regras? pergunta
        regra = next((f[6:] for f in c['sinais'] if f.startswith('regra:')), '?')
        confirmado = any(f.startswith(('rot:', 'raiz:')) and (mem.uso[c['parte']].get(f, {}).get(c['conceito']) or [0, False])[1]
                         and mem.uso[c['parte']][f][c['conceito']][0] > 0 for f in c['sinais'])     # a pessoa já confirmou este rótulo
        if regra not in ('?', c['conceito']) and not (regra == ID and c['conceito'] == 'Código') and not confirmado:
            c.setdefault('senso_critico', []).append('as regras diriam "%s"' % regra)
            c['certeza'] = min(c['certeza'], LIMIAR - 0.01)
    for c in out:                                                               # Boca
        c['boca'] = 'Já identifiquei sozinho' if c['certeza'] >= LIMIAR else 'Preciso da sua ajuda'
    return mapa, out

def _senso_critico_datas(cd, notas):
    # 1) um papel da linha do tempo para cada data: a mais forte fica, a outra pensa de novo
    for _ in range(len(cd)):
        mudou = False
        por_papel = defaultdict(list)
        for c in cd:
            if c['conceito'] in ORDEM: por_papel[c['conceito']].append(c)
        for papel, cs in por_papel.items():
            if len(cs) < 2: continue
            cs.sort(key=lambda c: -c['prob'][papel])
            usados = {c['conceito'] for c in cd}
            for c in cs[1:]:
                alt = next((p for p, _ in c['placar'] if p != papel and (p not in ORDEM or p not in usados)), None)
                if alt:
                    c['senso_critico'].append('"%s" já é de "%s"; pensei de novo' % (papel, cs[0]['grupo']))
                    c['conceito'] = alt; c['certeza'] = c['prob'][alt] * 0.6; usados.add(alt); mudou = True
        if not mudou: break
    # 2) a ordem no tempo tem que bater com a ordem natural
    por = {c['grupo']: c for c in cd}
    for n in notas:
        a, b = por.get(n['antes']), por.get(n['depois'])
        if not a or not b or a['conceito'] not in ORDEM or b['conceito'] not in ORDEM: continue
        if ORDEM[a['conceito']] > ORDEM[b['conceito']]:
            if n['n_furam'] <= 0.1 * n['casos']:                      # o tempo é prova forte: troca os papéis
                a['conceito'], b['conceito'] = b['conceito'], a['conceito']
                msg = 'a ordem no tempo não batia (%s vem antes de %s); troquei os papéis' % (n['antes'], n['depois'])
            else:
                msg = 'a ordem no tempo não bate (%s vem antes de %s)' % (n['antes'], n['depois'])
            for c in (a, b): c['senso_critico'].append(msg); c['certeza'] *= 0.5

def frase(c):
    """Boca: a frase da tela, com a prova curta."""
    p = ', '.join(c['prova']) or 'sem pista forte'
    sc = ('; ' + '; '.join(c.get('senso_critico', []))) if c.get('senso_critico') else ''
    if c['boca'] == 'Já identifiquei sozinho':
        return 'Já identifiquei sozinho: %s = %s (%d%%; pistas: %s%s)' % (c['grupo'], c['conceito'], round(100 * c['certeza']), p, sc)
    return 'Preciso da sua ajuda: "%s" parece %s (%d%%; pistas: %s%s). Confere?' % (c['grupo'], c['conceito'], round(100 * c['certeza']), p, sc)

def carregar_memoria(caminho=None):
    caminho = caminho or os.path.join(AQUI, 'memoria_carga.json')
    return Memoria(json.load(open(caminho, encoding='utf-8')) if os.path.exists(caminho) else None)

if __name__ == '__main__':
    mem = carregar_memoria(sys.argv[2] if len(sys.argv) > 2 else None)
    _, cs = pensar(sys.argv[1], mem)
    for c in cs: print(frase(c))
