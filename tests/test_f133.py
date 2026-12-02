"""F-133: pendências da F-127 (docs/04_seguranca/revisao-f127.md, B-1 a B-3) e vermelhos antigos da suíte
(CA236 chamados: "Campo vazio" da hora, ⚖️ D-240; test_macro_oficina sem o uno do LibreOffice)."""
import os, re
from test_f127 import node, mapa_js, ficha_inversa

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def test_B1_chave_da_correcao_de_valor_nao_leva_o_nome_da_pessoa():
    txt, _ = ficha_inversa()
    r = node(mapa_js(txt) + """
      const a = Core.linhasDoRegistro(m), inv = a.correcoes.filter(c => c.tipo === 'valor');
      const b = Core.linhasDoRegistro(m, { desfeitas: inv.map(c => c.chave) });
      saida({ chaves: inv.map(c => c.chave), depois: b.correcoes.filter(c => c.tipo === 'valor').length });""")
    assert len(r["chaves"]) == 1 and r["chaves"][0].startswith("v:"), r
    assert not re.search(r"fulano|teste", r["chaves"][0], re.I), r      # o texto (nome) não vai ao formato guardado/backup
    assert r["depois"] == 0, "desfazer pela chave nova tira a correção"


def test_B1_formato_antigo_com_o_texto_continua_desfazendo():
    txt, _ = ficha_inversa()
    r = node(mapa_js(txt) + "saida(Core.linhasDoRegistro(m, { desfeitas: ['Fulano Teste'] }).correcoes.filter(c => c.tipo === 'valor').length);")
    assert r == 0


def _src(nome):
    return open(os.path.join(RAIZ, "src", nome), encoding="utf-8").read()


def test_B2_conta_guardada_por_mapa_e_desfeitas_e_teto_de_grupos():
    app = _src("app.js")
    assert "P._corr && P._corr.m0 === m0" in app and "C0.ch !== ch" in app, "o redesenho não refaz a 2ª volta"
    assert "if (G.length <= 80) G.slice().forEach(function (GT)" in _src("core.js")


def test_B3_conjunto_das_linhas_nao_grava_por_cima_de_relatorio_da_pessoa():
    app = _src("app.js")
    assert "while (conjs[nomeC] && !ehNosso(nomeC)) nomeC = base + ' (' + iC++ + ')'" in app


def test_D240_hora_nao_vira_achado_de_campo_vazio():
    r = node("""const L = [], campos = [{ n: 'Abertura', t: 'data' }, { n: 'Hora de Abertura', t: 'hora', par: 'Abertura' }, { n: 'Setor', t: 'categoria' }];
      for (let i = 0; i < 20; i++) L.push({ codigo: 'C' + i, v: { Abertura: '2026-10-' + String(i + 1).padStart(2, '0'), 'Hora de Abertura': i % 2 ? '10:00' : '', Setor: 'S' + (i % 3) } });
      const r = Core.achadosDe({ regs: L, campos, cd: 'Abertura', sit: null, aberto: () => false, hoje: '2026-11-30', hojeMs: Date.parse('2026-11-30'), par: null, pares: 0, parIx: [], fmtN: String, fmtP: String });
      saida((Array.isArray(r) ? r : (r.todos || r.achados || [])).map(a => a.titulo));""")
    assert not any("Hora de Abertura" in t for t in r), r
