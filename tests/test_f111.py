"""F-111: relatório de O.S. em ficha SEM dois-pontos nos rótulos (layout do relatório real do Galindo, dados fictícios).
Cada O.S.: "Ordem de Serviço"; número e descrição; "Situação | | NÃO ATENDIDO | | | Tipo | <tipo>";
"Solicitante | | <código> | | | Data Pedido | <data>"; linha em branco; título do relatório no alto.
Com muitas O.S., o valor constante ("NÃO ATENDIDO") e os valores repetidos (Tipo, Solicitante) têm cara de rótulo e
repetem; antes da F-111 a linha inteira virava rótulos e a coluna "Tipo" sumia (D-147).
Node (app) e Python (protótipo) dão a mesma resposta."""
import json, os, sys
import pytest
from conftest import RAIZ
from test_f104 import node
from test_v2_e3 import abrir, reg, PLAN, csv_tmp, titulos_planilha
from test_v2_e1 import norm

PROTO = os.path.join(RAIZ, 'docs', 'pesquisa', 'descoberta-de-padroes', 'prototipo')
TIPOS = ['Manutenção', 'Elétrica', 'Marcenaria', 'Elétrica']
SOL_COD = ['F668976', 'F551234', 'F102030']
SOL_TXT = ['ALMOXARIFADO CENTRAL', 'SETOR DE OBRAS', 'PORTARIA NORTE']
CAMPOS = ['Situação', 'Tipo', 'Solicitante', 'Data Pedido']


def ficha_sem_dois_pontos(n, sol=SOL_COD):
    l = [['NAO_ATENDIDAS_R_ORDEM_SERVICO', '', '', '', '', '', '', '']]
    for i in range(n):
        l += [['', 'Ordem de Serviço', '', '', '', '', '', ''],
              ['', '', '', str(274962 + i), 'SERVIÇO NÚMERO %d' % i, '', '', ''],
              ['', 'Situação', '', 'NÃO ATENDIDO', '', '', 'Tipo', TIPOS[i % 4]],
              ['', 'Solicitante', '', sol[i % 3], '', '', 'Data Pedido', '%02d/11/2026' % (1 + i % 28)],
              ['', '', '', '', '', '', '', '']]
    return l


def grupos_node(rows, tmp_path):
    arq = tmp_path / 'linhas.json'
    arq.write_text(json.dumps(rows, ensure_ascii=False), encoding='utf-8')
    return node("const m = Core.formula(JSON.parse(require('fs').readFileSync(%s, 'utf8')), 'ficha.csv');\n"
                "saida({registros: m.registros, grupos: m.grupos.filter(g => !g.ctx).map(g => [g.nome, g.valores])});"
                % json.dumps(str(arq)), timeout=300)


def grupos_python(rows):
    sys.path.insert(0, PROTO)
    import formula as F
    m = F.montar(F.preparar(rows), 'ficha.csv')
    return {'registros': m['registros'], 'grupos': [[g['nome'], [c[3] for c in g['cel']]] for g in m['grupos'] if not g['ctx']]}


def confere(r, n, sol):
    assert r['registros'] == n, r['registros']
    g = {nome: vals for nome, vals in r['grupos']}
    nomes = list(g)
    for campo in CAMPOS:
        assert campo in g, f"falta a coluna {campo!r} com {n} O.S.: {nomes}"
    assert g['Situação'] == ['NÃO ATENDIDO'] * n
    assert g['Tipo'] == [TIPOS[i % 4] for i in range(n)]
    assert g['Solicitante'] == [sol[i % 3] for i in range(n)]
    assert g['Data Pedido'] == ['%02d/11/2026' % (1 + i % 28) for i in range(n)]
    vals = [v for vs in g.values() for v in vs]
    assert str(274962 + n - 1) in vals and 'SERVIÇO NÚMERO %d' % (n - 1) in vals, nomes
    for rot in ('Ordem de Serviço', 'Situação', 'Tipo', 'Solicitante', 'Data Pedido'):
        assert rot not in vals, f"o rótulo {rot!r} virou dado: {nomes}"


@pytest.mark.parametrize('n', [3, 20, 200, 2000])
@pytest.mark.parametrize('sol', [SOL_COD, SOL_TXT], ids=['sol_codigo', 'sol_texto'])
def test_F111_ficha_sem_dois_pontos_tem_todas_as_colunas(n, sol, tmp_path):
    confere(grupos_node(ficha_sem_dois_pontos(n, sol), tmp_path), n, sol)


@pytest.mark.parametrize('n', [3, 20, 200])
@pytest.mark.parametrize('sol', [SOL_COD, SOL_TXT], ids=['sol_codigo', 'sol_texto'])
def test_F111_prototipo_python_da_a_mesma_resposta(n, sol, tmp_path):
    rows = ficha_sem_dois_pontos(n, sol)
    py = grupos_python(rows)
    confere(py, n, sol)
    assert py == grupos_node(rows, tmp_path)


def test_F111_cabecalho_repetido_em_cada_pagina_continua_cabecalho(tmp_path):
    """Tabela comum com o cabeçalho repetido no alto de cada página: nada de rótulo/valor (a regra exige valor que varia)."""
    rows = []
    for p in range(4):
        rows.append(['Pedido', 'Setor', 'Abertura', 'Valor'])
        for i in range(8):
            k = p * 8 + i
            rows.append([str(900 + k), ['Obras', 'Portaria', 'Copa'][k % 3], '%02d/10/2026' % (1 + k % 28), '%d,50' % (10 + k)])
    r = grupos_node(rows, tmp_path)
    nomes = [n for n, _ in r['grupos']]
    assert r['registros'] == 32, r
    for c in ('Pedido', 'Setor', 'Abertura', 'Valor'):
        assert any(c in n for n in nomes), nomes


def test_F111_navegador_ficha_de_20_OS_sem_dois_pontos_vira_uma_linha_por_OS(page, tmp_path):
    rows = ficha_sem_dois_pontos(20)
    abrir(page, csv_tmp(tmp_path, 'fichas_os_20.csv', rows))
    tit = [norm(t) for t in titulos_planilha(page)]
    for campo in CAMPOS:
        assert any(norm(campo) in t for t in tit), f"falta a coluna {campo!r} na planilha montada: {tit}"
    linhas = reg(page, PLAN).locator("tbody tr")
    textos = [linhas.nth(i).inner_text() for i in range(linhas.count())]
    assert len(textos) >= 10, textos   # a planilha mostra as primeiras linhas (15)
    for i in range(len(textos)):
        os_ = str(274962 + i)
        com = [t for t in textos if os_ in t]
        assert len(com) == 1, f"O.S. {os_} deveria ser uma linha só: {com}"
        for v in ('SERVIÇO NÚMERO %d' % i, SOL_COD[i % 3], TIPOS[i % 4], 'NÃO ATENDIDO'):
            assert v in com[0], f"{v!r} deveria estar na linha da O.S. {os_}: {com[0]!r}"
        assert "Ordem de Serviço" not in com[0] and "Solicitante" not in com[0], "rótulo da ficha virou dado"
    assert not any(norm("NAO_ATENDIDAS_R_ORDEM_SERVICO") == t for t in tit), "título do relatório virou coluna de dado"
