"""F-99 (V2 E5): testes internos do Construtor, além do aceite (tests/test_v2_e5.py).
Migração da V2 sem clientes (memória guardada no nome da Config), backup de todos de ida e volta, backup antigo restaurado
num cliente só, renomear pela Config e as sobras de memória (D-151 a D-156, POP P-n)."""
import json, re
from conftest import URL
from test_etapa1 import carregar, abrir_config, backup, codigos_no_backup, le_csv
from test_v2_e2 import aprender, passo, restaurar
from test_v2_e5 import (pg, novo_cliente, ir_para, nomes_das_abas, ativa, n_registros, nome_na_config, PADRAO)  # noqa: F401

VENDAS = {r["Código"] for r in le_csv("vendas.csv")}
NR = "Core.cerebro.regrasCriadas(Core.memoria.uso()).length"
IDB_JS = """([op, k, novo]) => new Promise((ok, no) => { const r = indexedDB.open('gos_hist'); r.onerror = () => no(r.error);
  r.onsuccess = () => { const tx = r.result.transaction('memoria', 'readwrite'), s = tx.objectStore('memoria'); let res = null;
    if (op === 'chaves') { const q = s.getAllKeys(); q.onsuccess = () => { res = q.result; }; }
    if (op === 'mover') { const q = s.get(k); q.onsuccess = () => { const v = q.result; if (v) { s.delete(k); s.put({ k: novo, uso: v.uso }); } }; }
    if (op === 'por') s.put({ k, uso: null });
    tx.oncomplete = () => { r.result.close(); ok(res); }; tx.onerror = () => no(tx.error); }; })"""


def idb(pg, op, k=None, novo=None):
    return pg.evaluate(IDB_JS, [op, k, novo])


def backup_todos(pg):
    abrir_config(pg)
    with pg.expect_download() as d:
        pg.get_by_role("button", name="Baixar backup de todos").click()
    return d.value.suggested_filename, open(d.value.path(), encoding="utf-8").read()


def test_V2_sem_clientes_a_memoria_guardada_no_nome_da_config_vem_com_o_cliente(pg):
    aprender(pg, [passo(k) for k in range(1, 5)], salvar=True)
    assert pg.evaluate(NR) >= 1
    # estado da V2 antes da E5: sem lista de clientes, nome "Alfa" na Config e a memória guardada no nome (ALFA)
    idb(pg, "mover", "", "ALFA")
    pg.evaluate("""() => { localStorage.removeItem('raiox_clientes');
        const c = JSON.parse(localStorage.getItem('gos_cfg') || '{}'); c.cliente = 'Alfa'; localStorage.setItem('gos_cfg', JSON.stringify(c)); }""")
    pg.reload(); pg.wait_for_timeout(1000)
    assert nomes_das_abas(pg) == ["Alfa"]
    assert pg.evaluate(NR) >= 1, "a memória da V2 sem clientes se perdeu na migração"
    assert not pg.erros, pg.erros


def test_backup_de_todos_ida_e_volta_recria_os_clientes_sem_duplicar(pg):
    carregar(pg, "vendas.csv")
    novo_cliente(pg, "Cliente B")
    carregar(pg, "chamados.csv")
    nb = n_registros(pg)
    nome, t = backup_todos(pg)
    assert re.fullmatch(r"backup_todos_RaioX_\d{4}-\d{2}-\d{2}\.json", nome)
    o = json.loads(t)
    assert [c["nome"] for c in o["clientes"]] == [PADRAO, "Cliente B"]
    # aparelho "novo": apaga o B e restaura o backup de todos no Meu cliente
    pg.get_by_role("button", name=re.compile(r"Cliente\s*▾")).first.click()
    pg.get_by_text("Apagar cliente").first.click()
    j = pg.locator("#dlgCli"); j.get_by_role("textbox").fill("Cliente B"); j.get_by_role("button", name="Apagar").click()
    pg.wait_for_timeout(700)
    assert nomes_das_abas(pg) == [PADRAO]
    for _ in range(2):   # duas vezes: o mesmo nome soma, não cria outro cliente nem repete registro
        abrir_config(pg)
        with pg.expect_file_chooser() as fc:
            pg.get_by_role("button", name="Restaurar backup").click()
        fc.value.set_files([{"name": "t.json", "mimeType": "application/json", "buffer": t.encode()}])
        pg.wait_for_timeout(400)
        pg.get_by_role("button", name="Restaurar", exact=True).click()
        pg.wait_for_timeout(1500)
    assert nomes_das_abas(pg) == [PADRAO, "Cliente B"]
    assert ativa(pg) == PADRAO
    assert set(codigos_no_backup(backup(pg)[1])) == VENDAS
    ir_para(pg, "Cliente B")
    assert n_registros(pg) == nb
    assert not pg.erros, pg.erros


def test_backup_antigo_vai_so_para_o_cliente_aberto(pg):
    carregar(pg, "vendas.csv")
    _, b = backup(pg)
    novo_cliente(pg, "Cliente B")
    restaurar(pg, b)   # Substituir no B; o nome do backup ("Meu cliente") já é de outro: o B continua B
    assert nomes_das_abas(pg) == [PADRAO, "Cliente B"] and ativa(pg) == "Cliente B"
    assert set(codigos_no_backup(backup(pg)[1])) == VENDAS
    ir_para(pg, PADRAO)
    assert n_registros(pg) == len(VENDAS)


def test_renomear_pela_config_mantem_a_memoria_e_recusa_nome_de_outro_cliente(pg):
    novo_cliente(pg, "Cliente B")
    aprender(pg, [passo(k) for k in range(1, 5)], salvar=True)
    abrir_config(pg)
    c = pg.get_by_label("Cliente", exact=True)
    c.fill("Contrato Sul"); c.dispatch_event("change"); pg.wait_for_timeout(400)
    assert nomes_das_abas(pg) == [PADRAO, "Contrato Sul"]
    assert pg.evaluate(NR) >= 1, "renomear não pode perder a memória (D-154)"
    c.fill(PADRAO.upper()); c.dispatch_event("change"); pg.wait_for_timeout(400)
    assert nomes_das_abas(pg) == [PADRAO, "Contrato Sul"] and nome_na_config(pg) == "Contrato Sul"
    pg.reload(); pg.wait_for_timeout(1000)
    assert ativa(pg) == "Contrato Sul" and pg.evaluate(NR) >= 1


def test_apagar_o_que_aprendeu_tira_as_sobras_de_nomes_antigos_e_nao_mexe_no_outro_cliente(pg):
    aprender(pg, [passo(k) for k in range(1, 5)], salvar=True)
    novo_cliente(pg, "Cliente B")
    aprender(pg, [passo(k) for k in range(1, 5)], salvar=True)
    idb(pg, "por", "NOME ANTIGO")
    abrir_config(pg)
    pg.locator("#apagarAprendeu").click()
    pg.get_by_role("button", name="Apagar", exact=True).click()
    pg.wait_for_timeout(600)
    assert pg.evaluate(NR) == 0
    assert "NOME ANTIGO" not in idb(pg, "chaves")
    ir_para(pg, PADRAO)
    assert pg.evaluate(NR) >= 1, "apagar no B levou a memória do Meu cliente (D-153)"


def test_o_unico_cliente_nao_pode_ser_apagado(pg):
    carregar(pg, "vendas.csv")
    pg.get_by_role("button", name=re.compile(r"Cliente\s*▾")).first.click()
    pg.get_by_text("Apagar cliente").first.click()
    pg.wait_for_timeout(300)
    assert not pg.locator("#dlgCli").is_visible()
    assert nomes_das_abas(pg) == [PADRAO] and n_registros(pg) == len(VENDAS)
