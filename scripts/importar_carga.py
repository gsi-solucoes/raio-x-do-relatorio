"""F-105: traz para o app a última carga aprovada na sala de aula (gsi-oficina, branch sala-de-aula-cargas).

Uso: python3 -I scripts/importar_carga.py CAMINHO/DA/memoria_carga.json
- Só troca src/memoria_carga.json se a versão nova for MAIOR que a do app (senão sai com código 3: nada novo).
- Tira as pistas de rótulo (rot:/viz:) fora da lista rotulos_genericos do livro (F-106: nunca nome de pessoa).
- Recusa (código 2) carga com formato errado; o build.py confere de novo e os testes do cérebro decidem se sobe.
"""
import json, math, sys
from pathlib import Path

raiz = Path(__file__).resolve().parent.parent
destino = raiz / 'src' / 'memoria_carga.json'


def falha(msg, cod=2):
    print('importar_carga:', msg)
    sys.exit(cod)


try:
    nova = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
except Exception as e:
    falha(f'não consegui ler a carga nova ({e})')
atual = json.loads(destino.read_text(encoding='utf-8'))
inteiro = lambda c, k: type(c.get(k)) is int and c[k] >= 0
if not (isinstance(nova, dict) and inteiro(nova, 'versao') and inteiro(nova, 'aulas')):
    falha('carga nova sem versao/aulas inteiros')
if nova['versao'] <= atual.get('versao', 0):
    falha(f"nada novo: app na versão {atual.get('versao')}, sala de aula na {nova['versao']}", 3)
genericos = set(json.loads((raiz / 'src' / 'livro_de_conceitos.json').read_text(encoding='utf-8'))['rotulos_genericos'])
tirou = 0
for parte in ('tipo', 'data'):
    pistas = nova.get(parte)
    if not isinstance(pistas, dict) or not pistas:
        falha(f'carga nova sem a parte {parte}')
    for f in list(pistas):
        cs = pistas[f]
        if not isinstance(cs, dict) or not all(type(w) in (int, float) and math.isfinite(w) for w in cs.values()):
            falha(f'pista {f!r} com força inválida')
        if f.startswith(('rot:', 'viz:')) and f.split(':', 1)[1] not in genericos:
            del pistas[f]; tirou += 1
destino.write_text(json.dumps(nova, ensure_ascii=False, indent=0, sort_keys=True) + '\n', encoding='utf-8')
print(f"importar_carga: versão {atual.get('versao')} → {nova['versao']} ({nova['aulas']} aulas); {tirou} pistas fora da lista tiradas")
