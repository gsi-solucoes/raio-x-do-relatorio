// F-104: compara Core.formula / Core.cerebro.pensar (JS) com a referência do protótipo Python (tests/test_v2_paridade.py).
// uso: node tests/paridade_v2.js <raiz> <ref.json>   ->  imprime JSON {casos, difs, exemplos}
// ref.json = { hoje, carga, arqs: {nome: linhas}, ref: {nome: saída do Python} }
'use strict';
const fs = require('fs');
const Core = require(process.argv[2] + '/src/core.js');
const { hoje, carga, arqs, ref } = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
let difs = 0; const exemplos = [];
const r9 = x => Math.round(x * 1e9) / 1e9;
function dif(arq, o) { difs++; if (exemplos.length < 20) exemplos.push([arq, o]); }
for (const arq of Object.keys(ref)) {
  const e = ref[arq];
  let m;
  try { m = Core.formula(arqs[arq], arq); } catch (err) { dif(arq, 'JS lançou erro: ' + err.message); continue; }
  if (m.registros !== e.registros) dif(arq, `registros ${m.registros} != ${e.registros}`);
  if ((m.como || null) !== (e.como || null)) dif(arq, `como ${m.como} != ${e.como}`);
  const gj = m.grupos.map(g => ({ nome: g.nome, tipo_maioria: g.tipo_maioria, ctx: g.ctx, n: g.cel.length, qd: g.qual_data || null,
    viz_perto: g.viz_perto, codigo_de: g.codigo_de || null, marcadas: g.marcadas.length, aviso: g.aviso || null,
    preenchido: Math.round(g.preenchido * 1e6) / 1e6, valores: g.valores }));
  const ge = e.grupos.map(g => Object.assign({}, g, { qd: g.qd || null, codigo_de: g.codigo_de || null, aviso: g.aviso || null }));
  if (JSON.stringify(gj) !== JSON.stringify(ge)) {
    for (let i = 0; i < Math.max(gj.length, ge.length); i++)
      if (JSON.stringify(gj[i]) !== JSON.stringify(ge[i])) { dif(arq, ['grupo', i, JSON.stringify(gj[i]).slice(0, 300), JSON.stringify(ge[i]).slice(0, 300)]); break; }
  }
  for (const k of ['datas', 'totais', 'sem_id', 'notas', 'colunas_sujeira', 'rotulos_de_coluna'])
    if (JSON.stringify(m[k] === undefined ? null : m[k]) !== JSON.stringify(e[k] === undefined ? null : e[k]))
      dif(arq, [k, JSON.stringify(m[k]).slice(0, 200), JSON.stringify(e[k]).slice(0, 200)]);
  for (const [k, cg] of [['zero', null], ['carga', carga]]) {
    const cs = Core.cerebro.pensar(m, { carga: cg, hoje }).map(c => ({ parte: c.parte, grupo: c.grupo, conceito: c.conceito, certeza: r9(c.certeza),
      boca: c.boca, prova: c.prova, sc: c.senso_critico, sinais: c.sinais }));
    const ce = e[k];
    if (cs.length !== ce.length) dif(arq, `${k}: ${cs.length} conclusões != ${ce.length}`);
    for (let i = 0; i < Math.min(cs.length, ce.length); i++) {
      const a = cs[i], b = ce[i];
      if (Math.abs(a.certeza - b.certeza) > 1e-8) dif(arq, [k, 'certeza', a.grupo, a.certeza, b.certeza]);
      a.certeza = b.certeza;
      if (JSON.stringify(a) !== JSON.stringify(b)) dif(arq, [k, JSON.stringify(a).slice(0, 300), JSON.stringify(b).slice(0, 300)]);
    }
  }
}
console.log(JSON.stringify({ casos: Object.keys(ref).length, difs, exemplos }));
