"""F-110: pendências da revisão de segurança da F-98 (docs/04_seguranca/revisao-f98.md): M-9 (tela com vários arquivos pesada
demais), B-19 (título de trecho que é valor de célula) e as notas sem nível (2º par rótulo/valor da ficha).
Sem relógio frágil: contam-se chamadas (Core.norm, Core.dataISO) e células desenhadas."""
import re, sys, os
import pytest
from conftest import RAIZ
from test_f104 import node
from test_etapa1 import enviar
from test_v2_e3 import abrir, reg, PLAN, csv_tmp, titulos_planilha
from test_v2_e1 import norm, SOZINHO, AJUDA

PROTO = os.path.join(RAIZ, 'docs', 'pesquisa', 'descoberta-de-padroes', 'prototipo')


# ---------------- B-19: título de trecho que varia entre registros não é título ----------------
def trecho_nomes_js():
    return """
const rows = [], pessoas = ['Raimunda Albuquerque', 'Josefa Bezerra'];
for (let i = 0; i < 12; i++) rows.push(['Pedido:', String(500 + i)], ['Tipo:', 'T' + (i % 3)], ['Cidade:', ['Recife', 'Natal'][i % 2]],
  [pessoas[i % 2]], ['Tipo:', 'R' + (i % 4)], ['Data:', '0' + (1 + i % 9) + '/03/2026'], ['']);
const m = Core.formula(rows, 'x.csv');
saida(m.grupos.filter(g => !g.ctx).map(g => g.nome));
"""


def test_B19_nome_de_pessoa_repetido_nao_vira_titulo_de_trecho():
    nomes = node(trecho_nomes_js())
    assert not any(re.search(r"Raimunda|Josefa|Albuquerque|Bezerra", n) for n in nomes), nomes
    assert "Tipo" in nomes and "Tipo (2)" in nomes, nomes


def test_B19_titulo_que_aparece_em_todos_os_registros_continua_valendo():
    nomes = node("""
const rows = [];
for (let i = 0; i < 10; i++) rows.push(['Pedido:', String(500 + i)], ['Tipo:', 'T' + (i % 3)], ['Itens relacionados'], ['Tipo:', 'R' + (i % 4)], ['']);
saida(Core.formula(rows, 'x.csv').grupos.filter(g => !g.ctx).map(g => g.nome));
""")
    assert any("elacionad" in n for n in nomes), nomes


def test_B19_prototipo_python_da_a_mesma_resposta():
    sys.path.insert(0, PROTO)
    import formula as F
    pessoas = ['Raimunda Albuquerque', 'Josefa Bezerra']
    rows = []
    for i in range(12):
        rows += [['Pedido:', str(500 + i)], ['Tipo:', 'T%d' % (i % 3)], ['Cidade:', ['Recife', 'Natal'][i % 2]], [pessoas[i % 2]],
                 ['Tipo:', 'R%d' % (i % 4)], ['Data:', '0%d/03/2026' % (1 + i % 9)], ['']]
    nomes = [g['nome'] for g in F.montar(F.preparar(rows), 'x.csv')['grupos'] if not g['ctx']]
    assert not any(re.search(r"Raimunda|Josefa", n) for n in nomes), nomes
    assert "Tipo" in nomes and "Tipo (2)" in nomes, nomes


# ---------------- notas: o 2º par rótulo/valor da linha da ficha vira coluna (caso real das O.S.) ----------------
def ficha_os(n, cic=True):
    sit, tp, pri = ['ATENDIDO', 'NÃO ATENDIDO'], ['Elétrica', 'Pintura', 'Manutenção'], ['Alta', 'Baixa', 'Média']
    l = [["RELATORIO_DE_OS_FICHA", "", "", ""]]
    for i in range(n):
        l += [["Ordem de Serviço:", str(300 + i), "", ""], ["Situação:", sit[i % 2], "Tipo:", tp[i % 3] if cic else "T%d" % i],
              ["Solicitante:", "F%d" % (10 + i), "Data Pedido:", "%02d/11/2026" % (1 + i % 28)],
              ["Local:", "Sala %d" % i, "Prioridade:", pri[i % 3]], ["", "", "", ""]]
    return l


def test_ficha_segundo_par_da_linha_vira_coluna_mesmo_com_valor_repetido():
    import json
    nomes = node("const r = %s; const m = Core.formula(r, 'f.csv'); saida(m.grupos.filter(g => !g.ctx).map(g => [g.nome, g.cel.length]));" % json.dumps(ficha_os(12)))
    d = dict(nomes)
    for campo in ("Situação", "Tipo", "Solicitante", "Data Pedido", "Local", "Prioridade"):
        assert d.get(campo) == 12, f"{campo}: {nomes}"


def test_ficha_segundo_par_no_navegador_tipo_e_prioridade_viram_colunas(page, tmp_path):
    abrir(page, csv_tmp(tmp_path, "os.csv", ficha_os(24)))
    tit = [norm(t) for t in titulos_planilha(page)]
    for campo in ("Situação", "Tipo", "Solicitante", "Data Pedido", "Local", "Prioridade"):
        assert any(norm(campo) in t for t in tit), f"falta a coluna {campo!r}: {tit}"


# ---------------- M-9: vários arquivos ----------------
def dois_arquivos(tmp_path, n, nc, datas=0):
    """A e B com os mesmos n registros (B em ordem invertida) e nc colunas; as últimas `datas` colunas de B são datas que não batem."""
    a = [["Pedido"] + ["Campo A%d" % k for k in range(nc - 1)]]
    b = [["Nº do pedido"] + ["Campo B%d" % k for k in range(nc - 1)]]
    for i in range(n):
        a.append([str(100000 + i)] + ["a%d_%d" % (i % 7, k) if k >= datas else "%02d/%02d/2026" % (1 + i % 28, 1 + k % 12) for k in range(nc - 1)])
        b.append([str(100000 + i)] + ["b%d_%d" % (i % 5, k) if k >= datas else "%02d/%02d/2025" % (1 + i % 28, 1 + k % 12) for k in range(nc - 1)])
    return csv_tmp(tmp_path, "a.csv", a), csv_tmp(tmp_path, "b.csv", b[:1] + b[1:][::-1])


CONTA = """() => { window.__n = { norm: 0, iso: 0 }; const n0 = Core.norm, i0 = Core.dataISO;
  Core.norm = function () { window.__n.norm++; return n0.apply(this, arguments); };
  Core.dataISO = function () { window.__n.iso++; return i0.apply(this, arguments); }; }"""


def test_M9_cruzamento_olha_so_a_amostra_de_5001_pares(page, tmp_path):
    a, b = dois_arquivos(tmp_path, 12000, 4)
    page.evaluate(CONTA)
    enviar(page, a, b)
    page.get_by_text(re.compile(f"{SOZINHO}|{AJUDA}")).first.wait_for(state="visible", timeout=60000)
    n = page.evaluate("() => window.__n.norm")
    # 4 colunas nos dois arquivos, no máximo 5001 pares: sem o teto eram 12.000 pares (mais de 90 mil chamadas)
    assert n <= 8 * 5001 + 6000, f"Core.norm chamado {n} vezes: o cruzamento não está limitado à amostra"


def test_M9_exemplos_de_data_sao_guardados_e_com_teto(page, tmp_path):
    a, b = dois_arquivos(tmp_path, 1500, 30, datas=29)   # 29 colunas de data que não batem com o outro arquivo: nenhum exemplo "desempata"
    page.evaluate(CONTA)
    enviar(page, a, b)
    page.get_by_text(re.compile(f"{SOZINHO}|{AJUDA}")).first.wait_for(state="visible", timeout=60000)
    abrir_tela = page.evaluate("() => window.__n.iso")
    ant = abrir_tela
    custos = []
    for _ in range(2):
        page.get_by_role("button", name="Corrigir", exact=True).first.click()
        page.wait_for_timeout(200)
        agora = page.evaluate("() => window.__n.iso"); custos.append(agora - ant); ant = agora
    print("conversões de data: abrir", abrir_tela, "cliques", custos)
    # sem guardar nem teto: 470 mil ao abrir (29 colunas x 400 a 1.500 registros x 30 células) e mais de 8 mil a cada clique
    assert abrir_tela <= 60000, f"{abrir_tela} conversões de data ao abrir a tela"
    assert max(custos) <= 12000, f"{custos}: cada clique refaz os exemplos"


def test_M9_miniatura_de_tabela_mostra_so_as_colunas_em_volta_da_celula(page, tmp_path):
    a, b = dois_arquivos(tmp_path, 40, 100)
    enviar(page, a, b)
    page.get_by_text(re.compile(f"{SOZINHO}|{AJUDA}")).first.wait_for(state="visible", timeout=30000)
    page.get_by_role("button", name="Corrigir", exact=True).first.click()
    page.wait_for_timeout(300)
    mini = page.locator('[aria-label="Registro inteiro"]')
    assert mini.count() > 0
    maior = max(mini.nth(i).locator("tbody td").count() for i in range(min(mini.count(), 12)))
    assert maior <= 2 * 21 + 2, f"a miniatura desenhou {maior} células de uma vez"


def test_M9_envio_com_linhas_demais_avisa_e_deixa_o_arquivo_de_fora(page, tmp_path):
    def grande(nome, n):
        p = tmp_path / nome
        p.write_text("Pedido;Valor\n" + "\n".join("%d;%d,50" % (200000 + i, i % 90) for i in range(n)) + "\n", encoding="utf-8")
        return p
    enviar(page, grande("g1.csv", 350000), grande("g2.csv", 350000))
    page.get_by_text(re.compile(r"ficou de fora.*linhas somadas")).first.wait_for(state="attached", timeout=60000)


# ---------------- nota: a memória veta a palavra que é valor de célula em QUALQUER arquivo do envio ----------------
def arq_b_raimunda(tmp_path):
    l = [["Codigo", "Abertura", "Raimunda", "Situacao"]]
    for i in range(12):
        l.append(["OS%d" % i, "%02d/03/2025" % (1 + i), str(i % 5), ["Aberto", "Fechado"][i % 2]])
    return csv_tmp(tmp_path, "b_raimunda.csv", l)


def arq_a_com_raimunda_em_celula(tmp_path):
    l = [["Pedido", "Entrega", "Responsavel", "Valor"]]
    for i in range(12):
        l.append(["P%d" % i, "%02d/04/2025" % (1 + i), "Raimunda" if i % 3 == 0 else "Josefa", "%d,50" % (10 + i)])
    return csv_tmp(tmp_path, "a_celula.csv", l)


def confirma_e_le_memoria(page, *arqs):
    enviar(page, *arqs)
    page.get_by_text(re.compile(f"{SOZINHO}|{AJUDA}")).first.wait_for(state="visible", timeout=8000)
    page.get_by_role("button", name="Confirmar", exact=True).first.click()
    page.wait_for_timeout(2500)
    return page.evaluate("() => JSON.stringify(Core.memoria.uso())")


def test_nota_palavra_que_e_valor_em_outro_arquivo_do_envio_nao_vai_para_a_memoria(page, tmp_path):
    uso = confirma_e_le_memoria(page, arq_a_com_raimunda_em_celula(tmp_path), arq_b_raimunda(tmp_path))
    assert re.findall(r'"(?:rot|viz):raimunda"', uso) == [], "o filtro olhou só as linhas do próprio arquivo"


def test_nota_sozinho_o_arquivo_b_ensina_a_palavra_precondicao(page, tmp_path):
    uso = confirma_e_le_memoria(page, arq_b_raimunda(tmp_path))
    assert re.findall(r'"(?:rot|viz):raimunda"', uso), "pré-condição: sem o outro arquivo a palavra é aprendida"
