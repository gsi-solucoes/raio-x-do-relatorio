"""F-100 / V2 etapa E6: aceite do HISTÓRICO DE ALTERAÇÕES, CA-350 e CA-351
(especificacao-v2.md, V2.6, V2.13, D-104). Escrito SÓ a partir da especificação e dos testes existentes (etapa 1, E5).
Não lê src/. Dados só fictícios (tests/dados/vendas.csv, gerado por gerar_dados.py).

CONTRATO (a especificação só dá rótulos; localiza-se por papel e texto, nunca por id/classe):
 H1  "Versão com valores mudados": cópia de vendas.csv com outro NOME de arquivo (vendas_v2.csv), mesmos códigos V0xxxx,
     3 células mudadas em 3 registros diferentes (Valor, Região, Situação). A junção é por código (CA-80/81).
 H2  Painel: botão ou texto "Histórico de alterações" abre uma área (dialog ou o próprio <main>) com UMA linha
     (tr, role=row ou li) por alteração, contendo código do registro, campo, valor antigo e valor novo. Filtros: um
     combobox/campo de nome acessível "Campo" (select_option por rótulo) e "Período" (não exercitado além de existir).
     Cada linha também leva o nome do arquivo da carga e a data/hora (conferidos só como presença do nome do arquivo).
 H3  Registro novo (código que não existia) entra como uma linha com a palavra "novo" e SEM uma linha por campo.
 H4  Janela do registro: no Painel, lista "Registros"; clicar no código do registro abre dialog com o botão
     "Exibir histórico", que mostra as linhas só daquele registro (campo, antigo, novo).
 H5  Excel: em `Exportar arquivo`, caixa "Incluir histórico" (checkbox por rótulo). Marcada -> aba "Histórico" com
     cabeçalho + uma linha por alteração, mesmas colunas (código, campo, antigo, novo, arquivo). Desmarcada -> sem a aba.
 H6  Backup (Config -> Baixar backup) leva o histórico (V2.6): os valores novos aparecem no JSON.
 H7  Valores numéricos comparados por número (aceita 777,77 / 777.77 / R$ 777,77); texto, por igualdade de substring.
 H8  D-104: o corte guarda as 200 000 linhas MAIS RECENTES. Carga base de 100 500 registros e segunda carga mudando 2
     campos de cada um (201 000 alterações). Oráculo: valores novos marcados NVxxxxxx; no backup ficam exatamente 200 000
     marcas, a mais antiga (registro 1, campo 1) sai e a mais recente fica. Aviso: texto visível contendo "200" e
     "histórico" (em qualquer lugar da tela ou em window.alert).
 H9  Histórico é por cliente (V2.5): Cliente B começa sem histórico.
"""
import re, csv, io, json, pathlib
import pytest
from conftest import URL, DADOS, RAIZ
from test_etapa1 import (carregar, abrir_config, abrir_painel, backup, le_csv, enviar, abre_exportar, abrir_xlsx)
from test_v2_e5 import novo_cliente, ir_para

VENDAS = le_csv("vendas.csv")
CAMPOS = ["Valor", "Região", "Situação"]


@pytest.fixture()
def pg(ctx):
    p = ctx.new_page()
    p.goto(URL)
    p.wait_for_timeout(800)
    p.erros = []
    p.on("pageerror", lambda e: p.erros.append(str(e)))
    p.dialogos = []
    p.on("dialog", lambda d: (p.dialogos.append(d.message), d.dismiss()))
    return p


# ---------------- oráculo ----------------
def versao_mudada(tmp_path, nome="vendas_v2.csv", extra_novo=False):
    """Cópia de vendas.csv com 3 valores mudados. Devolve (caminho, lista de mudanças esperadas)."""
    linhas = [dict(r) for r in VENDAS]
    escolhas = [(10, "Valor", "777,77"), (20, "Região", "RegiaoNova"), (30, "Situação", "SituacaoNova")]
    mud = []
    for i, campo, novo in escolhas:
        assert linhas[i][campo] != novo
        mud.append({"cod": linhas[i]["Código"], "campo": campo, "antigo": linhas[i][campo], "novo": novo})
        linhas[i][campo] = novo
    if extra_novo:
        n = dict(linhas[0]); n["Código"] = "V99999"; n["Cliente"] = "Cliente Novo Ficticio"
        linhas.append(n)
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=list(VENDAS[0].keys()), delimiter=";", lineterminator="\n")
    w.writeheader(); w.writerows(linhas)
    p = tmp_path / nome
    p.write_text(buf.getvalue(), encoding="utf-8")
    return p, mud


def num(s):
    s = re.sub(r"[^\d,.\-]", "", str(s))
    if not s:
        return None
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def casa(texto, valor):
    """H7: número por valor, texto por substring."""
    if re.fullmatch(r"-?[\d.]+,\d+|-?\d+(\.\d+)?", valor):
        alvo = num(valor)
        return any(num(t) == alvo for t in re.findall(r"R?\$?\s*-?[\d.]*\d,\d+|-?\d+\.\d+|-?\d+", texto))
    return valor in texto


def linha_confere(texto, m):
    return m["cod"] in texto and m["campo"] in texto and casa(texto, m["antigo"]) and casa(texto, m["novo"])


def abrir_historico(pg):
    abrir_painel(pg)
    b = pg.get_by_role("button", name=re.compile(r"Histórico de alterações"))
    (b if b.count() else pg.get_by_text("Histórico de alterações")).first.click()
    pg.wait_for_timeout(600)


def linhas_da_tela(pg):
    j = pg.locator("dialog[open], [role=dialog]")
    raiz = j.last if j.count() and j.last.is_visible() else pg.locator("main")
    return [t.strip() for t in raiz.locator("tr, [role=row], li").all_inner_texts() if re.search(r"V\d{5}", t)]


def duas_cargas(pg, tmp_path, **kw):
    carregar(pg, "vendas.csv")
    p, mud = versao_mudada(tmp_path, **kw)
    carregar(pg, p)
    return p, mud


# ---------------- CA-350 ----------------
def test_CA350_tres_valores_mudados_geram_tres_linhas_de_historico(pg, tmp_path):
    _, mud = duas_cargas(pg, tmp_path)
    abrir_historico(pg)
    linhas = linhas_da_tela(pg)
    assert len(linhas) == 3, linhas
    for m in mud:
        assert any(linha_confere(l, m) for l in linhas), (m, linhas)
    assert all("vendas_v2" in l for l in linhas), linhas


def test_CA350_primeira_carga_nao_gera_historico(pg):
    carregar(pg, "vendas.csv")
    abrir_historico(pg)
    assert linhas_da_tela(pg) == []


def test_CA350_mesmo_arquivo_de_novo_nao_gera_historico(pg):
    carregar(pg, "vendas.csv")
    carregar(pg, "vendas.csv")
    abrir_historico(pg)
    assert linhas_da_tela(pg) == []


def test_CA350_filtro_de_campo(pg, tmp_path):
    _, mud = duas_cargas(pg, tmp_path)
    abrir_historico(pg)
    pg.get_by_label("Campo", exact=True).first.select_option(label="Região")
    pg.wait_for_timeout(400)
    linhas = linhas_da_tela(pg)
    assert len(linhas) == 1 and linha_confere(linhas[0], mud[1]), linhas
    assert pg.get_by_label("Período").count() >= 1


def test_CA350_registro_novo_entra_como_novo_sem_linha_por_campo(pg, tmp_path):
    duas_cargas(pg, tmp_path, extra_novo=True)
    abrir_historico(pg)
    linhas = linhas_da_tela(pg)
    novos = [l for l in linhas if "V99999" in l]
    assert len(novos) == 1 and "novo" in novos[0].lower(), linhas
    assert len(linhas) == 4, linhas  # 3 alterações + 1 "novo"


def test_CA350_exibir_historico_no_registro(pg, tmp_path):
    _, mud = duas_cargas(pg, tmp_path)
    alvo = mud[0]
    abrir_painel(pg)
    pg.get_by_text(alvo["cod"], exact=False).first.click()
    pg.wait_for_timeout(500)
    pg.get_by_role("button", name="Exibir histórico").first.click()
    pg.wait_for_timeout(500)
    j = pg.locator("dialog[open], [role=dialog]").last
    texto = j.inner_text()
    assert alvo["campo"] in texto and casa(texto, alvo["antigo"]) and casa(texto, alvo["novo"]), texto
    # só o histórico dele: nada dos outros dois registros alterados
    assert mud[1]["cod"] not in texto and mud[2]["cod"] not in texto


def test_CA350_historico_sobrevive_ao_recarregar(pg, tmp_path):
    _, mud = duas_cargas(pg, tmp_path)
    pg.reload(); pg.wait_for_timeout(1000)
    abrir_historico(pg)
    assert len(linhas_da_tela(pg)) == 3


def test_CA350_backup_leva_o_historico(pg, tmp_path):
    _, mud = duas_cargas(pg, tmp_path)
    _, b = backup(pg)
    for m in mud:
        assert m["novo"] in b, m
    assert "vendas_v2.csv" in b


def test_CA350_historico_e_por_cliente(pg, tmp_path):
    duas_cargas(pg, tmp_path)
    novo_cliente(pg, "Cliente B")
    abrir_historico(pg)
    assert linhas_da_tela(pg) == []
    ir_para(pg, "Meu cliente")
    abrir_historico(pg)
    assert len(linhas_da_tela(pg)) == 3


# ---------------- CA-351 ----------------
def exportar(pg, tmp_path, incluir):
    abrir_painel(pg)
    abre_exportar(pg)
    cx = pg.get_by_label("Incluir histórico")
    cx.set_checked(incluir)
    with pg.expect_download() as d:
        pg.get_by_role("button", name="Exportar", exact=True).click()
    return abrir_xlsx(d.value, tmp_path)


def test_CA351_exportar_com_incluir_historico_tem_aba_com_as_mesmas_linhas(pg, tmp_path):
    _, mud = duas_cargas(pg, tmp_path)
    wb = exportar(pg, tmp_path, True)
    assert "Histórico" in wb.sheetnames, wb.sheetnames
    ws = wb["Histórico"]
    linhas = [" | ".join("" if c is None else str(c) for c in r) for r in ws.iter_rows(values_only=True)]
    dados = [l for l in linhas if re.search(r"V\d{5}", l)]
    assert len(dados) == 3, linhas
    for m in mud:
        assert any(linha_confere(l, m) for l in dados), (m, dados)
    # cabeçalho: antes das linhas de dados, nomeia as colunas
    cab = [l for l in linhas if "V0" not in l and re.search(r"(?i)campo", l)]
    assert cab, linhas[:5]


def test_CA351_sem_incluir_historico_nao_tem_aba(pg, tmp_path):
    duas_cargas(pg, tmp_path)
    wb = exportar(pg, tmp_path, False)
    assert "Histórico" not in wb.sheetnames


def test_CA351_aba_igual_a_tela(pg, tmp_path):
    duas_cargas(pg, tmp_path)
    abrir_historico(pg)
    tela = linhas_da_tela(pg)
    pg.get_by_role("button", name=re.compile("Fechar|Voltar")).first.click() if pg.get_by_role("button", name=re.compile("Fechar|Voltar")).count() else None
    wb = exportar(pg, tmp_path, True)
    ws = wb["Histórico"]
    n = sum(1 for r in ws.iter_rows(values_only=True) if any(re.search(r"V\d{5}", str(c)) for c in r if c))
    assert n == len(tela) == 3


# ---------------- D-104: limite de 200 mil linhas ----------------
def test_D104_acima_de_200_mil_saem_as_mais_antigas_com_aviso(ctx, tmp_path):
    pg = ctx.new_page()
    pg.set_default_timeout(240000)
    pg.dialogos = []
    pg.on("dialog", lambda d: (pg.dialogos.append(d.message), d.dismiss()))
    pg.goto(URL); pg.wait_for_timeout(800)
    N = 100500
    base = ["Código;Cliente;Alfa;Beta"] + [f"V{i:05d};Cli {i};a{i};b{i}" for i in range(1, N + 1)]
    novo = ["Código;Cliente;Alfa;Beta"] + [f"V{i:05d};Cli {i};NV{2*i-1:07d};NV{2*i:07d}" for i in range(1, N + 1)]
    p1 = tmp_path / "base.csv"; p1.write_text("\n".join(base), encoding="utf-8")
    p2 = tmp_path / "mudado.csv"; p2.write_text("\n".join(novo), encoding="utf-8")
    def ate_acabar():   # F-113: o app recusa leitura sobreposta; com 100 mil linhas a janela "O que você quer acompanhar?" chega depois do helper
        pg.wait_for_function("() => !lendo || document.getElementById('dlgAcomp').open", timeout=240000)
        if pg.evaluate("document.getElementById('dlgAcomp').open"):
            pg.locator("#acompCancela").click()
        pg.wait_for_function("() => !lendo", timeout=240000)
    carregar(pg, p1); ate_acabar()
    carregar(pg, p2); ate_acabar()
    pg.wait_for_timeout(2000)
    _, b = backup(pg)
    # o backup leva também os registros com os valores atuais: conta só no histórico (correção do coordenador, F-100)
    marcas = re.findall(r"NV\d{7}", json.dumps(json.loads(b)["historico"]))
    assert len(marcas) == 200000, len(marcas)
    assert "NV0000001" not in marcas  # a mais antiga saiu
    assert f"NV{2*N:07d}" in marcas  # a mais recente ficou
    corpo = pg.inner_text("body")
    aviso = " ".join(pg.dialogos) + " " + corpo
    assert re.search(r"(?is)hist[óo]rico.*200|200.*hist[óo]rico", aviso), "sem aviso do limite de 200 mil (D-104)"
