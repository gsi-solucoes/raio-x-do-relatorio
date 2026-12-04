"""F-97 / V2 etapa E3: aceite da nova tela de colunas, parte 1, CA-320 a CA-327 (especificacao-v2.md, V2.4 e V2.12).
Escrito SÓ a partir da especificação (V2.1, V2.4, V2.13) e dos contratos do Core da E1. Não lê src/.

CONTRATO DA TELA (a especificação só dá rótulos; os testes localizam por texto/rótulo, nunca por id ou classe)
 T1  A tela aparece sozinha depois de `enviar(...)` (input[type=file]) de um formato desconhecido. Ela tem o botão
     "Confirmar" (exact) ao final, como a 9a.
 T2  Regiões (qualquer elemento com `aria-label` exato): "Planilha montada" (contém uma <table>; cada coluna = <th>),
     "Colunas tiradas", "Já identifiquei sozinho", "Preciso da sua ajuda", "Vazias ou só sujeira".
 T3  Cada coluna das duas listas = um item de lista (role listitem) que contém o nome ORIGINAL da coluna. A pergunta
     (texto "Parece X", botões "Sim" e "Não, é…", campo "Entra na planilha como:") fica dentro desse mesmo item. Em
     "Já identifiquei sozinho" o botão "Corrigir" do item abre a mesma pergunta (V2.4).
 T4  O × de cada coluna é um botão dentro do <th> (nome acessível "×" ou começando com "Tirar"). "Voltar" é botão (exact)
     dentro do item da coluna em "Colunas tiradas".
 T5  "Não, é…" oferece as opções como botões (exact) dentro do item, ou como <select> (combobox) do item.
 T6  O nome original aparece como dica do <th> (atributo title ou texto) ao passar o mouse.
 T7  "Vazias ou só sujeira" pode abrir com clique (details/título); dentro dela: uma caixinha de marcar por coluna que
     contém o nome da coluna, "Selecionar todas" e "Excluir".
 T8  "Entra na planilha como:" é o rótulo (label) de um campo de texto; o valor vale ao sair do campo (Tab) ou Enter.
 T9  O tipo que entra no formato lembrado é conferido só por: a coluna existe no `raiox_fmt` com "t" diferente de "ignorar".
     (Os nomes internos dos tipos não estão na especificação.)
 Oráculo do cérebro: Core.formula + Core.cerebro.pensar (E1), com a carga embutida (o app usa a mesma).
 CA-320: "coluna sozinho" = todas as conclusões dela (tipo e, se data, papel) com boca "Já identifiquei sozinho".
"""
import json, re, pathlib, subprocess, sys
import pytest
from conftest import RAIZ, URL
from test_etapa1 import enviar
from test_v2_e1 import linhas_de, pensar, norm, SOZINHO, AJUDA, V2

SOZ, AJU, PLAN, TIR, VAZ = SOZINHO, AJUDA, "Planilha montada", "Colunas tiradas", "Vazias ou só sujeira"


@pytest.fixture(scope="session", autouse=True)
def dados_v2_e3():
    subprocess.run([sys.executable, "-I", str(RAIZ / "tests" / "gerar_dados_v2.py")], check=True, capture_output=True)


# ---------------- apoio ----------------
def reg(page, nome):
    return page.locator(f'[aria-label="{nome}"]').first


def abrir(page, caminho):
    enviar(page, caminho)
    page.get_by_text(re.compile(f"{SOZ}|{AJU}")).first.wait_for(state="visible", timeout=8000)


def itens(page, nome):
    return reg(page, nome).get_by_role("listitem")


def item_de(page, coluna):
    """Item da coluna nas duas listas; se estiver em 'Já identifiquei sozinho', abre o Corrigir."""
    i = itens(page, AJU).filter(has_text=coluna)
    if i.count():
        return i.first
    i = itens(page, SOZ).filter(has_text=coluna)
    assert i.count(), f"coluna {coluna!r} não está em nenhuma das duas listas"
    i.first.get_by_role("button", name="Corrigir", exact=True).click()
    return i.first


def th(page, titulo):
    return reg(page, PLAN).locator("th").filter(has_text=titulo)


def titulos_planilha(page):
    return [t.strip() for t in reg(page, PLAN).locator("th").all_inner_texts()]


def responder(item, opcao):
    item.get_by_role("button", name="Não, é…", exact=True).click()
    b = item.get_by_role("button", name=opcao, exact=True)
    if b.count():
        b.first.click()
    else:
        item.get_by_role("combobox").first.select_option(label=opcao)


def campo_nome(item):
    return item.get_by_label("Entra na planilha como:")


def csv_tmp(tmp_path, nome, linhas, sep=";"):
    p = tmp_path / nome
    p.write_text("\n".join(sep.join(l) for l in linhas) + "\n", encoding="utf-8")
    return p


def conclusoes(page, arq):
    return pensar(page, linhas_de(V2 / arq), arq)


def sem_erro(page):
    erros = []
    page.on("pageerror", lambda e: erros.append(str(e)))
    return erros


# ---------------- CA-320 ----------------
@pytest.mark.parametrize("arq", ["prova_000_biblioteca.csv", "prova_001_eventos.csv", "prova_004_transportadora.csv",
                                 "1_vendas_loja.csv"])
def test_CA320_duas_listas_somam_o_numero_de_colunas(page, arq):
    r = conclusoes(page, arq)
    colunas = [g for g in r["grupos"] if not g["ctx"] and g["valores"]]
    por_grupo = {}
    for c in r["cs"]:
        por_grupo.setdefault(c["grupo"], []).append(c["boca"])
    soz = sum(1 for g in colunas if all(b == SOZ for b in por_grupo.get(g["nome"], [AJU])))
    abrir(page, V2 / arq)
    n_soz, n_aju = itens(page, SOZ).count(), itens(page, AJU).count()
    assert n_soz + n_aju == len(colunas), f"{n_soz}+{n_aju} != {len(colunas)} colunas"
    assert n_soz == soz and n_aju == len(colunas) - soz, f"esperado {soz} sozinho / {len(colunas)-soz} ajuda; veio {n_soz}/{n_aju}"
    for i in range(n_soz):
        it = itens(page, SOZ).nth(i)
        assert it.get_by_role("button", name="Corrigir", exact=True).count() == 1
        assert len(it.inner_text().strip()) > 25, "falta a prova curta"


def test_CA320_certeza_de_75_por_cento_separa_as_listas(page):
    r = conclusoes(page, "prova_000_biblioteca.csv")
    assert all((c["certeza"] >= 0.75) == (c["boca"] == SOZ) for c in r["cs"])  # contrato da E1 que a tela usa
    abrir(page, V2 / "prova_000_biblioteca.csv")
    for t in itens(page, AJU).all_inner_texts():
        assert "Corrigir" not in t, "lista de ajuda não tem Corrigir (só sim/não)"


# ---------------- CA-321 ----------------
def test_CA321_parece_X_com_a_conclusao_do_cerebro_e_sim_entra_na_planilha(page):
    arq = "1_vendas_loja.csv"
    r = conclusoes(page, arq)
    abrir(page, V2 / arq)
    lista = itens(page, AJU)
    it = lista.first if lista.count() else itens(page, SOZ).first
    if not lista.count():
        it.get_by_role("button", name="Corrigir", exact=True).click()
    txt = it.inner_text()
    grupo = max((c["grupo"] for c in r["cs"] if c["grupo"] in txt), key=len)
    concl = [norm(c["conceito"]) for c in r["cs"] if c["grupo"] == grupo]
    m = re.search(r"Parece\s+(.+?)(?:,|\.|\n|$)", txt)
    assert m, "falta 'Parece X'"
    assert any(c in norm(m.group(1)) or norm(m.group(1)) in c for c in concl), (m.group(1), concl)
    assert it.get_by_role("button", name="Sim", exact=True).count() == 1
    assert it.get_by_role("button", name="Não, é…", exact=True).count() == 1
    it.get_by_role("button", name="Sim", exact=True).click()
    page.get_by_role("button", name="Confirmar", exact=True).first.click()
    page.wait_for_timeout(800)
    fmt = page.evaluate("localStorage.getItem('raiox_fmt')") or ""
    assert grupo in fmt, "a coluna confirmada com Sim tem que estar no formato lembrado"
    assert not re.search(r'"n":"%s","t":"ignorar"' % re.escape(grupo), fmt), "Sim não pode virar 'ignorar'"


def test_CA321_nao_e_troca_o_tipo(page):
    abrir(page, V2 / "1_vendas_loja.csv")
    it = item_de(page, "Cidade")
    responder(it, "Texto")
    page.get_by_role("button", name="Confirmar", exact=True).first.click()
    page.wait_for_timeout(800)
    fmt = page.evaluate("localStorage.getItem('raiox_fmt')") or ""
    assert "Cidade" in fmt


# ---------------- CA-322 ----------------
def test_CA322_nome_na_planilha_e_dica_com_o_original(page):
    abrir(page, V2 / "1_vendas_loja.csv")
    assert th(page, "Cidade").count() == 1
    it = item_de(page, "Cidade")
    campo = campo_nome(it)
    campo.fill("Território de venda")
    campo.press("Tab")
    assert th(page, "Território de venda").count() == 1
    alvo = th(page, "Território de venda").first
    alvo.hover()
    dica = (alvo.get_attribute("title") or "") + " " + " ".join(
        x or "" for x in alvo.locator("[title]").evaluate_all("els => els.map(e => e.title)"))
    assert "Cidade" in dica or "Cidade" in alvo.inner_text() or page.get_by_role("tooltip").filter(has_text="Cidade").count()


# ---------------- CA-323 ----------------
def test_CA323_x_tira_e_voltar_devolve(page):
    abrir(page, V2 / "1_vendas_loja.csv")
    antes = titulos_planilha(page)
    assert any("Cidade" in t for t in antes)
    th(page, "Cidade").first.get_by_role("button", name=re.compile(r"^(×|Tirar)")).first.click()
    assert th(page, "Cidade").count() == 0
    assert len(titulos_planilha(page)) == len(antes) - 1
    tir = reg(page, TIR)
    assert "Cidade" in tir.inner_text()
    tir.get_by_role("listitem").filter(has_text="Cidade").get_by_role("button", name="Voltar", exact=True).click()
    assert th(page, "Cidade").count() == 1
    assert len(titulos_planilha(page)) == len(antes)
    assert "Cidade" not in reg(page, TIR).inner_text()


def test_CA323_coluna_tirada_nao_entra_no_formato(page):
    abrir(page, V2 / "1_vendas_loja.csv")
    th(page, "Cidade").first.get_by_role("button", name=re.compile(r"^(×|Tirar)")).first.click()
    page.get_by_role("button", name="Confirmar", exact=True).first.click()
    page.wait_for_timeout(800)
    fmt = page.evaluate("localStorage.getItem('raiox_fmt')") or ""
    assert re.search(r'"n":"Cidade","t":"ignorar"', fmt) or "Cidade" not in fmt


# ---------------- CA-324 ----------------
def arquivo_com_sujeira(tmp_path):
    linhas = [["Pedido", "Região", "Rascunho", "Marcas", "Sobra", "Total"]]
    for i in range(30):
        linhas.append([str(7000 + i), ["Sul", "Norte", "Leste"][i % 3], "-", "*", "", f"{10 + i},50"])
    return csv_tmp(tmp_path, "sujeira.csv", linhas)


def abrir_caixa_vazias(page):
    caixa = reg(page, VAZ)
    if not caixa.get_by_role("button", name="Selecionar todas", exact=True).is_visible():
        caixa.get_by_text(re.compile("Vazias ou só sujeira")).first.click()
    return caixa


def test_CA324_vazias_vao_para_a_caixa_e_excluir_tira_todas_num_clique(page, tmp_path):
    abrir(page, arquivo_com_sujeira(tmp_path))
    caixa = abrir_caixa_vazias(page)
    t = caixa.inner_text()
    for n in ("Rascunho", "Marcas", "Sobra"):
        assert n in t, f"{n} deveria estar em 'Vazias ou só sujeira'"
    for n in ("Pedido", "Região", "Total"):
        assert n not in t, f"{n} é coluna boa"
    for n in ("Rascunho", "Marcas", "Sobra"):
        assert th(page, n).count() == 1
    caixa.get_by_role("button", name="Selecionar todas", exact=True).click()
    marcadas = caixa.get_by_role("checkbox")
    assert marcadas.count() == 3 and all(marcadas.nth(i).is_checked() for i in range(3))
    caixa.get_by_role("button", name="Excluir", exact=True).click()
    for n in ("Rascunho", "Marcas", "Sobra"):
        assert th(page, n).count() == 0, f"{n} deveria ter saído da planilha"
    for n in ("Pedido", "Região", "Total"):
        assert th(page, n).count() == 1


def test_CA324_excluir_sem_marcar_nao_tira_nada(page, tmp_path):
    abrir(page, arquivo_com_sujeira(tmp_path))
    caixa = abrir_caixa_vazias(page)
    antes = len(titulos_planilha(page))
    caixa.get_by_role("button", name="Excluir", exact=True).click()
    assert len(titulos_planilha(page)) == antes


# ---------------- CA-325 ----------------
def test_CA325_compra_de_material_separada_de_abertura(page):
    abrir(page, V2 / "prova_000_biblioteca.csv")
    it = item_de(page, "Dt Cadastro")
    it.get_by_role("button", name="Não, é…", exact=True).click()
    bs = it.get_by_role("button", name="Compra de material", exact=True)
    ab = it.get_by_role("button", name="Abertura / pedido", exact=True)
    if bs.count():
        assert ab.count() == 1, "Abertura / pedido tem botão próprio"
    else:
        ops = it.get_by_role("combobox").first.locator("option").all_inner_texts()
        assert "Compra de material" in ops and "Abertura / pedido" in ops and ops.count("Compra de material") == 1
    (bs.first.click() if bs.count() else it.get_by_role("combobox").first.select_option(label="Compra de material"))
    assert campo_nome(it).input_value().strip() == "Compra de material"
    assert th(page, "Compra de material").count() == 1


def test_CA325_os_tipos_estao_na_pergunta(page):
    abrir(page, V2 / "prova_000_biblioteca.csv")
    it = item_de(page, "Motorista")
    it.get_by_role("button", name="Não, é…", exact=True).click()
    texto = it.inner_text() + " " + " ".join(it.locator("option").all_inner_texts())
    for tipo in ("Categoria", "Código", "Data", "Tempo", "Valor", "Número", "Texto"):
        assert tipo in texto, f"tipo {tipo} não oferecido"


# ---------------- CA-326 ----------------
def arquivo_datas_em_ordem(tmp_path):
    import datetime as dt
    linhas = [["Pedido", "Alfa", "Beta", "Valor"]]
    d0 = dt.datetime(2026, 3, 1, 8, 0)
    for i in range(40):
        a = d0 + dt.timedelta(days=i, hours=i % 5)
        b = a + dt.timedelta(days=2, hours=3)
        linhas.append([str(100 + i), a.strftime("%d/%m/%Y %H:%M"), b.strftime("%d/%m/%Y %H:%M"), f"{20 + i},00"])
    return csv_tmp(tmp_path, "datas_ordem.csv", linhas)


def contradizer(page, tmp_path):
    abrir(page, arquivo_datas_em_ordem(tmp_path))
    responder(item_de(page, "Beta"), "Fim do serviço / executado")   # F-154: com a carga v123 a Beta nasce "Previsão"; o teste fixa o papel da outra data
    it = item_de(page, "Alfa")
    responder(it, "Encerramento / baixa")
    return it


def test_CA326_resposta_contra_prova_forte_pergunta_se_quer_manter(page, tmp_path):
    it = contradizer(page, tmp_path)
    assert it.get_by_text("Quer manter mesmo assim?").first.is_visible()
    assert it.get_by_role("button", name="Manter minha resposta", exact=True).count() == 1
    assert it.get_by_role("button", name="Usar a sugestão", exact=True).count() == 1


def test_CA326_manter_minha_resposta_guarda_a_resposta(page, tmp_path):
    it = contradizer(page, tmp_path)
    it.get_by_role("button", name="Manter minha resposta", exact=True).click()
    assert th(page, "Encerramento / baixa").count() == 1
    assert not it.get_by_text("Quer manter mesmo assim?").first.is_visible()


def test_CA326_usar_a_sugestao_guarda_a_sugestao(page, tmp_path):
    arq = arquivo_datas_em_ordem(tmp_path)
    r = pensar(page, linhas_de(arq), "datas_ordem.csv")
    sug = [c["conceito"] for c in r["cs"] if c["grupo"] == "Alfa" and c["parte"] == "data"]
    assert sug and norm(sug[0]) != norm("Encerramento / baixa"), "oráculo: o cérebro não pode sugerir o contrário"
    it = contradizer(page, tmp_path)
    it.get_by_role("button", name="Usar a sugestão", exact=True).click()
    assert th(page, "Encerramento / baixa").count() == 0
    assert any(norm(sug[0]) in norm(t) for t in titulos_planilha(page)), (sug[0], titulos_planilha(page))


def test_CA326_resposta_que_concorda_com_a_prova_nao_incomoda(page, tmp_path):
    abrir(page, arquivo_datas_em_ordem(tmp_path))
    it = item_de(page, "Alfa")
    responder(it, "Abertura / pedido")
    assert not it.get_by_text("Quer manter mesmo assim?").first.is_visible()


# ---------------- CA-327 ----------------
LONGO = "Data em que o cliente fez o pedido"


def test_CA327_nome_com_mais_de_6_palavras_vira_explicacao(page):
    assert len(LONGO.split()) > 6
    abrir(page, V2 / "1_vendas_loja.csv")
    it = item_de(page, "Cidade")
    campo = campo_nome(it)
    campo.fill(LONGO)
    campo.press("Tab")
    novo = campo.input_value().strip()
    assert novo and novo != LONGO and 1 <= len(novo.split()) <= 6, f"nome curto esperado, veio {novo!r}"
    assert LONGO in it.inner_text() or LONGO in " ".join(
        it.locator("[title],[aria-label]").evaluate_all("els => els.map(e => e.title + ' ' + e.getAttribute('aria-label'))")), \
        "o texto longo deve virar explicação visível"
    assert th(page, novo).count() == 1
    assert all(len(t.split()) <= 6 for t in titulos_planilha(page))


def test_CA327_nome_de_ate_6_palavras_fica_como_digitado(page):
    abrir(page, V2 / "1_vendas_loja.csv")
    it = item_de(page, "Cidade")
    campo = campo_nome(it)
    campo.fill("Cidade da entrega do pedido")
    campo.press("Tab")
    assert campo.input_value().strip() == "Cidade da entrega do pedido"
    assert th(page, "Cidade da entrega do pedido").count() == 1


# ---------------- segurança básica da tela (V2.11, seção 10) ----------------
def test_E3_nome_de_coluna_do_arquivo_entra_como_texto_nao_como_html(page, tmp_path):
    erros = sem_erro(page)
    ruim = '<img src=x onerror="window.__xss=1">'
    p = csv_tmp(tmp_path, "xss.csv", [["Pedido", ruim, "Total"]] + [[str(i), "a", f"{i},00"] for i in range(20)])
    abrir(page, p)
    page.wait_for_timeout(300)
    assert page.evaluate("window.__xss") is None
    assert page.locator("img[src=x]").count() == 0
    assert not erros


def test_E3_tela_nova_sem_erro_de_pagina_e_sem_rede(ctx):
    pg = ctx.new_page()
    erros = sem_erro(pg)
    pg.goto(URL)
    pg.wait_for_timeout(500)
    ctx.reqs.clear()
    abrir(pg, V2 / "prova_002_hotel.csv")
    assert not erros
    assert all(u.startswith(URL) or u.startswith("data:") or u.startswith("blob:") for u in ctx.reqs), ctx.reqs


# ---------------- Relatório em ficha (Galindo, 30/11/2026: print do relatório de O.S. não atendidas) ----------------
# Cada O.S. vem como uma ficha: rótulo à esquerda ("Situação", "Solicitante") e a resposta ao lado, título do
# relatório no alto. A tela 9a antiga misturava tudo numa coluna e via uma O.S. só. Dados fictícios.
FICHAS_OS = [("274962", "INSTALAR DIVISÓRIAS NA GAVETA", "NÃO ATENDIDO", "F668976", "05/11/2026", "Manutenção"),
             ("274963", "TROCAR LÂMPADA DA SALA 2", "NÃO ATENDIDO", "F551234", "06/11/2026", "Elétrica"),
             ("274970", "CONSERTAR PORTA DO DEPÓSITO", "NÃO ATENDIDO", "F668976", "07/11/2026", "Marcenaria")]


def arquivo_fichas_os(tmp_path):
    l = [["NAO_ATENDIDAS_R_ORDEM_SERVICO", "", "", "", "", "", "", ""]]
    for os_, desc, sit, sol, data, tipo in FICHAS_OS:
        l += [["", "Ordem de Serviço", "", "", "", "", "", ""],
              ["", "", "", os_, desc, "", "", ""],
              ["", "Situação", "", sit, "", "", "Tipo", tipo],
              ["", "Solicitante", "", sol, "", "", "Data Pedido", data],
              ["", "", "", "", "", "", "", ""]]
    return csv_tmp(tmp_path, "fichas_os.csv", l)


def test_E3_relatorio_em_ficha_vira_uma_linha_por_OS_com_os_campos_separados(page, tmp_path):
    abrir(page, arquivo_fichas_os(tmp_path))
    tit = [norm(t) for t in titulos_planilha(page)]
    for campo in ("Situação", "Tipo", "Solicitante", "Data Pedido"):
        assert any(norm(campo) in t for t in tit), f"falta a coluna {campo!r} na planilha montada: {tit}"
    linhas = reg(page, PLAN).locator("tbody tr")
    textos = [linhas.nth(i).inner_text() for i in range(linhas.count())]
    for os_, desc, sit, sol, data, tipo in FICHAS_OS:
        com = [t for t in textos if os_ in t]
        assert len(com) == 1, f"O.S. {os_} deveria ser uma linha só: {com}"
        for v in (desc, sol, tipo):
            assert v in com[0], f"{v!r} deveria estar na linha da O.S. {os_}: {com[0]!r}"
        assert "Ordem de Serviço" not in com[0] and "Solicitante" not in com[0], "rótulo da ficha virou dado"
    assert not any(norm("NAO_ATENDIDAS_R_ORDEM_SERVICO") == t for t in tit), "título do relatório virou coluna de dado"
