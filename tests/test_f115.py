"""F-115: correções da revisão F-114 (docs/04_seguranca/revisao-f114.md): M-12, B-32 e B-33.
Testes internos do Construtor (regressão): cada um falha antes da correção. Dados fictícios."""
import json
from test_etapa1 import carregar
from test_v2_e5 import pg, PADRAO  # noqa: F401
from test_f113 import cria_b, mapear

LENTO = "() => { window._aB = aplicarBackup; aplicarBackup = async (...a) => { await new Promise(r => setTimeout(r, 1500)); return window._aB(...a); }; }"


def bk(conj, cod):
    return {"app": "raiox", "conjs": {conj: {"campos": [{"n": "k", "t": "codigo"}]}}, "registros": [{"conjunto": conj, "codigo": cod, "v": {}}]}


def todos(*pares):
    return {"app": "raiox", "formato": 2, "todos": True, "clientes": [{"nome": n, "backup": bk(c, k)} for n, c, k in pares]}


def onde(pg):
    return pg.evaluate("""async () => { const r = {}; for (const c of CLIS.lista) r[c.nome] = (await IDB.all(c)).map(x => x.conjunto + ':' + x.codigo).sort(); return r; }""")


def arquivo(tmp_path, nome, o):
    f = tmp_path / nome
    f.write_text(json.dumps(o), encoding="utf-8")
    return str(f)


def toast(pg):
    return pg.locator("#toast").inner_text()


def vendas(pg, cli="Meu cliente"):
    return len([x for x in onde(pg)[cli] if x.startswith("vendas:")])


# ---------------- M-12 ----------------
def test_M12_backup_de_um_cliente_durante_a_restauracao_de_todos_e_recusado(pg, tmp_path):
    carregar(pg, "vendas.csv")
    n0 = vendas(pg)
    assert n0 > 0
    pg.evaluate(LENTO)
    pg.locator("#bkArq").set_input_files(arquivo(tmp_path, "t.json", todos(("Cliente X", "ZX", "X1"))))
    pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Restaurar", exact=True).first.click()
    pg.wait_for_timeout(300)
    pg.evaluate("() => { aplicarBackup = window._aB; }")
    pg.locator("#bkArq").set_input_files(arquivo(tmp_path, "u.json", bk("ZU", "U1")))
    pg.wait_for_timeout(300)
    assert "restaura" in toast(pg).lower() and "nada foi alterado" in toast(pg).lower(), toast(pg)
    assert not pg.get_by_role("button", name="Substituir", exact=True).first.is_visible(), "nem pode perguntar"
    pg.wait_for_timeout(2500)
    d = onde(pg)
    assert vendas(pg) == n0, d
    assert not any("ZU" in x for x in sum(d.values(), [])), d
    assert pg.evaluate("CLI.id") == "c1"


def test_M12_backup_de_um_cliente_recusado_se_a_leitura_comecou_depois_da_pergunta(pg, tmp_path):
    carregar(pg, "vendas.csv")
    n0 = vendas(pg)
    pg.locator("#bkArq").set_input_files(arquivo(tmp_path, "u.json", bk("ZU", "U1")))
    pg.wait_for_timeout(300)
    pg.evaluate("() => { lendo = true; }")
    pg.get_by_role("button", name="Substituir", exact=True).first.click()
    pg.wait_for_timeout(500)
    pg.evaluate("() => { lendo = false; }")
    assert "nada foi alterado" in toast(pg).lower(), toast(pg)
    assert vendas(pg) == n0
    assert not any("ZU" in x for x in sum(onde(pg).values(), []))


def test_M12_backup_de_um_cliente_recusado_se_o_cliente_mudou_depois_da_pergunta(pg, tmp_path):
    cria_b(pg)
    carregar(pg, "vendas.csv")
    n0 = vendas(pg)
    pg.locator("#bkArq").set_input_files(arquivo(tmp_path, "u.json", bk("ZU", "U1")))
    pg.wait_for_timeout(300)
    pg.evaluate("() => { CLI = CLIS.lista[1]; }")   # o cliente aberto muda enquanto a pergunta espera
    pg.get_by_role("button", name="Substituir", exact=True).first.click()
    pg.wait_for_timeout(500)
    pg.evaluate("() => { CLI = CLIS.lista[0]; }")
    assert "nada foi alterado" in toast(pg).lower(), toast(pg)
    d = onde(pg)
    assert vendas(pg) == n0 and d["Cliente B"] == [], d


def test_M12_apagar_o_que_aprendeu_recusado_durante_restauracao_e_depois_da_pergunta(pg):
    pg.evaluate("() => { restaurando = true; }")
    pg.evaluate("() => document.querySelector('#apagarAprendeu').click()")
    pg.wait_for_timeout(300)
    assert "restaura" in toast(pg).lower(), toast(pg)
    assert not pg.get_by_role("button", name="Apagar", exact=True).first.is_visible()
    pg.evaluate("() => { restaurando = false; }")
    pg.evaluate("() => { window._z = 0; const o = zeraMemoria; zeraMemoria = async (...a) => { window._z++; return o(...a); }; }")
    pg.evaluate("() => document.querySelector('#apagarAprendeu').click()")
    pg.wait_for_timeout(300)
    pg.evaluate("() => { restaurando = true; }")
    pg.get_by_role("button", name="Apagar", exact=True).first.click()
    pg.wait_for_timeout(300)
    pg.evaluate("() => { restaurando = false; }")
    assert pg.evaluate("window._z") == 0
    assert "nada foi alterado" in toast(pg).lower(), toast(pg)


# ---------------- B-32 ----------------
def test_B32_erro_no_meio_da_restauracao_volta_ao_cliente_original_com_aviso(pg):
    pg.evaluate("() => { aplicarBackup = async () => { throw new Error('sem espaço'); }; }")
    pg.evaluate("o => { window.__r = restaurarTodos(o); }", todos(("Cliente X", "ZX", "X1")))
    pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Restaurar", exact=True).first.click()
    pg.wait_for_timeout(1500)
    assert pg.evaluate("CLI.id") == "c1"
    assert pg.evaluate("JSON.parse(localStorage.getItem('raiox_clientes')).ativo") == "c1"
    assert "parou" in toast(pg).lower(), toast(pg)
    assert pg.evaluate("[restaurando, lendo]") == [False, False]
    assert not [e for e in pg.erros if "sem espaço" in e], pg.erros


# ---------------- B-33 ----------------
def test_B33_restaurar_todos_durante_outra_restauracao_fala_da_restauracao(pg):
    pg.evaluate("() => { restaurando = true; }")
    pg.evaluate("o => { window.__r = restaurarTodos(o); }", todos(("Cliente X", "ZX", "X1")))
    pg.wait_for_timeout(300)
    pg.evaluate("() => { restaurando = false; }")
    t = toast(pg).lower()
    assert "restauração" in t and "leitura" not in t, t


# ---------------- Galindo, 01/12: painel sem registros (ou com colunas sem valor) não mostra quadros de dados ----------------
QUADROS = ["Tempo entre", "Possíveis repetidos", "Sem valor em"]
CAMPOS = [{"n": "Código", "t": "codigo"}, {"n": "Data Pedido", "t": "data"}, {"n": "Data Final", "t": "data"}, {"n": "Observações", "t": "texto"}]
FMT = {"Código|Data Pedido|Data Final|Observações": {"conjunto": "Pedidos", "cols": CAMPOS}}


def restaura(pg, tmp_path, regs):
    o = {"app": "raiox", "conjs": {"Pedidos": {"campos": CAMPOS}}, "fmts": FMT, "registros": regs}
    pg.locator("#bkArq").set_input_files(arquivo(tmp_path, "f.json", o))
    pg.wait_for_timeout(300)
    pg.get_by_role("button", name="Substituir", exact=True).first.click()
    pg.wait_for_timeout(600)
    pg.get_by_text("Painel", exact=True).first.click()
    pg.wait_for_timeout(300)


def test_galindo_cliente_vazio_com_formato_lembrado_so_mostra_o_convite(pg, tmp_path):
    from test_v2_16 import csv_382
    carregar(pg, csv_382(tmp_path))
    cria_b(pg)
    from test_v2_e5 import ir_para
    ir_para(pg, "Cliente B")
    restaura(pg, tmp_path, [])
    corpo = pg.locator("body").inner_text()
    assert pg.locator("#semDados").is_visible()
    assert not [q for q in QUADROS if q in corpo], corpo[:400]


def test_galindo_colunas_sem_valor_nao_viram_quadro(pg, tmp_path):
    restaura(pg, tmp_path, [{"conjunto": "Pedidos", "codigo": "P%d" % i, "v": {}} for i in range(5)])
    corpo = pg.locator("body").inner_text()
    assert not [q for q in QUADROS if q in corpo], corpo[:400]
    nomes = pg.evaluate("catalogo(F.conjunto).map(b => b.nome)")
    assert not [n for n in nomes for q in QUADROS if q.lower() in n.lower()], nomes
