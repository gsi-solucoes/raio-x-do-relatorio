"""F-109: pendências da revisão de segurança da F-97 (docs/04_seguranca/revisao-f97.md): M-7, B-15, B-16 e as duas notas.
M-7 (teto de linhas do jeito ficha), B-15/B-16 (memória só aprende palavra que não aparece em célula do arquivo inteiro)."""
import json, re
import pytest
from conftest import RAIZ
from test_f104 import node
from test_etapa1 import enviar
from test_v2_e3 import abrir, reg, PLAN, csv_tmp, FICHAS_OS

CONF = dict(name="Confirmar", exact=True)


def uso_json(page):
    return page.evaluate("() => JSON.stringify(Core.memoria.uso())")


def pistas(uso, palavra):
    return re.findall(r'"(?:rot|viz):%s"' % palavra, uso)


# ---------------- M-7: arquivo em ficha grande demais ----------------
def fichas_enormes(tmp_path, n):
    l = [["NAO_ATENDIDAS_R_ORDEM_SERVICO", "", "", "", "", "", "", ""]]
    for k in range(n):
        os_, desc, sit, sol, data, tipo = FICHAS_OS[k % 3]
        l += [["", "Ordem de Serviço", "", "", "", "", "", ""],
              ["", "", "", str(300000 + k), desc, "", "", ""],
              ["", "Situação", "", sit, "", "", "Tipo", tipo],
              ["", "Solicitante", "", sol, "", "", "Data Pedido", data],
              ["", "", "", "", "", "", "", ""]]
    return csv_tmp(tmp_path, "fichas_enormes.csv", l)


def test_M7_ficha_acima_do_teto_avisa_na_tela_nao_trava_e_nao_grava_o_formato(page, tmp_path):
    abrir(page, fichas_enormes(tmp_path, 40000))   # 200 mil linhas
    page.get_by_role("button", **CONF).first.click()
    page.locator("#toast").filter(has_text=re.compile("grande demais")).wait_for(state="visible", timeout=4000)
    t = page.locator("#toast").inner_text()
    assert "linhas" in t and "limite" in t, t
    assert page.evaluate("1 + 1") == 2, "a aba precisa continuar respondendo"
    assert page.evaluate("() => localStorage.getItem('raiox_fmt') || '{}'") in ("{}", "null", ""), "formato não pode ser gravado (laço)"
    assert page.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('raiox_fmt') || '{}')).length") == 0


def test_M7_ficha_dentro_do_teto_continua_importando(page, tmp_path):
    abrir(page, fichas_enormes(tmp_path, 300))
    page.get_by_role("button", **CONF).first.click()
    page.wait_for_timeout(1500)
    assert "grande demais" not in page.locator("#toast").inner_text()
    assert page.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('raiox_fmt') || '{}')).length") == 1


def test_M7_formato_ja_gravado_de_arquivo_enorme_avisa_e_diz_como_sair(page, tmp_path):
    abrir(page, fichas_enormes(tmp_path, 300))
    page.get_by_role("button", **CONF).first.click()
    page.wait_for_timeout(1500)
    page.reload(); page.wait_for_timeout(800)
    enviar(page, fichas_enormes(tmp_path, 40000))
    page.locator("#toast").filter(has_text=re.compile("grande demais")).wait_for(state="visible", timeout=4000)
    assert "Esquecer" in page.locator("#toast").inner_text()
    assert page.evaluate("1 + 1") == 2


# ---------------- B-15 / B-16 ----------------
def grande_com_palavra_tardia(n, extra):
    return (("const rows = [['Codigo', 'Abertura', 'Raimunda', 'Situacao']];"
            "for (let i = 0; i < %d; i++) rows.push(['OS' + i, '01/0' + (1 + i %% 9) + '/2025', String(i %% 50), i === %d - 1 ? 'Raimunda' : ['Aberto', 'Fechado'][i %% 2]]);"
            "const am = Core.formula(rows.slice(0, 5001), 'x.csv'), cs = Core.cerebro.pensar(am);"
            "const resp = cs.filter(c => c.parte === 'tipo').map(c => ({ parte: 'tipo', grupo: c.grupo, conceito: c.conceito, origem: 'pessoa', antes: c.conceito }));"
            "const u = Core.cerebro.aprender(Core.cerebro.usoVazio(), am, resp, 'x.csv'__EXTRA__);"
            "saida({ n: (JSON.stringify(u).match(/\"(rot|viz):raimunda\"/g) || []).length });") % (n, n)).replace("__EXTRA__", extra)


def test_B15_sem_o_arquivo_inteiro_a_amostra_deixa_passar_palavra_de_celula():
    assert node(grande_com_palavra_tardia(6000, ''))['n'] > 0, "pré-condição: a amostra sozinha deixa passar"


def test_B15_com_as_linhas_do_arquivo_inteiro_a_palavra_que_aparece_em_celula_nao_vai_para_a_memoria():
    js = grande_com_palavra_tardia(6000, ', rows')
    assert node(js)['n'] == 0


def test_B15_caminho_faltam_palavra_de_rotulo_em_celula_de_outra_coluna():
    js = ("const g = (nome, vals) => ({ nome, tipo_maioria: null, ctx: false, cel: vals.map((v, i) => [i, i + 2, 1, v]), valores: vals, viz_perto: [], viz_todos: [], qual_data: null });"
          "const ms = { registros: 3, datas: [], grupos: [g('Raimunda', ['1', '2', '3'])], rotulos_de_coluna: ['Raimunda'] };"
          "const linhas = [['Raimunda', 'Obs'], ['1', 'Raimunda'], ['2', 'x']];"
          "const cs = Core.cerebro.pensar(ms), c = cs.find(x => x.parte === 'tipo');"
          "const resp = [{ parte: 'tipo', grupo: 'Raimunda', conceito: c.conceito, origem: 'pessoa', antes: c.conceito }];"
          "const a = Core.cerebro.aprender(Core.cerebro.usoVazio(), ms, resp, 'x.csv'), b = Core.cerebro.aprender(Core.cerebro.usoVazio(), ms, resp, 'x.csv', linhas.slice(1));"
          "const n = u => (JSON.stringify(u).match(/\"(rot|viz):raimunda\"/g) || []).length; saida({ sem: n(a), com: n(b) });")
    r = node(js)
    assert r['sem'] > 0 and r['com'] == 0, r


def test_B15_linhas_hostis_nao_derrubam_o_aprender():
    js = ("const m = Core.formula([['Codigo', 'Abertura'], ['A1', '01/01/2025'], ['A2', '02/01/2025']], 'x.csv'), cs = Core.cerebro.pensar(m);"
          "const resp = cs.map(c => ({ parte: c.parte, grupo: c.grupo, conceito: c.conceito, origem: 'pessoa', antes: c.conceito }));"
          "for (const x of [null, 5, 'abc', [null, 3, {}, [[]]], { length: 9 }]) Core.cerebro.aprender(Core.cerebro.usoVazio(), m, resp, 'x.csv', x); saida(1);")
    assert node(js) == 1


def arquivo_6000(tmp_path):
    l = [["Codigo", "Abertura", "Raimunda", "Situacao"]]
    for i in range(6000):
        l.append(["OS%d" % i, "%02d/0%d/2025" % (1 + i % 28, 1 + i % 9), str(i % 50), "Raimunda" if i == 5999 else ["Aberto", "Fechado"][i % 2]])
    return csv_tmp(tmp_path, "seis_mil.csv", l)


def test_B15_no_navegador_arquivo_de_6000_linhas_nao_ensina_palavra_que_aparece_na_linha_6000(page, tmp_path):
    abrir(page, arquivo_6000(tmp_path))
    page.get_by_role("button", **CONF).first.click()
    page.wait_for_timeout(2500)
    assert pistas(uso_json(page), "raimunda") == []


def test_B16_cabecalho_escolhido_numa_linha_de_dados_nao_ensina_a_memoria(page, tmp_path):
    l = [["Codigo", "Abertura", "Cliente", "Situacao"]]
    for i in range(12):
        l.append(["OS%d" % i, "%02d/03/2025" % (1 + i), "Zorgado" if i == 2 else "Ana", ["Aberto", "Fechado"][i % 2]])
    abrir(page, csv_tmp(tmp_path, "b16.csv", l))
    page.locator("#colCab").click()
    page.locator("#dlgCol tr", has_text="linha 4").first.click()   # linha 4 = OS2 (Zorgado)
    page.wait_for_timeout(500)
    page.get_by_role("button", **CONF).first.click()
    page.wait_for_timeout(2000)
    assert pistas(uso_json(page), "zorgado") == [] and pistas(uso_json(page), "os2") == []


# ---------------- notas sem nível ----------------
def test_nota_nome_do_relatorio_tem_maxlength(page, tmp_path):
    abrir(page, arquivo_6000(tmp_path))
    assert page.locator("#colRel").get_attribute("maxlength") == "200"


def test_nota_grupo_que_so_aparece_depois_da_linha_5001_gera_aviso(page, tmp_path):
    l = []
    for k in range(1400):   # a partir da ficha 1100 (linha 5500) entra o campo "Prioridade", que a amostra da tela (5001 linhas) não vê
        l += [["", "Ordem de Serviço", "", "", "", "", "", ""], ["", "", "", str(400000 + k), "DESCRICAO %d" % k, "", "", ""],
              ["", "Situação", "", "ABERTO", "", "", "Tipo", "Eletrica"], ["", "Solicitante", "", "F%d" % k, "", "", "Data Pedido", "05/11/2026"]]
        if k >= 1100:
            l.append(["", "Prioridade", "", "ALTA", "", "", "", ""])
        l.append(["", "", "", "", "", "", "", ""])
    abrir(page, csv_tmp(tmp_path, "fichas_tardias.csv", [["TITULO", "", "", "", "", "", "", ""]] + l))
    page.get_by_role("button", **CONF).first.click()
    page.locator("#toast").filter(has_text=re.compile("depois da linha")).wait_for(state="visible", timeout=6000)


# ---------------- 2ª rodada (revisao-f109.md): M-8, B-17, B-18 e a ficha que não ensinava ----------------
def test_M8_aprender_varre_o_arquivo_inteiro_uma_vez_so_nao_uma_por_resposta():
    """Conta as leituras das linhas (Proxy), sem relógio: antes, cada resposta varria o arquivo de novo."""
    js = ("const rows = [['Codigo', 'Abertura', 'Encerramento', 'Valor', 'Situacao', 'Setor']];"
          "for (let i = 0; i < 2000; i++) rows.push(['OS' + i, '01/03/2025', '05/03/2025', String(10 + i) + ',50', ['Aberto', 'Fechado'][i % 2], 'texto livre ' + i]);"
          "const m = Core.formula(rows, 'x.csv'), cs = Core.cerebro.pensar(m);"
          "const resp = cs.map(c => ({ parte: c.parte, grupo: c.grupo, conceito: c.conceito, origem: 'pessoa', antes: c.conceito }));"
          "let lidas = 0; const P = new Proxy(rows.slice(1), { get(t, k, r) { if (typeof k === 'string' && /^\\d+$/.test(k)) lidas++; return Reflect.get(t, k, r); } });"
          "const u = Core.cerebro.aprender(Core.cerebro.usoVazio(), m, resp, 'x.csv', P);"
          "saida({ lidas, resp: resp.length, linhas: 2000 });")
    r = node(js)
    assert r['resp'] >= 5, r
    assert r['lidas'] <= 2 * r['linhas'], r


def uso_resp(page):
    return page.evaluate("() => Core.memoria.uso().respostas || 0")


def test_B17_ficha_recusada_pelo_teto_nao_ensina_a_memoria(page, tmp_path):
    abrir(page, fichas_enormes(tmp_path, 40000))
    page.get_by_role("button", **CONF).first.click()
    page.locator("#toast").filter(has_text=re.compile("grande demais")).wait_for(state="visible", timeout=4000)
    assert uso_resp(page) == 0


def test_B18_nome_do_arquivo_com_mais_de_200_caracteres_e_cortado_ao_confirmar(page, tmp_path):
    nome = "r" * 230 + ".csv"
    l = [["Codigo", "Abertura", "Situacao"]] + [["OS%d" % i, "%02d/03/2025" % (1 + i), ["Aberto", "Fechado"][i % 2]] for i in range(10)]
    abrir(page, csv_tmp(tmp_path, nome, l))
    assert len(page.locator("#colRel").input_value()) <= 200
    page.get_by_role("button", **CONF).first.click()
    page.wait_for_timeout(1500)
    tam = page.evaluate("() => Math.max(0, ...Object.values(JSON.parse(localStorage.getItem('raiox_fmt') || '{}')).map(f => f.conjunto.length))")
    assert 0 < tam <= 200, tam


def fichas_com_nomes(tmp_path, n):
    pessoas = ["Zorgado Pereira", "Marilene Souza", "Quintino Alves"]
    l = [["RELATORIO_DE_ORDENS", "", "", "", "", "", "", ""]]
    for k in range(n):
        l += [["", "Ordem de Serviço", "", "", "", "", "", ""], ["", "", "", str(500000 + k), "DESCRICAO %d" % k, "", "", ""],
              ["", "Situação", "", ["ABERTO", "FECHADO"][k % 2], "", "", "Tipo", ["Eletrica", "Civil"][k % 2]],
              ["", "Solicitante", "", pessoas[k % 3], "", "", "Data Pedido", "%02d/11/2026" % (1 + k % 28)], ["", "", "", "", "", "", "", ""]]
    return csv_tmp(tmp_path, "fichas_nomes.csv", l)


def test_ficha_ensina_o_rotulo_e_nao_guarda_nome_de_pessoa_nem_valor(page, tmp_path):
    abrir(page, fichas_com_nomes(tmp_path, 300))
    page.get_by_role("button", **CONF).first.click()
    page.wait_for_timeout(2500)
    u = uso_json(page).lower()
    assert re.search(r'"(rot|viz):(situacao|pedido|data)"', u), "a ficha deveria ensinar pelo menos um rótulo: " + u[:300]
    for palavra in ("zorgado", "marilene", "quintino", "aberto", "eletrica"):
        assert palavra not in u, palavra
