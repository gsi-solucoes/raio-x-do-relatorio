"""F-98 / V2 etapa E4: aceite da tela de colunas, parte 2 (registro inteiro, lupa, vários arquivos, consistência,
olhos nas fichas), CA-330 a CA-334 (especificacao-v2.md, V2.4 e V2.12) e os itens que a E3 deixou para a E4
(POP D-123 a D-130). Escrito SÓ a partir da especificação; não lê src/. Reaproveita o CONTRATO DA TELA T1–T9 da E3
(tests/test_v2_e3.py) e o Core.formula/Core.cerebro da E1.

CONTRATO DA E4 (a especificação só dá rótulos; os testes localizam por texto/rótulo, nunca por id ou classe)
 M1  Cada pergunta (item de lista, T3; em "Já identifiquei sozinho" depois de "Corrigir") contém 3 exemplos (V2.4,
     "3 por pergunta"). Cada exemplo = um elemento com `aria-label="Registro inteiro"`: a "janela" da miniatura.
     Dentro dele: o nome do registro (rótulo do identificador + valor, ex. "Pedido 9003"; sem rótulo "Registro N") e
     uma folha (a primeira <table> ou, se não houver, o primeiro elemento filho com `aria-label="Folha"`).
     Arquivo com menos de 3 registros mostra todos.
 M2  A célula perguntada fica em `<mark>` ou em elemento com `aria-current="true"`; contém o valor da célula.
 M3  Lupa: botões (exatos, dentro da janela) "🔍+", "🔍−" e "Ver o registro inteiro". 🔍+ aumenta a folha, 🔍− diminui,
     "Ver o registro inteiro" volta ao encaixe inicial. Mede-se pela largura da célula destacada (getBoundingClientRect).
     Ao abrir, a folha inteira cabe dentro da janela (retângulo da folha dentro do retângulo da janela).
 M4  Arrastar com o mouse (down/move/up) dentro da janela move a folha (a célula destacada muda de posição na tela).
 M5  Vários arquivos: dentro da janela cada arquivo aparece como uma parte cujo texto traz o NOME do arquivo
     (ex. "cruzar_a.csv") e as células do registro nele. Registro ausente: o texto "não aparece em <arquivo>".
 M6  "Em verde" = cor computada (color ou background-color) com o canal verde acima dos outros dois. Vale para o
     elemento que contém SÓ o texto da data (dd/mm/aaaa) igual à data perguntada, nos dois arquivos; data diferente
     NÃO fica verde.
 M7  Cruzamento (CA-332): o grupo resolvido pelo cruzamento fica em "Já identifiquei sozinho" (nunca em "Preciso da sua
     ajuda") e o texto do item traz "igual a X em N de M": X = nome do grupo do outro arquivo; M = registros que aparecem
     nos dois arquivos; N = os que têm valor igual. N/M >= 0,8.
 M8  Consistência (CA-333): no item do grupo aparece "No outro relatório você chamou de X. Usar o mesmo?" e um botão
     "Usar o mesmo" (exact) no item; ao clicar, o título da planilha montada passa a ser X.
 M9  Caixas "Mesmo valor em todas as linhas" e "Quase vazios": regiões `aria-label` exato, iguais à "Vazias ou só
     sujeira" (T7): abrem com clique, caixinha por coluna, "Selecionar todas", "Excluir".
 M10 "Não pertence?": botão (exact) em cada item de coluna. Abre a lista de valores do grupo, cada um com caixinha de
     marcar (nome acessível = valor); com algum marcado aparece a pergunta "vai para o grupo X ou para um grupo novo?"
     com o botão "Grupo novo" (exact). Resultado: nova coluna na planilha montada com os valores marcados, e a coluna
     de origem sem eles.
 M11 Config → Formatos lembrados → "Editar" (primeiro): abre a tela NOVA (região "Planilha montada" + "Confirmar"),
     sem a grade antiga ("Nome da coluna 1"). O × tira a coluna e Confirmar grava t="ignorar" no `raiox_fmt` (T9).
 Dados fictícios em tmp_path (cruzar_a.csv e cruzar_b.csv não vêm do gerador atual; o teste os monta com a mesma
 ideia da V2.12: mesmos registros, nomes diferentes).
"""
import re, pathlib
import pytest
from conftest import RAIZ, URL
from test_etapa1 import enviar
from test_v2_e1 import norm, SOZINHO, AJUDA, V2
from test_v2_e3 import (abrir, itens, item_de, reg, th, titulos_planilha, campo_nome, csv_tmp, sem_erro,
                        arquivo_fichas_os, FICHAS_OS, PLAN, TIR, VAZ, dados_v2_e3)  # noqa: F401

SOZ, AJU = SOZINHO, AJUDA
MESMO, QUASE = "Mesmo valor em todas as linhas", "Quase vazios"
JANELA = "Registro inteiro"


# ---------------- dados ----------------
def datas(i):
    return "%02d/%02d/2026" % (1 + i % 28, 1 + (i // 28) % 12)


def cidade(i):
    return ["Recife", "Natal", "Maceió", "Aracaju"][i % 4]


def cruzar(tmp_path, n=40, trocadas_cidade=5, ausentes_em_b=0, datas_trocadas=()):
    """A: Pedido;Data do pedido;Cliente;Cidade;Valor. B: mesmos registros (ordem invertida), nomes diferentes.
    `trocadas_cidade` cidades diferentes em B; `ausentes_em_b` registros de A que B não tem (B ganha outros);
    `datas_trocadas` índices cuja data muda em B."""
    a = [["Pedido", "Data do pedido", "Cliente", "Cidade", "Valor"]]
    b = [["Nº do pedido", "Dt abertura", "Nome do cliente", "Município", "Total"]]
    for i in range(n):
        pid = 9000 + i
        a.append([str(pid), datas(i), "Cliente %02d" % i, cidade(i), "%d,50" % (100 + i)])
        if i < n - ausentes_em_b:
            d = datas(i + 3) if i in datas_trocadas else datas(i)
            c = "Cuiabá" if i < trocadas_cidade else cidade(i)
            b.append([str(pid), d, "Cliente %02d" % i, c, "%d,50" % (100 + i)])
    for k in range(ausentes_em_b):
        b.append([str(9500 + k), datas(k), "Outro %02d" % k, cidade(k), "%d,50" % (900 + k)])
    b = [b[0]] + b[1:][::-1]
    return csv_tmp(tmp_path, "cruzar_a.csv", a), csv_tmp(tmp_path, "cruzar_b.csv", b)


def abrir_varios(page, *arqs):
    enviar(page, *arqs)
    page.get_by_text(re.compile(f"{SOZ}|{AJU}")).first.wait_for(state="visible", timeout=8000)


def exemplos(item):
    return item.locator(f'[aria-label="{JANELA}"]')


def box(loc):
    return loc.evaluate("e => { const r = e.getBoundingClientRect(); return {x:r.x, y:r.y, w:r.width, h:r.height}; }")


def destaque(janela):
    return janela.locator('mark, [aria-current="true"]').first


def folha(janela):
    t = janela.locator("table").first
    return t if t.count() else janela.locator('[aria-label="Folha"]').first


VERDE_JS = """(j) => [...j.querySelectorAll('*')].filter(e => !e.children.length && e.textContent.trim()).map(e => {
  const s = getComputedStyle(e), p = x => (x.match(/[\\d.]+/g) || []).map(Number);
  const v = c => { const [r, g, b, a] = p(c); return a === 0 ? false : g > r + 20 && g > b + 20; };
  return [e.textContent.trim(), v(s.color) || v(s.backgroundColor) || (e.parentElement && v(getComputedStyle(e.parentElement).backgroundColor))];
})"""


def verdes(janela):
    return janela.evaluate(VERDE_JS)


def pergunta(page, coluna):
    return item_de(page, coluna)


# ---------------- CA-330 ----------------
def test_CA330_pergunta_mostra_3_registros_inteiros_com_a_celula_perguntada_destacada(page, tmp_path):
    a, b = cruzar(tmp_path)
    abrir(page, a)
    it = pergunta(page, "Data do pedido")
    ex = exemplos(it)
    assert ex.count() == 3, "V2.4: 3 exemplos por pergunta"
    for i in range(3):
        j = ex.nth(i)
        txt = j.inner_text()
        m = re.search(r"Pedido (90\d\d)", txt)
        assert m, f"nome do registro 'Pedido NNNN' ausente: {txt[:120]!r}"
        n = int(m.group(1)) - 9000
        for v in ("Cliente %02d" % n, cidade(n), datas(n), "%d,50" % (100 + n)):
            assert v in txt, f"registro inteiro: falta {v!r}"
        assert destaque(j).inner_text().strip() == datas(n), "a célula perguntada (a data) deve estar destacada"


def test_CA330_registro_de_outra_linha_nao_aparece_no_exemplo(page, tmp_path):
    a, _ = cruzar(tmp_path)
    abrir(page, a)
    j = exemplos(pergunta(page, "Data do pedido")).first
    n = int(re.search(r"Pedido (90\d\d)", j.inner_text()).group(1))
    outro = "Cliente %02d" % ((n - 9000 + 1) % 40)
    assert outro not in j.inner_text()


def test_CA330_abre_com_a_folha_inteira_visivel_e_a_lupa_aproxima(page, tmp_path):
    a, _ = cruzar(tmp_path)
    abrir(page, a)
    j = exemplos(pergunta(page, "Data do pedido")).first
    j.scroll_into_view_if_needed()
    jb, fb = box(j), box(folha(j))
    assert fb["x"] >= jb["x"] - 1 and fb["x"] + fb["w"] <= jb["x"] + jb["w"] + 1, "folha inteira cabe na janela"
    assert fb["y"] >= jb["y"] - 1 and fb["y"] + fb["h"] <= jb["y"] + jb["h"] + 1
    w0 = box(destaque(j))["w"]
    j.get_by_role("button", name="🔍+", exact=True).click()
    w1 = box(destaque(j))["w"]
    assert w1 > w0 * 1.1, f"🔍+ deveria aproximar ({w0} -> {w1})"
    j.get_by_role("button", name="🔍−", exact=True).click()
    w2 = box(destaque(j))["w"]
    assert w2 < w1
    j.get_by_role("button", name="🔍+", exact=True).click()
    j.get_by_role("button", name="Ver o registro inteiro", exact=True).click()
    assert abs(box(destaque(j))["w"] - w0) < 1.5, "Ver o registro inteiro volta ao encaixe inicial"


def test_CA330_arrastar_move_a_folha_e_o_texto_nao_e_abreviado(page, tmp_path):
    a, _ = cruzar(tmp_path)
    abrir(page, a)
    j = exemplos(pergunta(page, "Data do pedido")).first
    for _ in range(3):
        j.get_by_role("button", name="🔍+", exact=True).click()
    antes = box(destaque(j))
    jb = box(j)
    page.mouse.move(jb["x"] + jb["w"] / 2, jb["y"] + jb["h"] / 2)
    page.mouse.down()
    page.mouse.move(jb["x"] + jb["w"] / 2 - 60, jb["y"] + jb["h"] / 2 - 10, steps=6)
    page.mouse.up()
    depois = box(destaque(j))
    assert abs(depois["x"] - antes["x"]) > 10 or abs(depois["y"] - antes["y"]) > 3, "arrastar deve mover a folha"
    assert "…" not in j.inner_text() and "..." not in j.inner_text(), "o texto nunca é abreviado"


def test_CA330_nome_do_registro_sem_rotulo_e_registro_N(page):
    abrir(page, V2 / "5_notas_sem_cabecalho.csv")
    it = (itens(page, AJU).first if itens(page, AJU).count() else item_de(page, itens(page, SOZ).first.inner_text().split("\n")[0]))
    assert re.search(r"Registro \d+", exemplos(it).first.inner_text())


def test_CA330_ficha_mostra_a_ficha_inteira_da_OS_e_so_dela(page, tmp_path):
    abrir(page, arquivo_fichas_os(tmp_path))
    it = pergunta(page, "Solicitante")
    ex = exemplos(it)
    assert ex.count() == 3
    for i in range(3):
        txt = ex.nth(i).inner_text()
        achadas = [f for f in FICHAS_OS if f[0] in txt]
        assert len(achadas) == 1, f"o exemplo deve ser UMA O.S.: {txt[:200]!r}"
        os_, desc, sit, sol, data, tipo = achadas[0]
        for v in (desc, sit, sol, data, tipo, "Situação", "Solicitante"):
            assert v in txt, f"ficha inteira: falta {v!r}"
        assert f"Ordem de Serviço {os_}" in txt or os_ in txt


# ---------------- CA-331 ----------------
def test_CA331_mesmo_registro_nos_dois_arquivos_com_data_igual_em_verde(page, tmp_path):
    a, b = cruzar(tmp_path, datas_trocadas=range(0, 40, 2))
    abrir_varios(page, a, b)
    it = pergunta(page, "Data do pedido")
    ex = exemplos(it)
    assert ex.count() == 3
    for i in range(3):
        j = ex.nth(i)
        txt = j.inner_text()
        assert "cruzar_a.csv" in txt and "cruzar_b.csv" in txt, "a miniatura mostra o registro nos dois arquivos"
        n = int(re.search(r"Pedido (90\d\d)", txt).group(1)) - 9000
        assert txt.count("Cliente %02d" % n) >= 2, "o mesmo registro (pelo identificador) nos dois"
        v = verdes(j)
        da = datas(n)
        db = datas(n + 3) if n % 2 == 0 else datas(n)
        if da == db:
            assert sum(1 for t, g in v if t == da and g) >= 2, f"data igual {da} em verde nos dois: {v}"
        else:
            assert not any(t in (da, db) and g for t, g in v), f"datas diferentes não ficam verdes: {v}"


def test_CA331_registro_ausente_diz_que_nao_aparece_no_outro(page, tmp_path):
    a, b = cruzar(tmp_path, n=12, trocadas_cidade=0, ausentes_em_b=9)
    abrir_varios(page, a, b)
    ex = exemplos(pergunta(page, "Data do pedido"))
    n_aus = 0
    for i in range(ex.count()):
        txt = ex.nth(i).inner_text()
        pid = int(re.search(r"Pedido (90\d\d)", txt).group(1)) - 9000
        ausente = pid >= 3
        assert ("não aparece em cruzar_b.csv" in txt) == ausente, (pid, txt[:200])
        n_aus += ausente
    assert n_aus >= 1, "a amostra deveria ter ao menos um registro ausente de cruzar_b.csv (9 de 12 estão ausentes)"


def test_CA331_um_arquivo_so_nao_fala_de_outro_arquivo(page, tmp_path):
    a, _ = cruzar(tmp_path)
    abrir(page, a)
    assert "não aparece em" not in exemplos(pergunta(page, "Data do pedido")).first.inner_text()


# ---------------- CA-332 ----------------
def test_CA332_grupo_igual_a_um_grupo_nomeado_do_outro_arquivo_sai_sem_pergunta(page, tmp_path):
    a, b = cruzar(tmp_path, trocadas_cidade=5)
    abrir_varios(page, a, b)
    assert not itens(page, AJU).filter(has_text="Município").count(), "resolvido pelo cruzamento: não é pergunta"
    it = itens(page, SOZ).filter(has_text="Município")
    assert it.count() == 1
    m = re.search(r"igual a (.+?) em (\d+) de (\d+)", it.first.inner_text())
    assert m, f"prova 'igual a X em N de M' ausente: {it.first.inner_text()!r}"
    assert m.group(1).strip() == "Cidade"
    assert (int(m.group(2)), int(m.group(3))) == (35, 40), m.groups()


def test_CA332_abaixo_de_80_por_cento_nao_resolve_pelo_cruzamento(page, tmp_path):
    a, b = cruzar(tmp_path, trocadas_cidade=14)  # 26 de 40 = 65%
    abrir_varios(page, a, b)
    it = itens(page, SOZ).filter(has_text="Município")
    txt = it.first.inner_text() if it.count() else itens(page, AJU).filter(has_text="Município").first.inner_text()
    assert not re.search(r"igual a Cidade em", txt)


def test_CA332_limite_de_80_por_cento_vale(page, tmp_path):
    a, b = cruzar(tmp_path, trocadas_cidade=8)  # 32 de 40 = 80%
    abrir_varios(page, a, b)
    m = re.search(r"igual a Cidade em (\d+) de (\d+)", itens(page, SOZ).filter(has_text="Município").first.inner_text())
    assert m and (int(m.group(1)), int(m.group(2))) == (32, 40)


# ---------------- CA-333 ----------------
def test_CA333_mesma_informacao_com_nome_diferente_avisa_e_propoe_o_mesmo_nome(page, tmp_path):
    a, b = cruzar(tmp_path)
    abrir_varios(page, a, b)
    it = itens(page, SOZ).filter(has_text="Município").first
    assert re.search(r"No outro relatório você chamou de Cidade\.\s*Usar o mesmo\?", it.inner_text())
    assert th(page, "Município").count() == 1
    it.get_by_role("button", name="Usar o mesmo", exact=True).click()
    assert th(page, "Município").count() == 0
    assert th(page, "Cidade").count() >= 1


def test_CA333_o_nome_dado_pela_pessoa_no_outro_relatorio_e_o_proposto(page, tmp_path):
    a, b = cruzar(tmp_path)
    abrir_varios(page, a, b)
    c = campo_nome(item_de(page, "Cidade"))
    c.fill("Praça de venda")
    c.press("Tab")
    it = itens(page, SOZ).filter(has_text="Município").first
    assert "chamou de Praça de venda" in it.inner_text()


def test_CA333_nomes_iguais_nao_geram_aviso(page, tmp_path):
    a, _ = cruzar(tmp_path)
    abrir_varios(page, a, a)
    assert "No outro relatório você chamou de" not in reg(page, SOZ).inner_text()


# ---------------- CA-334 ----------------
def test_CA334_em_390px_a_miniatura_nao_cria_rolagem_horizontal(page, tmp_path):
    page.set_viewport_size({"width": 390, "height": 800})
    a, b = cruzar(tmp_path)
    abrir_varios(page, a, b)
    it = pergunta(page, "Data do pedido")
    j = exemplos(it).first
    j.scroll_into_view_if_needed()
    for _ in range(3):
        j.get_by_role("button", name="🔍+", exact=True).click()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "a página rolou na horizontal"
    jb = box(j)
    assert jb["x"] >= -1 and jb["x"] + jb["w"] <= 391
    ok = j.evaluate("e => e.scrollWidth >= e.clientWidth")
    assert ok
    antes = box(destaque(j))
    page.mouse.move(jb["x"] + jb["w"] / 2, jb["y"] + jb["h"] / 2)
    page.mouse.down(); page.mouse.move(jb["x"] + 20, jb["y"] + jb["h"] / 2, steps=5); page.mouse.up()
    assert abs(box(destaque(j))["x"] - antes["x"]) > 5, "a folha arrasta dentro da janela"
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")


# ---------------- vários arquivos de uma vez ----------------
def test_E4_dois_arquivos_de_OS_em_ficha_somam_numa_planilha_so(page, tmp_path):
    p1 = arquivo_fichas_os(tmp_path)
    extra = [("275100", "REPARAR TORNEIRA DO BANHEIRO", "NÃO ATENDIDO", "F700001", "08/11/2026", "Hidráulica"),
             ("275101", "PINTAR PAREDE DA RECEPÇÃO", "NÃO ATENDIDO", "F700002", "09/11/2026", "Pintura")]
    l = [["NAO_ATENDIDAS_R_ORDEM_SERVICO", "", "", "", "", "", "", ""]]
    for os_, desc, sit, sol, data, tipo in extra:
        l += [["", "Ordem de Serviço", "", "", "", "", "", ""], ["", "", "", os_, desc, "", "", ""],
              ["", "Situação", "", sit, "", "", "Tipo", tipo], ["", "Solicitante", "", sol, "", "", "Data Pedido", data],
              ["", "", "", "", "", "", "", ""]]
    p2 = csv_tmp(tmp_path, "fichas_os_2.csv", l)
    abrir_varios(page, p1, p2)
    linhas = reg(page, PLAN).locator("tbody tr")
    txt = [linhas.nth(i).inner_text() for i in range(linhas.count())]
    esperadas = [f[0] for f in FICHAS_OS] + [e[0] for e in extra]
    # a planilha mostra no máximo 10 linhas (D-130); 5 O.S. cabem
    for os_ in esperadas:
        assert sum(os_ in t for t in txt) == 1, f"O.S. {os_} deveria aparecer uma vez: {txt}"
    assert len(txt) == 5
    corpo = reg(page, PLAN).inner_text()
    assert "5" in page.locator("body").inner_text() and ("5 registros" in page.locator("body").inner_text()
                                                         or re.search(r"\b5\b", corpo + page.locator("body").inner_text()))
    tit = [norm(t) for t in titulos_planilha(page)]
    for campo in ("Situação", "Tipo", "Solicitante", "Data Pedido"):
        assert sum(norm(campo) in t for t in tit) == 1, f"coluna {campo!r} deveria existir uma vez (os dois arquivos juntam): {tit}"


def test_E4_carregar_relatorio_aceita_varios_e_nada_sai_do_aparelho(ctx, tmp_path):
    pg = ctx.new_page()
    erros = sem_erro(pg)
    pg.goto(URL)
    pg.wait_for_timeout(500)
    a, b = cruzar(tmp_path)
    ctx.reqs.clear()
    abrir_varios(pg, a, b)
    assert not erros
    assert all(u.startswith(URL) or u.startswith("data:") or u.startswith("blob:") for u in ctx.reqs), ctx.reqs


def test_E4_valor_do_arquivo_na_miniatura_entra_como_texto_nao_como_html(page, tmp_path):
    erros = sem_erro(page)
    ruim = '<img src=x onerror="window.__xss=1">'
    l = [["Pedido", "Data", "Obs"]] + [[str(100 + i), datas(i), ruim if i % 3 == 0 else "ok"] for i in range(20)]
    abrir(page, csv_tmp(tmp_path, "xss2.csv", l))
    it = pergunta(page, "Obs")
    exemplos(it).first.scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    assert page.evaluate("window.__xss") is None
    assert page.locator("img[src=x]").count() == 0
    assert not erros


# ---------------- olhos nas fichas (4 células por linha) ----------------
FICHAS4 = [("301", "Sala 2", "Alta", "NÃO ATENDIDO", "Manutenção", "F11", "05/11/2026"),
           ("302", "Depósito", "Baixa", "NÃO ATENDIDO", "Elétrica", "F12", "06/11/2026"),
           ("303", "Recepção", "Média", "ATENDIDO", "Pintura", "F13", "07/11/2026")]


def arquivo_fichas_4(tmp_path):
    l = [["RELATORIO_DE_OS_FICHA", "", "", "", ""]]
    for os_, local, prio, sit, tipo, sol, data in FICHAS4:
        l += [["Ordem de Serviço", os_, "", "", ""], ["Situação", sit, "Tipo", tipo, ""],
              ["Solicitante", sol, "Data Pedido", data, ""], ["Local", local, "Prioridade", prio, ""], ["", "", "", "", ""]]
    return csv_tmp(tmp_path, "fichas4.csv", l)


def test_E4_olhos_ficha_com_4_celulas_por_linha_acha_os_seis_campos(page, tmp_path):
    abrir(page, arquivo_fichas_4(tmp_path))
    tit = [norm(t) for t in titulos_planilha(page)]
    for campo in ("Situação", "Tipo", "Solicitante", "Data Pedido", "Local", "Prioridade"):
        assert any(norm(campo) in t for t in tit), f"falta a coluna {campo!r}: {tit}"
    assert not any(re.fullmatch(r"(grupo|campo|coluna) ?\d+", t) for t in tit), f"coluna sem nome: {tit}"
    linhas = reg(page, PLAN).locator("tbody tr")
    textos = [linhas.nth(i).inner_text() for i in range(linhas.count())]
    for os_, local, prio, sit, tipo, sol, data in FICHAS4:
        com = [t for t in textos if os_ in t]
        assert len(com) == 1, f"O.S. {os_}: {com}"
        for v in (local, prio, tipo, sol):
            assert v in com[0], f"{v!r} na linha da O.S. {os_}: {com[0]!r}"
        assert "Prioridade" not in com[0] and "Solicitante" not in com[0]


def arquivo_trecho_interno(tmp_path):
    l = [["RELATORIO_OS", "", "", ""]]
    for i, (os_, desc, tipo) in enumerate([("401", "TROCAR FECHADURA", "Marcenaria"), ("402", "TROCAR TORNEIRA", "Hidráulica"),
                                           ("403", "LIMPAR CALHA", "Limpeza")]):
        l += [["Ordem de Serviço", os_, "", ""], ["Descrição", desc, "Tipo", tipo],
              ["Ordem de Serviço Relacionadas", "", "", ""], ["Número", str(900 + i), "Tipo", ["Elétrica", "Pintura", "Piso"][i]],
              ["", "", "", ""]]
    return csv_tmp(tmp_path, "trecho.csv", l)


def test_E4_grupo_de_trecho_interno_recebe_o_nome_do_trecho_e_nao_numero(page, tmp_path):
    abrir(page, arquivo_trecho_interno(tmp_path))
    tit = titulos_planilha(page)
    assert not any(re.search(r"\(\d+\)", t) for t in tit), f"sufixo numérico no título: {tit}"
    tipos = [t for t in tit if norm("Tipo") in norm(t)]
    assert len(tipos) == 2, tit
    assert any(re.search(r"relacionad", t, re.I) for t in tipos), f"o 2º Tipo deveria levar o nome do trecho: {tipos}"
    assert len(set(tipos)) == 2


# ---------------- caixas: Mesmo valor / Quase vazios ----------------
def arquivo_caixas(tmp_path):
    l = [["Pedido", "Moeda", "Observação", "Região", "Total"]]
    for i in range(40):
        l.append([str(8000 + i), "BRL", "Urgente" if i == 7 else "", ["Sul", "Norte", "Leste"][i % 3], f"{20 + i},00"])
    return csv_tmp(tmp_path, "caixas.csv", l)


def abrir_caixa(page, nome):
    caixa = reg(page, nome)
    if not caixa.get_by_role("button", name="Selecionar todas", exact=True).is_visible():
        caixa.get_by_text(re.compile(re.escape(nome))).first.click()
    return caixa


def test_E4_mesmo_valor_em_todas_as_linhas_vai_para_a_caixa_e_excluir_tira(page, tmp_path):
    abrir(page, arquivo_caixas(tmp_path))
    caixa = abrir_caixa(page, MESMO)
    t = caixa.inner_text()
    assert "Moeda" in t
    for n in ("Pedido", "Região", "Total", "Observação"):
        assert n not in t, f"{n} não tem o mesmo valor em todas as linhas"
    assert th(page, "Moeda").count() == 1
    caixa.get_by_role("button", name="Selecionar todas", exact=True).click()
    assert caixa.get_by_role("checkbox").first.is_checked()
    caixa.get_by_role("button", name="Excluir", exact=True).click()
    assert th(page, "Moeda").count() == 0
    assert th(page, "Região").count() == 1


def test_E4_quase_vazios_menos_de_5_por_cento_preenchido(page, tmp_path):
    abrir(page, arquivo_caixas(tmp_path))
    caixa = abrir_caixa(page, QUASE)
    t = caixa.inner_text()
    assert "Observação" in t, "1 de 40 preenchido (2,5%) é quase vazio"
    for n in ("Pedido", "Região", "Total", "Moeda"):
        assert n not in t
    caixa.get_by_role("button", name="Selecionar todas", exact=True).click()
    caixa.get_by_role("button", name="Excluir", exact=True).click()
    assert th(page, "Observação").count() == 0 and th(page, "Total").count() == 1


def test_E4_coluna_com_5_por_cento_ou_mais_nao_e_quase_vazia(page, tmp_path):
    l = [["Pedido", "Observação", "Total"]] + [[str(i), "Urgente" if i % 10 == 0 else "", f"{i},00"] for i in range(40)]  # 4/40 = 10%
    abrir(page, csv_tmp(tmp_path, "dez.csv", l))
    assert th(page, "Observação").count() == 1
    assert "Observação" not in reg(page, QUASE).inner_text() if reg(page, QUASE).count() else True


# ---------------- "Não pertence?" ----------------
def arquivo_contatos(tmp_path):
    l = [["Pedido", "Contato", "Total"]]
    for i in range(30):
        l.append([str(500 + i), f"maria{i}@exemplo.com" if i in (4, 11, 20) else f"(81) 9{8000 + i:04d}-{1000 + i}", f"{10 + i},00"])
    return csv_tmp(tmp_path, "contatos.csv", l)


def test_E4_nao_pertence_leva_valores_marcados_para_um_grupo_novo(page, tmp_path):
    abrir(page, arquivo_contatos(tmp_path))
    it = pergunta(page, "Contato")
    antes = len(titulos_planilha(page))
    it.get_by_role("button", name="Não pertence?", exact=True).click()
    assert it.get_by_text(re.compile("vai para o grupo", re.I)).count() == 0, "a pergunta só aparece depois de marcar"
    for e in ("maria4@exemplo.com", "maria11@exemplo.com", "maria20@exemplo.com"):
        it.get_by_role("checkbox", name=e, exact=True).check()
    assert re.search(r"vai para o grupo .+ ou para um grupo novo\?", it.inner_text())
    it.get_by_role("button", name="Grupo novo", exact=True).click()
    assert len(titulos_planilha(page)) == antes + 1
    linhas = reg(page, PLAN).locator("tbody tr")
    txt = " ".join(linhas.nth(i).inner_text() for i in range(linhas.count()))
    assert "maria4@exemplo.com" in txt
    assert it.get_by_role("checkbox", name="maria4@exemplo.com", exact=True).count() == 0 or \
        not it.get_by_role("checkbox", name="maria4@exemplo.com", exact=True).is_visible()


# ---------------- Config → Editar com a tela nova ----------------
def test_E4_editar_da_config_abre_a_tela_nova_e_grava(page):
    abrir(page, V2 / "1_vendas_loja.csv")
    page.get_by_role("button", name="Confirmar", exact=True).first.click()
    page.wait_for_timeout(800)
    for _ in range(3):  # depois de Confirmar pode abrir uma janela de acompanhamento: fecha com Esc
        if not page.locator("dialog[open]").count():
            break
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
    page.get_by_text("Config", exact=True).first.click()
    page.wait_for_timeout(300)
    page.get_by_role("button", name="Editar", exact=True).first.click()
    page.wait_for_timeout(500)
    assert reg(page, PLAN).is_visible(), "Editar deve abrir a tela nova (Planilha montada)"
    assert page.get_by_label("Nome da coluna 1", exact=True).count() == 0, "a grade antiga não deve aparecer"
    th(page, "Cidade").first.get_by_role("button", name=re.compile(r"^(×|Tirar)")).first.click()
    page.get_by_role("button", name="Confirmar", exact=True).first.click()
    page.wait_for_timeout(800)
    fmt = page.evaluate("localStorage.getItem('raiox_fmt')") or ""
    assert re.search(r'"n":"Cidade","t":"ignorar"', fmt)
