"""F-113: correções da revisão de segurança da F-99 (docs/04_seguranca/revisao-f99.md): M-10 e B-24 a B-30.
Testes internos do Construtor (regressão): cada um falha antes da correção."""
import re, json, gzip, pathlib
from conftest import URL, RAIZ
from test_etapa1 import carregar, enviar, abrir_config, backup, codigos_no_backup
from test_v2_e5 import (pg, novo_cliente, ir_para, nomes_das_abas, n_registros, PADRAO, abas, abrir_menu)  # noqa: F401

ATRASO = "()=>{const o=lerArquivo; lerArquivo=async(...a)=>{await new Promise(r=>setTimeout(r,1500)); return o(...a);};}"
CONTA = "async id => (await IDB.all({id})).length"


def cria_b(pg, nome="Cliente B"):
    novo_cliente(pg, nome)
    ir_para(pg, PADRAO)


def mapear(pg):
    pg.wait_for_timeout(300)
    if pg.get_by_text("Esta coluna é o quê?").first.is_visible():
        pg.get_by_role("button", name="Confirmar", exact=True).first.click(); pg.wait_for_timeout(800)
    if pg.get_by_text("O que você quer acompanhar?").first.is_visible():
        pg.locator("dialog, [role=dialog]").filter(has_text="O que você quer acompanhar?").first.get_by_role("button", name="Cancelar", exact=True).click()
        pg.wait_for_timeout(300)


# ---------------- M-10 ----------------
def test_M10_durante_a_leitura_o_seletor_e_as_abas_ficam_travados_e_o_arquivo_cai_no_cliente_certo(pg):
    cria_b(pg)
    pg.evaluate(ATRASO)
    enviar(pg, "chamados.csv")
    assert pg.locator("#cliSel").is_disabled()
    assert all(t.is_disabled() for t in abas(pg).all())
    pg.evaluate("()=>cliTrocar('c2')")   # mesmo por código a troca é recusada
    pg.wait_for_timeout(300)
    assert pg.evaluate("CLI.id") == "c1"
    pg.wait_for_timeout(2000); mapear(pg); pg.wait_for_timeout(500)
    assert pg.evaluate(CONTA, "c2") == 0, "o arquivo do cliente 1 caiu no cliente 2"
    assert pg.evaluate(CONTA, "c1") > 0
    assert not pg.locator("#cliSel").is_disabled()
    assert all(t.is_enabled() for t in abas(pg).all())
    ir_para(pg, "Cliente B")
    assert pg.evaluate("CLI.id") == "c2"


def test_M10_segunda_barreira_cliente_mudou_no_meio_nada_e_gravado_e_avisa(pg):
    cria_b(pg)
    pg.evaluate(ATRASO)
    enviar(pg, "chamados.csv")
    pg.evaluate("()=>{CLI = CLIS.lista[1];}")   # força a troca por fora da tela
    pg.wait_for_timeout(2500); mapear(pg); pg.wait_for_timeout(500)
    assert pg.evaluate(CONTA, "c2") == 0 and pg.evaluate(CONTA, "c1") == 0
    assert "descart" in pg.locator("#toast").inner_text().lower()
    assert "chamados" not in pg.evaluate("Object.keys(conjs).join(',')")


# ---------------- B-24 ----------------
def test_B24_nome_de_reserva_nao_cai_em_cliente_que_ja_existe(pg):
    novo_cliente(pg, "Cliente 2")
    carregar(pg, "vendas.csv")
    ir_para(pg, PADRAO)
    vazio = {"app": "raiox", "registros": []}
    z = {"app": "raiox", "conjs": {"Z": {"campos": [{"n": "k", "t": "codigo"}]}}, "registros": [{"conjunto": "Z", "codigo": "Z1", "v": {}}]}
    o = {"clientes": [{"nome": PADRAO, "backup": vazio}, {"nome": "\u0007", "backup": z}]}
    pg.evaluate("o => { window.__r = restaurarTodos(o); }", o); pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Restaurar", exact=True).first.click(); pg.wait_for_timeout(2500)
    onde = pg.evaluate("""async () => { const r = {}; for (const c of CLIS.lista) r[c.nome] = (await IDB.all(c)).filter(x => x.codigo === 'Z1').length; return r; }""")
    assert onde.get("Cliente 2") == 0, onde
    assert sum(onde.values()) == 1, onde


# ---------------- B-25 ----------------
def test_B25_mensagem_da_ultima_leitura_some_ao_trocar_de_cliente(pg):
    cria_b(pg)
    carregar(pg, "vendas.csv")
    assert "lidos" in pg.locator("#status").inner_text()
    ir_para(pg, "Cliente B")
    assert pg.locator("#status").inner_text().strip() == ""


# ---------------- B-26 ----------------
def test_B26_apagar_o_cliente_1_limpa_as_memorias_antigas_de_outros_nomes(pg):
    cria_b(pg)
    pg.evaluate("() => IDB.memPut('NOME ANTIGO', null)")
    assert "NOME ANTIGO" in pg.evaluate("IDB.memKeys()")
    abrir_menu(pg)
    pg.get_by_text("Apagar cliente").first.click()
    j = pg.locator("#dlgCli"); j.get_by_role("textbox").fill(PADRAO); j.get_by_role("button", name="Apagar").click()
    pg.wait_for_timeout(900)
    assert "NOME ANTIGO" not in pg.evaluate("IDB.memKeys()")
    assert nomes_das_abas(pg) == ["Cliente B"]


# ---------------- B-27 ----------------
def test_B27_o_cli_do_cliente_vale_sempre(pg):
    r = pg.evaluate("""async () => { const c = { id: 'c7', nome: 'x', cor: 0, mem: '' };
      await IDB.put([{ conjunto: 'Z', codigo: '1', v: {}, cli: 'c1' }], c);
      const all = await IDB.run('regcli', 'readonly', s => s.getAll()); await IDB.clear(c);
      return all.map(x => x.cli); }""")
    assert r == ["c7"]


# ---------------- B-28 ----------------
def test_B28_apagar_tudo_do_aparelho_com_confirmacao_digitada(pg):
    carregar(pg, "vendas.csv")
    novo_cliente(pg, "Cliente B")
    carregar(pg, "chamados.csv")
    abrir_config(pg)
    pg.get_by_role("button", name="Apagar tudo do aparelho").click(); pg.wait_for_timeout(300)
    j = pg.locator("#dlgCli")
    j.get_by_role("textbox").fill("errado"); j.get_by_role("button", name="Apagar").click(); pg.wait_for_timeout(500)
    assert nomes_das_abas(pg) == [PADRAO, "Cliente B"], "sem a frase certa nada se apaga"
    if not j.is_visible():
        abrir_config(pg); pg.get_by_role("button", name="Apagar tudo do aparelho").click(); pg.wait_for_timeout(300)
    j.get_by_role("textbox").fill("APAGAR TUDO"); j.get_by_role("button", name="Apagar").click(); pg.wait_for_timeout(1200)
    assert nomes_das_abas(pg) == [PADRAO]
    assert n_registros(pg) == 0
    sobra = pg.evaluate("""async () => ({ ls: Object.keys(localStorage).filter(k => /^raiox_|^gos_/.test(k) && k !== 'raiox_clientes' && !/^raiox_clientes/.test(k)),
      reg: (await IDB.run('registros', 'readonly', s => s.count())), regcli: (await IDB.run('regcli', 'readonly', s => s.count())), mem: await IDB.memKeys() })""")
    assert sobra["reg"] == 0 and sobra["regcli"] == 0, sobra
    assert not any("@" in k for k in sobra["ls"]), sobra
    assert all(k in ("", PADRAO.lower()) or k == "\u0001c1" or k == "" for k in sobra["mem"]) and "\u0001c2" not in sobra["mem"], sobra


# ---------------- B-29 ----------------
def test_B29_lista_de_clientes_invalida_nao_leva_a_reaproveitar_id_nem_apagar_dados(pg):
    novo_cliente(pg, "Cliente B")
    carregar(pg, "chamados.csv")
    antes = pg.evaluate(CONTA, "c2")
    assert antes > 0
    pg.evaluate("() => localStorage.setItem('raiox_clientes', '{\"lista\": \"lixo\"}')")
    pg.reload(); pg.wait_for_timeout(1000)
    novo_cliente(pg, "Cliente Novo")
    assert pg.evaluate("CLI.id") not in ("c1", "c2")
    assert pg.evaluate(CONTA, "c2") == antes, "os dados do cliente antigo foram apagados"
    assert pg.evaluate("CLI.nome") == "Cliente Novo" and pg.evaluate(CONTA, pg.evaluate("CLI.id")) == 0


def test_B29_mem_repetida_na_lista(pg):
    pg.evaluate("""() => { const l = JSON.parse(localStorage.getItem('raiox_clientes')); l.lista.push({ id: 'c2', nome: 'Outro', cor: 1, mem: l.lista[0].mem }); l.seq = 2; localStorage.setItem('raiox_clientes', JSON.stringify(l)); }""")
    pg.reload(); pg.wait_for_timeout(1000)
    assert len(set(pg.evaluate("CLIS.lista.map(c => c.mem)"))) == len(pg.evaluate("CLIS.lista"))


# ---------------- B-30 ----------------
def test_B30_copia_congelada_da_v1_nao_e_publicada_como_html():
    pasta = RAIZ / "tests" / "congelado"
    assert not list(pasta.glob("*.html")), "HTML executável publicado na mesma origem do app"
    gz = pasta / "index_v1.html.gz"
    assert gz.exists()
    t = gzip.decompress(gz.read_bytes()).decode("utf-8")
    assert "<html" in t.lower() and "Core.cerebro" not in t, "tem de ser a v1"
