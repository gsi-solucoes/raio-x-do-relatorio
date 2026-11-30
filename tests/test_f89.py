"""F-89: pendências (Médios conferidos e Baixos) das revisões de segurança da tela Relatório (E1, E3, E4, E5).
Cada teste nasceu antes da correção (falhava) e fica como regressão. Os de função do app chamam as funções do
script direto na página (o script é global); os de função do core rodam no Node."""
import json, re, subprocess, pathlib
import pytest
from conftest import URL

RAIZ = pathlib.Path(__file__).resolve().parent.parent
APP = (RAIZ / "src" / "app.js").read_text(encoding="utf-8")


def node(js):
    r = subprocess.run(["node", "-e", js], cwd=RAIZ, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr[-800:]
    return r.stdout.strip()


def js(page, codigo):
    return page.evaluate("() => {" + codigo + "}")


# ============ Grupo 1: números não finitos, enormes e spread (E1 M-1, E3 B-1/B-2, E4 B-1 parte, E5 B-1) ============
def test_core_numero_devolve_null_se_nao_for_finito_ou_enorme():
    r = json.loads(node("""const C=require('./src/core.js');
console.log(JSON.stringify([C.numero('1'+'0'.repeat(400)),C.numero('1'+'0'.repeat(308)),C.numero('-'+'9'.repeat(309)),
C.numero('1'+'0'.repeat(20)),C.numero('1.234,56'),C.numero('-12,5'),C.numero('999999999999999'),C.numero('1'+'0'.repeat(15)+',5')]))"""))
    assert r == [None, None, None, None, 1234.56, -12.5, 999999999999999, None]


def test_sem_spread_em_math_max_min_nem_apply():
    ruins = re.findall(r"Math\.(?:max|min)\([^()]*\.\.\.|\.apply\(", APP)
    assert not ruins, ruins
    core = (RAIZ / "src" / "core.js").read_text(encoding="utf-8")
    assert not re.findall(r"Math\.(?:max|min)\.apply|Math\.(?:max|min)\([^()]*\.\.\.", core)


def test_core_estat_100mil_valores_no_node():
    r = json.loads(node("""const C=require('./src/core.js');const v=[];for(let i=0;i<100000;i++)v.push(i-50000);
const e=C.estat(v);console.log(JSON.stringify([e.min,e.max,e.n]))"""))
    assert r == [-50000, 49999, 100000]


def test_ajudantes_de_maximo_e_minimo_com_300mil_valores(page):
    r = js(page, """const v=[];for(let i=0;i<300000;i++)v.push(i%1000);
return [maxPor(v, x=>x, 1), minPor(v, x=>x, 5), maxPor([], x=>x, 1), maxPor([NaN, 3, Infinity], x=>x, 1)]""")
    assert r == [999, 0, 1, 3]


@pytest.mark.parametrize("fn", ["linha", "area", "area2", "radar", "bolhas", "barras", "barrasHtml"])
def test_graficos_com_300mil_pontos_nao_estouram(page, fn):
    erros = []
    page.on("pageerror", lambda e: erros.append(str(e)))
    n = 300000 if fn in ("linha", "area", "area2") else 3000
    r = js(page, """const n=%d, fn=%s, it=[];
for(let i=0;i<n;i++) it.push(['m'+i, i%%50+1, [{codigo:'x',v:{}}]]);
const ab=()=>{}; let out;
if(fn==='linha') out=linhaSvg(it,ab); else if(fn==='area') out=areaSvg(it,ab,'t');
else if(fn==='area2') out=area2Svg(it.map(x=>({m:'2026-01',e:x[2],s:[]})),ab,'t');
else if(fn==='radar') out=radarSvg(it.slice(0,10),ab,'t'); else if(fn==='bolhas') out=bolhasSvg(it.slice(0,10),ab,'t');
else if(fn==='barras') { barrasVetor=true; out=barras(it,ab); barrasVetor=false; } else { barrasVetor=false; out=barras(it,ab); }
return out.querySelectorAll('circle,button,g').length""" % (n, json.dumps(fn)))
    assert not erros, erros
    if fn in ("linha", "area", "area2"):
        assert r <= (250 if fn in ("area", "area2") else 130), r   # teto de pontos desenhados


def vazio(page):
    return js(page, "return 1")


def atributos_ruins(page, codigo):
    return js(page, codigo + """
const ruins=[]; (out.querySelectorAll('*')).forEach(e=>[...e.attributes].forEach(a=>{ if(/NaN|Infinity/.test(a.value)) ruins.push(e.tagName+' '+a.name+'='+a.value); }));
return ruins""")


def test_barras_svg_com_valor_nao_finito_nao_gera_nan(page):
    r = atributos_ruins(page, """const ab=()=>{}; const out=barrasSvg([['a',Infinity,[]],['b',5,[]],['c',NaN,[]],['d',-Infinity,[]]],ab);""")
    assert r == []
    txt = js(page, "const out=barrasSvg([['a',Infinity,[]],['b',5,[]],['c',NaN,[]]],()=>{}); return out.textContent")
    assert "Infinity" not in txt and "NaN" not in txt and "—" in txt
    r2 = js(page, "barrasVetor=false; const out=barras([['a',Infinity,[]],['b',5,[]]],()=>{}); return out.innerHTML")
    assert "NaN" not in r2 and "Infinity" not in r2


def test_graficos_com_valor_enorme_nao_geram_atributo_invalido(page):
    # soma que estoura (1e308 + 1e308), média enorme nas bolhas, pizza e rosca: nenhum atributo NaN/Infinity
    for cod in ("const out=roscaSvg([['a',1e308,[]],['b',1e308,[]]],()=>{},'t');",
                "const out=pizzaSvg([['a',1e308,[]],['b',1e308,[]]],()=>{});",
                "const out=bolhasSvg([['a',5e307,[{}]],['b',1e308,[{}]],['c',1,[{},{}]]],()=>{},'t');"):
        assert atributos_ruins(page, cod) == [], cod


def test_aviso_de_queda_separa_negativo_de_fora_do_comum(page):
    r = js(page, """return [avisoQueda('rosca', [['a',-1,[]],['b',2,[]]]), avisoQueda('radar', [['a',Infinity,[]],['b',2,[]]]),
avisoQueda('bolhas', [['a',1e308,[]],['b',1e308,[]]]), avisoQueda('rosca', [['a',1,[]],['b',2,[]]]), avisoQueda('pizza', [['a',1e308,[]],['b',1e308,[]]]),
avisoQueda('rosca', [['a',NaN,[]],['b',2,[]]])]""")
    assert r[0] == "Rosca não mostra valores negativos: mostrando barras"
    assert r[1] == "Radar não mostra valores fora do comum: mostrando barras"
    assert r[2] == "Bolhas não mostra valores fora do comum: mostrando barras"
    assert r[3] == "" and r[4] == "Pizza não mostra valores fora do comum: mostrando barras"
    assert r[5] == "Rosca não mostra valores fora do comum: mostrando barras"


from test_relatorio_e1 import pg, abrir_relatorio, rel  # noqa: E402,F401


def csv_com_valor_enorme(tmp_path, grande):
    linhas = ["Código;Data;Região;Valor"]
    regioes = ["Norte Teste", "Sul Teste", "Leste Teste", "Oeste Teste"]
    for i in range(1, 25):
        linhas.append(f"N{i:03d};{i:02d}/10/2026;{regioes[i % 4]};{10 + i},50")
    linhas.append(f"N100;25/10/2026;Norte Teste;{grande}")
    linhas.append(f"N101;26/10/2026;Sul Teste;{grande}")
    arq = tmp_path / "enorme.csv"
    arq.write_text("\n".join(linhas), encoding="utf-8")
    return arq


@pytest.mark.parametrize("grande", ["1" + "0" * 399, "1" + "0" * 307])
def test_relatorio_com_valor_de_centenas_de_digitos_abre_sem_erro_nem_nan(pg, tmp_path, grande):
    r = abrir_relatorio(pg, csv_com_valor_enorme(tmp_path, grande))
    t = r.inner_text()
    assert "Infinity" not in t and "NaN" not in t
    assert not pg.erros, pg.erros
    assert pg.evaluate("document.querySelectorAll('[width=\"NaN\"],[width=\"Infinity\"],[style*=\"NaN\"],[style*=\"Infinity\"]').length") == 0


# ============ Grupo 2: "Outros" pela posição e acessibilidade dos gráficos (E3 B-3, B-4) ============
from test_relatorio_e1 import editar, concluir, controles  # noqa: E402
from test_relatorio_e3 import grafico, pedacos, janela_n  # noqa: E402


def csv_com_outros_real(tmp_path):
    """12 regiões; uma se chama 'Outros' e está entre as maiores; as 2 menores formam o resto."""
    cont = {"Outros": 20, "R01": 19, "R02": 18, "R03": 17, "R04": 16, "R05": 15, "R06": 14, "R07": 13, "R08": 12, "R09": 4, "R10": 3, "R11": 2}
    linhas, i = ["Código;Data;Região;Situação"], 0
    for reg, n in cont.items():
        for _ in range(n):
            i += 1
            linhas.append(f"N{i:03d};{1 + i % 27:02d}/10/2026;{reg};{'Aberto' if i % 2 else 'Concluído'}")
    arq = tmp_path / "outros.csv"
    arq.write_text("\n".join(linhas), encoding="utf-8")
    return arq


def test_outros_sintetico_abre_o_resto_e_nao_a_categoria_real(pg, tmp_path):
    abrir_relatorio(pg, csv_com_outros_real(tmp_path))
    resto = rel(pg).locator('svg [aria-label="Outros: 5"]')   # soma das 2 menores regiões (3 + 2 registros)
    assert resto.count() == 1, resto.count()
    resto.dispatch_event("click")
    janela_n(pg, 5)


def test_radar_com_categoria_chamada_outros_nao_conta_o_resto_como_grupo(pg, tmp_path):
    abrir_relatorio(pg, csv_com_outros_real(tmp_path))
    editar(pg)
    controles(pg, "Região: quem concentra").get_by_label("Forma", exact=True).select_option(label="Radar")
    pg.wait_for_timeout(300)
    concluir(pg)
    assert "Radar precisa de 3 a 10 grupos" not in rel(pg).inner_text()
    g = grafico(pg, "Radar", "Região: quem concentra")
    assert len([p for p in pedacos(g) if p.startswith("Outros:")]) == 1


def test_radar_e_area_trazem_legenda_em_botoes_como_alternativa_em_texto(page):
    r = js(page, """const it=[['Norte',3,[{}]],['Sul',5,[{}]],['Leste',4,[{}]]], ab=()=>{};
const f=o=>[...o.querySelectorAll('.bars button')].map(b=>b.textContent);
return [f(radarSvg(it,ab,'t')), f(areaSvg(it,ab,'t'))]""")
    for botoes in r:
        assert len(botoes) == 3 and "Norte" in botoes[0] and "3" in botoes[0], botoes
