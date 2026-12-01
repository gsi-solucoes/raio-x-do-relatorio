"""F-117: Baixos da revisão da F-100 (B-34 a B-37), janela "O que você quer acompanhar?" sem trava (a),
renomear coluna sem mexer em função/valor de filtro e com sinônimos (b). Regressão: cada teste falhava antes da correção."""
import json
import pytest
from test_etapa1 import enviar, mapear_se_preciso, abrir_config


def carrega(page):
    enviar(page, "vendas.csv"); mapear_se_preciso(page)
    page.wait_for_timeout(500)


def fecha_acomp(page):
    j = page.locator("dialog[open]").filter(has_text="O que você quer acompanhar?")
    if j.count():
        j.first.get_by_role("button", name="Cancelar", exact=True).click(); page.wait_for_timeout(300)


def base(page):
    carrega(page); fecha_acomp(page)
    return page.evaluate("() => JSON.parse(JSON.stringify(backupAtual()))")


def valida(page, b):
    return page.evaluate("""(b) => { const t = performance.now(); const r = validarBackup(b);
        if (!r) return null; return { n: r.historico.length, linhas: r.historico.reduce((s, l) => s + l.linhas.length, 0),
          conjs: r.historico.map(l => l.conjunto), maior: Math.max(0, ...r.historico.flatMap(l => l.linhas.map(x => Math.max((x[2] || '').length, (x[3] || '').length, x[0].length, (x[1] || '').length)))), ms: performance.now() - t }; }""", b)


def test_B34_teto_antes_de_copiar_e_tamanho_dos_campos(page):
    b = base(page); conj = list(b["conjs"].keys())[0]
    r = page.evaluate("""([b, conj]) => { const l = []; const um = 'x'.repeat(1000000);
        for (let i = 0; i < 5; i++) { const ls = []; for (let j = 0; j < 200000; j++) ls.push(['C' + j, 'Campo', 'a', j === 0 ? um : 'b']); l.push({ quando: '2026-01-0' + (i + 1) + 'T10:00:00Z', arquivo: 'a.csv', conjunto: conj, linhas: ls }); }
        b.historico = l; const t = performance.now(); const x = validarBackup(b);
        return { ms: performance.now() - t, linhas: x.historico.reduce((s, l) => s + l.linhas.length, 0), maior: x.historico.reduce((m, l) => l.linhas.reduce((m2, y) => Math.max(m2, y[3].length), m), 0),
                 cod: x.historico.every(l => l.linhas.every(y => y[0].length <= 300)) }; }""", [b, conj])
    assert r["linhas"] == 200000, r
    assert r["maior"] <= 32000, r
    assert r["cod"], r
    # o corte vale também para um lote só, maior que o limite: ficam as mais novas
    r = page.evaluate("""([b, conj]) => { const ls = []; for (let j = 0; j < 300000; j++) ls.push([String(j), 'Campo', 'a', 'b']);
        b.historico = [{ quando: '2026-01-01T10:00:00Z', arquivo: 'a', conjunto: conj, linhas: ls }]; const x = validarBackup(b);
        return { n: x.historico[0].linhas.length, primeiro: x.historico[0].linhas[0][0] }; }""", [b, conj])
    assert r["n"] == 200000 and r["primeiro"] == "100000", r


def test_B35_relatorio_inexistente_nao_entra(page):
    b = base(page); conj = list(b["conjs"].keys())[0]
    b["historico"] = [
        {"quando": "2026-01-01T10:00:00Z", "arquivo": "a.csv", "conjunto": "Z", "linhas": [["1", "Campo", "a", "b"]]},
        {"quando": "2026-01-02T10:00:00Z", "arquivo": "a.csv", "conjunto": "__proto__", "linhas": [["1", "Campo", "a", "b"]]},
        {"quando": "2026-01-03T10:00:00Z", "arquivo": "a.csv", "conjunto": conj, "linhas": [["1", "Campo", "a", "b"]]}]
    r = valida(page, b)
    assert r and r["conjs"] == [conj], r


def test_B36_leitura_do_historico_falhou_nao_grava_por_cima(page):
    base(page)
    r = page.evaluate("""async () => {
        await IDB.histMuda([{ n: 1, quando: '2026-01-01T10:00:00.000Z', arquivo: 'velho.csv', conjunto: 'X', linhas: [['1', 'c', 'a', 'b']] }], []);
        const orig = IDB.histAll; IDB.histAll = () => Promise.reject(new Error('falha')); await cliCarregar(); IDB.histAll = orig;
        await histRegistrar('X', 'novo.csv', [['2', 'c', 'a', 'b']]);
        await histDoBackup([{ quando: '2026-02-01T10:00:00.000Z', arquivo: 'b.csv', conjunto: 'X', linhas: [['3', 'c', 'a', 'b']] }], false);
        const guardado = await IDB.histAll(); return guardado.map(l => l.arquivo); }""")
    assert r == ["velho.csv"], r


def test_B37_backup_de_todos_espera_a_carga(page):
    base(page)
    r = page.evaluate("""async () => {
        const orig = baixar; let baixou = 0; baixar = () => { baixou++; };
        lendo = true; cargaP = new Promise(ok => { cargaFim = ok; });
        const p = $('#bkTodos').onclick(); await new Promise(o => setTimeout(o, 300)); const antes = baixou;
        cargaFim(); lendo = false; await p; baixar = orig; return { antes, depois: baixou }; }""")
    assert r == {"antes": 0, "depois": 1}, r


def test_a_janela_acompanhar_solta_a_trava(page):
    carrega(page)
    j = page.locator("dialog[open]").filter(has_text="O que você quer acompanhar?")
    assert j.count() == 1
    assert page.evaluate("() => lendo") is False
    j.first.get_by_role("button", name="Cancelar", exact=True).click()


def test_a_resposta_da_janela_vai_ao_cliente_certo(page):
    carrega(page)
    j = page.locator("dialog[open]").filter(has_text="O que você quer acompanhar?")
    assert j.count() == 1
    page.evaluate("() => { CLI = { id: 'cOutro', nome: 'Outro' }; }")
    j.first.get_by_role("button", name="Pronto", exact=False).first.click() if j.first.get_by_role("button", name="Pronto", exact=False).count() else j.first.locator("#acompOk").click()
    page.wait_for_timeout(300)
    assert page.evaluate("() => Object.keys(acomp).length") == 0


def test_b_formula_nao_mexe_em_funcao_nem_em_valor_de_filtro(page):
    r = page.evaluate("""() => [
      Core.trocaCampoFormula('soma(Soma) + Soma', 'Soma', 'Total'),
      Core.trocaCampoFormula('soma(Valor, Região = Valor)', 'Valor', 'Preço'),
      Core.trocaCampoFormula('contar("Valor") / Valor', 'valor', 'Preço'),
      Core.trocaCampoFormula('soma(Valor, Valor = 5)', 'Valor', 'Preço')]""")
    assert r[0] == 'soma("Total") + "Total"', r
    assert r[1] == 'soma("Preço", Região = Valor)', r
    assert r[2] == 'contar("Preço") / "Preço"', r
    assert r[3] == 'soma("Preço", "Preço" = 5)', r


def test_b_renomear_leva_o_sinonimo(page):
    base(page)
    r = page.evaluate("""async () => { const c = Object.keys(conjs)[0]; const k = conjs[c].campos.find(x => x.t === 'numero').n;
        store.set('raiox_sin', { receita: k, outro: 'quantidade' }); await renomearCampo(c, k, 'Faturamento');
        return { sin: JSON.parse(localStorage.getItem('raiox_sin')) }; }""")
    assert r["sin"] == {"receita": "Faturamento", "outro": "quantidade"}, r
