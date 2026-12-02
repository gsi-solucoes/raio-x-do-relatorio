"""F-125: pendências da F-119 (V2.18).
B-1 (revisao-f119.md): o render não ordena a lista de cada intervalo nem refaz a 2ª volta (Core.momentos) se os dados
não mudaram; a lista só é ordenada ao abrir a janela. B-2: o backup recusa nome de intervalo com aspas, como a tela.
Dados fictícios (gerar_os da V2.17)."""
import pytest
from test_v2_17 import gerar_os, abrir_ate_painel, quadro_principal


@pytest.fixture()
def os_painel(page, tmp_path):
    p = tmp_path / "os.csv"; gerar_os(str(p))
    abrir_ate_painel(page, p)
    return page


ESPIA = """() => { const orig = Core.momentos, lc = String.prototype.localeCompare; window.__esp = { m: 0, lc: 0 };
  Core.momentos = function () { window.__esp.m++; return orig.apply(this, arguments); };
  String.prototype.localeCompare = function (b, l, o) { if (o && o.numeric) window.__esp.lc++; return lc.call(this, b, l, o); };
  window.__solta = () => { Core.momentos = orig; String.prototype.localeCompare = lc; }; }"""


def test_B1_render_sem_mudanca_nao_refaz_segunda_volta_nem_ordena(os_painel):
    page = os_painel
    assert quadro_principal(page)
    page.evaluate(ESPIA)
    r = page.evaluate("() => { render(); render(); const e = Object.assign({}, window.__esp); return e; }")
    assert r["m"] == 0, f"a 2ª volta (Core.momentos) foi refeita {r['m']}x sem os dados mudarem"
    assert r["lc"] == 0, f"o render ordenou listas de intervalo ({r['lc']} comparações); ordenar só ao abrir"
    # dado mudou (valores de um registro trocados por objeto novo): a 2ª volta é refeita
    r = page.evaluate("""() => { const c = Object.keys(conjs)[0], r0 = regs.find(r => r.conjunto === c); r0.v = Object.assign({}, r0.v);
        render(); const e = Object.assign({}, window.__esp); window.__solta(); return e; }""")
    assert r["m"] >= 1, "com dado novo a 2ª volta tem de ser refeita"


def test_B1_lista_do_intervalo_continua_ordenada_ao_abrir(os_painel):
    page = os_painel
    quadro_principal(page).click()
    page.wait_for_timeout(600)
    cods = page.locator("[role=dialog]").last.locator("tbody tr").evaluate_all("trs => trs.map(t => t.cells[0].innerText)")
    assert len(cods) >= 5, cods
    num = [int(c.strip().split("-")[-1]) for c in cods if c.strip()]
    assert num == sorted(num), f"lista do intervalo fora da ordem do código: {cods[:10]}"


def test_B2_backup_recusa_nome_de_intervalo_com_aspas(page):
    r = page.evaluate("""() => [temposLimpo({ 'A→B': { nome: 'Tempo "x"' } }), temposLimpo({ 'A→B': { nome: 'Tempo “x”' } }),
        temposLimpo({ 'A→B': { nome: 'Tempo de espera' } })]""")
    assert r[0] == {"A→B": {"ok": 1}} and r[1] == {"A→B": {"ok": 1}}, f"nome com aspas não pode vir do backup: {r[:2]}"
    assert r[2] == {"A→B": {"ok": 1, "nome": "Tempo de espera"}}
