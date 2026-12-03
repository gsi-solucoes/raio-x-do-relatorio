"""Oráculo da F-93: o cérebro não pode piorar o que as regras já acertam.

  A. Dia zero (sem aula): o cérebro concorda com as 23 regras em todo arquivo fictício (tipo de campo e papel da data).
  B. Com a carga da sala de aula: nos gabaritos de data que estão no repositório (dados fictícios), acerta tudo que as
     regras acertam, arquivo por arquivo.
  C. A fórmula (olhos) não mudou: registros iguais ao gabarito.
  D. Memória: guardar uma correção da pessoa muda a resposta; "Apagar o que aprendeu" volta ao que era.
Os gabaritos com relatórios reais ficam FORA do repositório (README): rodar `checar_datas.py` e `conferir.py` na pasta
deles quando estiverem disponíveis; o cérebro não altera a fórmula.

Uso: python3 -I teste_cerebro.py            (sai com código 1 se algo falhar)
"""
import os, sys, json, glob
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import formula as F, cerebro as C
DADOS = os.path.join(AQUI, '..', 'dados-ficticios')
ARQS = sorted(glob.glob(os.path.join(DADOS, '*', '*.csv')))
falhas = []
def ok(nome, cond, det=''):
    print(('ok    ' if cond else 'FALHOU ') + nome + ('' if cond else ' — ' + det))
    if not cond: falhas.append(nome)

# A
mem0 = C.Memoria(); dif = []
for a in ARQS:
    mapa, cs = C.pensar(a, mem0)
    for c in cs:
        g = c['grupo_ref']
        regra = F.sugerir_tipo(g, mapa['registros']) if c['parte'] == 'tipo' else g['qual_data']['sig']
        if regra != '?' and c['conceito'] != regra and not c.get('senso_critico'):
            dif.append('%s/%s: regra %s, cérebro %s' % (os.path.basename(a), c['grupo'], regra, c['conceito']))
ok('A. dia zero: cérebro = regras em %d arquivos fictícios' % len(ARQS), not dif, '; '.join(dif[:5]))

# B
gab = json.load(open(os.path.join(AQUI, 'gabarito_datas.json'), encoding='utf-8'))
mem = C.carregar_memoria(); pior = []; perguntou = []; tot = cer = reg = 0
for arq, esp in gab.items():
    cam = os.path.join(DADOS, 'lote1', arq)
    if not os.path.exists(cam): continue                       # relatório real: fora do repositório
    mapa, cs = C.pensar(cam, mem)
    porg = {c['grupo']: c['conceito'] for c in cs if c['parte'] == 'data'}
    boca = {c['grupo']: c['boca'] for c in cs if c['parte'] == 'data'}
    for c in cs:                                                # "?" no gabarito = tem que perguntar
        if c['parte'] == 'data' and esp.get(c['grupo']) == '?' and c['boca'] == 'Preciso da sua ajuda': porg[c['grupo']] = '?'
    rg = {g['nome']: g['qual_data']['sig'] for g in mapa['grupos'] if g.get('qual_data')}
    for nome, sig in esp.items():
        tot += 1; cer += porg.get(nome) == sig; reg += rg.get(nome) == sig
        if rg.get(nome) == sig and porg.get(nome) != sig:
            if boca.get(nome) == 'Preciso da sua ajuda': perguntou.append('%s/%s (perguntou: "parece %s"; certo %s)' % (arq, nome, porg.get(nome), sig))
            else: pior.append('%s/%s: esperado %s, cérebro %s sem perguntar' % (arq, nome, sig, porg.get(nome)))
print('      datas fictícias: regras %d de %d, cérebro com aula %d de %d' % (reg, tot, cer, tot))
for x in perguntou: print('      ⚠️  discorda das regras e pergunta (não erra calado): ' + x)
ok('B. com aula: nenhuma data que as regras acertam vira erro calado', not pior, '; '.join(pior[:5]))

# C
g1 = json.load(open(os.path.join(DADOS, 'lote1', 'gabarito.json'), encoding='utf-8')); errados = []
for arq, g in g1.items():
    if 'registros' not in g: continue
    r = F.montar(F.ler(os.path.join(DADOS, 'lote1', arq))[0], arq)
    if r['registros'] != g['registros']: errados.append('%s: %d ≠ %d' % (arq, r['registros'], g['registros']))
ok('C. olhos (fórmula) iguais: registros do lote1 batem', not errados, '; '.join(errados))

# D
cam = os.path.join(DADOS, 'lote1', '6_datas_sem_rotulo.csv')
m = C.carregar_memoria(); mapa, cs = C.pensar(cam, m)
alvo = next(c for c in cs if c['parte'] == 'data')
antes = alvo['conceito']; outro = next(p for p in C.PAPEIS if p not in (antes, 'Outra'))
s = dict(alvo['sinais']); s['rot:visita'] = 1.0
# F-136: "antes" = a resposta para ESTAS pistas antes da correção (a escola pode já conhecer "visita": "Última Visita" é Outra)
antes = C._decidir(m.lembrar('data', s))[0][0][0]; outro = next(p for p in C.PAPEIS if p not in (antes, 'Outra'))
for _ in range(6): m.guardar('data', s, outro, antes, pela_pessoa=True, vocab={'visita'})
depois = C._decidir(m.lembrar('data', s))[0][0][0]
m.apagar_o_que_aprendeu(); apagado = C._decidir(m.lembrar('data', s))[0][0][0]
ok('D. memória do uso: a correção da pessoa vale e "Apagar o que aprendeu" desfaz', depois == outro and apagado == antes,
   'antes %s, depois %s, apagado %s' % (antes, depois, apagado))
print('\n%s' % ('TUDO OK' if not falhas else '%d falha(s)' % len(falhas)))
sys.exit(1 if falhas else 0)
