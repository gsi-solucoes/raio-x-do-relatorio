"""F-95 / V2 etapa E1: aceite do cérebro no core, CA-300 a CA-307 (especificacao-v2.md, V2.1, V2.11, V2.12).
Escrito SÓ a partir da especificação e do protótipo da F-93 (referência de comportamento). Não lê src/core.js nem src/app.js.

LEITURAS LITERAIS (onde a especificação deixa dúvida)
 L1  Os testes chamam o `Core` do index.html pronto (build com carga e livro embutidos), via page.evaluate, como os
     demais testes do projeto. "Node, sem tela" (V2.12) = só funções, sem clicar na tela; rodar no navegador é o único
     jeito de testar a carga EMBUTIDA no build.
 L2  "14 arquivos fictícios" = os CSV de lote1 (8), lote-serio (5) e familia (1) de docs/pesquisa/.../dados-ficticios.
 L3  Nomes de tipo e de papel: o teste compara por forma canônica (norm), então "Código que identifica o registro" =
     "Código (identifica o registro)" e "Compra de material" = "Compra / nota". Os demais nomes são os do livro de conceitos.
 L4  CA-300 compara registros, e para cada grupo (na ordem) nome, tipo_maioria e papel da data (qual_data.sig).
 L5  CA-301 (oráculo A): para cada conclusão sem `senso_critico`, conceito == resposta das regras (sugerir_tipo / sig),
     salvo regra "?" . Dia zero = sem carga e sem uso (opção `carga: null`).
 L6  CA-302 (oráculo B): vale para os arquivos de gabarito_datas.json que existem em tests/dados/v2; "erro calado" =
     conceito diferente do gabarito com boca "Já identifiquei sozinho", onde as regras acertam.
 L7  CA-303: casamento coluna do gabarito ↔ grupo pelos valores (>= 60% dos valores, grupos sem ctx), igual a aula.py.
     Nota = acertos/total de conclusões com gabarito; erro calado = errou e boca != "Preciso da sua ajuda";
     perguntas = conclusões com boca "Preciso da sua ajuda", sobre o total de conclusões com gabarito.
 L8  CA-306: troca "forte" = 95% dos registros em ordem contrária (>= 90%). Basta "a ordem no tempo não batia" aparecer em
     `prova` ou `senso_critico` das duas conclusões.
 L9  CA-307: mede só `Core.cerebro.pensar` (a fórmula/olhos fica fora), em ms dentro do navegador, melhor de 3 execuções.

CONTRATO PROPOSTO (nomes que o Construtor deve expor; tudo JSON puro, sem referência circular)
 - `Core.formula(linhas, nome)` -> mapa. `linhas` = array de arrays de strings, direto do leitor (csv.reader, células com
   strip; ANTES do `preparar` do protótipo: a função faz preparar+montar). `nome` = nome do arquivo.
   mapa = { registros:int, grupos:[{ nome:string, tipo_maioria:string, ctx:bool,
            qual_data:{sig,conf,mot}|undefined (só em grupo de data), valores:[string] (células do grupo) }] }
   (mesmos nomes de campo de formula.py: registros, grupos, nome, tipo_maioria, ctx, qual_data.sig; `valores` = c[3] de cel).
 - `Core.cerebro.pensar(mapa, opcoes?)` -> array de conclusões, uma por grupo (sem ctx e com células) para a parte
   'tipo' e uma por grupo de data para a parte 'data':
   { parte:'tipo'|'data', grupo:nome, conceito:string, certeza:0..1, boca:'Já identifiquei sozinho'|'Preciso da sua ajuda',
     prova:string|string[], senso_critico?:string[] }
   opcoes.carga: ausente/undefined = carga embutida no app; null = sem carga (dia zero); objeto ou string JSON = carga
   dada (formato errado = ignorada, o app segue só com as regras, sem lançar erro). opcoes.uso: null = sem memória do uso
   (a página de teste começa sem uso, então o padrão também serve).
"""
import csv, io, json, re, subprocess, sys, unicodedata, pathlib
import pytest
from conftest import RAIZ

V2 = RAIZ / "tests" / "dados" / "v2"
FICT = ["familia.csv", "a_academia.csv", "b_frota.csv", "c_escola.csv", "d_clinica.csv", "e_obra.csv",
        "1_vendas_loja.csv", "2_ficha_alunos.csv", "3_atendimentos_agrupado.tsv.csv", "4_chamados_rotulo_na_celula.csv",
        "5_notas_sem_cabecalho.csv", "6_datas_sem_rotulo.csv", "7_mesmos_pedidos_em_ficha.csv", "8_estoque_loja.csv"]
SOZINHO, AJUDA = "Já identifiquei sozinho", "Preciso da sua ajuda"


@pytest.fixture(scope="session", autouse=True)
def dados_v2():
    subprocess.run([sys.executable, "-I", str(RAIZ / "tests" / "gerar_dados_v2.py")], check=True, capture_output=True)


# ---------------- apoio ----------------
def norm(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn").lower()
    s = s.replace("(", "").replace(")", "")
    if s.startswith(("codigo que identifica", "codigo identifica")):
        return "codigo-id"
    if s in ("compra de material", "compra / nota", "compra"):
        return "compra"
    return s


def linhas_de(caminho):
    """Mesmo R1 de formula.ler (codificação e separador), devolvendo as linhas antes do `preparar`."""
    bruto = pathlib.Path(caminho).read_bytes()
    for enc in ("utf-8-sig", "cp1252", "latin1"):
        try:
            txt = bruto.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    amostra = txt[:20000]
    sep = max([",", ";", "\t", "|"], key=lambda s: amostra.count(s))
    return [[c.strip() for c in l] for l in csv.reader(io.StringIO(txt), delimiter=sep)]


PENSAR_JS = """([linhas, nome, opcoes]) => {
  const mapa = Core.formula(linhas, nome);
  const cs = (opcoes === null ? Core.cerebro.pensar(mapa) : Core.cerebro.pensar(mapa, opcoes));
  return {
    registros: mapa.registros,
    grupos: mapa.grupos.map(g => ({nome: g.nome, tipo_maioria: g.tipo_maioria, ctx: !!g.ctx,
                                   sig: g.qual_data ? g.qual_data.sig : null, valores: g.valores || []})),
    cs: cs.map(c => ({parte: c.parte, grupo: c.grupo, conceito: c.conceito, certeza: c.certeza, boca: c.boca,
                      prova: JSON.stringify(c.prova === undefined ? '' : c.prova),
                      sc: JSON.stringify(c.senso_critico || [])}))
  };
}"""


def pensar(page, linhas, nome, opcoes=None):
    """opcoes=None chama pensar(mapa) sem segundo argumento (padrão do app)."""
    return page.evaluate(PENSAR_JS, [linhas, nome, opcoes])


def erros_de_pagina(page):
    erros = []
    page.on("pageerror", lambda e: erros.append(str(e)))
    return erros


def esperado():
    return json.loads((V2 / "formula_esperada.json").read_text(encoding="utf-8"))


def casar(grupos, gab):
    """Liga cada coluna do gabarito ao grupo montado pelos valores (como aula.py)."""
    pares = {}
    for col in gab["colunas"]:
        vs = set(col["valores"])
        melhor, mq = None, 0
        for g in grupos:
            if g["ctx"]:
                continue
            q = len(vs & set(g["valores"]))
            if q > mq:
                melhor, mq = g["nome"], q
        if melhor and mq >= 0.6 * len(vs):
            pares.setdefault(melhor, col)
    return pares


# ---------------- CA-300 ----------------
def test_CA300_formula_mesmos_grupos_registros_e_papeis_de_data(page):
    esp = esperado()
    assert sorted(esp) == sorted(FICT)
    difs = []
    for arq in FICT:
        r = pensar(page, linhas_de(V2 / arq), arq)
        e = esp[arq]
        if r["registros"] != e["registros"]:
            difs.append(f"{arq}: registros {r['registros']} != {e['registros']}")
        got = [(g["nome"], g["tipo_maioria"], g["sig"]) for g in r["grupos"]]
        want = [(g["nome"], g["tipo_maioria"], g["sig"]) for g in e["grupos"]]
        if got != want:
            difs.append(f"{arq}: grupos/papéis {got} != {want}")
    assert not difs, "\n".join(difs)


# ---------------- CA-301 ----------------
def test_CA301_dia_zero_cerebro_concorda_com_as_regras(page):
    esp = esperado()
    difs = []
    for arq in FICT:
        r = pensar(page, linhas_de(V2 / arq), arq, {"carga": None})
        por_nome = {g["nome"]: g for g in esp[arq]["grupos"]}
        assert r["cs"], f"{arq}: o cérebro não devolveu nenhuma conclusão"
        for c in r["cs"]:
            g = por_nome.get(c["grupo"])
            assert g, f"{arq}: conclusão para grupo desconhecido {c['grupo']!r}"
            regra = g["regra_tipo"] if c["parte"] == "tipo" else g["sig"]
            sc = json.loads(c["sc"])
            if regra and regra != "?" and norm(c["conceito"]) != norm(regra) and not sc:
                difs.append(f"{arq}/{c['grupo']}: regra {regra}, cérebro {c['conceito']}")
    assert not difs, "\n".join(difs[:10])


# ---------------- CA-302 ----------------
def test_CA302_com_a_carga_nenhuma_data_certa_das_regras_vira_erro_calado(page):
    gab = json.loads((V2 / "gabarito_datas.json").read_text(encoding="utf-8"))
    esp = esperado()
    avaliados, calados = 0, []
    for arq, datas in gab.items():
        if not (V2 / arq).exists():
            continue
        r = pensar(page, linhas_de(V2 / arq), arq)           # carga embutida no app
        regras = {g["nome"]: g["sig"] for g in esp[arq]["grupos"]} if arq in esp else {}
        por = {c["grupo"]: c for c in r["cs"] if c["parte"] == "data"}
        for nome, certo in datas.items():
            if regras.get(nome) != certo:
                continue                                      # só vale onde as regras acertam
            avaliados += 1
            c = por.get(nome)
            assert c, f"{arq}/{nome}: sem conclusão de data"
            if norm(c["conceito"]) != norm(certo) and c["boca"] == SOZINHO:
                calados.append(f"{arq}/{nome}: certo {certo}, cérebro {c['conceito']} sem perguntar")
    assert avaliados >= 8, f"poucas datas avaliadas ({avaliados}); o gabarito de datas não bateu com os arquivos"
    assert not calados, "\n".join(calados)


# ---------------- CA-303 ----------------
def test_CA303_prova_de_40_arquivos_com_a_carga_do_app(page):
    gab = json.loads((V2 / "gabarito.json").read_text(encoding="utf-8"))
    assert len(gab) == 40
    acertos = total = perguntas = calados = 0
    for arq, g in gab.items():
        r = pensar(page, linhas_de(V2 / arq), arq)
        pares = casar(r["grupos"], g)
        for c in r["cs"]:
            col = pares.get(c["grupo"])
            if not col:
                continue
            certo = col["tipo"] if c["parte"] == "tipo" else col["papel"]
            if not certo:
                continue
            total += 1
            acertos += norm(c["conceito"]) == norm(certo)
            if c["boca"] == AJUDA:
                perguntas += 1
            elif norm(c["conceito"]) != norm(certo):
                calados += 1
    assert total >= 300, f"só {total} conclusões casadas com o gabarito"
    nota, calado, perg = 100 * acertos / total, 100 * calados / total, 100 * perguntas / total
    assert nota >= 95, f"nota {nota:.1f}% (< 95%)"
    assert calado <= 1, f"erros sem perguntar {calados} de {total} = {calado:.2f}% (> 1%)"
    assert perg <= 12, f"perguntas {perguntas} de {total} = {perg:.1f}% (> 12%)"


# ---------------- CA-304 ----------------
CARGAS_RUINS = [("ausente", None), ("vazia", {}), ("lista", []), ("numero", 5), ("texto_nao_json", "isto não é json"),
                ("json_com_forma_errada", json.dumps({"aulas": "muitas", "data": 5, "tipo": []})),
                ("campos_trocados", {"versao": "x", "data": [1, 2, 3], "tipo": "abc"})]


def test_CA304_carga_com_formato_errado_ou_ausente_segue_so_com_as_regras(page):
    erros = erros_de_pagina(page)
    base = {}
    for arq in FICT:
        base[arq] = [(c["parte"], c["grupo"], norm(c["conceito"]))
                     for c in pensar(page, linhas_de(V2 / arq), arq, {"carga": None})["cs"]]
        assert base[arq], f"{arq}: sem conclusões no dia zero"
    for nome_carga, carga in CARGAS_RUINS:
        for arq in FICT:
            r = pensar(page, linhas_de(V2 / arq), arq, {"carga": carga})
            got = [(c["parte"], c["grupo"], norm(c["conceito"])) for c in r["cs"]]
            assert got == base[arq], f"carga {nome_carga}, {arq}: resultado diferente do dia zero"
    assert not erros, f"erro na página: {erros}"


# ---------------- CA-305 ----------------
def test_CA305_duas_colunas_de_codigo_que_nao_repetem_so_a_primeira_identifica(page):
    linhas = [["Pedido", "Série", "Cliente", "Valor"]]
    clientes = ["Ana", "Bruno", "Carla", "Davi", "Eva"]
    for i in range(30):
        linhas.append([f"OS-{1000 + i * 7}", f"QRT{3000 + i * 13:04d}X", clientes[i % 5], f"{50 + i * 3},90"])
    r = pensar(page, linhas, "duas_chaves.csv")
    tipos = {c["grupo"]: c["conceito"] for c in r["cs"] if c["parte"] == "tipo"}
    assert norm(tipos["Pedido"]) == "codigo-id", tipos
    assert norm(tipos["Série"]) == "codigo", tipos
    assert sum(norm(v) == "codigo-id" for v in tipos.values()) == 1, tipos


# ---------------- CA-306 ----------------
def test_CA306_ordem_no_tempo_contradiz_papeis_troca_e_diz_na_prova(page):
    import datetime
    base = datetime.datetime(2026, 3, 2, 8, 0)
    linhas = [["Pedido", "Cliente", "Abertura", "Encerramento"]]
    clientes = ["Ana", "Bruno", "Carla", "Davi", "Eva"]
    for i in range(40):
        cedo = base + datetime.timedelta(days=i, hours=i % 5)
        tarde = cedo + datetime.timedelta(days=3, hours=2)
        a, e = (tarde, cedo) if i < 38 else (cedo, tarde)       # 38 de 40 = 95% ao contrário
        linhas.append([str(2000 + i), clientes[i % 5], a.strftime("%d/%m/%Y %H:%M"), e.strftime("%d/%m/%Y %H:%M")])
    r = pensar(page, linhas, "ordem_trocada.csv", {"carga": None})
    datas = {c["grupo"]: c for c in r["cs"] if c["parte"] == "data"}
    assert norm(datas["Abertura"]["conceito"]) == "encerramento / baixa", datas["Abertura"]
    assert norm(datas["Encerramento"]["conceito"]) == "abertura / pedido", datas["Encerramento"]
    for nome in ("Abertura", "Encerramento"):
        texto = datas[nome]["prova"] + datas[nome]["sc"]
        assert "a ordem no tempo não batia" in texto, f"{nome}: prova sem o aviso: {texto}"


# ---------------- CA-307 ----------------
def test_CA307_2000_linhas_por_10_colunas_decide_em_ate_1_segundo(page):
    import datetime, random
    rnd = random.Random(307)
    cab = ["Pedido", "Cliente", "Cidade", "Abertura", "Início", "Execução", "Encerramento", "Valor", "Quantidade", "Obs"]
    nomes = ["Ana", "Bruno", "Carla", "Davi", "Eva", "Fábio", "Gil"]
    cidades = ["Recife", "Natal", "Belém", "Maceió"]
    base = datetime.datetime(2026, 1, 5, 8, 0)
    linhas = [cab]
    for i in range(2000):
        ab = base + datetime.timedelta(days=rnd.randint(0, 200), hours=rnd.randint(0, 9))
        ini = ab + datetime.timedelta(hours=rnd.randint(2, 70))
        ex = ini + datetime.timedelta(minutes=rnd.randint(30, 500))
        en = ex + datetime.timedelta(hours=rnd.randint(1, 90))
        f = lambda d: d.strftime("%d/%m/%Y %H:%M")
        linhas.append([str(10000 + i), rnd.choice(nomes), rnd.choice(cidades), f(ab), f(ini), f(ex), f(en),
                       f"{rnd.randint(20, 9000)},{rnd.randint(0, 99):02d}", str(rnd.randint(1, 12)),
                       " ".join(rnd.choice(["troca", "peça", "revisão", "limpeza", "visita", "ajuste"]) for _ in range(8))])
    assert len(linhas) == 2001 and all(len(l) == 10 for l in linhas)
    ms = page.evaluate("""(linhas) => {
      const mapa = Core.formula(linhas, 'grande.csv');
      let melhor = Infinity, n = 0;
      for (let k = 0; k < 3; k++) {
        const t0 = performance.now();
        n = Core.cerebro.pensar(mapa).length;
        melhor = Math.min(melhor, performance.now() - t0);
      }
      return {ms: melhor, n: n, registros: mapa.registros};
    }""", linhas)
    assert ms["registros"] == 2000, ms
    assert ms["n"] >= 10, f"poucas conclusões: {ms}"
    assert ms["ms"] <= 1000, f"o cérebro levou {ms['ms']:.0f} ms (> 1000 ms)"
