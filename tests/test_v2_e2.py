"""F-96 / V2 etapa E2: aceite da memória do uso, "Apagar o que aprendeu", regras criadas pelo próprio app e backup,
CA-310 a CA-314 (especificacao-v2.md, V2.2, V2.3, V2.12; decisões D-100, D-101, D-102, D-108).
Escrito SÓ a partir da especificação, do contrato da E1 (tests/test_v2_e1.py) e do protótipo da pesquisa. Não lê src/.

LEITURAS LITERAIS
 L1  CA-310: "usa a correção sem perguntar" = no 2º arquivo (mesmo rótulo, outro conteúdo) a conclusão da data é o papel
     corrigido E a boca é "Já identifiquei sozinho" (D-108: rótulo já confirmado não pergunta). Para a correção valer como
     prova, o teste usa um rótulo que a carga não conhece ("Zorgado em") e um papel contrário ao dos valores
     (datas recentes -> "Nascimento"); sem a memória, o app NÃO pode chegar a esse mesmo resultado sozinho.
 L2  D-100: o que o app concluiu sozinho e ninguém conferiu (origem "app") é provisório, peso 0,3: sozinho não basta para
     deixar de perguntar (a boca continua "Preciso da sua ajuda").
 L3  CA-311: "exatamente as perguntas do dia zero" = a lista (parte, grupo, conceito, boca) do mesmo arquivo é IGUAL à
     de `pensar(mapa, {uso:null})`. "Os registros continuam" = o backup ainda tem os códigos V0xxxx do vendas.csv.
     A carga de fora fica (a igualdade é com a carga embutida, não sem carga).
 L4  CA-312: lote A = os 15 primeiros arquivos de prova (ordem do nome), respondidos com o gabarito (origem "pessoa").
     Lote novo = os arquivos de prova restantes cujo ramo aparece no lote A. "Pergunta" = conclusão com boca
     "Preciso da sua ajuda". Exige estritamente menos perguntas com a memória do que sem ela (opcoes.uso:null).
 L5  CA-313: "3 arquivos diferentes" = 3 chamadas de aprender com nomes de arquivo e conteúdo diferentes. Provisória
     aparece no 3º (não no 2º). "Mais 3 acertos" = arquivos 4, 5 e 6, cada um confirmando sem correção: firme no 6º
     (ainda provisória no 5º). "2 correções" = duas respostas em que a pessoa troca a conclusão da regra
     (resposta com `antes` = conclusão da regra e `conceito` diferente): com 1 a regra segue na lista (perde força,
     campo `correcoes` = 1), com 2 sai. Vale para regra provisória e para firme.
 L6  CA-313, prova: o próximo arquivo com o mesmo rótulo traz, na prova da conclusão tirada pela regra, o texto
     "regra que aprendi" (V2.3, 'Na tela, conclusão tirada por regra criada mostra a prova').
 L7  CA-314: "Apagar todos os dados" também zera a memória do uso (senão não haveria o que "trazer de volta").
     "Backup antigo (v1)" = o backup atual sem o campo da memória (e sem a chave `memoria`); restaura sem erro de página,
     com os registros, e a memória fica vazia.
 L8  Telas (Config, Apagar, Restaurar): rótulos da especificação; botões de confirmação como nas telas já testadas:
     janela com botão "Apagar" (exato).

CONTRATO PROPOSTO (nomes que o Construtor deve expor; tudo JSON puro)
 - `uso` = objeto JSON da memória do uso (vocabulário + regras criadas + contadores). Vazio/inicial = `Core.memoria.vazio()`.
   Deve conter `regras` (array) e sobreviver a JSON.stringify/parse sem perda.
 - `Core.cerebro.aprender(uso, mapa, respostas, arquivo)` -> NOVO uso (função pura, não altera o de entrada).
     mapa = retorno de `Core.formula`; arquivo = nome do arquivo (identifica "arquivo diferente", D-102);
     respostas = [{ parte:'tipo'|'data', grupo:nome do grupo, conceito:string (o que ficou),
                    origem:'pessoa'|'app' ('pessoa' = confirmou ou corrigiu: firme; 'app' = concluiu sozinho: provisório 0,3),
                    antes?:string (o que o app tinha proposto; se presente e diferente de `conceito`, é correção) }].
 - `Core.cerebro.pensar(mapa, {uso})`: `uso` = a memória a usar; `uso:null` = sem memória; ausente = a memória guardada
   no navegador (`Core.memoria.uso()`).
 - `Core.cerebro.regrasCriadas(uso)` -> [{ frase:string, estado:'provisória'|'firme', acertos:int, correcoes:int }]
   (a frase cita as palavras do rótulo e a conclusão; é a mesma lista mostrada na Config).
 - `Core.memoria.uso()` (síncrono, o uso em vigor) · `await Core.memoria.salvar(uso)` (troca e grava no IndexedDB,
   por cliente) · `Core.memoria.vazio()`.
 - Config -> seção "O que o Raio X aprendeu": contagem, texto "Fica só neste navegador.", botão "Apagar o que aprendeu"
   (abre confirmação com botão "Apagar"), sub-lista "Regras que aprendi" (cada item: frase, "provisória"/"firme",
   botão "Apagar").
 - Backup JSON: chave de topo `memoria` = o `uso` completo (inclui `regras`). Ausente = backup antigo.
"""
import csv, io, json, datetime, pathlib
import pytest
from conftest import URL, DADOS, RAIZ
from test_etapa1 import carregar, abrir_config, backup, codigos_no_backup, le_csv
from test_v2_e1 import norm, linhas_de, casar, SOZINHO, AJUDA, V2

AGORA = datetime.datetime(2026, 11, 28, 12, 0)
VENDAS = le_csv("vendas.csv")
ROTULO = "Zorgado em"


@pytest.fixture(scope="session", autouse=True)
def dados_v2_e2():
    import subprocess, sys
    subprocess.run([sys.executable, "-I", str(RAIZ / "tests" / "gerar_dados_v2.py")], check=True, capture_output=True)


@pytest.fixture()
def pg(ctx):
    p = ctx.new_page()
    p.clock.set_fixed_time(AGORA)
    p.goto(URL)
    p.wait_for_timeout(800)
    p.erros = []
    p.on("pageerror", lambda e: p.erros.append(str(e)))
    p.dialogos = []
    p.on("dialog", lambda d: (p.dialogos.append(d.message), d.dismiss()))
    return p


# ---------------- arquivos fictícios gerados aqui ----------------
def arquivo_zorgado(n):
    """n-ésimo arquivo fictício: código + 'Zorgado em' (datas recentes, até 40 dias antes de 28/11/2026) + setor."""
    linhas = [["Pedido", ROTULO, "Setor"]]
    for i in range(30):
        d = datetime.date(2026, 11, 28) - datetime.timedelta(days=(i * 7 + n * 3) % 40 + 1)
        linhas.append([f"Z{n}{i:04d}", d.strftime("%d/%m/%Y"), ["Norte", "Sul", "Leste"][(i + n) % 3]])
    return linhas, f"zorgado_{n}.csv"


# ---------------- ponte para o motor ----------------
JS = """
const achar = (mapa, parte) => mapa.grupos.map(g => g.nome);
function resp(mapa, nome, parte, conceito, origem, antes) {
  const g = mapa.grupos.find(x => x.nome.toLowerCase().includes(nome.toLowerCase()));
  const r = {parte, grupo: g.nome, conceito, origem};
  if (antes) r.antes = antes;
  return r;
}
function compacta(cs) {
  return cs.map(c => ({parte: c.parte, grupo: c.grupo, conceito: c.conceito, boca: c.boca,
                       prova: JSON.stringify(c.prova === undefined ? '' : c.prova)}));
}
"""

APRENDER_JS = JS + """async ([uso, passos, salvar]) => {
  let u = uso === 'vazio' ? Core.memoria.vazio() : uso;
  for (const [linhas, arq, rs] of passos) {
    const mapa = Core.formula(linhas, arq);
    const respostas = rs.map(r => r.fixo ? r.fixo : resp(mapa, r.nome, r.parte, r.conceito, r.origem, r.antes));
    u = Core.cerebro.aprender(u, mapa, respostas, arq);
  }
  if (salvar) await Core.memoria.salvar(u);
  return u;
}"""

PENSAR_JS = JS + """([linhas, arq, uso]) => {
  const mapa = Core.formula(linhas, arq);
  const cs = uso === 'padrao' ? Core.cerebro.pensar(mapa) : Core.cerebro.pensar(mapa, {uso});
  return compacta(cs);
}"""

LOTE_JS = JS + """([uso, aprender, avaliar]) => {
  let u = Core.memoria.vazio();
  for (const [linhas, arq, respostas] of aprender) {
    const mapa = Core.formula(linhas, arq);
    u = Core.cerebro.aprender(u, mapa, respostas.map(r => { const g = mapa.grupos.find(x => (x.valores||[]).filter(v => r.valores.includes(v)).length >= 0.6 * r.valores.length && !x.ctx);
                                                          return g ? {parte: r.parte, grupo: g.nome, conceito: r.conceito, origem: 'pessoa'} : null; }).filter(Boolean), arq);
  }
  const perg = (us) => avaliar.map(([linhas, arq]) => {
    const mapa = Core.formula(linhas, arq);
    return Core.cerebro.pensar(mapa, {uso: us}).filter(c => c.boca === 'Preciso da sua ajuda').length;
  }).reduce((a, b) => a + b, 0);
  return {sem: perg(null), com: perg(u)};
}"""

REGRAS_JS = "([uso]) => Core.cerebro.regrasCriadas(uso)"


def aprender(page, passos, uso="vazio", salvar=False):
    return page.evaluate(APRENDER_JS, [uso, passos, salvar])


def pensar(page, linhas, arq, uso="padrao"):
    return page.evaluate(PENSAR_JS, [linhas, arq, uso])


def regra_zorgado(page, uso, papel="Início do serviço"):
    rs = page.evaluate(REGRAS_JS, [uso])
    return [r for r in rs if "zorgado" in norm(r["frase"]) and norm(papel) in norm(r["frase"])]


def passo(n, conceito="Início do serviço", antes=None, origem="pessoa"):
    linhas, arq = arquivo_zorgado(n)
    return [linhas, arq, [{"nome": "Zorgado", "parte": "data", "conceito": conceito, "origem": origem, "antes": antes}]]


def da_data(cs):
    return [c for c in cs if c["parte"] == "data" and "zorgado" in c["grupo"].lower()][0]


# ---------------- CA-310 ----------------
def test_CA310_correcao_da_pessoa_vale_no_proximo_arquivo_sem_perguntar(page):
    linhas2, arq2 = arquivo_zorgado(2)
    zero = da_data(pensar(page, linhas2, arq2, None))
    assert not (norm(zero["conceito"]) == "nascimento" and zero["boca"] == SOZINHO), \
        "o dia zero não pode chegar sozinho a 'Nascimento' para datas recentes (a prova perderia o sentido)"
    # a pessoa corrige o papel da data no 1º arquivo (o app tinha proposto outro)
    uso = aprender(page, [passo(1, conceito="Nascimento", antes=zero["conceito"])])
    c = da_data(pensar(page, linhas2, arq2, uso))
    assert norm(c["conceito"]) == "nascimento", f"não usou a correção: {c}"
    assert c["boca"] == SOZINHO, f"perguntou de novo mesmo com o rótulo já corrigido (D-108): {c}"
    assert c["prova"].strip('"[]'), "sem prova"
    # também vale pela memória guardada no navegador (padrão do pensar)
    aprender(page, [passo(1, conceito="Nascimento", antes=zero["conceito"])], salvar=True)
    c2 = da_data(pensar(page, linhas2, arq2, "padrao"))
    assert norm(c2["conceito"]) == "nascimento" and c2["boca"] == SOZINHO


def test_CA310_D100_o_que_o_app_concluiu_sozinho_e_provisorio_e_nao_cala_a_pergunta(page):
    linhas2, arq2 = arquivo_zorgado(2)
    uso = aprender(page, [passo(1, conceito="Nascimento", origem="app")])
    c = da_data(pensar(page, linhas2, arq2, uso))
    assert c["boca"] == AJUDA or norm(c["conceito"]) != "nascimento", \
        f"conclusão do próprio app (peso 0,3) não pode virar certeza sozinha: {c}"


def test_CA310_D101_memoria_guarda_so_vocabulario_nao_muda_pistas_gerais(page):
    uso = aprender(page, [passo(1, conceito="Nascimento")])
    # uma coluna de outro rótulo, com valores de data recente, não é arrastada pela correção do rótulo "Zorgado em"
    linhas, arq = arquivo_zorgado(5)
    linhas = [[("Entrada" if h == ROTULO else h) for h in linhas[0]]] + linhas[1:]
    c = [x for x in pensar(page, linhas, arq, uso) if x["parte"] == "data"][0]
    assert norm(c["conceito"]) != "nascimento" or c["boca"] == AJUDA, f"a memória vazou para outro rótulo: {c}"


# ---------------- CA-311 ----------------
def assinatura(cs):
    return [(c["parte"], c["grupo"], norm(c["conceito"]), c["boca"]) for c in cs]


def test_CA311_apagar_o_que_aprendeu_volta_ao_dia_zero_e_mantem_os_registros(pg):
    carregar(pg, "vendas.csv")
    linhas2, arq2 = arquivo_zorgado(2)
    dia0 = assinatura(pensar(pg, linhas2, arq2, None))
    passos = [passo(n) for n in (1, 3, 4)] + [passo(1, conceito="Nascimento")]
    aprender(pg, passos, salvar=True)
    com = assinatura(pensar(pg, linhas2, arq2, "padrao"))
    assert com != dia0, "pré-condição: a memória deveria mudar o que o app responde"
    abrir_config(pg)
    assert pg.get_by_text("O que o Raio X aprendeu").first.is_visible()
    assert pg.get_by_text("Fica só neste navegador.").first.is_visible()
    pg.get_by_role("button", name="Apagar o que aprendeu").click()
    pg.wait_for_timeout(300)
    janela = pg.locator("dialog, [role=dialog]").last
    janela.get_by_role("button", name="Apagar", exact=True).click()
    pg.wait_for_timeout(800)
    depois = assinatura(pensar(pg, linhas2, arq2, "padrao"))
    assert depois == dia0, f"não voltou ao dia zero:\n{depois}\n{dia0}"
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") == 0
    _, b = backup(pg)
    assert len(set(codigos_no_backup(b))) == len(VENDAS), "apagar o que aprendeu não pode apagar os registros"
    assert not pg.erros, pg.erros


def test_CA311_cancelar_a_confirmacao_nao_apaga(pg):
    linhas2, arq2 = arquivo_zorgado(2)
    aprender(pg, [passo(1, conceito="Nascimento")], salvar=True)
    antes = assinatura(pensar(pg, linhas2, arq2, "padrao"))
    abrir_config(pg)
    pg.get_by_role("button", name="Apagar o que aprendeu").click()
    pg.wait_for_timeout(300)
    pg.locator("dialog, [role=dialog]").last.get_by_role("button", name="Cancelar", exact=True).click()
    pg.wait_for_timeout(300)
    assert assinatura(pensar(pg, linhas2, arq2, "padrao")) == antes


# ---------------- CA-312 ----------------
def test_CA312_lote_de_15_respondido_reduz_as_perguntas_de_um_lote_novo_dos_mesmos_ramos(page):
    gab = json.loads((V2 / "gabarito.json").read_text(encoding="utf-8"))
    nomes = sorted(gab)
    lote_a, resto = nomes[:15], nomes[15:]
    ramos = {gab[a]["ramo"] for a in lote_a}
    lote_b = [a for a in resto if gab[a]["ramo"] in ramos]
    assert len(lote_a) == 15 and len(lote_b) >= 8, (len(lote_a), len(lote_b))
    aprender_ = []
    for arq in lote_a:
        # as respostas viajam como {parte, conceito, valores} e são casadas com o grupo pelos valores (>= 60%)
        rs = []
        for col in gab[arq]["colunas"]:
            rs.append({"parte": "tipo", "conceito": col["tipo"], "valores": col["valores"]})
            if col["papel"]:
                rs.append({"parte": "data", "conceito": col["papel"], "valores": col["valores"]})
        aprender_.append([linhas_de(V2 / arq), arq, rs])
    avaliar = [[linhas_de(V2 / arq), arq] for arq in lote_b]
    r = page.evaluate(LOTE_JS, [None, aprender_, avaliar])
    assert r["sem"] > 0, "pré-condição: sem memória o lote novo deveria ter perguntas"
    assert r["com"] < r["sem"], f"a memória não reduziu as perguntas: {r}"


# ---------------- CA-313 ----------------
def test_CA313_tres_arquivos_regra_provisoria_mais_tres_acertos_firme(page):
    uso = aprender(page, [passo(1), passo(2)])
    assert not regra_zorgado(page, uso), "com 2 arquivos ainda não pode existir regra (D-102)"
    uso = aprender(page, [passo(1), passo(2), passo(3)])
    r = regra_zorgado(page, uso)
    assert len(r) == 1, f"deveria haver 1 regra criada no 3º arquivo: {page.evaluate(REGRAS_JS, [uso])}"
    assert norm(r[0]["estado"]) == "provisoria", r
    for n in (4, 5):
        uso = aprender(page, [passo(1), passo(2), passo(3)] + [passo(k) for k in range(4, n + 1)])
        assert norm(regra_zorgado(page, uso)[0]["estado"]) == "provisoria", f"firme cedo demais no arquivo {n}"
    uso = aprender(page, [passo(k) for k in range(1, 7)])
    r = regra_zorgado(page, uso)
    assert len(r) == 1 and norm(r[0]["estado"]) == "firme", r
    assert isinstance(r[0]["acertos"], int) and r[0]["acertos"] >= 3, r


def test_CA313_a_mesma_confirmacao_em_um_arquivo_so_nao_conta_tres_vezes(page):
    uso = aprender(page, [passo(1), passo(1), passo(1)])
    assert not regra_zorgado(page, uso), "o mesmo arquivo repetido não são 3 arquivos diferentes"


def test_CA313_com_uma_correcao_a_regra_perde_forca_e_com_duas_some(page):
    for base in (3, 6):  # provisória e firme
        uso = aprender(page, [passo(k) for k in range(1, base + 1)])
        assert regra_zorgado(page, uso)
        corr = lambda n: passo(n, conceito="Fim do serviço / executado", antes="Início do serviço")
        uso = aprender(page, [corr(10)], uso=uso)
        r = regra_zorgado(page, uso)
        assert len(r) == 1 and r[0]["correcoes"] == 1, f"base {base}: com 1 correção ela só perde força: {r}"
        uso = aprender(page, [corr(11)], uso=uso)
        assert not regra_zorgado(page, uso), f"base {base}: com 2 correções a regra deveria sair da lista"


def test_CA313_conclusao_tirada_pela_regra_mostra_a_prova_regra_que_aprendi(page):
    uso = aprender(page, [passo(1), passo(2), passo(3)])
    linhas, arq = arquivo_zorgado(7)
    c = da_data(pensar(page, linhas, arq, uso))
    assert norm(c["conceito"]) == "inicio do servico", c
    assert "regra que aprendi" in c["prova"].lower(), c["prova"]


def test_CA313_config_lista_regras_que_aprendi_com_apagar_em_cada_uma(pg):
    aprender(pg, [passo(k) for k in range(1, 4)], salvar=True)
    abrir_config(pg)
    assert pg.get_by_text("Regras que aprendi").first.is_visible()
    linha = pg.locator("li, tr, div").filter(has_text="Zorgado").filter(has=pg.get_by_role("button", name="Apagar", exact=True)).last
    t = norm(linha.inner_text())
    assert "zorgado" in t and "provisoria" in t, t
    linha.get_by_role("button", name="Apagar", exact=True).click()
    pg.wait_for_timeout(300)
    bt = pg.locator("dialog, [role=dialog]").last.get_by_role("button", name="Apagar", exact=True)
    if bt.count() and bt.first.is_visible():
        bt.first.click()
    pg.wait_for_timeout(500)
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).filter(r => /zorgado/i.test(r.frase)).length") == 0


# ---------------- CA-314 ----------------
def restaurar(pg, texto):
    abrir_config(pg)
    with pg.expect_file_chooser() as fc:
        pg.get_by_role("button", name="Restaurar backup").click()
    fc.value.set_files([{"name": "b.json", "mimeType": "application/json", "buffer": texto.encode()}])
    pg.wait_for_timeout(500)
    bt = pg.get_by_role("button", name="Substituir", exact=True)
    if bt.count() and bt.first.is_visible():
        bt.first.click()
    pg.wait_for_timeout(800)


def apagar_tudo(pg):
    abrir_config(pg)
    pg.get_by_role("button", name="Apagar todos os dados").click()
    pg.get_by_role("button", name="Apagar", exact=True).click()
    pg.wait_for_timeout(600)


def test_CA314_backup_apagar_tudo_restaurar_traz_a_memoria_e_as_regras(pg):
    carregar(pg, "vendas.csv")
    uso = aprender(pg, [passo(k) for k in range(1, 4)] + [passo(1, conceito="Nascimento")], salvar=True)
    assert regra_zorgado(pg, uso)
    _, b = backup(pg)
    dados = json.loads(b)
    assert "memoria" in dados and dados["memoria"].get("regras"), list(dados)
    apagar_tudo(pg)
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") == 0, "apagar tudo deveria zerar a memória"
    restaurar(pg, b)
    volta = pg.evaluate("Core.memoria.uso()")
    assert volta == uso, "a memória restaurada difere da original"
    assert regra_zorgado(pg, volta)
    abrir_config(pg)
    assert pg.get_by_text("Regras que aprendi").first.is_visible()
    _, depois = backup(pg)
    assert len(set(codigos_no_backup(depois))) == len(VENDAS)
    assert not pg.erros, pg.erros


def test_CA314_backup_antigo_sem_memoria_restaura_sem_erro(pg):
    carregar(pg, "vendas.csv")
    _, b = backup(pg)
    dados = json.loads(b)
    dados.pop("memoria", None)
    antigo = json.dumps(dados)
    aprender(pg, [passo(k) for k in range(1, 4)], salvar=True)
    apagar_tudo(pg)
    restaurar(pg, antigo)
    assert not pg.erros, pg.erros
    _, depois = backup(pg)
    assert len(set(codigos_no_backup(depois))) == len(VENDAS), "registros do backup antigo não voltaram"
    assert pg.evaluate("Core.cerebro.regrasCriadas(Core.memoria.uso()).length") == 0
