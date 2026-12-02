"""F-119 / V2.18: aceite da 2ª volta do cérebro (o registro inteiro), CA-395 a CA-402
(especificacao-v2.md, V2.18, D-199 a D-204). Escrito a partir da especificação; O.S. fictícia gerada aqui (nada real).

CONTRATO (os testes localizam por texto/rótulo, nunca por id ou classe)
 Q1  Quadro principal de um intervalo = elemento com `aria-label` "<Nome> (por <coluna que identifica>)", ex.:
     "Tempo de atendimento (por Ordem de Serviço)". Quadro por relação: aria-label "<Nome> por <Categoria>".
 Q2  Dentro do quadro principal: "de <A> até <B>"; média, mediana, maior (nessa ordem) e a quantidade de registros.
 Q3  "Já identifiquei sozinho" + botão "Por que esse nome" (mostra as pistas) OU "Preciso da sua ajuda" + "É isso?"
     com os botões "Sim" e "Não, renomear". Botão "Renomear" abre um campo de texto "Novo nome do intervalo" (Enter).
 Q4  "O que dá para tirar deste relatório": elemento com esse aria-label, com um item por indicador (li).
 Núcleo: Core.momentos(datas, registros, {aberto}) -> [{n, papel, certeza, pistas, aviso}] em ordem do tempo;
         Core.intervalos(momentos) -> [{de, ate, nome, certeza, porque, kpi}].
"""
import csv, datetime as dt, random, re, statistics
import pytest
from test_f104 import node
from test_etapa1 import enviar, mapear_se_preciso, fechar_acompanhar, abrir_painel
from test_v2_17 import durs, ints_soltos

COD = "Ordem de Serviço"
FUNC = ["Ana", "Bruno", "Carla", "Diego"]
FMT = "%d/%m/%Y %H:%M"


def gerar(caminho, cols, n=40, seed=119, abertas_sem_fim=True):
    """cols: lista de (título, chave) com chave em ab|ini|fim|func|sit. Devolve os registros do oráculo."""
    rnd = random.Random(seed)
    base = dt.datetime(2026, 9, 1, 8, 0)
    regs = []
    for i in range(1, n + 1):
        ab = base + dt.timedelta(days=rnd.randint(0, 40), hours=rnd.randint(0, 9), minutes=rnd.choice([0, 15, 30, 45]))
        ini = ab + dt.timedelta(minutes=30 * rnd.randint(1, 40))
        fim = ini + dt.timedelta(minutes=30 * rnd.randint(1, 60))
        aberta = i % 5 == 0
        r = dict(cod=f"OS-{i:05d}", ab=ab, ini=ini, fim=None if (aberta and abertas_sem_fim) else fim,
                 func=FUNC[i % 4], sit="Aberta" if aberta else "Concluída")
        regs.append(r)
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow([COD] + [c[0] for c in cols])
        for r in regs:
            lin = [r["cod"]]
            for _, k in cols:
                v = r[k]
                lin.append(v.strftime(FMT) if isinstance(v, dt.datetime) else (v or ""))
            w.writerow(lin)
    return regs


def horas(regs, a, b):
    v = [(r[b] - r[a]).total_seconds() / 3600 for r in regs if r[a] and r[b] and r[b] >= r[a]]
    return dict(media=statistics.mean(v), mediana=statistics.median(v), maior=max(v), n=len(v))


def ate_painel(page, caminho):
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


def rotulos(page):
    return page.locator("[aria-label]").evaluate_all("els => els.map(e => e.getAttribute('aria-label'))")


def quadro(page, titulo):
    q = page.locator(f'[aria-label="{titulo}"]')
    assert q.count(), f"quadro {titulo!r} ausente; tempos no painel: {[r for r in rotulos(page) if r.startswith('Tempo')]}"
    return q.first


def conferir(q, est, de, ate):
    txt = " ".join(q.inner_text().split())
    assert f"de {de} até {ate}" in txt, f"origem 'de {de} até {ate}' ausente: {txt!r}"
    d = durs(txt.split(f"de {de} até {ate}", 1)[1])
    assert len(d) >= 3, f"esperava média, mediana e maior em {txt!r}"
    for o, e, nome in zip(d[:3], [est["media"], est["mediana"], est["maior"]], ["média", "mediana", "maior"]):
        assert abs(o - e) <= 0.5, f"{nome}: {o} h != {e:.2f} h ({txt!r})"
    assert est["n"] in ints_soltos(txt), f"contagem {est['n']} ausente em {txt!r}"
    return txt


# =============== CA-402 (núcleo) ===============
JS_REGS = r"""
const p2 = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
const regs = []; for (let i = 0; i < 30; i++) { const a = new Date(2026, 8, 1 + i, 8), b = new Date(a.getTime() + (2 + i) * 3600e3), c = new Date(b.getTime() + (1 + i % 5) * 3600e3); regs.push({ A: iso(a), B: iso(b), C: iso(c) }); }
const M = (nomes, mapa) => regs.map(r => { const v = {}; nomes.forEach((n, j) => { v[n] = r[mapa[j]]; }); return { v }; });
"""


def test_CA402_nucleo_papeis_e_intervalos():
    r = node(JS_REGS + r"""
      const neutro = Core.momentos([{ n: 'Data 1' }, { n: 'Data 2' }], M(['Data 1', 'Data 2'], ['A', 'C']), {});
      const rot = Core.momentos([{ n: 'Data Abertura' }, { n: 'Data Conclusão' }], M(['Data Abertura', 'Data Conclusão'], ['A', 'C']), {});
      const inv = Core.momentos([{ n: 'Data Abertura' }, { n: 'Data Encerramento' }], M(['Data Abertura', 'Data Encerramento'], ['C', 'A']), {});
      const tres = Core.momentos([{ n: 'Data 3' }, { n: 'Data 1' }, { n: 'Data 2' }], M(['Data 3', 'Data 1', 'Data 2'], ['C', 'A', 'B']), {});
      saida({ neutro, rot, inv, tres, it: Core.intervalos(tres) });""")
    assert [m["papel"] for m in r["neutro"]] == ["Abertura", "Fim"]
    assert all(abs(m["certeza"] - 0.65) < 1e-9 for m in r["neutro"]), r["neutro"]
    assert [m["papel"] for m in r["rot"]] == ["Abertura", "Fim"] and all(abs(m["certeza"] - 0.9) < 1e-9 for m in r["rot"])
    assert [m["n"] for m in r["inv"]] == ["Data Encerramento", "Data Abertura"], "ordem do tempo: encerramento veio antes"
    assert all(abs(m["certeza"] - 0.4) < 1e-9 for m in r["inv"]) and any(m.get("aviso") for m in r["inv"]), r["inv"]
    assert [m["n"] for m in r["tres"]] == ["Data 1", "Data 2", "Data 3"]
    assert [m["papel"] for m in r["tres"]] == ["Abertura", "Início", "Fim"]
    nomes = {(i["de"], i["ate"]): i["nome"] for i in r["it"]}
    assert nomes == {("Data 1", "Data 2"): "Tempo de atendimento", ("Data 2", "Data 3"): "Tempo trabalhado",
                     ("Data 1", "Data 3"): "Tempo até resolver"}, nomes
    assert [i["kpi"] for i in r["it"] if i["nome"] == "Tempo de atendimento"] == ["Tempo médio de atendimento"]


def test_CA402_nucleo_andamento_e_previsao():
    r = node(JS_REGS + r"""
      const L = M(['Data A', 'Data B', 'Prazo'], ['A', 'C', 'B']).map((r, i) => { r.v.Sit = i % 3 ? 'Concluída' : 'Aberta'; if (!(i % 3)) delete r.v['Data B']; return r; });
      saida(Core.momentos([{ n: 'Data A' }, { n: 'Data B' }, { n: 'Prazo' }], L, { aberto: r => r.v.Sit === 'Aberta' }));""")
    p = {m["n"]: m for m in r}
    assert p["Data B"]["papel"] == "Fim" and abs(p["Data B"]["certeza"] - 0.85) < 1e-9, p["Data B"]
    assert any("conclu" in x.lower() for x in p["Data B"]["pistas"]), p["Data B"]["pistas"]
    assert p["Prazo"]["papel"] == "Previsão", "prazo/previsão fica fora dos intervalos"
    assert p["Data A"]["papel"] == "Abertura"


# =============== CA-396: nomes neutros, ordem trocada ===============
def test_CA396_nomes_neutros_ordem_decide(page, tmp_path):
    p = tmp_path / "neutras.csv"
    regs = gerar(p, [("Data 3", "fim"), ("Funcionário", "func"), ("Data 1", "ab"), ("Data 2", "ini"), ("Situação", "sit")])
    ate_painel(page, p)
    for nome, a, b, ka, kb in [("Tempo de atendimento", "Data 1", "Data 2", "ab", "ini"),
                               ("Tempo trabalhado", "Data 2", "Data 3", "ini", "fim"),
                               ("Tempo até resolver", "Data 1", "Data 3", "ab", "fim")]:
        conferir(quadro(page, f"{nome} (por {COD})"), horas(regs, ka, kb), a, b)
    assert quadro(page, "Tempo trabalhado por Funcionário")


# =============== CA-397: rótulos, já identifiquei, por que, KPI ===============
def test_CA397_rotulos_identifica_sozinho_e_kpi(page, tmp_path):
    p = tmp_path / "rotulos.csv"
    regs = gerar(p, [("Data Abertura", "ab"), ("Data Início", "ini"), ("Data Conclusão", "fim"), ("Funcionário", "func"), ("Situação", "sit")])
    ate_painel(page, p)
    for nome in ["Tempo de atendimento", "Tempo trabalhado", "Tempo até resolver"]:
        q = quadro(page, f"{nome} (por {COD})")
        assert "Já identifiquei sozinho" in q.inner_text(), q.inner_text()
        assert "Preciso da sua ajuda" not in q.inner_text()
    q = quadro(page, f"Tempo de atendimento (por {COD})")
    q.get_by_role("button", name="Por que esse nome").click()
    page.wait_for_timeout(300)
    t = " ".join(q.inner_text().split())
    assert re.search(r"r[óo]tulo", t, re.I) and re.search(r"ordem|antes", t, re.I), t
    assert not page.locator("dialog[open]").count(), "'Por que esse nome' não abre a lista"
    est = horas(regs, "ab", "ini")
    m = re.search(r"Tempo médio de atendimento\s*:?\s*([^·\n]+)", q.inner_text())
    assert m and abs(durs(m.group(1))[0] - est["media"]) <= 0.5, q.inner_text()


# =============== CA-398: senso crítico, ajuda, aprendizado e renomear ===============
def test_CA398_senso_critico_pergunta_aprende_e_renomeia(page, tmp_path):
    p = tmp_path / "invertidas.csv"
    gerar(p, [("Data Abertura", "fim"), ("Data Encerramento", "ab"), ("Funcionário", "func")], abertas_sem_fim=False)
    ate_painel(page, p)
    tit = f"Tempo até resolver (por {COD})"
    q = quadro(page, tit)
    t = q.inner_text()
    assert "Preciso da sua ajuda" in t and "É isso?" in t, t
    assert "de Data Encerramento até Data Abertura" in " ".join(t.split())
    q.get_by_role("button", name="Sim", exact=True).click()
    page.wait_for_timeout(500)
    page.reload()
    page.wait_for_timeout(1000)
    abrir_painel(page)
    assert "Preciso da sua ajuda" not in quadro(page, tit).inner_text(), "a resposta deveria virar aprendizado"
    ate_painel(page, p)   # carregar de novo: continua sem a pergunta
    q = quadro(page, tit)
    assert "Preciso da sua ajuda" not in q.inner_text()
    q.get_by_role("button", name="Renomear", exact=True).click()
    inp = page.get_by_label("Novo nome do intervalo")
    inp.fill("Prazo de entrega")
    inp.press("Enter")
    page.wait_for_timeout(500)
    assert quadro(page, f"Prazo de entrega (por {COD})")
    assert quadro(page, "Prazo de entrega por Funcionário")
    page.reload()
    page.wait_for_timeout(1000)
    abrir_painel(page)
    assert quadro(page, f"Prazo de entrega (por {COD})"), "o nome novo deve ficar depois de recarregar"


# =============== CA-399: andamento decide o fim ===============
def test_CA399_data_so_quando_concluida_e_fim(page, tmp_path):
    p = tmp_path / "andamento.csv"
    regs = gerar(p, [("Data A", "ab"), ("Data B", "fim"), ("Funcionário", "func"), ("Situação", "sit")])
    ate_painel(page, p)
    q = quadro(page, f"Tempo até resolver (por {COD})")
    conferir(q, horas(regs, "ab", "fim"), "Data A", "Data B")
    if q.get_by_role("button", name="Por que esse nome").count():
        q.get_by_role("button", name="Por que esse nome").click()
    page.wait_for_timeout(300)
    assert re.search(r"conclu", q.inner_text(), re.I), q.inner_text()


# =============== CA-395: data e hora na mesma célula ===============
def linha_reg(page, cod):
    page.get_by_role("columnheader").first.wait_for()
    return page.locator("tr").filter(has=page.get_by_role("button", name=cod, exact=True)).first


def cabecalhos(page):
    return [" ".join(x.split()) for x in page.locator("#tabReg th, table th[scope=col]").all_inner_texts()]


def test_CA395_data_e_hora_viram_par(page, tmp_path):
    p = tmp_path / "datahora.csv"
    regs = gerar(p, [("Data/Hora Abertura", "ab"), ("Data/Hora Início", "ini"), ("Funcionário", "func"), ("Situação", "sit")])
    ate_painel(page, p)
    hs = cabecalhos(page)
    assert any(h.startswith("Hora Abertura") for h in hs), hs
    i_d = next(i for i, h in enumerate(hs) if h.startswith("Data/Hora Abertura"))
    assert hs[i_d + 1].startswith("Hora Abertura"), f"a Hora fica ao lado da Data: {hs}"
    r = regs[3]
    cel = linha_reg(page, r["cod"]).locator("td").all_inner_texts()
    assert r["ab"].strftime("%d/%m/%Y") in cel and r["ab"].strftime("%H:%M") in cel, cel
    assert r["ab"].strftime(FMT) not in cel, "com a Hora ao lado, a Data mostra só o dia"
    conferir(quadro(page, f"Tempo de atendimento (por {COD})"), horas(regs, "ab", "ini"), "Data/Hora Abertura", "Data/Hora Início")
    # renomear a Hora
    page.locator("th").filter(has_text="Hora Abertura").filter(has_not_text="Data").first.locator(".thNome, span").first.click()
    inp = page.get_by_label("Novo nome da coluna Hora Abertura")
    inp.fill("Hora do chamado")
    inp.press("Enter")
    page.wait_for_timeout(600)
    ate_painel(page, p)
    hs = cabecalhos(page)
    assert any(h.startswith("Hora do chamado") for h in hs) and not any(h.startswith("Hora Abertura") for h in hs), hs
    # tirar a Hora: a Data volta a mostrar dia e hora
    page.locator("th").filter(has_text="Hora do chamado").first.get_by_role("button", name="Tirar coluna").click()
    page.wait_for_timeout(600)
    cel = linha_reg(page, r["cod"]).locator("td").all_inner_texts()
    assert r["ab"].strftime(FMT) in cel, cel


# =============== CA-400: títulos da V2.17 trocados ===============
def test_CA400_titulo_da_v217_vira_nome_do_intervalo(page, tmp_path):
    from test_v2_17 import gerar_os
    p = tmp_path / "ordens.csv"
    gerar_os(p)
    ate_painel(page, p)
    rs = rotulos(page)
    assert f"Tempo até resolver (por {COD})" in rs, [r for r in rs if r.startswith("Tempo")]
    assert not [r for r in rs if r.startswith("Tempo entre Data Pedido e Data Final")], rs


# =============== CA-401: o que dá para tirar ===============
def test_CA401_o_que_da_para_tirar(page, tmp_path):
    p = tmp_path / "tirar.csv"
    gerar(p, [("Data Abertura", "ab"), ("Data Início", "ini"), ("Data Conclusão", "fim"), ("Funcionário", "func"), ("Situação", "sit")])
    ate_painel(page, p)
    q = quadro(page, "O que dá para tirar deste relatório")
    t = q.inner_text()
    for n in ["Tempo de atendimento", "Tempo trabalhado", "Tempo até resolver", "Tempo médio de atendimento",
              "Tempo trabalhado por Funcionário", "Em aberto há mais tempo"]:
        assert n in t, f"{n!r} ausente em {t!r}"
