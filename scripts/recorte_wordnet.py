"""F-131 (V2.19 E19d, ⚖️ D-217): monta src/familias_de_palavras.json, o recorte do OpenWordNet-PT (OWN-PT) com palavras de
planilha (quem, onde, o quê). Uso: python3 scripts/recorte_wordnet.py <wn-data-por.tab>
O arquivo de entrada é o "tab" do OWN-PT distribuído pelo Open Multilingual Wordnet (omwn/omw-data, wns/por/wn-data-por.tab).
Cada família é um synset (substantivo) escolhido pelo par (palavra, parceira) que ele contém; das palavras do synset ficam só as
minúsculas, de uma palavra, sem plural repetido e fora da lista de exclusão do par. Teto: 300 palavras distintas."""
import collections, json, re, sys
from pathlib import Path

# (palavra, parceira que escolhe o sentido, palavras do synset que ficam de fora)
PARES = [
    ('comprador', 'consumidor', []), ('consumidor', 'utente', []), ('fornecedor', 'provedor', []),
    ('fornecedor', 'comerciante', []), ('vendedor', 'vendedora', []), ('balconista', 'caixeiro', []),
    ('consultor', 'assessor', []), ('corretor', 'intermediário', []), ('representante', 'delegado', []),
    ('representante', 'procurador', []), ('gerente', 'administrador', ['regente']), ('responsável', 'chefe', ['cabeça']),
    ('empregado', 'trabalhador', ['mercenário']), ('funcionário', 'operário', []), ('colaborador', 'colega', []),
    ('equipe', 'time', ['companhia']), ('operador', 'manipulador', []), ('motorista', 'condutor', []),
    ('aluno', 'pupilo', []), ('professor', 'docente', ['magistério', 'leitor']), ('médico', 'doutor', []),
    ('hóspede', 'visitante', []), ('inquilino', 'locatário', []), ('proprietário', 'possuidor', ['amo']),
    ('devedor', 'devedora', []), ('região', 'área', []), ('zona', 'área', []), ('cidade', 'urbe', []),
    ('município', 'concelho', []), ('localidade', 'vila', []), ('estado', 'província', []),
    ('país', 'nação', ['república', 'união', 'pais', 'terra']), ('local', 'posição', []), ('bairro', 'vizinhança', ['vizinho']),
    ('loja', 'boutique', []), ('depósito', 'armazenamento', []), ('estoque', 'reserva', []),
    ('empresa', 'companhia', ['negócios']), ('departamento', 'divisão', []), ('setor', 'sector', []),
    ('produto', 'mercadoria', ['bem', 'fazenda']), ('equipamento', 'aparelho', []), ('ferramenta', 'utensílio', []),
    ('veículo', 'viatura', []), ('máquina', 'maquinaria', []), ('categoria', 'família', []),
    ('tipo', 'variedade', []), ('assunto', 'tópico', ['mensagem', 'matéria']), ('motivo', 'razão', []),
    ('problema', 'questão', []), ('defeito', 'falha', []), ('prioridade', 'precedência', []),
    ('situação', 'condição', []), ('pedido', 'encomenda', []),
    ('solicitação', 'requisição', ['abaixo-assinado', 'apelo', 'instância']), ('reclamação', 'queixa', ['cólicas']),
    ('ocorrência', 'evento', []), ('incidente', 'evento', []), ('fatura', 'factura', []), ('contrato', 'acordo', []),
    ('compra', 'aquisição', []), ('rota', 'percurso', ['linha', 'estrada']), ('projeto', 'esquema', []),
    ('mercado', 'feira', ['sacolão', 'quitanda', 'empório']), ('dono', 'senhorio', []),
]
TETO = 300
PALAVRA = re.compile(r'^[a-záàâãéêíóôõúüç]+(-[a-záàâãéêíóôõúüç]+)?$')


def main(tab):
    syn = collections.defaultdict(list)
    for l in Path(tab).read_text(encoding='utf-8').splitlines():
        p = l.split('\t')
        if l.startswith('#') or len(p) < 3 or not p[1].endswith('lemma') or not p[0].endswith('-n'):
            continue
        syn[p[0]].append(p[2])
    fams, vistas = [], set()
    for w, par, fora in PARES:
        cands = sorted((s for s, ls in syn.items() if w in ls and par in ls), key=lambda s: (len(syn[s]), s))
        assert cands, f'sem synset com {w} e {par}'
        ls = [x for x in syn[cands[0]] if PALAVRA.match(x) and x not in fora]
        ls = [x for x in ls if not (x.endswith('s') and (x[:-1] in ls or x[:-2] in ls))]
        ls = sorted(set(ls), key=ls.index)
        if len(ls) < 2 or frozenset(ls) in vistas:
            continue
        vistas.add(frozenset(ls))
        if len({x for f in fams for x in f} | set(ls)) > TETO:
            break
        fams.append(ls)
    saida = {
        '_sobre': 'V2.19 E19d (F-131, ⚖️ D-217): recorte do OpenWordNet-PT com palavras de planilha, gerado por '
                  'scripts/recorte_wordnet.py. Cada lista é uma família (synset): palavras que podem dizer a mesma coisa num '
                  'rótulo de coluna. O que vem daqui é lembrança provisória (certeza 60%) até a pessoa confirmar.',
        'fonte': 'OpenWordNet-PT (OWN-PT), de Alexandre Rademaker, Valeria de Paiva e colaboradores',
        'licenca': 'CC BY-SA 3.0', 'url': 'https://github.com/own-pt/openWordnet-PT',
        'licenca_url': 'https://creativecommons.org/licenses/by/4.0/',
        'alteracoes': 'só um recorte: substantivos de planilha, palavras simples em minúsculas, sem plural repetido',
        'familias': fams,
    }
    out = Path(__file__).resolve().parent.parent / 'src' / 'familias_de_palavras.json'
    out.write_text(json.dumps(saida, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(len(fams), 'famílias,', len({x for f in fams for x in f}), 'palavras ->', out)


if __name__ == '__main__':
    main(sys.argv[1])
