"""F-147 (Galindo, 04/12/2026): tabelas centralizadas e letra maior em todo o app."""
from conftest import URL, DADOS


def test_tabela_centralizada_e_letra_maior(ctx):
    pg = ctx.new_page()
    pg.goto(URL)
    pg.wait_for_timeout(600)
    pg.locator("input[type=file]").first.set_input_files([str(DADOS / "vendas.csv")])
    pg.wait_for_timeout(1500)
    for _ in range(3):                    # "Esta coluna é o quê?" e afins
        bt = pg.get_by_role("button", name="Confirmar", exact=True)
        if bt.count() and bt.first.is_visible():
            bt.first.click()
            pg.wait_for_timeout(800)
    pg.keyboard.press("Escape")
    pg.locator("table td").first.wait_for()
    r = pg.evaluate("""() => {
      const td = document.querySelector('table td'), th = document.querySelector('table th');
      const cs = e => getComputedStyle(e);
      return {td: cs(td).textAlign, th: cs(th).textAlign, tdFonte: parseFloat(cs(td).fontSize),
              frase: parseFloat(cs(document.querySelector('.card.bloco>p.muted')).fontSize),
              corpo: parseFloat(cs(document.body).fontSize),
              menor: Math.min(...[...document.querySelectorAll('.muted')].filter(e => e.offsetParent).map(e => parseFloat(cs(e).fontSize)))}
    }""")
    assert r["td"] == "center" and r["th"] == "center", r
    assert r["tdFonte"] >= 15 and r["corpo"] >= 17, r
    assert r["menor"] >= 14, r
    assert r["frase"] >= 17, r          # subtítulo dos cartões grande como o título (Galindo, 04/12/2026)
