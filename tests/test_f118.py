"""F-118: pendências da F-116 (V2.17): B-1 (PDF não desliga a barra), B-2 (Esquecer/Editar respeitam a trava),
quadros de tempo por categoria com indicadores escolhidos, unidade e coluna de origem em todo quadro do catálogo."""
import pytest
from test_etapa1 import enviar, mapear_se_preciso, abrir_painel
from test_v2_17 import gerar_os, abrir_ate_painel


def test_B1_pausa_esconde_a_barra_sem_desligar(page):
    r = page.evaluate("""() => { Prog.inicio([{ name: 'a.pdf', size: 1000 }, { name: 'b.csv', size: 1000 }]); Prog.pausa();
        const ativo = Prog.ativo; Prog.arquivo('b.csv', 1000); Prog.parte(0.5); const pct = Prog.pct; Prog.ativo = false; return { ativo, pct }; }""")
    assert r["ativo"] is True and r["pct"] > 0, r


def test_B2_esquecer_e_editar_respeitam_a_trava(page, tmp_path):
    enviar(page, "vendas.csv"); mapear_se_preciso(page); page.wait_for_timeout(500)
    r = page.evaluate("""async () => { const antes = JSON.stringify(Object.keys(fmts)); lendo = true; renderConfig();
        const bs = [...document.querySelectorAll('button')].filter(b => b.textContent === 'Esquecer' || b.textContent === 'Editar');
        bs.forEach(b => b.click()); const dep = JSON.stringify(Object.keys(fmts)); lendo = false; return { n: bs.length, antes, dep }; }""")
    assert r["n"] >= 2 and r["antes"] == r["dep"], r


@pytest.fixture()
def os_painel(page, tmp_path):
    p = tmp_path / "os.csv"; gerar_os(str(p))
    abrir_ate_painel(page, p)
    return page


def test_c_tempo_por_categoria_com_indicadores_escolhidos(os_painel):
    page = os_painel
    antes = page.evaluate("() => document.querySelectorAll('#blocos [aria-label^=\"Tempo\"]').length")
    assert antes >= 1
    page.evaluate("""() => { const c = Object.keys(conjs)[0]; acomp[c] = ['total']; salvaAcomp(); render(); }""")
    page.wait_for_timeout(500)
    # F-150 (Galindo, 04/12/2026): os quadros de tempo ficam DENTRO das abas do painel (#blocosEsc), não mais fora delas (#blocos)
    depois = page.evaluate("() => { const b = document.querySelector('#blocosEsc'); return { vis: !b.hidden, n: b.querySelectorAll('[aria-label^=\"Tempo\"]').length, fora: document.querySelectorAll('#blocos:not([hidden]) [aria-label^=\"Tempo\"]').length }; }")
    assert depois["vis"] and depois["n"] >= 1 and depois["fora"] == 0, depois
    page.locator("#btnLay").click()                     # e dá para editar: cada um é um item do layout, arrastável
    page.wait_for_timeout(400)
    n_ed = page.evaluate("() => [...document.querySelectorAll('#blocosEsc .layItem[draggable=true]')].filter(w => w.querySelector('[aria-label^=\"Tempo\"]')).length")
    assert n_ed >= 1, n_ed


def test_b_quadro_do_catalogo_diz_a_unidade_e_a_coluna(os_painel):
    page = os_painel
    page.evaluate("""() => { const c = Object.keys(conjs)[0]; acomp[c] = catalogo(c).map(x => x.id); salvaAcomp(); render(); }""")
    page.wait_for_timeout(500)
    r = page.evaluate("""() => { const c = Object.keys(conjs)[0]; return catalogo(c).map(b => { const e = b.desenha(doConj(c), c); const u = e.querySelector('.unid'); return u ? u.textContent : null; }); }""")
    assert r and all(x and x.startswith("Contando ") for x in r), r
    assert any("coluna " in x for x in r), r


def test_F122_editar_formato_confere_a_trava_depois_da_tela(page):
    enviar(page, "vendas.csv"); mapear_se_preciso(page); page.wait_for_timeout(500)
    r = page.evaluate("""async () => { const k = Object.keys(fmts)[0]; const antes = JSON.stringify(fmts[k].cols.map(x => x.t));
        const orig = telaColunas; telaColunas = async () => { lendo = true; return [{ cols: fmts[k].cols.map(x => ({ t: 'ignorar' })) }]; };
        await editarFormato(k); telaColunas = orig; lendo = false; return { antes, dep: JSON.stringify(fmts[k].cols.map(x => x.t)) }; }""")
    assert r["antes"] == r["dep"], r


# ---------- F-121 (pendências da F-117) ----------
def test_M13_renomear_recusa_conta_acima_de_300(page):
    enviar(page, "vendas.csv"); mapear_se_preciso(page); page.wait_for_timeout(500)
    r = page.evaluate("""async () => { const c = Object.keys(conjs)[0]; const k = conjs[c].campos.find(x => x.t === 'numero').n;
        contas[c] = [{ nome: 'Conta', formula: 'soma(' + k + ') + ' + 'soma(' + k + ') + '.repeat(9) + 'soma(' + k + ')' }];
        const ok = contas[c][0].formula.length <= 300; await renomearCampo(c, k, 'N'.repeat(150));
        return { ok, nome: conjs[c].campos.some(x => x.n === k) }; }""")
    assert r["ok"] and r["nome"], r


def test_M13_backup_com_conta_grande_so_perde_essa_conta(page):
    r = page.evaluate("""() => { const x = contasLimpo({ c1: [{ nome: 'Boa', formula: 'soma(A)' }, { nome: 'Grande', formula: 'x'.repeat(301) }] }); return x && x.c1.map(y => y.nome); }""")
    assert r == ["Boa"], r


def test_B38_relatorio_com_nome_maior_que_300_nao_entra(page):
    enviar(page, "vendas.csv"); mapear_se_preciso(page); page.wait_for_timeout(500)
    r = page.evaluate("""() => { const nome = 'R'.repeat(400); const b = JSON.parse(JSON.stringify(backupAtual())); const c = Object.keys(b.conjs)[0]; b.conjs[nome] = b.conjs[c];
        b.historico = [{ quando: '2026-01-01T10:00:00Z', arquivo: 'a', conjunto: nome, linhas: [['1', 'Campo', 'a', 'b']] }]; const x = validarBackup(b); return x ? x.historico.length : -1; }""")
    assert r == 0, r


def test_B39_backup_de_todos_segura_a_trava_enquanto_monta(page):
    enviar(page, "vendas.csv"); mapear_se_preciso(page); page.wait_for_timeout(500)
    r = page.evaluate("""async () => { const orig = baixar, o2 = backupDoCliente; let durante = null; baixar = () => {};
        backupDoCliente = async c => { durante = lendo; return o2(c); }; await $('#bkTodos').onclick(); baixar = orig; backupDoCliente = o2; return { durante, depois: lendo }; }""")
    assert r == {"durante": True, "depois": False}, r
