"""F-101 (V2 E7, V2.7): Compartilhar aprendizado com a GSI. CA-360 (nenhum valor de célula no arquivo; tem pistas, conclusões e
regras) e CA-361 (mailto:solucaogsi@gmail.com com assunto e corpo). ⚖️ D-105."""
import json, re, urllib.parse
from test_etapa1 import le_csv, carregar, abrir_config
from test_f107 import node

VENDAS = le_csv("vendas.csv")
COLS = set(VENDAS[0].keys())


def janela(page):
    abrir_config(page)
    page.get_by_role("button", name="Compartilhar aprendizado com a GSI", exact=True).click()
    d = page.locator("dialog").filter(has_text="É isso que vai?").first
    d.wait_for(state="visible")
    return d


def valores_dos_dados():
    vs = set()
    for r in VENDAS:
        for c, v in r.items():
            v = (v or "").strip()
            if len(v) >= 4 and re.search(r"[A-Za-zÀ-ú]", v) and v not in COLS:
                vs.add(v)
    return vs


def test_CA360_arquivo_sem_nenhum_valor_de_celula_e_com_o_que_aprendeu(page, tmp_path):
    carregar(page, "vendas.csv")
    d = janela(page)
    txt = d.locator("pre").inner_text()
    obj = json.loads(txt)
    assert obj["tipo"] == "aprendizado_RaioX" and {"memoria", "regras", "formatos", "app"} <= set(obj), list(obj)
    m = obj["memoria"]
    assert m.get("tipo") or m.get("data") or m.get("respostas"), m   # tem pistas e conclusões do que aprendeu
    assert obj["formatos"] and {c.get("n") for c in obj["formatos"][0]["cols"]} & COLS, obj["formatos"]
    vals = valores_dos_dados()
    assert vals, "o arquivo de teste precisa ter valores de texto"
    achados = [v for v in vals if v.lower() in txt.lower()]
    assert achados == [], achados[:10]
    with page.expect_download() as dl:
        d.get_by_role("button", name="Baixar e abrir o e-mail", exact=True).click()
    nome = dl.value.suggested_filename
    assert re.fullmatch(r"aprendizado_RaioX_\d{4}-\d{2}-\d{2}\.json", nome), nome
    arq = tmp_path / nome
    dl.value.save_as(arq)
    baixado = arq.read_text(encoding="utf-8")
    assert json.loads(baixado) == obj and not [v for v in vals if v.lower() in baixado.lower()]


def test_CA361_link_de_email_com_assunto_e_corpo(page):
    carregar(page, "vendas.csv")
    d = janela(page)
    href = d.locator("#linkEmailGSI").get_attribute("href")
    u = urllib.parse.urlparse(href)
    assert u.scheme == "mailto" and u.path == "solucaogsi@gmail.com", href
    q = urllib.parse.parse_qs(u.query)
    assert q["subject"][0].strip() and "aprendizado_RaioX_" in q["body"][0] and "Anexe" in q["body"][0], q


def test_nucleo_peneira_texto_que_contem_valor_e_mantem_nome_de_coluna():
    # revisão F-101 (A-1): sem isenção de coluna; um nome de coluna igual a um valor de célula também sai
    r = node("""const u = Core.cerebro.usoVazio();
      const o = Core.aprendizadoGSI({ uso: u, regras: [{ frase: 'Coluna com Zeta Ferragens é cliente', estado: 'firme', acertos: 3, correcoes: 0 }, { frase: 'Rótulo Cliente é categoria', estado: 'firme', acertos: 3, correcoes: 0 }],
        fmts: { a: { conjunto: 'Relatório da Loja Zeta Ferragens', cols: [{ n: 'Cliente', t: 'categoria' }, { n: 'Valor', t: 'numero' }] } }, valores: ['Zeta Ferragens', '10,00'], versao: 'v', hoje: '2026-12-02' });
      saida(o);""")
    txt = json.dumps(r, ensure_ascii=False)
    assert "Zeta" not in txt and "Loja" not in txt, txt
    assert [x["frase"] for x in r["regras"]] == ["Rótulo Cliente é categoria"]
    assert r["formatos"] == [{"cols": [{"n": "Cliente", "t": "categoria"}, {"n": "Valor", "t": "numero"}], "modo": "tabela"}]


def test_A1_revisao_rotulo_aprendido_numero_e_valor_curto_nao_vao_no_arquivo():
    """Revisão F-101 (A-1): a memória de rótulos (F-127) tem como chave o texto do arquivo; valor numérico, de 1-2 letras
    e valor que virou nome de coluna não podem sair. Dados fictícios."""
    r = node("""let u = Core.cerebro.usoVazio();
      u = Core.cerebro.aprendeRotulo(u, 'FULANO TESTE', 'valor'); u = Core.cerebro.aprendeRotulo(u, '12345678', 'valor'); u = Core.cerebro.aprendeRotulo(u, 'JO', 'valor');
      const o = Core.aprendizadoGSI({ uso: u, regras: [], fmts: { a: { conjunto: 'x', cols: [{ n: 'Fulano Teste', t: 'texto' }, { n: 'Pedido 12345678', t: 'texto' }, { n: 'Cliente', t: 'categoria' }, { n: 'X'.repeat(80), t: 'texto' }] } },
        valores: ['Fulano Teste', '12345678', 'JO'], versao: 'v', hoje: '2026-12-02' });
      saida(o);""")
    txt = json.dumps(r, ensure_ascii=False)
    for v in ["FULANO", "Fulano", "12345678", '"JO"', "rotulos", "XXXXXXXXXX"]:
        assert v not in txt, (v, txt[:400])
    assert [c["n"] for c in r["formatos"][0]["cols"] if c.get("n")] == ["Cliente"], r["formatos"]   # F-134: as outras vão só com o tipo
    assert set(r["memoria"]) <= {"versao", "tipo", "data", "regras", "candidatas", "respostas"}, list(r["memoria"])


def test_M3_revisao_valor_grudado_longo_ou_com_codigo_tambem_sai():
    """2ª revisão F-101 (M-3): a peneira por palavras inteiras deixava passar valor grudado ou de 7+ palavras. Dados fictícios."""
    sete = "Alfa Beta Gama Delta Epsilon Zeta Eta"
    r = node("""const o = Core.aprendizadoGSI({ uso: Core.cerebro.usoVazio(), regras: [{ frase: 'Regra %s fixa', estado: 'firme', acertos: 3, correcoes: 0 }],
        fmts: { a: { conjunto: 'x', cols: [{ n: 'AuroraSul', t: 'texto' }, { n: 'AnaMaria', t: 'texto' }, { n: 'ID99887766X', t: 'texto' }, { n: 'Cliente', t: 'categoria' }] } },
        valores: ['Aurora Sul', 'Ana Maria', '99887766', '%s'], versao: 'v', hoje: '2026-12-02' }); saida(o);""" % (sete, sete))
    assert [c["n"] for c in r["formatos"][0]["cols"] if c.get("n")] == ["Cliente"], r["formatos"]   # F-134: as outras vão só com o tipo
    assert r["regras"] == [], r["regras"]


def test_F134_lista_branca_nome_desconhecido_vai_so_com_o_tipo():
    """F-134 (2ª revisão F-101, B-4/B-5): nome de coluna só vai se todas as palavras são do livro; senão vai só o tipo."""
    r = node("""const o = Core.aprendizadoGSI({ uso: Core.cerebro.usoVazio(), regras: [], valores: [],
        fmts: { a: { cols: ['Cliente', 'Data de Abertura', 'Li', 'Silva, Maria', 'Πόλη', 'Responsável', 'Número 1'].map(n => ({ n, t: 'texto' })) } } }); saida(o.formatos[0].cols);""")
    assert [c.get("n") for c in r] == ["Cliente", "Data de Abertura", None, None, None, "Responsável", "Número 1"], r
    assert all(c["t"] == "texto" for c in r)
