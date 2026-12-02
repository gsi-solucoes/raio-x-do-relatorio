"""F-90: selo de versão no canto de cima (pedido do Galindo, 26/11; liberado em 01/12/2026)."""
import re
from conftest import URL


def selo(page):
    s = page.locator("#seloVersao")
    for _ in range(30):
        if s.inner_text().strip() and "conferindo" not in s.inner_text():
            break
        page.wait_for_timeout(200)
    return s


def test_versao_mais_recente_com_data_e_hora(page):
    t = selo(page).inner_text()
    assert re.fullmatch(r"✓ Versão mais recente: \d{2}/\d{2}/\d{4} \d{2}h\d{2}", t.strip()), t


def test_versao_nova_vira_botao_que_atualiza(ctx, page):
    def nova(route):
        r = route.fetch()
        corpo = re.sub(r'const VERSAO = "[0-9a-f]+"', 'const VERSAO = "abcdef0123"', r.text())
        route.fulfill(response=r, body=corpo)
    ctx.route(re.compile(r".*/index\.html\?conferir=.*"), nova)
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    b = page.locator("#seloVersao").get_by_role("button", name="Nova versão disponível: atualizar", exact=True)
    b.wait_for(state="visible")
    ctx.unroute(re.compile(r".*/index\.html\?conferir=.*"))
    with page.expect_navigation():
        b.click()
    assert "✓ Versão mais recente" in selo(page).inner_text()


def test_sem_internet_mostra_a_versao_e_avisa_que_nao_conferiu(ctx, page):
    ctx.set_offline(True)
    page.evaluate("window.dispatchEvent(new Event('online'))")
    s = page.locator("#seloVersao")
    for _ in range(30):
        if "sem internet" in s.inner_text():
            break
        page.wait_for_timeout(200)
    assert re.fullmatch(r"Versão de \d{2}/\d{2}/\d{4} \d{2}h\d{2} · sem internet: não conferi se há versão nova", s.inner_text().strip()), s.inner_text()
