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
    controles(pg, "Total de registros por Região").get_by_label("Forma", exact=True).select_option(label="Radar")
    pg.wait_for_timeout(300)
    concluir(pg)
    assert "Radar precisa de 3 a 10 grupos" not in rel(pg).inner_text()
    g = grafico(pg, "Radar", "Total de registros por Região")
    assert len([p for p in pedacos(g) if p.startswith("Outros:")]) == 1


def test_radar_e_area_trazem_legenda_em_botoes_como_alternativa_em_texto(page):
    r = js(page, """const it=[['Norte',3,[{}]],['Sul',5,[{}]],['Leste',4,[{}]]], ab=()=>{};
const f=o=>[...o.querySelectorAll('.bars button')].map(b=>b.textContent);
return [f(radarSvg(it,ab,'t')), f(areaSvg(it,ab,'t'))]""")
    for botoes in r:
        assert len(botoes) == 3 and "Norte" in botoes[0] and "3" in botoes[0], botoes


# ============ Grupo 3: Excel, valores, alturas, nomes e links (E4 B-1 a B-4) ============
import base64, zipfile, io, shutil, os  # noqa: E402


def test_xvalor_nao_vira_numero_quando_perde_digitos_ou_estoura(page):
    r = js(page, """const t=['12345678901234567890','1'+'0'.repeat(400),'1,'+'0'.repeat(300),'1.234,5','2,5','45%','1.234.567,891','1234567890123456','123456789012345'];
return t.map(x=>{const v=xValor(x);return [typeof v.v, v.f||'', Number.isFinite(v.v)||typeof v.v==='string']})""")
    assert [x[0] for x in r] == ["string", "string", "string", "number", "number", "number", "number", "string", "number"]
    assert all(x[2] for x in r)
    assert all(len(x[1]) <= 255 for x in r)


def test_xtabela_valor_enorme_sai_como_texto_no_xlsx(page):
    b64 = page.evaluate("""async () => { const wb=new ExcelJS.Workbook(); const S=xFolha(wb,'T','FF000000',[20,20,20]);
xTabela(S,['Cat','Valor','Outro'],[['a','12345678901234567890','1,'+'0'.repeat(300)],['b','1'+'0'.repeat(400),'5']],{barra:1});
const b=await wb.xlsx.writeBuffer(); let s=''; const u=new Uint8Array(b); for(let i=0;i<u.length;i++) s+=String.fromCharCode(u[i]); return btoa(s); }""")
    z = zipfile.ZipFile(io.BytesIO(base64.b64decode(b64)))
    xml = z.read("xl/worksheets/sheet1.xml").decode() + z.read("xl/styles.xml").decode()
    assert "Infinity" not in xml and "NaN" not in xml
    assert not [m for m in re.findall(r'formatCode="([^"]*)"', xml) if len(m) > 255]
    ss = z.read("xl/sharedStrings.xml").decode()
    assert "12345678901234567890" in ss


def test_xalt_tem_teto_de_409(page):
    r = page.evaluate("() => [xAlt('x'.repeat(100000), 20, 11), xAlt('x'.repeat(50), 80, 9), xAlt('a\\n'.repeat(500), 80, 14)]")
    assert r[0] == 409 and r[2] == 409 and 16 <= r[1] < 409


def test_xtopo_com_filtro_enorme_nao_passa_de_409_de_altura(page):
    r = page.evaluate("""() => { const wb=new ExcelJS.Workbook(); const S=xFolha(wb,'T','FF000000',[20,20,20]);
xTopo(S,'T'.repeat(5000),'Relatório','sem datas'); S.r=5; xTexto(S,'x'.repeat(9000),{});
return [1,2,3,5].map(n=>S.ws.getRow(n).height) }""")
    assert all(h is None or h <= 409 for h in r), r


def test_nome_de_aba_com_emoji_nao_parte_par_substituto_nem_repete(page):
    r = page.evaluate("""() => { const wb=new ExcelJS.Workbook(); const base='😀'.repeat(16); const nomes=[];
for (const suf of ['A','B','C']) { const n=nomeAba(wb, 'Resumo - '+base+suf); wb.addWorksheet(n); nomes.push(n); }
const reais=wb.worksheets.map(w=>w.name);
return { nomes, reais, igual: JSON.stringify(nomes)===JSON.stringify(reais), solto: nomes.some(n=>/[\\ud800-\\udbff](?![\\udc00-\\udfff])|(?<![\\ud800-\\udbff])[\\udc00-\\udfff]/.test(n)), lens: nomes.map(n=>n.length), uniq: new Set(reais.map(x=>x.toLowerCase())).size } }""")
    assert r["igual"], r        # o ExcelJS não corta mais nada depois do nomeAba
    assert not r["solto"] and r["uniq"] == 3 and max(r["lens"]) <= 31, r


def test_nome_de_aba_sem_exclamacao_e_link_da_capa_com_apostrofo_dobrado(page):
    r = page.evaluate("""() => { const wb=new ExcelJS.Workbook(); const a=nomeAba(wb,"D'Ávila"), b=nomeAba(wb,'Vendas!Norte');
return [a,b,xLinkAba(a),xLinkAba(b)] }""")
    assert "!" not in r[1] and r[0] == "D'Ávila"
    assert r[2] == "#'D''Ávila'!A1" and r[3] == "#'" + r[1] + "'!A1"


def test_links_da_capa_funcionam_no_libreoffice(page, tmp_path):
    if not shutil.which("soffice"):
        pytest.skip("sem LibreOffice")
    b64 = page.evaluate("""async () => { const wb=new ExcelJS.Workbook(); const capa=wb.addWorksheet('Capa'); const nomes=[];
for (const n of ["D'Ávila",'Vendas!Norte','Normal']) { const nome=nomeAba(wb,n); wb.addWorksheet(nome).getCell('A1').value='aqui '+nome; nomes.push(nome); }
nomes.forEach((n,i)=>{ capa.getCell(1+i,1).value={ text:n, hyperlink:xLinkAba(n) }; });
const b=await wb.xlsx.writeBuffer(); let s=''; const u=new Uint8Array(b); for(let i=0;i<u.length;i++) s+=String.fromCharCode(u[i]); return btoa(s); }""")
    x = tmp_path / "links.xlsx"
    x.write_bytes(base64.b64decode(b64))
    # 1) o xlsx: cada link da Capa leva a uma planilha que existe, com o apóstrofo dobrado e sem "!" no nome
    z = zipfile.ZipFile(x)
    nomes = re.findall(r'<sheet [^>]*?name="([^"]*)"', z.read("xl/workbook.xml").decode())
    nomes = [n.replace("&apos;", "'") for n in nomes]
    locs = [l.replace("&apos;", "'") for l in re.findall(r'location="([^"]*)"', z.read("xl/worksheets/sheet1.xml").decode())]
    assert len(locs) == 3 and locs[0] == "#'D''Ávila'!A1", locs
    for l in locs:
        pl = re.fullmatch(r"#'(.*)'!A1", l).group(1).replace("''", "'")
        assert pl in nomes and "!" not in pl, (l, nomes)
    # 2) o LibreOffice abre o arquivo e lê os três links com o mesmo desenho (o salto em si só se confere no programa de verdade)
    subprocess.run(["soffice", "--headless", "--convert-to", "fods", "--outdir", str(tmp_path), str(x)],
                   capture_output=True, text=True, timeout=120, env={**os.environ, "HOME": str(tmp_path)})
    fods = (tmp_path / "links.fods").read_text(encoding="utf-8").replace("&apos;", "'")
    alvos = re.findall(r'xlink:href="links.xlsx#([^"]*)"', fods)
    assert len(alvos) == 3 and alvos[0].startswith("'D''Ávila'!A1") and alvos[1].startswith("'Vendas%20Norte'!A1"), alvos


# ============ Grupo 4: limites e carga dos relatórios guardados, exportar (E1 B-1 a B-4) ============
from test_seguranca import restaurar  # noqa: E402
from test_etapa1 import carregar, backup  # noqa: E402
from test_etapa2 import dlg  # noqa: E402

REL_OK = {"titulo": "t", "resumo": None, "partes": []}


def test_somar_backups_respeita_o_limite_de_200_relatorios(page):
    carregar(page, "vendas.csv")
    page.evaluate("(o) => localStorage.setItem('raiox_relatorio', JSON.stringify(o))",
                  {f"a{i}": REL_OK for i in range(150)})
    page.reload()
    page.wait_for_timeout(1200)
    _, b = backup(page)
    d = json.loads(b)
    d["relatorio"] = {f"b{i}": REL_OK for i in range(150)}
    restaurar(page, json.dumps(d), modo="Somar")
    n = page.evaluate("Object.keys(JSON.parse(localStorage.getItem('raiox_relatorio')||'{}')).length")
    assert n == 200, n
    assert "200" in page.locator("#toast").inner_text()
    page.reload()
    page.wait_for_timeout(1200)
    assert page.evaluate("Object.keys(relG).length") == 200   # na carga seguinte nada some


def test_relmat_nao_cria_o_201o_relatorio(page):
    r = page.evaluate("""(o) => { relG = relatoriosLimpo(o); relMat('novo-conjunto', []); return [Object.keys(relG).length, 'novo-conjunto' in relG] }""",
                      {f"a{i}": REL_OK for i in range(200)})
    assert r == [200, False]


def test_relatorios_limite_de_chave_e_de_tamanho_total(page):
    r = page.evaluate("""() => {
  const parte = i => ({ id: 'p' + i, titulo: 'T'.repeat(80), obs: 'O'.repeat(500), oculto: false, forma: '' });
  const cheio = { titulo: 't', resumo: 'R'.repeat(1000), partes: Array.from({ length: 50 }, (_, i) => parte(i)) };
  const grande = {}; for (let i = 0; i < 40; i++) grande['k' + i] = cheio;
  const t = relatoriosLimpo(grande, true);
  return { chave: relatoriosLimpo({ ['x'.repeat(201)]: REL_OK }), chaveOk: Object.keys(relatoriosLimpo({ ['x'.repeat(200)]: REL_OK })).length,
           total: relatoriosLimpo(grande), tolera: Object.keys(t).length, tam: JSON.stringify(t).length } }""".replace("REL_OK", json.dumps(REL_OK)))
    assert r["chave"] is None and r["chaveOk"] == 1 and r["total"] is None
    assert 0 < r["tolera"] < 40 and r["tam"] <= 1000000, r


def test_carga_descarta_so_o_relatorio_invalido(page):
    r = page.evaluate("""(o) => { const a = relatoriosLimpo(o, true), b = relatoriosLimpo(o); return [Object.keys(a || {}), b] }""",
                      {"bom": REL_OK, "ruim": {"titulo": 5, "partes": []}, "bom2": REL_OK})
    assert r == [["bom", "bom2"], None]
    page.evaluate("(o) => localStorage.setItem('raiox_relatorio', JSON.stringify(o))", {"bom": REL_OK, "ruim": {"titulo": 5}, "bom2": REL_OK})
    page.reload()
    page.wait_for_timeout(1200)
    assert sorted(page.evaluate("Object.keys(relG)")) == ["bom", "bom2"]


def test_exportar_fica_desativado_enquanto_gera(pg):
    abrir_relatorio(pg)
    pg.evaluate("() => { window.__n = 0; window.gerarExcel = () => { window.__n++; return new Promise(r => setTimeout(r, 900)); }; }")
    pg.get_by_role("button", name="Exportar arquivo", exact=True).click()
    j = dlg(pg, "Tipo de arquivo")
    j.get_by_role("button", name="Exportar", exact=True).click()
    pg.wait_for_timeout(200)
    assert pg.evaluate("[document.querySelector('#expOk').disabled, document.querySelector('#relExportar').disabled]") == [True, True]
    pg.evaluate("document.querySelector('#expOk').click()")   # segundo clique durante a geração não monta outro arquivo
    pg.wait_for_timeout(1000)
    assert pg.evaluate("[window.__n, document.querySelector('#expOk').disabled, document.querySelector('#relExportar').disabled]") == [1, False, False]


# ============ Grupo 5: PDF, rodapé e nome do arquivo (E5 B-2, B-3) ============
def test_nome_sugerido_do_arquivo_tem_teto(page):
    assert page.evaluate("[slug('X'.repeat(500)).length, slug('Vendas 2026')]") == [60, "VENDAS_2026"]


def test_rodape_do_pdf_fica_numa_linha_e_o_texto_longo_e_cortado(pg, tmp_path):
    abrir_relatorio(pg, "vendas.csv")
    pg.evaluate("() => { document.querySelector('#relRodape').textContent = 'Filtros: ' + 'palavra '.repeat(3000); }")
    pg.emulate_media(media="print")
    h = pg.evaluate("document.querySelector('#relRodape').getBoundingClientRect().height")
    assert h < 20, h
    assert pg.evaluate("curto('Z'.repeat(5000), 120).length") == 120
