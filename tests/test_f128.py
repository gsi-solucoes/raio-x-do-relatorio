"""F-128 / V2.19 E19a: cancelados fora das somas e jeito de somar de cada número (CA-414, CA-415; ⚖️ D-214, D-215).
Oráculo: soma das linhas não canceladas de tests/dados/vendas.csv (±0,01)."""
import csv, re
from conftest import DADOS
from test_f104 import node
from test_relatorio_e1 import abrir_relatorio, secao, depois_do_rotulo, VENDAS, val, br, pg  # noqa: F401


def test_nucleo_ehCancelado_e_jeitoDeSomar():
    r = node("saida({c: ['Cancelado','Cancelada','Estornado','Desfeito','Anulada','Devolvido','Entregue','Aberto','',null].map(v => Core.ehCancelado(v, [])),"
             "extra: [Core.ehCancelado('Perdido', ['PERDIDO']), Core.ehCancelado('Perdido', [])],"
             "j: ['Valor','Preço unitário','% desconto','Saldo','Estoque','Quantidade','Nota','Taxa'].map(x => Core.jeitoDeSomar(x, [1, 2, 3])),"
             "pct: Core.jeitoDeSomar('Desconto', [5, 10, 20]), grande: Core.jeitoDeSomar('Desconto', [500, 1000])})")
    assert r['c'] == [True, True, True, True, True, True, False, False, False, False]
    assert r['extra'] == [True, False]
    assert r['j'] == ['soma', 'nunca', 'nunca', 'media', 'media', 'soma', 'nunca', 'nunca']
    assert r['pct'] == 'nunca' and r['grande'] == 'soma'


def test_CA414_soma_exclui_cancelados_e_mostra_cancelados_a_parte(pg):
    abrir_relatorio(pg, meta=90)
    p = secao(pg, "Números principais")["plano"]
    ok = [r for r in VENDAS if 'cancel' not in r["Situação"].lower()]
    cn = [r for r in VENDAS if 'cancel' in r["Situação"].lower()]
    assert cn, "o arquivo de teste deve ter cancelados"
    assert br(sum(val(r["Valor"]) for r in ok)) in depois_do_rotulo(p, "Soma de Valor")
    m = re.search(r"Cancelados: (\d+), ([^\n]+)", p)
    assert m and int(m.group(1)) == len(cn), p
    assert br(sum(val(r["Valor"]) for r in cn)) in m.group(2), m.group(2)


def test_CA414_marcar_outro_valor_como_cancelado_muda_as_contas(pg):
    abrir_relatorio(pg, meta=90)
    pg.get_by_role("button", name=re.compile("Marcar outro valor como cancelado")).click()
    pg.get_by_role("button", name="Entregue", exact=True).click()
    pg.wait_for_timeout(500)
    p = secao(pg, "Números principais")["plano"]
    ok = [r for r in VENDAS if not re.match(r"(?i)(cancel|entregue)", r["Situação"])]
    assert br(sum(val(r["Valor"]) for r in ok)) in depois_do_rotulo(p, "Soma de Valor")


def test_CA415_numero_que_nao_soma_tem_media_minimo_e_maximo(tmp_path, pg):
    from test_etapa1 import carregar
    caminho = tmp_path / "descontos.csv"
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";"); w.writerow(["Pedido", "Data", "Preço unitário", "% desconto", "Valor"])
        for i in range(1, 21):
            w.writerow([f"P{i:03d}", f"{(i % 27) + 1:02d}/10/2026", f"{10 + i},50".replace(",50", ",50"), str(i % 15), f"{100 * i},00"])
    abrir_relatorio(pg, arquivo=str(caminho), meta=90)
    p = secao(pg, "Números principais")["plano"]
    assert "Soma de Valor" in p
    assert "Soma de Preço unitário" not in p and "Soma de % desconto" not in p, p
    assert "Média de Preço unitário" in p and "Mínimo e máximo de % desconto" in p, p
