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


# =============== CA-403 (V2.18b): aprendizado do intervalo também na memória do cérebro (D-205) ===============
import csv, datetime as dt, random  # noqa: E402
from test_f104 import node  # noqa: E402
from test_v2_18 import ate_painel, quadro  # noqa: E402
from test_v2_e5 import novo_cliente  # noqa: E402


def gerar_inv(caminho, cod, prefixo, n=30, seed=125):
    """'Data Abertura' DEPOIS de 'Data Encerramento' em todos (senso crítico pergunta)."""
    rnd = random.Random(seed)
    base = dt.datetime(2026, 9, 1, 8, 0)
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow([cod, "Data Abertura", "Data Encerramento", "Funcionário"])
        for i in range(1, n + 1):
            a = base + dt.timedelta(days=rnd.randint(0, 30), hours=rnd.randint(0, 8))
            b = a + dt.timedelta(hours=rnd.randint(1, 50))
            w.writerow([f"{prefixo}-{i:04d}", b.strftime("%d/%m/%Y %H:%M"), a.strftime("%d/%m/%Y %H:%M"), ["Ana", "Bruno", "Carla"][i % 3]])


def test_CA403_nucleo_memoria_do_intervalo():
    r = node(r"""
      let u = Core.cerebro.usoVazio();
      u = Core.cerebro.aprendeIntervalo(u, 'Data Abertura', 'Data Encerramento', null);
      const a = Core.cerebro.intervaloAprendido(u, 'data  abertura', 'DATA ENCERRAMENTO');
      u = Core.cerebro.aprendeIntervalo(u, 'Data Abertura', 'Data Encerramento', 'Prazo de entrega');
      const b = Core.cerebro.intervaloAprendido(Core.cerebro.usoLimpo(JSON.parse(JSON.stringify(u))), 'Data Abertura', 'Data Encerramento');
      const ruim = Core.cerebro.intervaloAprendido(Core.cerebro.aprendeIntervalo(u, 'X', 'Y', 'Tempo "x"'), 'X', 'Y');
      const forj = Core.cerebro.usoLimpo({ intervalos: { 'A→B': { nome: 'a‮b' }, 'C→D': { nome: 'Tempo “y”' }, '__proto__': { nome: 'z' } } }).intervalos;
      let v = Core.cerebro.usoVazio(); for (let i = 0; i < 105; i++) v = Core.cerebro.aprendeIntervalo(v, 'D' + i, 'E' + i, null);
      const lim = Core.cerebro.usoLimpo(v);
      saida({ a, b, ruim, forj, n: Object.keys(lim.intervalos).length, velho: Core.cerebro.intervaloAprendido(lim, 'D0', 'E0'), novo: Core.cerebro.intervaloAprendido(lim, 'D104', 'E104'),
              vazio: 'intervalos' in Core.cerebro.usoLimpo(Core.cerebro.usoVazio()), outro: Core.cerebro.intervaloAprendido(u, 'Data Encerramento', 'Data Abertura') });""")
    assert r["a"] == {"ok": 1}, r["a"]
    assert r["b"] == {"ok": 1, "nome": "Prazo de entrega"}, r["b"]
    assert r["ruim"] is None, "nome com aspas não entra na memória"
    assert r["forj"] in (None, {}) or all("nome" not in x for x in r["forj"].values()), r["forj"]
    assert r["n"] == 100 and r["velho"] is None and r["novo"] == {"ok": 1}, r
    assert r["vazio"] is False, "memória sem intervalo continua igual à de antes (sem a chave)"
    assert r["outro"] is None, "a ordem das colunas importa (A→B não é B→A)"


def test_CA403_sim_vale_em_outro_relatorio_do_mesmo_cliente(page, tmp_path):
    p1, p2 = tmp_path / "rel1.csv", tmp_path / "rel2.csv"
    gerar_inv(p1, "Ordem de Serviço", "OS"); gerar_inv(p2, "Protocolo", "PR", seed=7)
    ate_painel(page, p1)
    q = quadro(page, "Tempo até resolver (por Ordem de Serviço)")
    assert "Preciso da sua ajuda" in q.inner_text()
    q.get_by_role("button", name="Sim", exact=True).click()
    page.wait_for_timeout(600)
    ate_painel(page, p2)
    q = quadro(page, "Tempo até resolver (por Protocolo)")
    t = " ".join(q.inner_text().split())
    assert "Preciso da sua ajuda" not in t, t
    assert "Nome confirmado por você em outro relatório" in t, t


def test_CA403_renomear_vai_para_outro_relatorio_e_nao_para_outro_cliente(page, tmp_path):
    p1, p2 = tmp_path / "rel1.csv", tmp_path / "rel2.csv"
    gerar_inv(p1, "Ordem de Serviço", "OS"); gerar_inv(p2, "Protocolo", "PR", seed=7)
    ate_painel(page, p1)
    q = quadro(page, "Tempo até resolver (por Ordem de Serviço)")
    q.get_by_role("button", name="Não, renomear", exact=True).click()
    inp = page.get_by_label("Novo nome do intervalo")
    inp.fill("Prazo de entrega")
    inp.press("Enter")
    page.wait_for_timeout(600)
    ate_painel(page, p2)
    q = quadro(page, "Prazo de entrega (por Protocolo)")
    assert "Preciso da sua ajuda" not in q.inner_text()
    page.reload(); page.wait_for_timeout(1000)
    novo_cliente(page, "Cliente Y")
    page.wait_for_timeout(500)
    ate_painel(page, p2)
    q = quadro(page, "Tempo até resolver (por Protocolo)")
    assert "Preciso da sua ajuda" in q.inner_text(), "outro cliente não herda o aprendizado"
