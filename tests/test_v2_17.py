"""F-116 / V2.17: aceite da barra de progresso e dos tempos relacionados ao registro, CA-390 a CA-393
(especificacao-v2.md, V2.17, D-197, D-191 e D-192). Escrito SÓ a partir da especificação. Não lê src/.

CONTRATO (a especificação não define; os testes localizam por texto/rótulo, nunca por id ou classe)
 B1  Barra de progresso: elemento role="progressbar" com `aria-valuenow` (0 a 100) OU texto "Lendo <arquivo> — NN%".
     O texto/rótulo da barra contém o nome do arquivo. Some (não visível) quando a leitura termina.
 Q1  Quadro de tempo = elemento com `aria-label` igual ao título do quadro. Títulos:
       principal    "Tempo entre <A> e <B> (por <Código>)"  ex.: "Tempo entre Data Pedido e Data Final (por Ordem de Serviço)"
       por categoria  contém "por <Categoria>"  ex.: "Tempo entre Data Pedido e Data Final por Especialidade"
                      (a especificação também dá "Tempo de atendimento por Especialidade": o teste só exige
                      aria-label que COMECE com "Tempo" e termine/contenha "por <Categoria>", sem o parêntese)
     O mesmo título aparece como texto visível dentro do quadro.
 Q2  Quadro principal: mostra média, mediana, maior (nessa ordem), a quantidade de registros (número inteiro solto)
     e "N datas invertidas" (ou "datas invertidas: N"). A quantidade NÃO conta os registros invertidos (D-192).
 Q3  Quadro por categoria: uma linha (tr, li, role=row ou listitem) por valor da categoria, contendo o valor, e na
     ordem: média, mediana, maior e a quantidade de registros daquele valor.
 Q4  Formato do tempo livre ("2 d 4 h", "52h30", "3,5 h", "1 dia 2 h 30 min"...): o teste converte para horas e
     compara com tolerância de 0,5 h. Datas das listas em dd/mm/aaaa (a hora pode vir junto).
 Q5  Clicar no quadro principal abre uma lista (dialog ou região) com uma linha (tr/li/role=row) por registro,
     contendo: código, as duas datas (dd/mm/aaaa), o tempo e os valores de categoria (Funcionário, Especialidade, Setor).
 Q6  Registros de data invertida podem aparecer na lista, mas nunca entram em média/mediana/maior/contagem.
 Config: aba "Config" tem o botão "Baixar backup" (usado só para provar que a página responde).
"""
import csv, datetime as dt, random, re, statistics, time
import pytest
from conftest import RAIZ
from test_etapa1 import enviar, mapear_se_preciso, fechar_acompanhar, abrir_painel, abrir_config

FUNC = ["Ana", "Bruno", "Carla", "Diego"]
ESP = ["Elétrica", "Hidráulica", "Mecânica"]
SET = ["Produção", "Almoxarifado", "Expedição"]
INVERTIDAS = {"OS-00007", "OS-00033", "OS-00050"}
A, B, COD = "Data Pedido", "Data Final", "Ordem de Serviço"
FMT = "%d/%m/%Y %H:%M"


def gerar_os(caminho, n=60):
    """Gera o CSV e devolve o oráculo: lista de dicts com horas (None se inválido)."""
    rnd = random.Random(116)
    base = dt.datetime(2026, 9, 1, 8, 0)
    regs = []
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow([COD, A, B, "Funcionário", "Especialidade", "Setor", "Descrição", "Observação interna", "Localidade", "Situação"])
        for i in range(1, n + 1):
            cod = f"OS-{i:05d}"
            ini = base + dt.timedelta(days=rnd.randint(0, 40), hours=rnd.randint(0, 9), minutes=rnd.choice([0, 30]))
            horas = rnd.randint(2, 140) / 2.0
            fim = ini + dt.timedelta(hours=horas)
            if cod in INVERTIDAS:
                fim = ini - dt.timedelta(hours=horas)
            r = dict(cod=cod, ini=ini, fim=fim, func=FUNC[i % 4], esp=ESP[i % 3], set=SET[(i // 2) % 3],
                     loc="" if i % 6 == 0 else ["Norte", "Sul", "Leste", "Oeste", "Centro"][i % 5],
                     aberta=(i % 5 == 0 and cod not in INVERTIDAS),
                     horas=(fim - ini).total_seconds() / 3600, inv=cod in INVERTIDAS)
            regs.append(r)
            obs = "ok" if i % 10 == 0 else ""   # 90% vazia
            desc = f"Chamado {i}: relato único e longo sobre o problema número {rnd.random():.9f} que exigiu a visita " \
                   f"do técnico ao local {rnd.randint(1000, 9999)} com peças {rnd.random():.7f} e nova inspeção."
            w.writerow([cod, ini.strftime(FMT), fim.strftime(FMT), r["func"], r["esp"], r["set"], desc, obs, r["loc"],
                        "Aberta" if r["aberta"] else "Fechada"])
    return regs


def stats(regs):
    v = [r["horas"] for r in regs if not r["inv"] and r["horas"] >= 0]
    return dict(media=statistics.mean(v), mediana=statistics.median(v), maior=max(v), n=len(v))


@pytest.fixture()
def os_regs(tmp_path):
    p = tmp_path / "ordens.csv"
    return p, gerar_os(p)


def abrir_ate_painel(page, caminho):
    enviar(page, caminho)
    for _ in range(3):
        mapear_se_preciso(page)
        b = page.get_by_role("button", name="Confirmar", exact=True)
        if b.count() and b.first.is_visible():
            b.first.click()
            page.wait_for_timeout(800)
    fechar_acompanhar(page)
    abrir_painel(page)
    page.wait_for_timeout(500)


# ---------------- apoio de leitura de tempos ----------------
DUR = re.compile(r"(?:\d+(?:[.,]\d+)?\s*(?:dias?|d|horas?|hs?|h|minutos?|min)\b\s*)+", re.I)
UNI = re.compile(r"(\d+(?:[.,]\d+)?)\s*(dias?|d|horas?|hs?|h|minutos?|min)\b", re.I)


def p_horas(s):
    tot = 0.0
    for num, u in UNI.findall(s):
        x = float(num.replace(",", "."))
        u = u.lower()
        tot += x * 24 if u.startswith("d") else (x / 60 if u.startswith("min") else x)
    return tot


def durs(texto):
    return [p_horas(m.group(0)) for m in DUR.finditer(texto)]


def ints_soltos(texto, valor=""):
    t = DUR.sub(" ", texto.replace(valor, " ")) if valor else DUR.sub(" ", texto)
    t = re.sub(r"\d{1,2}/\d{1,2}/\d{2,4}(\s+\d{1,2}:\d{2})?", " ", t)
    return [int(x) for x in re.findall(r"(?<![\w.,:/])\d+(?![\w.,:/%])", t)]


def quadro(page, regex):
    q = page.locator("[aria-label]").filter(has=page.locator("xpath=.")).all()
    for e in q:
        if re.search(regex, e.get_attribute("aria-label") or ""):
            return e
    return None


# V2.18 (F-119, CA-400): o título "Tempo entre X e Y" foi trocado pelo nome do intervalo; Data Pedido (abertura) →
# Data Final (fim) = "Tempo até resolver", com a origem "de Data Pedido até Data Final" dentro do quadro.
TIT = "Tempo até resolver"


def quadro_principal(page):
    q = quadro(page, rf"^{TIT}\s*\(por {COD}\)")
    assert q, f"quadro '{TIT} (por {COD})' ausente do painel"
    return q


def quadro_cat(page, cat):
    q = quadro(page, rf"^Tempo.* por {cat}$")
    assert q, f"quadro de tempo 'por {cat}' ausente do painel"
    return q


def conferir_linha(q, valor, regs, chave):
    sub = [r for r in regs if r[chave] == valor]
    est = stats(sub)
    linhas = q.locator("tr, li, [role=row], [role=listitem]").filter(has_text=re.compile(rf"\b{valor}\b"))
    assert linhas.count(), f"sem linha para {valor!r} no quadro"
    txt = " ".join(linhas.first.inner_text().split())
    d = durs(txt)
    assert len(d) >= 3, f"esperava média, mediana e maior em {txt!r}"
    for obtido, esperado, nome in zip(d[:3], [est["media"], est["mediana"], est["maior"]], ["média", "mediana", "maior"]):
        assert abs(obtido - esperado) <= 0.5, f"{valor}: {nome} {obtido} h != {esperado:.2f} h ({txt!r})"
    assert est["n"] in ints_soltos(txt, valor), f"{valor}: contagem {est['n']} não está em {txt!r}"


# =============== CA-390: barra de progresso ===============
@pytest.fixture(scope="module")
def csv_grande(tmp_path_factory):
    p = tmp_path_factory.mktemp("grande") / "grande.csv"
    rnd = random.Random(390)
    base = dt.datetime(2026, 1, 1)
    with open(p, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow([COD, A, B, "Funcionário", "Especialidade", "Setor"])
        for i in range(200_000):
            ini = base + dt.timedelta(minutes=rnd.randint(0, 400000))
            w.writerow([f"OS-{i:06d}", ini.strftime(FMT), (ini + dt.timedelta(hours=rnd.randint(1, 80))).strftime(FMT),
                        FUNC[i % 4], ESP[i % 3], SET[i % 3]])
    return p


def leitura_barra(page):
    """Devolve (visível, porcentagem|None, texto) da barra de progresso."""
    pb = page.locator("[role=progressbar]")
    if pb.count() and pb.first.is_visible():
        v = pb.first.get_attribute("aria-valuenow")
        txt = (pb.first.inner_text() or "") + " " + (pb.first.get_attribute("aria-label") or "")
        if v is not None:
            return True, float(v), txt
        m = re.search(r"(\d+(?:[.,]\d+)?)\s*%", txt)
        return True, (float(m.group(1).replace(",", ".")) if m else None), txt
    t = page.get_by_text(re.compile(r"Lendo .*\d+\s*%")).first
    if t.count() and t.is_visible():
        txt = t.inner_text()
        return True, float(re.search(r"(\d+(?:[.,]\d+)?)\s*%", txt).group(1).replace(",", ".")), txt
    return False, None, ""


def test_CA390_barra_cresce_ate_100_e_some_sem_congelar(page, csv_grande):
    # F-125: numa máquina rápida as 200 mil linhas eram lidas antes de 0,5 s (D-191: a barra só aparece depois disso) e o
    # teste falhava sem defeito. A CPU da página fica 8x mais lenta (como num computador simples): o arquivo continua o
    # mesmo da especificação e a página ainda tem de responder ao clique durante a leitura.
    cdp = page.context.new_cdp_session(page)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 8})
    page.locator("input[type=file]").first.set_input_files(str(csv_grande))
    vistos, textos, clicou, config_ok = [], [], False, False
    fim = time.time() + 120
    while time.time() < fim:
        vis, pct, txt = leitura_barra(page)
        if vis:
            textos.append(txt)
            if pct is not None and (not vistos or pct != vistos[-1]):
                vistos.append(pct)
            if not clicou:
                clicou = True
                page.get_by_text("Config", exact=True).first.click()
                try:
                    page.get_by_role("button", name="Baixar backup", exact=True).wait_for(state="visible", timeout=4000)
                    config_ok = True
                except Exception:
                    config_ok = False
        elif vistos:
            break
        page.wait_for_timeout(100)
    assert vistos, "a barra de progresso nunca apareceu durante a leitura de 200 mil linhas"
    assert vistos == sorted(vistos), f"a porcentagem não pode voltar: {vistos}"
    assert len(set(vistos)) >= 2, f"a barra deveria crescer, viu só {vistos}"
    assert max(vistos) >= 90, f"a barra deveria chegar perto de 100, máximo {max(vistos)}"
    assert any("grande.csv" in t for t in textos), "a barra deve mostrar o nome do arquivo (Lendo grande.csv — NN%)"
    assert config_ok, "a página congelou: clique na aba Config não abriu durante a leitura"
    assert not leitura_barra(page)[0], "a barra deveria sumir ao fim da leitura"


def test_CA390_arquivo_pequeno_nao_deixa_barra_presa(page, os_regs):
    p, _ = os_regs
    enviar(page, p)
    page.wait_for_timeout(1500)
    assert not leitura_barra(page)[0], "barra ficou presa depois de ler arquivo pequeno (D-191)"


# =============== CA-391 ===============
def test_CA391_painel_tem_tempo_principal_e_por_categoria_com_oraculo(page, os_regs):
    p, regs = os_regs
    abrir_ate_painel(page, p)
    est = stats(regs)
    q = quadro_principal(page)
    txt = " ".join(q.inner_text().split())
    assert TIT in txt and f"de {A} até {B}" in txt, "título e origem do quadro devem estar visíveis dentro dele"
    d = durs(txt)
    assert len(d) >= 3, f"esperava média, mediana e maior em {txt!r}"
    for obtido, esperado, nome in zip(d[:3], [est["media"], est["mediana"], est["maior"]], ["média", "mediana", "maior"]):
        assert abs(obtido - esperado) <= 0.5, f"{nome}: {obtido} h != {esperado:.2f} h ({txt!r})"
    assert est["n"] in ints_soltos(txt), f"contagem {est['n']} ausente em {txt!r}"


@pytest.mark.parametrize("cat,chave,valores", [("Funcionário", "func", FUNC), ("Especialidade", "esp", ESP), ("Setor", "set", SET)])
def test_CA391_quadro_por_categoria_com_oraculo(page, os_regs, cat, chave, valores):
    p, regs = os_regs
    abrir_ate_painel(page, p)
    q = quadro_cat(page, cat)
    assert "Tempo" in q.inner_text() and f"por {cat}" in q.inner_text(), "título visível dentro do quadro"
    for v in valores:
        conferir_linha(q, v, regs, chave)


# =============== CA-392 ===============
def test_CA392_clicar_no_quadro_lista_por_registro(page, os_regs):
    p, regs = os_regs
    abrir_ate_painel(page, p)
    quadro_principal(page).click()
    page.wait_for_timeout(600)
    lista = page.locator("dialog[open], [role=dialog]").last
    if not lista.count():
        lista = page.locator("body")
    linhas = lista.locator("tr, li, [role=row]")
    for r in [regs[0], regs[11], regs[40], regs[58]]:
        l = linhas.filter(has_text=r["cod"])
        assert l.count(), f"{r['cod']} não está na lista do quadro de tempo"
        t = " ".join(l.first.inner_text().split())
        assert r["ini"].strftime("%d/%m/%Y") in t and r["fim"].strftime("%d/%m/%Y") in t, f"datas ausentes: {t!r}"
        for v in (r["func"], r["esp"], r["set"]):
            assert v in t, f"{v!r} ausente na linha de {r['cod']}: {t!r}"
        assert any(abs(h - abs(r["horas"])) <= 0.5 for h in durs(t)), f"tempo ({r['horas']} h) ausente: {t!r}"


# =============== CA-393 ===============
def test_CA393_descricao_e_coluna_vazia_nao_viram_relacao(page, os_regs):
    p, _ = os_regs
    abrir_ate_painel(page, p)
    rotulos = page.locator("[aria-label]").evaluate_all("els => els.map(e => e.getAttribute('aria-label'))")
    tempos = [r for r in rotulos if r.startswith("Tempo")]
    assert any(r.endswith("por Especialidade") for r in tempos), "pré-condição: há quadros por categoria"
    for r in tempos:
        assert not re.search(r"por (Descrição|Observação interna)", r), f"coluna indevida virou relação: {r!r}"
        assert not re.search(rf"[^(]por {COD}$", r), f"código único virou relação: {r!r}"


def test_CA393_datas_invertidas_fora_da_media_e_contadas(page, os_regs):
    p, regs = os_regs
    abrir_ate_painel(page, p)
    txt = " ".join(quadro_principal(page).inner_text().split())
    m = re.search(r"(\d+)\s*datas? invertidas?|datas? invertidas?\s*:?\s*(\d+)", txt, re.I)
    assert m, f"'datas invertidas' não aparece no quadro: {txt!r}"
    assert int(m.group(1) or m.group(2)) == len(INVERTIDAS)
    est = stats(regs)
    assert est["n"] == 60 - len(INVERTIDAS)
    # com as invertidas dentro, a média seria diferente: garante que o oráculo as separa
    com = statistics.mean(r["horas"] for r in regs)
    assert abs(com - est["media"]) > 0.5, "dados de teste devem distinguir média com e sem invertidas"
    assert abs(durs(txt)[0] - est["media"]) <= 0.5, "média deve excluir as datas invertidas"


# =============== CA-394 (complemento do Galindo, 01/12): toda informação diz a que se refere ===============
# CONTRATO: quadro "Sem valor em Localidade" = elemento com aria-label que começa com "Sem valor em Localidade" (ou, se
# não houver, o quadro cujo texto visível contém o título); seu texto diz "O.S." (nome do registro tirado do título da
# coluna que identifica, "Ordem de Serviço") e a contagem certa. "Mais antigo em aberto" idem, com o código da O.S.
def achar_quadro_texto(page, titulo):
    q = quadro(page, rf"^{titulo}")
    if q:
        return q
    el = page.get_by_text(re.compile(titulo)).first
    assert el.count(), f"quadro {titulo!r} ausente do painel"
    return el.locator("xpath=ancestor-or-self::*[self::section or self::article or self::div][1]")


def test_CA394_sem_valor_diz_unidade_e_lista_traz_codigo_e_categorias(page, os_regs):
    p, regs = os_regs
    abrir_ate_painel(page, p)
    vazios = [r for r in regs if not r["loc"]]
    q = achar_quadro_texto(page, "Sem valor em Localidade")
    txt = " ".join(q.inner_text().split())
    assert "O.S." in txt, f"o quadro deve dizer a unidade 'O.S.' (nome do registro): {txt!r}"
    assert len(vazios) in ints_soltos(txt), f"contagem {len(vazios)} ausente em {txt!r}"
    q.click()
    page.wait_for_timeout(600)
    lista = page.locator("dialog[open], [role=dialog]").last
    if not lista.count():
        lista = page.locator("body")
    linhas = lista.locator("tr, li, [role=row]")
    for r in vazios:
        l = linhas.filter(has_text=r["cod"])
        assert l.count(), f"{r['cod']} (sem Localidade) não está na lista"
        t = " ".join(l.first.inner_text().split())
        for v in (r["func"], r["esp"], r["set"]):
            assert v in t, f"{v!r} ausente na linha de {r['cod']}: {t!r}"


def test_CA394_mais_antigo_em_aberto_mostra_codigo_da_os(page, os_regs):
    p, regs = os_regs
    abrir_ate_painel(page, p)
    velho = min((r for r in regs if r["aberta"]), key=lambda r: r["ini"])
    q = achar_quadro_texto(page, "Mais antigo em aberto")
    txt = " ".join(q.inner_text().split())
    assert velho["cod"] in txt, f"deveria mostrar {velho['cod']} (a O.S. aberta mais antiga): {txt!r}"
    assert "O.S." in txt, f"deveria dizer a unidade O.S.: {txt!r}"
