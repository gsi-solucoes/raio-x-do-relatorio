# F-117 (c): medição do tempo por tecla na busca (test_SEG2_B2 ~120 ms, limite 60). Ferramenta do Construtor, não é teste da suíte.
# Rodar: pytest tests/medicao_f117_busca.py -s  (mede funções do app.js durante a digitação). Apagar quando a F-117 terminar.
from test_seguranca import csv_tmp
from test_etapa1 import abrir_painel
def test_prof(page, tmp_path):
    cols = [f"N{i}" for i in range(30)] + [f"C{i}" for i in range(30)]
    linhas = ["Codigo," + ",".join(cols)]
    for r in range(1500):
        linhas.append(f"R{r}," + ",".join([str((r * 7 + i) % 97) for i in range(30)] + [f"v{(r + i) % 12}" for i in range(30)]))
    p = csv_tmp(tmp_path, "grande.csv", "\n".join(linhas))
    page.locator("input[type=file]").first.set_input_files([str(p)])
    page.wait_for_timeout(2500)
    from test_etapa1 import mapear_se_preciso
    mapear_se_preciso(page)
    page.evaluate("""() => { const c = Object.keys(JSON.parse(localStorage.getItem('raiox_conj')))[0];
        localStorage.setItem('raiox_acomp', JSON.stringify({[c]: ['total']})); }""")
    page.reload(); page.wait_for_timeout(2500)
    abrir_painel(page)
    r = page.evaluate("""() => { const T = {}; 
      const fns = ['filtrar','camposVis','blocosEscolhidos','blocosMeus','renderLay','tabelaReg','histCods','renderHist','relacoes','quadrosSemValor','quadroMaisAntigo','cartaoTempo','quadrosTempoRel','doConj','camposDe','fillSel','topo','renderConfig'];
      for (const n of fns) { try { const f = eval(n); eval(n + ' = function(...a){ const t=performance.now(); try { return f.apply(this,a);} finally { T[n]=(T[n]||0)+performance.now()-t; } }'); } catch(e) { T[n]='err'; } }
      const q = document.querySelector('#fQ'); const t0 = performance.now();
      for (let i = 0; i < 5; i++) { q.value = 'v' + i; q.dispatchEvent(new Event('input')); }
      T.total=(performance.now() - t0) / 5; for (const k in T) if (typeof T[k]=='number') T[k]=Math.round(T[k]/5); return T; }""")
    print("PROF", r)
