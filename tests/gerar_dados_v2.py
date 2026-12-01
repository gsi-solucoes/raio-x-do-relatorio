"""CÓPIA (regra da oficina: copiar, nunca compartilhar) do gerador da sala de aula (gsi-oficina) + gabaritos da V2/E1.
Gera em tests/dados/v2/: prova_*.csv (40, semente 777) com gabarito.json, os 14 arquivos fictícios do protótipo da F-93,
gabarito_datas.json e formula_esperada.json (tirado de formula.py, a fórmula do protótipo).

Original: SALA DE AULA — gerador de planilhas fictícias com gabarito (3ª bancada da oficina, concepção V2 do Raio X).

Gera exercícios de vários ramos e formatos. Tudo inventado: nomes, cidades e valores saem de listas gerais, nada de
cliente real nem do caso de origem. Cada exercício vem com o gabarito: para cada coluna, o tipo de campo e,
se for data, o papel dela na linha do tempo.

Ramos de AULA e ramos de PROVA são separados: a prova é feita com ramos que o cérebro nunca viu na aula, e alguns
rótulos só existem na prova (matéria que ele não teve: tem que perguntar, não chutar).

Uso: python3 -I gerador.py PASTA N [aula|prova] [semente]   → grava N planilhas .csv + gabarito.json
"""
import json, os, random, sys
from datetime import datetime, timedelta

# --- vocabulário geral (rótulos possíveis de cada conceito). "_PROVA" = só aparece na prova. ---
DATAS = {
    'Abertura / pedido': (['Abertura', 'Data de Abertura', 'Dt. Abertura', 'Data Pedido', 'Solicitado em', 'Emissão', 'Data Entrada',
                           'Criado em', 'Dt Cadastro', 'Recebido em', 'Chegada', 'Admissão', 'Protocolado em', 'Data do Chamado'],
                          ['Check-in', 'Lançado em']),
    'Compra / nota': (['Compra', 'Data da Nota', 'Faturamento', 'Dt. Compra', 'Aquisição', 'Data Venda'], ['Data do Pedido de Material']),
    'Início do serviço': (['Início', 'Data Início', 'Começo', 'Dt Inicial', 'Iniciado em', 'Início do Serviço', 'Partida', 'Embarque'],
                          ['Montagem']),
    'Fim do serviço / executado': (['Execução', 'Executado em', 'Realizado em', 'Atendido em', 'Dt. Execução', 'Serviço Pronto',
                                    'Desembarque'], ['Término do Serviço']),
    'Encerramento / baixa': (['Encerramento', 'Fechamento', 'Data Baixa', 'Finalizado em', 'Saída', 'Dt. Saída', 'Entregue em',
                              'Devolvido em', 'Liberado em', 'Arquivado em', 'Alta'], ['Check-out']),
    'Previsão / programada': (['Previsão', 'Prazo', 'Vencimento', 'Agendado para', 'Data Prevista', 'Programado', 'Entrega Prevista',
                               'Validade', 'Limite'], ['Retorno Combinado']),
    'Nascimento': (['Nascimento', 'Data de Nascimento', 'Dt Nasc', 'Aniversário'], ['Nasc. do Titular']),
    'Outra': (['Data da Ocorrência', 'Data do Evento', 'Última Visita', 'Data da Vistoria', 'Data do Contato', 'Visita'],
              ['Data da Reclamação']),
}
CAMPOS = {
    'Código (identifica o registro)': (['Pedido', 'Nº', 'Protocolo', 'OS', 'Chamado', 'Código', 'Ficha', 'Matrícula', 'Ticket',
                                        'Reserva', 'Lote', 'Processo', 'Contrato', 'Nº Registro'], ['Senha de Atendimento']),
    'Categoria': (['Cliente', 'Cidade', 'Setor', 'Responsável', 'Técnico', 'Status', 'Situação', 'Tipo', 'Filial', 'Vendedor',
                   'Produto', 'Unidade', 'Médico', 'Motorista', 'Curso', 'Turma', 'Fornecedor', 'Prioridade', 'Bairro', 'Quarto',
                   'Atendente', 'Plano', 'Origem', 'Destino'], ['Ala']),
    'Valor (R$)': (['Valor', 'Total', 'Preço', 'Custo', 'Mensalidade', 'Diária', 'Frete', 'Honorários', 'Valor Pago', 'Desconto',
                    'Multa', 'Taxa'], ['Caução']),
    'Número': (['Qtde', 'Quantidade', 'Litros', 'Peso', 'Km', 'Itens', 'Pessoas', 'Presenças', 'Faltas', 'Idade', 'Volume',
                'Páginas'], ['Diárias']),
    'Tempo (duração)': (['Duração', 'Tempo', 'Horas', 'Tempo Gasto'], ['Permanência']),
    'Código': (['Placa', 'Série', 'Patrimônio', 'Lacre', 'Etiqueta', 'Chassi'], ['Tombo']),
    'Texto': (['Observação', 'Descrição', 'Defeito Relatado', 'Obs', 'Comentário', 'Histórico'], ['Parecer']),
}
# ramos: que campos cada um tem (ordem da planilha). 'D:papel' = data com aquele papel.
RAMOS_AULA = {
    'oficina': ['Código (identifica o registro)', 'D:Abertura / pedido', 'Categoria', 'Código', 'D:Início do serviço',
                'D:Fim do serviço / executado', 'Tempo (duração)', 'Valor (R$)', 'Texto'],
    'loja': ['Código (identifica o registro)', 'D:Compra / nota', 'Categoria', 'Categoria', 'Número', 'Valor (R$)'],
    'escola': ['Código (identifica o registro)', 'Categoria', 'Categoria', 'D:Nascimento', 'Número', 'Número'],
    'clinica': ['Código (identifica o registro)', 'D:Abertura / pedido', 'Categoria', 'D:Previsão / programada', 'D:Encerramento / baixa', 'Valor (R$)', 'Texto'],
    'frota': ['Código', 'Categoria', 'D:Início do serviço', 'D:Fim do serviço / executado', 'Número', 'Valor (R$)', 'Categoria'],
    'condominio': ['Código (identifica o registro)', 'Categoria', 'D:Abertura / pedido', 'D:Encerramento / baixa', 'Categoria', 'Texto'],
    'suporte': ['Código (identifica o registro)', 'D:Abertura / pedido', 'Categoria', 'Categoria', 'D:Encerramento / baixa', 'Tempo (duração)'],
    'compras': ['Código (identifica o registro)', 'D:Abertura / pedido', 'D:Compra / nota', 'D:Encerramento / baixa', 'Categoria', 'Valor (R$)', 'Número'],
    # currículo equilibrado (30/11/2026): data sozinha de vários papéis, e o papel "Outra"
    'cadastro': ['Código (identifica o registro)', 'Categoria', 'D:Abertura / pedido', 'Categoria', 'Número'],
    'agenda': ['Código (identifica o registro)', 'Categoria', 'D:Previsão / programada', 'Tempo (duração)', 'Categoria'],
    'ocorrencias': ['Código (identifica o registro)', 'Categoria', 'D:Nascimento', 'D:Outra', 'Categoria', 'Texto'],
    'vistorias': ['Código', 'Categoria', 'D:Outra', 'Categoria', 'Valor (R$)'],
    'vendas': ['Código (identifica o registro)', 'D:Abertura / pedido', 'Categoria', 'Categoria', 'Número', 'Valor (R$)'],
}
RAMOS_PROVA = {
    'hotel': ['Código (identifica o registro)', 'D:Abertura / pedido', 'D:Encerramento / baixa', 'Categoria', 'Número', 'Valor (R$)', 'Texto'],
    'biblioteca': ['Código (identifica o registro)', 'Categoria', 'D:Abertura / pedido', 'D:Previsão / programada', 'D:Encerramento / baixa', 'Valor (R$)'],
    'transportadora': ['Código (identifica o registro)', 'Código', 'D:Abertura / pedido', 'D:Início do serviço', 'D:Fim do serviço / executado',
                       'D:Encerramento / baixa', 'Categoria', 'Categoria', 'Número', 'Valor (R$)'],
    'laboratorio': ['Código (identifica o registro)', 'Categoria', 'D:Nascimento', 'D:Abertura / pedido', 'D:Fim do serviço / executado', 'Categoria', 'Texto'],
    'eventos': ['Código (identifica o registro)', 'Categoria', 'D:Compra / nota', 'D:Previsão / programada', 'Número', 'Valor (R$)', 'Tempo (duração)'],
}
NOMES = ['Ana Lima', 'Bruno Reis', 'Carla Souza', 'Diego Alves', 'Elisa Prado', 'Fábio Nunes', 'Gisele Melo', 'Hugo Dias',
         'Iara Costa', 'João Pires', 'Karen Luz', 'Leo Matos', 'Marta Sá', 'Nilo Rocha', 'Olga Brito', 'Paulo Vaz']
CIDADES = ['Vila Nova', 'Porto Alto', 'Campo Belo', 'Serra Azul', 'Lagoa Seca', 'Rio Claro', 'Monte Verde', 'Boa Vista']
COISAS = ['Ativo', 'Pendente', 'Em andamento', 'Concluído', 'Alta', 'Média', 'Baixa', 'Norte', 'Sul', 'Centro', 'Leste',
          'Básico', 'Premium', 'Mensal', 'Anual', 'Sala 1', 'Sala 2', 'Bloco A', 'Bloco B']
PALAVRAS = ['cliente', 'relatou', 'barulho', 'peça', 'trocada', 'sem', 'custo', 'retorno', 'em', 'dois', 'dias', 'conferir',
            'garantia', 'ajuste', 'feito', 'na', 'hora', 'aguardando', 'material', 'liberado', 'pelo', 'setor', 'teste', 'ok']

def _rot(r, pool, prova):
    aula, so_prova = pool
    if prova and r.random() < 0.25: return r.choice(so_prova)
    return r.choice(aula)

def _br(d, com_hora):
    return d.strftime('%d/%m/%Y %H:%M' if com_hora else '%d/%m/%Y')

def _valor(r):
    v = r.randint(1500, 900000) / 100
    s = ('%.2f' % v).replace('.', ',')
    inteiro, cent = s.split(',')
    milhar = '{:,}'.format(int(inteiro)).replace(',', '.')
    estilo = r.random()
    if estilo < 0.5: return 'R$ %s,%s' % (milhar, cent)
    if estilo < 0.8: return '%s,%s' % (milhar, cent)
    return '%s,%s' % (inteiro, cent)                  # sem R$ e sem milhar: só o rótulo e os centavos dizem que é dinheiro

def gerar(ramo, campos, semente, prova=False):
    r = random.Random(semente)
    n = r.randint(18, 45)
    sem_rotulo_datas = r.random() < 0.15               # às vezes as datas vêm sem rótulo (só a linha do tempo diz)
    layout = 'ficha' if r.random() < 0.3 else 'tabela'
    usados, cols = set(), []
    for c in campos:
        if c.startswith('D:'):
            papel = c[2:]; pool = DATAS[papel]; tipo = 'Data'
        else:
            papel = None; pool = CAMPOS[c]; tipo = c
        for _ in range(20):
            rot = _rot(r, pool, prova)
            if rot not in usados: break
        usados.add(rot)
        if papel and sem_rotulo_datas: rot = ''
        cols.append({'rotulo': rot, 'tipo': tipo, 'papel': papel, 'valores': []})
    com_hora = r.random() < 0.5
    cats = {i: r.sample(r.choice([NOMES, CIDADES, COISAS]), r.randint(3, 6)) for i in range(len(cols))}
    base = datetime(2026, 1, 5) + timedelta(days=r.randint(0, 200))
    ids = r.sample(range(1000, 99999), n)
    pref = r.choice(['', '', 'OS-', 'P', 'CH'])
    for k in range(n):
        abre = base + timedelta(days=r.randint(0, 120), hours=r.randint(7, 17), minutes=r.choice([0, 15, 30, 45]))
        compra = abre + timedelta(hours=r.randint(2, 48)); ini = compra + timedelta(hours=r.randint(2, 72))
        fim = ini + timedelta(minutes=r.randint(30, 600)); enc = fim + timedelta(hours=r.randint(1, 96))
        quando = {'Abertura / pedido': abre, 'Compra / nota': compra, 'Início do serviço': ini, 'Fim do serviço / executado': fim,
                  'Encerramento / baixa': enc, 'Previsão / programada': abre + timedelta(days=r.randint(3, 30)),
                  'Nascimento': datetime(1950, 1, 1) + timedelta(days=r.randint(0, 25000)),
                  'Outra': base + timedelta(days=r.randint(0, 150), hours=r.randint(7, 17))}   # sem ordem com as outras
        for i, c in enumerate(cols):
            t = c['tipo']
            if t == 'Data': v = _br(quando[c['papel']], com_hora and c['papel'] != 'Nascimento')
            elif t == 'Código (identifica o registro)': v = '%s%d' % (pref, ids[k])
            elif t == 'Categoria': v = r.choice(cats[i])
            elif t == 'Valor (R$)': v = _valor(r)
            elif t == 'Número': v = str(r.randint(1, 12)) if r.random() < 0.6 else ('%.1f' % (r.randint(10, 900) / 10)).replace('.', ',')
            elif t == 'Tempo (duração)': v = '%d:%02d' % (r.randint(0, 9), r.choice([0, 10, 15, 30, 45, 50]))
            elif t == 'Código': v = r.choice(['ABC', 'QRT', 'MNX', 'KPL']) + '%04d' % r.randint(0, 9999) + r.choice('XYZW')
            else: v = ' '.join(r.choice(PALAVRAS) for _ in range(r.randint(6, 11))).capitalize()
            c['valores'].append(v)
    if all(c['tipo'] != 'Código (identifica o registro)' for c in cols):     # Código vira o identificador quando não há outro
        for c in cols:
            if c['tipo'] == 'Código': c['tipo'] = 'Código (identifica o registro)'; break
    linhas = []
    if layout == 'tabela' or sem_rotulo_datas:
        layout = 'tabela'
        linhas.append([c['rotulo'] for c in cols])
        for k in range(n): linhas.append([c['valores'][k] for c in cols])
    else:
        for k in range(n):
            par = []
            for c in cols:
                par += [c['rotulo'] + ':', c['valores'][k]]
                if len(par) == 4: linhas.append(par); par = []
            if par: linhas.append(par)
            linhas.append([])
    texto = '\n'.join(';'.join(l) for l in linhas) + '\n'
    return texto, {'ramo': ramo, 'layout': layout, 'registros': n, 'datas_sem_rotulo': sem_rotulo_datas,
                   'colunas': [{k: c[k] for k in ('rotulo', 'tipo', 'papel', 'valores')} for c in cols]}

def lote(pasta, n, prova=False, semente=1):
    os.makedirs(pasta, exist_ok=True)
    ramos = RAMOS_PROVA if prova else RAMOS_AULA
    nomes = sorted(ramos); gab = {}
    for i in range(n):
        ramo = nomes[i % len(nomes)]
        txt, g = gerar(ramo, ramos[ramo], semente * 100003 + i, prova)
        arq = '%s_%03d_%s.csv' % ('prova' if prova else 'aula', i, ramo)
        open(os.path.join(pasta, arq), 'w', encoding='utf-8').write(txt)
        gab[arq] = g
    json.dump(gab, open(os.path.join(pasta, 'gabarito.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return gab


# ---------------- V2 / E1: dados de teste ----------------
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROTO = os.path.join(RAIZ, 'docs', 'pesquisa', 'descoberta-de-padroes', 'prototipo')
FICT = os.path.join(RAIZ, 'docs', 'pesquisa', 'descoberta-de-padroes', 'dados-ficticios')
SAIDA = os.path.join(RAIZ, 'tests', 'dados', 'v2')


def cruzar(pasta, n=40, trocadas=5):
    """F-98 (E4, V2.12/CA-331 a 333): cruzar_a.csv e cruzar_b.csv, os mesmos pedidos fictícios com nomes de coluna
    diferentes; `trocadas` cidades diferentes em B (35 de 40 iguais = 87,5%). Em subpasta, para não entrar nas provas."""
    os.makedirs(pasta, exist_ok=True)
    cid = ["Recife", "Natal", "Maceió", "Aracaju"]
    dt = lambda i: "%02d/%02d/2026" % (1 + i % 28, 1 + (i // 28) % 12)
    a = [["Pedido", "Data do pedido", "Cliente", "Cidade", "Valor"]]
    b = [["Nº do pedido", "Dt abertura", "Nome do cliente", "Município", "Total"]]
    for i in range(n):
        a.append([str(9000 + i), dt(i), "Cliente %02d" % i, cid[i % 4], "%d,50" % (100 + i)])
        b.append([str(9000 + i), dt(i), "Cliente %02d" % i, "Cuiabá" if i < trocadas else cid[i % 4], "%d,50" % (100 + i)])
    b = [b[0]] + b[1:][::-1]
    for nome, ls in (("cruzar_a.csv", a), ("cruzar_b.csv", b)):
        with open(os.path.join(pasta, nome), "w", encoding="utf-8") as f:
            f.write("\n".join(";".join(l) for l in ls) + "\n")


def main():
    import glob, shutil
    sys.path.insert(0, PROTO)
    import formula as F
    os.makedirs(SAIDA, exist_ok=True)
    lote(SAIDA, 40, prova=True, semente=777)
    cruzar(os.path.join(SAIDA, 'cruzar'))
    esperado = {}
    for a in sorted(glob.glob(os.path.join(FICT, '*', '*.csv'))):
        nome = os.path.basename(a)
        shutil.copy(a, os.path.join(SAIDA, nome))
        mapa = F.montar(F.ler(a)[0], a)
        gs = []
        for g in mapa['grupos']:
            ok = not g['ctx'] and bool(g['cel'])
            gs.append({'nome': g['nome'], 'tipo_maioria': g['tipo_maioria'], 'ctx': bool(g['ctx']),
                       'regra_tipo': F.sugerir_tipo(g, mapa['registros']) if ok else None,
                       'sig': (g.get('qual_data') or {}).get('sig')})
        esperado[nome] = {'registros': mapa['registros'], 'grupos': gs}
    json.dump(esperado, open(os.path.join(SAIDA, 'formula_esperada.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    shutil.copy(os.path.join(PROTO, 'gabarito_datas.json'), os.path.join(SAIDA, 'gabarito_datas.json'))
    print('dados v2 em', SAIDA, '-', len(esperado), 'arquivos fictícios')


if __name__ == '__main__':
    main()
