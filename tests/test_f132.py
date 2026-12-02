"""F-132 (V2.19 E19e, item 8): capítulos do livro de conceitos (cenas, jeito_de_somar, ciclo_de_situacao, frases_modelo,
familias), o núcleo lendo o jeito de somar e o cancelado do livro, e os exercícios do livro com gabarito (oráculo).
As aulas com relatórios fictícios de vários ramos ficam na sala de aula da gsi-oficina (sala-de-aula/significado.py)."""
import json, os, shutil, subprocess, tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RAIZ, "src")
LIVRO = json.load(open(os.path.join(SRC, "livro_de_conceitos.json"), encoding="utf-8"))


def node(js, pasta=SRC):
    prog = "const Core = require(%s); const saida = x => console.log(JSON.stringify(x));\n%s" % (json.dumps(os.path.join(pasta, "core.js")), js)
    p = subprocess.run(["node", "-e", prog], capture_output=True, text=True, timeout=120)
    assert p.returncode == 0, p.stderr[-1500:]
    return json.loads(p.stdout.strip().splitlines()[-1])


def test_capitulos_novos_no_livro():
    for cap in ["cenas", "jeito_de_somar", "ciclo_de_situacao", "frases_modelo", "familias"]:
        assert cap in LIVRO and LIVRO[cap], cap
        assert "_" + cap in LIVRO or cap == "cenas", "capítulo sem explicação: " + cap
    assert set(LIVRO["ciclo_de_situacao"]) == {"aberto", "andamento", "concluido", "cancelado"}
    assert {"nunca", "media"} <= set(LIVRO["jeito_de_somar"])
    assert "sem_papel" in LIVRO["frases_modelo"] and "{coluna}" in LIVRO["frases_modelo"]["sem_papel"]
    assert os.path.exists(os.path.join(SRC, LIVRO["familias"]["arquivo"])) and LIVRO["familias"]["certeza"] == 0.6


def test_jeito_e_cancelado_como_no_gabarito():
    r = node("saida({ j: ['Preço unitário', '% desconto', 'Saldo', 'Estoque atual', 'Valor', 'Quantidade'].map(x => Core.jeitoSomar(x, [])),"
             " c: ['Cancelado', 'Estornado', 'Pedido desfeito', 'Devolvido', 'Entregue', 'Pendente'].map(v => Core.cancelado(v)) });")
    assert r == {"j": ["nunca", "nunca", "media", "media", "soma", "soma"], "c": [True, True, True, True, False, False]}


def test_nucleo_le_jeito_e_cancelado_do_livro():
    """Ensinar no livro muda o cérebro: 'peso' passa a nunca somar e 'suspenso' passa a ser cancelado."""
    tmp = tempfile.mkdtemp()
    try:
        for f in os.listdir(SRC):
            shutil.copy(os.path.join(SRC, f), tmp)
        lv = json.loads(json.dumps(LIVRO))
        lv["jeito_de_somar"]["nunca"].append("peso")
        lv["ciclo_de_situacao"]["cancelado"].append("suspens")
        json.dump(lv, open(os.path.join(tmp, "livro_de_conceitos.json"), "w", encoding="utf-8"), ensure_ascii=False)
        antes = node("saida([Core.jeitoSomar('Peso médio do lote x', []), Core.jeitoSomar('Peso', []), Core.cancelado('Suspenso')]);")
        depois = node("saida([Core.jeitoSomar('Peso', []), Core.cancelado('Suspenso')]);", tmp)
        assert antes[1:] == ["soma", False] and depois == ["nunca", True], (antes, depois)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def test_exercicios_do_livro_batem_com_o_gabarito():
    js = ("const B = Core.cerebro, ex = %s, out = [];"
          "ex.forEach(e => { const g = e.gabarito, nums = new Set(Object.keys(g.titulos || {}).map(k => k.split('+')[1]).filter(x => x !== 'dinheiro'));"
          " const cats = new Set(Object.keys(g.papeis || {}).concat(Object.keys(g.titulos || {}).map(k => k.split('+')[0])));"
          " const tipo = n => cats.has(n) ? 'categoria' : nums.has(n) ? 'numero' : /^c[oó]digo$/i.test(n) ? 'codigo' : /^situa/i.test(n) ? 'situacao' : (n === 'Data' || B.papelDoNome(n)) ? 'data' : null; const cols = e.colunas.map(n => ({ n, t: tipo(n) })), cr = B.cena(cols, { nome: e.nome }), ps = B.papeis(cols, cr, {});"   # o nome do relatório também é pista (como no app)
          " const pap = {}; ps.forEach(p => { pap[p.n] = p.papel; });"
          " const tit = {}; Object.keys(g.titulos || {}).forEach(k => { const [c, m] = k.split('+'), p = ps.find(x => x.n === c);"
          "   tit[k] = B.frase(p, m === 'dinheiro' ? { tipo: 'dinheiro', nome: 'Valor', plural: cr.plural } : { tipo: 'soma', nome: m, plural: cr.plural }); });"
          " out.push({ cena: cr.cena, papeis: pap, titulos: tit }); }); saida(out);") % json.dumps(LIVRO["exercicios_cenas"], ensure_ascii=False)
    for e, r in zip(LIVRO["exercicios_cenas"], node(js)):
        g = e["gabarito"]
        assert r["cena"] == g["cena"], (e["nome"], r)
        for c, p in g.get("papeis", {}).items():
            assert r["papeis"].get(c) == p, (e["nome"], c, r)
        for k, t in g.get("titulos", {}).items():
            assert r["titulos"][k] == t, (e["nome"], k, r)


def test_M1_item_vazio_ou_de_uma_letra_no_livro_nao_casa_tudo():
    """Revisão F-132 (M-1): "", " ", acento solto e 1 letra no livro não podem fazer tudo virar cancelado / nunca soma."""
    tmp = tempfile.mkdtemp()
    try:
        for f in os.listdir(SRC):
            shutil.copy(os.path.join(SRC, f), tmp)
        lv = json.loads(json.dumps(LIVRO))
        lv["jeito_de_somar"]["nunca"] += ["", " ", "\u0301", "a"]
        lv["ciclo_de_situacao"]["cancelado"] += ["", " ", "\u0301", "e"]
        json.dump(lv, open(os.path.join(tmp, "livro_de_conceitos.json"), "w", encoding="utf-8"), ensure_ascii=False)
        r = node("saida([Core.jeitoSomar('Valor', []), Core.jeitoSomar('Quantidade', []), Core.cancelado('Entregue'), Core.cancelado('Cancelado')]);", tmp)
        assert r == ["soma", "soma", False, True], r
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
