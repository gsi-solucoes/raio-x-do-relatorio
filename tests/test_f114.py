"""F-114: correções da revisão F-113 (docs/04_seguranca/revisao-f113.md): M-11 e B-31.
Testes internos do Construtor (regressão): cada um falha antes da correção."""
from test_etapa1 import carregar, enviar
from test_v2_e5 import pg, novo_cliente, ir_para, PADRAO  # noqa: F401
from test_f113 import ATRASO, CONTA, cria_b, mapear

VAZIO = {"app": "raiox", "registros": []}


def bk(conj, cod):
    return {"app": "raiox", "conjs": {conj: {"campos": [{"n": "k", "t": "codigo"}]}}, "registros": [{"conjunto": conj, "codigo": cod, "v": {}}]}


def onde(pg):
    return pg.evaluate("""async () => { const r = {}; for (const c of CLIS.lista) r[c.nome] = (await IDB.all(c)).map(x => x.codigo).sort(); return r; }""")


# ---------------- M-11 ----------------
def test_M11_restaurar_todos_durante_a_leitura_e_recusado_e_nada_vaza_para_o_cliente_aberto(pg):
    cria_b(pg)
    ir_para(pg, PADRAO)
    pg.evaluate(ATRASO)
    enviar(pg, "chamados.csv")
    o = {"clientes": [{"nome": "Cliente X", "backup": bk("ZX", "X1")}, {"nome": "Cliente B", "backup": bk("ZB", "B1")}]}
    pg.evaluate("o => { window.__r = restaurarTodos(o); }", o); pg.wait_for_timeout(600)
    assert "leitura" in pg.locator("#toast").inner_text().lower()
    assert not pg.get_by_role("button", name="Restaurar", exact=True).first.is_visible()   # nem chegou a perguntar
    pg.wait_for_timeout(2000); mapear(pg); pg.wait_for_timeout(500)
    d = onde(pg)
    assert "X1" not in sum(d.values(), []) and "B1" not in sum(d.values(), []), d
    assert "Cliente X" not in d


def test_M11_restaurar_todos_certo_cada_dado_no_seu_cliente_e_trava_so_durante(pg):
    cria_b(pg)
    ir_para(pg, PADRAO)
    o = {"clientes": [{"nome": "Cliente X", "backup": bk("ZX", "X1")}, {"nome": "Cliente B", "backup": bk("ZB", "B1")}]}
    pg.evaluate("o => { window.__r = restaurarTodos(o); }", o); pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Restaurar", exact=True).first.click(); pg.wait_for_timeout(2500)
    d = onde(pg)
    assert d["Cliente X"] == ["X1"] and d["Cliente B"] == ["B1"] and d[PADRAO] == [], d
    assert pg.evaluate("CLI.id") == "c1"
    assert pg.evaluate("[typeof restaurando === 'undefined' ? false : restaurando, lendo]") == [False, False]


def test_M11_durante_a_restauracao_escolher_arquivo_e_trocar_de_cliente_sao_recusados(pg):
    cria_b(pg)
    ir_para(pg, PADRAO)
    pg.evaluate("() => { const o = aplicarBackup; aplicarBackup = async (...a) => { await new Promise(r => setTimeout(r, 1200)); return o(...a); }; }")
    o = {"clientes": [{"nome": "Cliente B", "backup": bk("ZB", "B1")}]}
    pg.evaluate("o => { window.__r = restaurarTodos(o); }", o); pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Restaurar", exact=True).first.click(); pg.wait_for_timeout(500)
    assert pg.locator("#cliSel").is_disabled()
    pg.evaluate("()=>cliTrocar('c1')"); pg.evaluate("()=>carregar([])"); pg.wait_for_timeout(100)
    assert pg.evaluate("CLI.id") == "c2"   # a troca de fora não desfez a restauração
    pg.wait_for_timeout(2500)
    d = onde(pg)
    assert d["Cliente B"] == ["B1"] and d[PADRAO] == [], d


def test_M11_se_a_troca_de_cliente_falhar_a_restauracao_para_e_nao_grava_em_outro(pg):
    cria_b(pg)
    ir_para(pg, PADRAO)
    pg.evaluate("() => { cliTrocar = async () => false; }")
    o = {"clientes": [{"nome": "Cliente B", "backup": bk("ZB", "B1")}]}
    pg.evaluate("o => { window.__r = restaurarTodos(o); }", o); pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Restaurar", exact=True).first.click(); pg.wait_for_timeout(1500)
    d = onde(pg)
    assert sum(d.values(), []) == [], d


# ---------------- B-31 ----------------
def test_B31_cliente_forcado_dentro_do_importar_nada_e_gravado_antes_de_avisar(pg):
    cria_b(pg)
    pg.evaluate("() => { const o = importar; importar = async (...a) => { CLI = CLIS.lista[1]; return o(...a); }; }")
    enviar(pg, "chamados.csv"); pg.wait_for_timeout(1500); mapear(pg); pg.wait_for_timeout(500)
    assert pg.evaluate(CONTA, "c2") == 0 and pg.evaluate(CONTA, "c1") == 0
    assert pg.evaluate("Object.keys(localStorage).filter(k => /@c2$/.test(k) && /conj|fmt/.test(k)).length") == 0
    assert "descart" in pg.locator("#toast").inner_text().lower()
