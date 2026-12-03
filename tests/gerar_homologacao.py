"""Arquivos fictícios para o roteiro de teste no link (homologação, F-69; docs/03_homologacao/roteiro-teste-link.md).

Grava em homologacao/ (publicada junto com o app no GitHub Pages, para o Galindo baixar no celular ou no PC):
cópias de tests/dados/v2 (gerados por tests/gerar_dados_v2.py) e dois arquivos novos, tudo inventado:
- os_ficha.csv: O.S. em ficha com rótulo e dois-pontos e, dentro de cada O.S., linhas de trabalho (técnico, início, fim);
- regioes.csv: Cidade dentro de Região, com 4 linhas que fogem (mesmo desenho do test_f131).
Uso: python3 -I tests/gerar_homologacao.py   (depois de python3 -I tests/gerar_dados_v2.py)
"""
import os, random, shutil
from datetime import datetime, timedelta

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V2 = os.path.join(RAIZ, 'tests', 'dados', 'v2')
OUT = os.path.join(RAIZ, 'homologacao')
os.makedirs(OUT, exist_ok=True)

COPIAS = {'7_mesmos_pedidos_em_ficha.csv': 'pedidos_ficha.csv', '4_chamados_rotulo_na_celula.csv': 'chamados_rotulo.csv',
          '5_notas_sem_cabecalho.csv': 'notas_sem_cabecalho.csv', '3_atendimentos_agrupado.tsv.csv': 'atendimentos_agrupado.csv',
          'b_frota.csv': 'frota.csv'}
for orig, dest in COPIAS.items():
    shutil.copyfile(os.path.join(V2, orig), os.path.join(OUT, dest))

# --- os_ficha.csv ---
r = random.Random(2026)
SERV = ['Troca de lâmpada', 'Reparo de tomada', 'Pintura', 'Conserto de porta', 'Limpeza de calha', 'Troca de torneira']
SOLIC = ['Setor Teste %d' % i for i in range(1, 6)]
L = []
base = datetime(2026, 9, 1, 8, 0)
for n in range(60):
    ab = base + timedelta(days=r.randint(0, 85), hours=r.randint(0, 9), minutes=r.randint(0, 59))
    aberta = n % 7 == 0
    L.append('ORDEM DE SERVIÇO;;;')
    L.append('O.S.:;%d;Situação:;%s' % (3000 + n, 'Em andamento' if aberta else 'Concluída'))
    L.append('Solicitante:;%s;Abertura:;%s' % (r.choice(SOLIC), ab.strftime('%d/%m/%Y %H:%M')))
    L.append('Técnico;Início;Fim;Serviço')
    t = ab + timedelta(hours=r.randint(2, 30))
    for k in range(r.randint(1, 3)):
        fim = t + timedelta(minutes=r.randint(30, 240))
        L.append('Técnico %d;%s;%s;%s' % (r.randint(1, 4), t.strftime('%d/%m/%Y %H:%M'), fim.strftime('%d/%m/%Y %H:%M'), r.choice(SERV)))
        t = fim + timedelta(hours=r.randint(1, 20))
    L.append('Encerramento:;%s;;' % ('' if aberta else (t + timedelta(hours=1)).strftime('%d/%m/%Y %H:%M')))
    L.append(';;;')
open(os.path.join(OUT, 'os_ficha.csv'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')

# --- regioes.csv (mesmo desenho do test_f131: 200 linhas, 4 fogem) ---
CID = ['Cidade %02d' % i for i in range(10)]
REG = {c: 'Região ' + 'ABCD'[i % 4] for i, c in enumerate(CID)}
FOGEM = {17, 58, 101, 160}
L = ['Código;Cidade;Região;Vendedor;Valor']
for i in range(200):
    c = CID[i % 10]
    g = REG[c] if i not in FOGEM else 'Região ' + 'ABCD'[('ABCD'.index(REG[c][-1]) + 1) % 4]
    L.append('H%04d;%s;%s;Pessoa %d;%d,00' % (i, c, g, i % 3, 100 + i % 37))
open(os.path.join(OUT, 'regioes.csv'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('homologacao/:', sorted(os.listdir(OUT)))
