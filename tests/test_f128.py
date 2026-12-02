"""F-128 (V2.19 E19a, H-07): cancelados fora das somas e médias e jeito de somar de cada número.
CA-414 e CA-415 (docs/01_especificacao/especificacao-v2.md, V2.19); ⚖️ D-214 e D-215.
Oráculo: soma das vendas NÃO canceladas de tests/dados/vendas.csv (±0,01)."""
import re
from test_etapa1 import le_csv, abrir_painel
from test_etapa2 import abrir_janela_r51, marcar, confirmar, fechar_seu_painel, exemplo, num, valor
from test_f107 import node

VENDAS = le_csv("vendas.csv")
CANC = [r for r in VENDAS if r["Situação"] == "Cancelado"]
VALE = [r for r in VENDAS if r["Situação"] != "Cancelado"]
NOME_VALOR = "Valor (soma, média e mediana)"


# ---------------- núcleo (sem tela) ----------------
def test_nucleo_cancelado_pelo_vocabulario_e_pela_lista():
    js = ("saida([Core.cancelado('Cancelado'), Core.cancelado('ESTORNADO'), Core.cancelado('Pedido desfeito'), Core.cancelado('Devolvida'),"
          "Core.cancelado('Entregue'), Core.cancelado('Não cancelado'), Core.cancelado(''),"
          "Core.cancelado('Pendente', ['Pendente', 'Cancelado']), Core.cancelado('Estornado', ['Pendente'])]);")
    assert node(js) == [True, True, True, True, False, False, False, True, False]


def test_nucleo_jeito_de_somar_pelo_rotulo_e_pelos_valores():
    js = ("saida([Core.jeitoDeSomar('Valor', ['10,00']), Core.jeitoDeSomar('Quantidade'), Core.jeitoDeSomar('Preço unitário'),"
          "Core.jeitoDeSomar('% desconto'), Core.jeitoDeSomar('Taxa de juros'), Core.jeitoDeSomar('Nota'), Core.jeitoDeSomar('Saldo'),"
          "Core.jeitoDeSomar('Estoque atual'), Core.jeitoDeSomar('Desconto', ['10%', '5,5 %']), Core.jeitoDeSomar('Desconto', ['10%', '150%'])]);")
    assert node(js) == ['soma', 'soma', 'nunca', 'nunca', 'nunca', 'nunca', 'media', 'media', 'nunca', 'soma']


# ---------------- CA-414 ----------------
def test_CA414_soma_de_valor_exclui_os_cancelados(page):
    assert CANC, "os dados de teste precisam ter vendas canceladas"
    abrir_janela_r51(page, "vendas.csv")
    t = exemplo(page, NOME_VALOR)
    m = re.search(r"Soma:\s*([\d.]+,\d{2})", t)
    assert m, t
    assert abs(num(m.group(1)) - sum(valor(r) for r in VALE)) <= 0.011, (t, sum(valor(r) for r in VALE))
    c = re.search(r"Cancelados:\s*([\d.]+),\s*([\d.]+,\d{2})", t)
    assert c, t
    assert int(c.group(1).replace(".", "")) == len(CANC)
    assert abs(num(c.group(2)) - sum(valor(r) for r in CANC)) <= 0.011
    tot = exemplo(page, "Total de registros")
    assert f"{len(CANC)} cancelados fora das contas de valor" in tot.replace(".", ""), tot


def test_CA414_painel_mostra_cancelados_a_parte_e_marcar_outro_valor_muda_as_contas(page):
    abrir_janela_r51(page, "vendas.csv")
    marcar(page, [NOME_VALOR])
    confirmar(page)
    fechar_seu_painel(page)
    abrir_painel(page)
    card = page.locator("#painel").get_by_text("O que conta como cancelado?").first
    assert card.is_visible()
    txt = re.sub(r"\s+", " ", page.locator("#painel").inner_text())
    m = re.search(r"Soma:\s*([\d.]+,\d{2})", txt)
    assert m and abs(num(m.group(1)) - sum(valor(r) for r in VALE)) <= 0.011, txt[:400]
    assert re.search(r"Cancelados:\s*%d," % len(CANC), txt.replace(".", "")), txt[:400]
    # a pessoa marca "Pendente" também como cancelado
    card.click()
    d = page.locator("dialog").filter(has_text="O que conta como cancelado?").first
    d.wait_for(state="visible")
    d.get_by_label("Pendente").check()
    d.get_by_role("button", name="Salvar", exact=True).click()
    page.wait_for_timeout(500)
    fora = {"Cancelado", "Pendente"}
    txt = re.sub(r"\s+", " ", page.locator("#painel").inner_text())
    m = re.search(r"Soma:\s*([\d.]+,\d{2})", txt)
    esperado = sum(valor(r) for r in VENDAS if r["Situação"] not in fora)
    assert m and abs(num(m.group(1)) - esperado) <= 0.011, (txt[:400], esperado)
    n = sum(1 for r in VENDAS if r["Situação"] in fora)
    assert re.search(r"Cancelados:\s*%d," % n, txt.replace(".", "")), txt[:400]
    # "Automático" volta ao vocabulário
    page.locator("#painel").get_by_text("O que conta como cancelado?").first.click()
    d = page.locator("dialog").filter(has_text="O que conta como cancelado?").first
    d.get_by_role("button", name="Automático", exact=True).click()
    page.wait_for_timeout(500)
    txt = re.sub(r"\s+", " ", page.locator("#painel").inner_text())
    m = re.search(r"Soma:\s*([\d.]+,\d{2})", txt)
    assert m and abs(num(m.group(1)) - sum(valor(r) for r in VALE)) <= 0.011


# ---------------- CA-415 ----------------
def test_CA415_preco_unitario_e_porcentagem_nao_somam(page, tmp_path):
    p = tmp_path / "itens.csv"
    linhas = ["Código;Produto;Preço unitário;% desconto;Quantidade;Situação"]
    for i in range(1, 31):
        linhas.append(f"I{i:03d};Produto {i % 4};{10 + i},50;{i % 20};{i},00;{'Cancelado' if i % 10 == 0 else 'Entregue'}")
    p.write_text("\n".join(linhas) + "\n", encoding="utf-8")
    abrir_janela_r51(page, p)
    d = page.locator("dialog, [role=dialog]").filter(has_text="O que você quer acompanhar?").first
    texto = re.sub(r"\s+", " ", d.inner_text())
    for col in ["Preço unitário", "% desconto"]:
        assert f"{col} (média, mínimo e máximo)" in texto, texto[:600]
        assert f"{col} (soma, média e mediana)" not in texto
        t = exemplo(page, f"{col} (média, mínimo e máximo)")
        assert "Soma" not in t and "Média:" in t and "Mínimo:" in t and "Máximo:" in t, t
    # média do preço sem os cancelados (i múltiplo de 10)
    vals = [10 + i + 0.5 for i in range(1, 31) if i % 10]
    t = exemplo(page, "Preço unitário (média, mínimo e máximo)")
    m = re.search(r"Média:\s*([\d.]+,\d{2})", t)
    assert m and abs(num(m.group(1)) - sum(vals) / len(vals)) <= 0.011, t
    # quantidade continua somando, sem os cancelados
    t = exemplo(page, "Quantidade (soma, média e mediana)")
    m = re.search(r"Soma:\s*([\d.]+,\d{2})", t)
    assert m and abs(num(m.group(1)) - sum(i for i in range(1, 31) if i % 10)) <= 0.011, t
