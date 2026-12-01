"""F-99 / V2 etapa E5: aceite de CLIENTES SEPARADOS e da MIGRAÇÃO DA v1, CA-340 a CA-342
(especificacao-v2.md, V2.5, V2.13, V2.12). Escrito SÓ a partir da especificação, dos testes existentes (E1, E2, F-107) e
do POP (D-113, D-119, D-120). Não lê src/.

MIGRAÇÃO (CA-342): a especificação não descreve o formato v1 em disco. Decisão provisória: o "estado v1" é produzido pelo
PRÓPRIO app v1 congelado, `tests/congelado/index_v1.html.gz` (cópia do index.html do último commit antes da V2, 0c27c0e~1).
O teste abre esse HTML na origem do teste (roteado), carrega `vendas.csv`, grava o nome na Config, e só então troca para o
app atual (mesma origem, mesmo IndexedDB/localStorage) e recarrega = "primeira abertura da V2". O contrato observável é o
que a pessoa vê: um cliente só, o nome certo, a mesma contagem de registros (conferida no backup por códigos V0xxxx) e os
ajustes do localStorage v1 (raiox_fmt, raiox_sin) ainda lá. Os testes não dependem de nenhum nome de chave ou loja novos.

CONTRATO DE TELA PROPOSTO (a especificação só dá rótulos; localiza-se por papel e texto, nunca por id/classe)
 S1  Seletor: botão cujo nome acessível contém "Cliente ▾" (visível na tela do Painel e na Config). Ao clicar abre a lista:
     um item (menuitem, option ou botão) por cliente, "+ Novo cliente" e "Renomear".
 S2  "+ Novo cliente" abre janela (dialog) com um campo de texto; digitar o nome e clicar "Criar" (ou "Salvar"/"OK"/
     "Confirmar") ou Enter. O novo cliente vira o ativo.
 S3  Abas: dentro de `role=tablist` com nome acessível "Clientes" (as abas Painel/Config já existem e não contam), uma `role=tab` por cliente, texto = nome, `aria-selected="true"` na ativa; clicar numa aba troca de cliente.
     "Cor própria" = o conjunto (background-color, border-top-color, border-bottom-color, color) computado difere entre abas;
     8 clientes -> 8 combinações diferentes (D-103, paleta de 8 cores, a próxima livre).
 S4  Config: o campo "Cliente" mostra o nome do cliente ativo; "Baixar backup" = só o cliente ativo; "Baixar backup de todos"
     = um JSON com todos os clientes (cada nome aparece no texto e todos os registros V0xxxx).
 S5  Cliente sem dado: backup sem nenhum código V, memória vazia (`Core.memoria.uso()` sem regras).
 S6  Trocar de cliente atualiza `Core.memoria.uso()` (D-113/D-120: a memória é por cliente) sem recarregar a página.
"""
import re, json, pathlib, gzip
import pytest
from conftest import URL, DADOS, RAIZ
from test_etapa1 import carregar, abrir_config, abrir_painel, backup, codigos_no_backup, le_csv, enviar
from test_v2_e2 import (aprender, pensar, passo, arquivo_zorgado, assinatura, regra_zorgado, da_data)

VENDAS = le_csv("vendas.csv")
V1 = RAIZ / "tests" / "congelado" / "index_v1.html.gz"   # F-113 (B-30): compactada, para não ser publicada como página executável
PADRAO = "Meu cliente"


@pytest.fixture()
def pg(ctx):
    p = ctx.new_page()
    p.goto(URL)
    p.wait_for_timeout(800)
    p.erros = []
    p.on("pageerror", lambda e: p.erros.append(str(e)))
    p.dialogos = []
    p.on("dialog", lambda d: (p.dialogos.append(d.message), d.dismiss()))
    return p


# ---------------- auxiliares de tela ----------------
def seletor(pg):
    return pg.get_by_role("button", name=re.compile(r"Cliente\s*▾")).first


def abrir_menu(pg):
    seletor(pg).click()
    pg.wait_for_timeout(200)


def novo_cliente(pg, nome):
    abrir_menu(pg)
    pg.get_by_text("+ Novo cliente").first.click()
    pg.wait_for_timeout(300)
    j = pg.locator("dialog, [role=dialog]").last
    j.get_by_role("textbox").first.fill(nome)
    ok = j.get_by_role("button", name=re.compile(r"^(Criar|Salvar|OK|Confirmar)$"))
    if ok.count():
        ok.first.click()
    else:
        j.get_by_role("textbox").first.press("Enter")
    pg.wait_for_timeout(700)


def abas(pg):
    return pg.get_by_role("tablist", name="Clientes").get_by_role("tab")


def aba(pg, nome):
    return abas(pg).filter(has_text=nome).first


def ir_para(pg, nome):
    aba(pg, nome).click()
    pg.wait_for_timeout(700)


def nomes_das_abas(pg):
    return [t.strip() for t in abas(pg).all_inner_texts()]


def cor_da_aba(pg, nome):
    return aba(pg, nome).evaluate("""e => { const s = getComputedStyle(e);
        return [s.backgroundColor, s.borderTopColor, s.borderBottomColor, s.color].join('|'); }""")


def ativa(pg):
    return abas(pg).and_(pg.locator("[aria-selected=true]")).first.inner_text().strip()


def nome_na_config(pg):
    abrir_config(pg)
    return pg.get_by_label("Cliente", exact=True).input_value()


def n_registros(pg):
    _, b = backup(pg)
    return len(set(codigos_no_backup(b)))


def texto_painel(pg):
    abrir_painel(pg)
    pg.wait_for_timeout(400)
    # F-99: só o <main> (o painel); o <body> leva também a barra de abas de cliente, que ganha a aba nova por definição
    return pg.locator("main").inner_text()


# ---------------- CA-340 ----------------
def test_CA340_primeira_abertura_tem_um_cliente_chamado_meu_cliente(pg):
    assert seletor(pg).is_visible()
    assert nomes_das_abas(pg) == [PADRAO]
    assert nome_na_config(pg) == PADRAO


def test_CA340_novo_cliente_abre_painel_vazio_e_voltar_deixa_tudo_como_antes(pg):
    carregar(pg, "vendas.csv")
    antes_n = n_registros(pg)
    assert antes_n == len(VENDAS)
    antes_txt = texto_painel(pg)
    novo_cliente(pg, "Cliente B")
    assert ativa(pg) == "Cliente B"
    assert nomes_das_abas(pg) == [PADRAO, "Cliente B"]
    assert n_registros(pg) == 0, "o cliente novo não pode ver os registros do outro"
    vazio = texto_painel(pg)
    assert vazio != antes_txt
    ir_para(pg, PADRAO)
    assert ativa(pg) == PADRAO
    assert n_registros(pg) == antes_n
    assert texto_painel(pg) == antes_txt, "voltar ao primeiro cliente deveria deixar o painel como estava"
    assert not pg.erros, pg.erros


def test_CA340_cada_cliente_tem_o_seu_nome_na_config_e_os_dados_ficam_separados(pg):
    carregar(pg, "vendas.csv")
    novo_cliente(pg, "Cliente B")
    assert nome_na_config(pg) == "Cliente B"
    carregar(pg, "chamados.csv")
    _, b_b = backup(pg)
    assert not (set(codigos_no_backup(b_b)) & {r["Código"] for r in VENDAS}), "os registros de vendas vazaram para o B"
    ir_para(pg, PADRAO)
    assert nome_na_config(pg) == PADRAO
    _, b_a = backup(pg)
    assert set(codigos_no_backup(b_a)) == {r["Código"] for r in VENDAS}


def test_CA340_cada_aba_tem_cor_diferente(pg):
    novo_cliente(pg, "Cliente B")
    novo_cliente(pg, "Cliente C")
    cores = {n: cor_da_aba(pg, n) for n in (PADRAO, "Cliente B", "Cliente C")}
    assert len(set(cores.values())) == 3, cores


def test_CA340_D103_oito_clientes_oito_cores_diferentes(pg):
    for i in range(2, 9):
        novo_cliente(pg, f"Cliente {i}")
    nomes = nomes_das_abas(pg)
    assert len(nomes) == 8, nomes
    assert len({cor_da_aba(pg, n) for n in nomes}) == 8, "a paleta tem 8 cores, a próxima livre"


def test_CA340_renomear_mantem_os_dados_do_cliente(pg):
    carregar(pg, "vendas.csv")
    abrir_menu(pg)
    pg.get_by_text("Renomear").first.click()
    pg.wait_for_timeout(300)
    j = pg.locator("dialog, [role=dialog]").last
    j.get_by_role("textbox").first.fill("Contrato Norte")
    ok = j.get_by_role("button", name=re.compile(r"^(Salvar|Renomear|OK|Confirmar)$"))
    ok.first.click() if ok.count() else j.get_by_role("textbox").first.press("Enter")
    pg.wait_for_timeout(700)
    assert nomes_das_abas(pg) == ["Contrato Norte"]
    assert n_registros(pg) == len(VENDAS)


def test_CA340_V25_baixar_backup_de_todos_leva_todos_os_clientes(pg):
    carregar(pg, "vendas.csv")
    novo_cliente(pg, "Cliente B")
    carregar(pg, "chamados.csv")
    abrir_config(pg)
    with pg.expect_download() as d:
        pg.get_by_role("button", name="Baixar backup de todos").click()
    t = open(d.value.path(), encoding="utf-8").read()
    json.loads(t)
    assert PADRAO in t and "Cliente B" in t
    assert {r["Código"] for r in VENDAS} <= set(codigos_no_backup(t))
    # o backup de um cliente só leva o dele
    ir_para(pg, PADRAO)
    _, so_a = backup(pg)
    assert "Cliente B" not in so_a


def test_CA340_V25_apagar_cliente_pede_o_nome_digitado(pg):
    carregar(pg, "vendas.csv")
    novo_cliente(pg, "Cliente B")
    abrir_menu(pg)
    pg.get_by_text(re.compile(r"Apagar cliente|Excluir cliente")).first.click()
    pg.wait_for_timeout(300)
    j = pg.locator("dialog, [role=dialog]").last
    j.get_by_role("textbox").first.fill("nome errado")
    ok = j.get_by_role("button", name=re.compile(r"^(Apagar|Excluir)$"))
    if ok.count():
        ok.first.click(force=True)
        pg.wait_for_timeout(500)
    assert "Cliente B" in nomes_das_abas(pg), "sem digitar o nome certo o cliente não pode ser apagado"
    if not pg.locator("dialog, [role=dialog]").count():
        abrir_menu(pg)
        pg.get_by_text(re.compile(r"Apagar cliente|Excluir cliente")).first.click()
        pg.wait_for_timeout(300)
    j = pg.locator("dialog, [role=dialog]").last
    j.get_by_role("textbox").first.fill("Cliente B")
    j.get_by_role("button", name=re.compile(r"^(Apagar|Excluir)$")).first.click()
    pg.wait_for_timeout(700)
    assert nomes_das_abas(pg) == [PADRAO]
    assert n_registros(pg) == len(VENDAS), "apagar o B não pode mexer no outro cliente"


# ---------------- CA-341 ----------------
def test_CA341_correcao_no_cliente_B_nao_muda_as_perguntas_do_meu_cliente(pg):
    linhas2, arq2 = arquivo_zorgado(2)
    dia0 = assinatura(pensar(pg, linhas2, arq2, "padrao"))
    novo_cliente(pg, "Cliente B")
    # a pessoa corrige o papel da data no Cliente B (vários arquivos até virar regra)
    aprender(pg, [passo(1, conceito="Nascimento"), passo(3, conceito="Nascimento")], salvar=True)
    em_b = assinatura(pensar(pg, linhas2, arq2, "padrao"))
    assert em_b != dia0, "pré-condição: a correção deveria mudar o que o Cliente B responde"
    ir_para(pg, PADRAO)
    assert assinatura(pensar(pg, linhas2, arq2, "padrao")) == dia0, "a memória do B vazou para o Meu cliente"
    ir_para(pg, "Cliente B")
    assert assinatura(pensar(pg, linhas2, arq2, "padrao")) == em_b, "o B perdeu o que aprendeu ao trocar de aba"
    assert not pg.erros, pg.erros


def test_CA341_regras_criadas_ficam_so_no_cliente_que_as_aprendeu(pg):
    novo_cliente(pg, "Cliente B")
    uso = aprender(pg, [passo(k) for k in range(1, 5)], salvar=True)
    assert regra_zorgado(pg, uso), "pré-condição: 4 arquivos deveriam criar a regra"
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") >= 1
    ir_para(pg, PADRAO)
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") == 0
    abrir_config(pg)
    assert "zorgado" not in pg.inner_text("body").lower(), "a regra do B apareceu na Config do outro cliente"
    ir_para(pg, "Cliente B")
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") >= 1


def test_CA341_memoria_de_cada_cliente_sobrevive_a_recarregar(pg):
    novo_cliente(pg, "Cliente B")
    aprender(pg, [passo(k) for k in range(1, 5)], salvar=True)
    pg.reload(); pg.wait_for_timeout(1000)
    assert "Cliente B" in nomes_das_abas(pg)
    ir_para(pg, "Cliente B")
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") >= 1
    ir_para(pg, PADRAO)
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") == 0


# ---------------- CA-342 (migração da v1) ----------------
@pytest.fixture()
def v1(browser):
    """Contexto com o app v1 congelado servido na origem do teste; `abrir_v2()` troca para o app atual na mesma origem."""
    if not V1.exists():
        pytest.skip("tests/congelado/index_v1.html.gz ausente")
    c = browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True, service_workers="block")
    c.set_default_timeout(4000)
    html = gzip.decompress(V1.read_bytes())
    padrao = lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=html)
    c.route(re.compile(r"^http://localhost:\d+/(index\.html)?(\?.*)?$"), padrao)
    p = c.new_page()
    p.erros = []
    p.on("pageerror", lambda e: p.erros.append(str(e)))
    p.on("dialog", lambda d: d.dismiss())
    p.goto(URL)
    p.wait_for_timeout(900)

    def abrir_v2():
        c.unroute(re.compile(r"^http://localhost:\d+/(index\.html)?(\?.*)?$"))
        p.goto(URL)
        p.wait_for_timeout(1200)
        p.reload()
        p.wait_for_timeout(1000)
        return p
    p.abrir_v2 = abrir_v2
    yield p
    c.close()


def test_CA342_pre_condicao_o_estado_v1_e_de_verdade_v1(v1):
    assert not v1.evaluate("typeof Core !== 'undefined' && !!Core.cerebro"), "o HTML congelado deveria ser a v1"
    assert v1.get_by_role("tablist", name="Clientes").count() == 0
    assert seletor(v1).count() == 0


def test_CA342_dados_v1_viram_um_cliente_so_com_a_mesma_contagem_de_registros(v1):
    carregar(v1, "vendas.csv")
    abrir_config(v1)
    v1.get_by_label("Cliente", exact=True).fill("Empresa Teste")
    v1.wait_for_timeout(600)
    _, b1 = backup(v1)
    cods1 = set(codigos_no_backup(b1))
    assert len(cods1) == len(VENDAS)
    p = v1.abrir_v2()
    assert nomes_das_abas(p) == ["Empresa Teste"], "tudo o que existia vira UM cliente, o da Config atual"
    assert nome_na_config(p) == "Empresa Teste"
    _, b2 = backup(p)
    assert set(codigos_no_backup(b2)) == cods1, "a contagem/códigos da v1 mudou na migração"
    assert not v1.erros, v1.erros


def test_CA342_sem_nome_na_config_o_cliente_migrado_se_chama_meu_cliente(v1):
    carregar(v1, "vendas.csv")
    p = v1.abrir_v2()
    assert nomes_das_abas(p) == [PADRAO]
    assert n_registros(p) == len(VENDAS)


def test_CA342_nada_se_perde_ajustes_do_localStorage_v1_continuam(v1):
    carregar(v1, "vendas.csv")
    v1.evaluate("localStorage.setItem('raiox_sin', JSON.stringify({qtd:'quantidade', fat:'Valor'}))")
    fmt_v1 = v1.evaluate("localStorage.getItem('raiox_fmt')")
    p = v1.abrir_v2()
    assert json.loads(p.evaluate("localStorage.getItem('raiox_sin')") or "{}").get("fat") == "Valor", \
        "o sinônimo de medida da v1 sumiu (ou mudou de lugar sem migrar)"
    assert n_registros(p) == len(VENDAS)
    assert p.evaluate("localStorage.getItem('raiox_fmt')") == fmt_v1, "formatos lembrados da v1 mudaram"


def test_CA342_migracao_acontece_uma_vez_reabrir_nao_duplica_cliente_nem_registro(v1):
    carregar(v1, "vendas.csv")
    p = v1.abrir_v2()
    for _ in range(2):
        p.reload(); p.wait_for_timeout(1000)
    assert nomes_das_abas(p) == [PADRAO]
    assert n_registros(p) == len(VENDAS)


def test_CA342_depois_de_migrar_o_cliente_novo_continua_vazio_e_o_migrado_intacto(v1):
    carregar(v1, "vendas.csv")
    p = v1.abrir_v2()
    novo_cliente(p, "Cliente B")
    assert n_registros(p) == 0
    ir_para(p, PADRAO)
    assert n_registros(p) == len(VENDAS)
    assert not v1.erros, v1.erros
