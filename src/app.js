'use strict';
/* ===== Raio X do Relatório · app (etapa 1: shell genérico) ===== */
const $ = s => document.querySelector(s);
const el = (tag, p, ...kids) => {
  const e = document.createElement(tag);
  if (p) for (const [a, v] of Object.entries(p)) { if (a === 'class') e.className = v; else if (a === 'text') e.textContent = v; else if (a.startsWith('on')) e[a] = v; else e.setAttribute(a, v); }
  kids.flat().forEach(x => { if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(String(x))); });
  return e;
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// F-99 (V2 E5): as chaves de cada cliente levam '@<id>' (o cliente 1 usa as de sempre); c = cliente (padrão: o ativo)
const store = { get(k, d, c) { try { const v = localStorage.getItem(cliK(k, c || CLI)); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v, c) { try { localStorage.setItem(cliK(k, c || CLI), JSON.stringify(v)); } catch (e) { toast('Sem espaço para guardar neste aparelho.'); } } };
const TIPOS = [['ignorar', 'Ignorar'], ['codigo', 'Código'], ['data', 'Data'], ['categoria', 'Categoria'], ['situacao', 'Situação'], ['texto', 'Texto'], ['numero', 'Número'], ['hora', 'Hora']];   // V2.18: 'hora' = metade Hora do par Data + Hora (par: nome da Data)

const nulo = () => Object.create(null);   // mapa sem herança: 'constructor', '__proto__' etc. são chaves comuns
const copiaNula = o => { const r = nulo(); if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach(k => { r[k] = o[k]; }); return r; };
const LIM = { csv: 50 * 1048576, logo: 2 * 1048576, backup: 200 * 1048576 };
const mb = n => Math.round(n / 1048576) + ' MB';
const TIPOS_OK = new Set(TIPOS.map(x => x[0]));
// todo valor de registro vira texto simples; objeto vira JSON em texto (nunca fórmula/hiperlink)
const paraTexto = x => { if (x == null) return ''; if (typeof x === 'string') return x; if (typeof x === 'number' || typeof x === 'boolean') return String(x); try { return JSON.stringify(x) || ''; } catch (e) { return ''; } };
// segunda barreira para o Excel: só string, número finito, Date ou null
// B-1 (revisão etapa 2): escolhas de indicadores vindas de fora (backup, localStorage): até 200 conjuntos, listas de strings sem repetidos (até 500 ids de até 1000 caracteres); inválido = null
function acompLimpa(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const ks = Object.keys(o); if (ks.length > 200) return null;
  const r = Object.create(null);
  for (const k of ks) { const l = o[k]; if (!Array.isArray(l) || l.length > 500 || !l.every(x => typeof x === 'string' && x.length <= 1000)) return null; r[k] = [...new Set(l)]; }
  return r;
}
const primitivo = x => x == null ? null : x instanceof Date ? (isNaN(x) ? null : x) : typeof x === 'number' ? (isFinite(x) ? x : null) : typeof x === 'string' ? x : paraTexto(x);
const cfgLimpa = (o, base) => { const c = Object.assign({}, base); if (!o || typeof o !== 'object') return c; ['cliente', 'area', 'sinonimos', 'cancelados'].forEach(k => { if (typeof o[k] === 'string') c[k] = o[k].slice(0, 5000); }); ['meta', 'prazoH'].forEach(k => { if (typeof o[k] === 'number' && isFinite(o[k])) c[k] = o[k]; }); if (o.meta === null) c.meta = null; if (typeof o.logo === 'string' && (o.logo === '' || /^data:image\/png;base64,[A-Za-z0-9+\/=]*$/.test(o.logo))) c.logo = o.logo; return c; };
const camposOk = l => Array.isArray(l) && l.every(x => x && typeof x === 'object' && typeof x.n === 'string' && x.n.trim() && TIPOS_OK.has(x.t));
// valida o backup inteiro e devolve cópias limpas; null se inválido (nada é alterado antes disso)
function validarBackup(b) {
  try {
    if (!b || typeof b !== 'object' || b.app !== 'raiox' || !Array.isArray(b.registros)) return null;
    const cj = nulo(), fm = nulo(), rg = [];
    if (b.conjs != null) { if (typeof b.conjs !== 'object' || Array.isArray(b.conjs)) return null; for (const k of Object.keys(b.conjs)) { const x = b.conjs[k]; if (!k.trim() || !x || !camposOk(x.campos)) return null; if (x.campos.some(y => y.t === 'hora' && (typeof y.par !== 'string' || !x.campos.some(z => z.t === 'data' && z.n === y.par)))) return null; cj[k] = { campos: x.campos.map(y => Object.assign(y.x === 1 && y.t !== 'codigo' ? { n: y.n, t: y.t, x: 1 } : { n: y.n, t: y.t }, y.t === 'hora' ? { par: y.par } : {})) }; const tp = temposLimpo(x.tempos); if (tp) cj[k].tempos = tp; const pa = papeisLimpo(x.papeis); if (pa) cj[k].papeis = pa; const tb = trabalhoLimpo(x.trabalho, cj[k].campos); if (tb) cj[k].trabalho = tb; if (x.manual === true) cj[k].manual = true; if (typeof x.unid === 'string' && x.unid.trim() && x.unid.length <= 40 && !NOME_RUIM.test(x.unid)) cj[k].unid = x.unid.trim(); } }
    if (b.fmts != null) { if (typeof b.fmts !== 'object' || Array.isArray(b.fmts)) return null; for (const k of Object.keys(b.fmts)) { const x = b.fmts[k]; if (!x || typeof x.conjunto !== 'string' || !x.conjunto.trim() || !camposOk(x.cols)) return null; const fo = x.modo === 'formula'; if (fo && !x.cols.every(y => typeof y.g === 'string' && y.g.length <= 300)) return null; fm[k] = { conjunto: x.conjunto, cols: x.cols.map(y => Object.assign(fo ? { n: y.n, t: y.t, g: y.g } : { n: y.n, t: y.t }, y.x === 1 ? { x: 1 } : {})) }; if (Array.isArray(x.ordem) && x.ordem.length <= 1000 && x.ordem.every(n => typeof n === 'string' && n.length <= 300)) fm[k].ordem = x.ordem.slice(); if (fo) fm[k].modo = 'formula'; if (fo && x.corr && typeof x.corr === 'object' && Array.isArray(x.corr.desfeitas) && x.corr.desfeitas.length <= 200 && x.corr.desfeitas.every(n => typeof n === 'string' && n.length <= 300)) fm[k].corr = { desfeitas: x.corr.desfeitas.slice() }; if (!fo && Number.isInteger(x.hi) && x.hi >= -1 && x.hi < 200) fm[k].hi = x.hi; } }
    for (const x of b.registros) {
      if (!x || typeof x !== 'object' || typeof x.conjunto !== 'string' || !x.conjunto.trim() || !cj[x.conjunto]) return null;
      if (!(typeof x.codigo === 'string' || typeof x.codigo === 'number') || String(x.codigo).trim() === '') return null;
      if (!x.v || typeof x.v !== 'object' || Array.isArray(x.v)) return null;
      const v = nulo(); for (const k of Object.keys(x.v)) { const t = paraTexto(x.v[k]); if (t !== '') v[k] = t; }
      rg.push({ conjunto: x.conjunto, codigo: String(x.codigo), v });
    }
    if (b.cfg != null && (typeof b.cfg !== 'object' || Array.isArray(b.cfg))) return null;
    const ac = nulo();
    if (b.acomp != null) { if (typeof b.acomp !== 'object' || Array.isArray(b.acomp)) return null; const r = acompLimpa(b.acomp); if (!r) return null; Object.assign(ac, r); }
    let sn = nulo(), mu = nulo(), co = nulo();
    if (b.sin != null) { sn = sinLimpo(b.sin); if (!sn) return null; }
    if (b.meus != null) { mu = meusLimpo(b.meus); if (!mu) return null; }
    if (b.contas != null) { co = contasLimpo(b.contas); if (!co) return null; }
    let la = nulo(); if (b.layout != null) { la = layoutsLimpo(b.layout); if (!la) return null; }
    let re = nulo(); if (b.relatorio != null) { re = relatoriosLimpo(b.relatorio); if (!re) return null; }
    let hi = []; if (b.historico != null) { hi = histLimpo(b.historico, cj); if (!hi) return null; }   // F-100: backup antigo não tem histórico
    let me = null; if (b.memoria != null) { if (typeof b.memoria !== 'object' || Array.isArray(b.memoria)) return null; me = Core.cerebro.usoLimpo(b.memoria); }   // E2: memória do uso (backup antigo não tem)
    return { conjs: cj, fmts: fm, registros: rg, cfg: b.cfg ? cfgLimpa(b.cfg, {}) : null, acomp: ac, sin: sn, meus: mu, contas: co, layout: la, relatorio: re, memoria: me, historico: hi };
  } catch (e) { return null; }
}
// nome de conta/aba: sem controle, invisíveis nem marcas de direção do texto
const NOME_RUIM = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2028\u2029\u2060-\u2069\u061c\ufeff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
/* ---------- V2 E5 (F-99): clientes ou contratos separados (especificação V2.5, CA-340 a CA-342) ----------
   Lista no localStorage 'raiox_clientes' = { v:1, seq, ativo, lista:[{ id, nome, cor, mem }] } (mem = chave da memória do uso).
   ⚖️ D-151: o cliente 'c1' (o que já existia na v1 ou na V2 sem clientes) continua nas chaves e na loja de sempre (gos_cfg,
   raiox_*, IndexedDB 'registros', memória no nome da Config de antes); os outros usam as mesmas chaves com '@<id>', a loja
   'regcli' e a memória '\u0001<id>'. A migração não copia nada: só registra o que existe como o cliente 1 (não perde nem
   duplica, e reabrir não refaz). */
const CLI_PADRAO = 'Meu cliente', CLI_MAX = 50, CLI_NOME = 60;
const CLI_CORES = ['#22D3EE', '#14B8A6', '#38BDF8', '#34D399', '#67E8F9', '#5EEAD4', '#0891B2', '#A5F3FC'];   // ⚖️ D-103: paleta de 8, a próxima livre
const CLI_LS = ['gos_cfg', 'raiox_fmt', 'raiox_conj', 'raiox_acomp', 'raiox_meus', 'raiox_sin', 'raiox_contas', 'raiox_layout', 'raiox_relatorio'];
const temPrazo = () => cfg.prazoH > 0, prazoMs = () => cfg.prazoH > 0 ? cfg.prazoH * 3600000 : null;   // F-153 (b): sem prazo na Config, nenhum cartão de prazo
const CFG0 = { cliente: '', area: '', logo: '', meta: 90, prazoH: null, sinonimos: '', cancelados: '' };
const cliLegado = c => c.id === 'c1';
function cliK(k, c) { return !c || cliLegado(c) || CLI_LS.indexOf(k) < 0 ? k : k + '@' + c.id; }
const cliNome = s => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '';
const cliNomeOk = s => !!s && s.length <= CLI_NOME && !NOME_RUIM.test(s);
const cliIgual = (a, b) => a.toLocaleLowerCase('pt-BR') === b.toLocaleLowerCase('pt-BR');
// a lista vem do localStorage: formato errado = null (e aí vale a migração, que não apaga nada)
function cliListaLimpa(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.lista) || !o.lista.length || o.lista.length > CLI_MAX) return null;
  const ids = new Set(), l = [];
  for (const x of o.lista) {
    if (!x || typeof x.id !== 'string' || !/^c[1-9]\d{0,6}$/.test(x.id) || ids.has(x.id)) return null;
    const nome = cliNome(x.nome); if (!cliNomeOk(nome) || l.some(y => cliIgual(y.nome, nome))) return null;
    const cor = Number.isInteger(x.cor) && x.cor >= 0 && x.cor < CLI_CORES.length ? x.cor : 0;
    const mem = typeof x.mem === 'string' && x.mem.length <= 210 ? x.mem : '\u0001' + x.id;
    if (l.some(y => y.mem === mem)) return null;   // F-113 (B-29): duas memórias iguais = lista adulterada
    ids.add(x.id); l.push({ id: x.id, nome, cor, mem });
  }
  const seq = Math.max(Number.isInteger(o.seq) && o.seq < 1e7 ? o.seq : 0, ...l.map(x => +x.id.slice(1)));
  return { v: 1, seq, ativo: ids.has(o.ativo) ? o.ativo : l[0].id, lista: l };
}
const lsJSON = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
let CLIS = cliListaLimpa(lsJSON('raiox_clientes'));
if (!CLIS) {   // CA-342: na primeira abertura da V2 tudo o que já existe vira UM cliente, o da Config atual ("Meu cliente" sem nome)
  const c0 = cfgLimpa(lsJSON('gos_cfg'), CFG0), n0 = cliNome(c0.cliente).slice(0, CLI_NOME);
  CLIS = { v: 1, seq: 1, ativo: 'c1', lista: [{ id: 'c1', nome: cliNomeOk(n0) ? n0 : CLI_PADRAO, cor: 0, mem: Core.norm(c0.cliente || '').slice(0, 200) }] };
  try { localStorage.setItem('raiox_clientes', JSON.stringify(CLIS)); } catch (e) { /* sem espaço: refaz igual na próxima abertura, sem perder nada */ }
}
let CLI = CLIS.lista.find(x => x.id === CLIS.ativo);
const cliSalvar = () => store.set('raiox_clientes', CLIS);
let cfg = cfgLimpa(store.get('gos_cfg', {}), CFG0); cfg.cliente = CLI.nome;   // o nome do cliente é o da aba (a Config mostra e renomeia)
let fmts = copiaNula(store.get('raiox_fmt', {}));     // formato lembrado: assinatura das colunas -> {conjunto, cols:[{n,t}]}
let conjs = copiaNula(store.get('raiox_conj', {}));   // conjunto -> {campos:[{n,t}]}
let acomp = acompLimpa(store.get('raiox_acomp', {})) || nulo();   // conjunto -> [id dos indicadores escolhidos, na ordem em que foram marcados]
let regs = [];                             // {conjunto, codigo, v:{campo:valor}}
let mapa = new Map();
const F = { conjunto: '', per: 'tudo', mes: '', de: '', ate: '', cd: '', cat: '', val: '', q: '', tA: '', tB: '' };
let mostrar = 50;
const salvaCfg = () => store.set('gos_cfg', cfg);
const salvaConjs = () => store.set('raiox_conj', conjs);
const salvaAcomp = () => store.set('raiox_acomp', acomp);
const chave = (c, k) => c + '\u0001' + k;

function toast(txt) { const t = $('#toast'); t.textContent = txt; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => { t.style.display = 'none'; }, 5000); }
const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmtData = s => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] + m[5] !== '0000' ? ' ' + m[4] + ':' + m[5] : '') : (s || ''); };
const slug = s => Core.norm(s).replace(/\s+/g, '_').slice(0, 60) || 'Relatorio';   // F-89 (E5 B-3): nome de arquivo com teto, igual para o PDF e o Excel
const ORG = () => [cfg.area, cfg.cliente === CLI_PADRAO ? '' : cfg.cliente].filter(Boolean).join(' · ');   // ⚖️ D-152: o nome padrão "Meu cliente" não sai no topo, no relatório nem no Excel

/* ---------- IndexedDB (mesmo banco do uso anterior; 'os' fica intacto, 'registros' é o novo) ---------- */
const IDB = {
  db: null,
  open() {
    if (!this.db) this.db = new Promise((ok, no) => {
      const r = indexedDB.open('gos_hist', 5);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('os')) d.createObjectStore('os', { keyPath: 'os' }); if (!d.objectStoreNames.contains('registros')) d.createObjectStore('registros', { keyPath: ['conjunto', 'codigo'] }); if (!d.objectStoreNames.contains('memoria')) d.createObjectStore('memoria', { keyPath: 'k' }); if (!d.objectStoreNames.contains('regcli')) d.createObjectStore('regcli', { keyPath: ['cli', 'conjunto', 'codigo'] }); if (!d.objectStoreNames.contains('hist')) d.createObjectStore('hist', { keyPath: ['cli', 'n'] }); };   // F-100: 'hist' = histórico de alterações, um lote por carga, de todos os clientes   // F-99: 'regcli' = registros dos clientes 2 em diante
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    return this.db;
  },
  async run(nome, modo, fn) { const db = await this.open(); return new Promise((ok, no) => { const tx = db.transaction(nome, modo), st = tx.objectStore(nome); let res; const q = fn(st); if (q && 'onsuccess' in q) q.onsuccess = () => { res = q.result; }; tx.oncomplete = () => ok(res); tx.onerror = () => no(tx.error); }); },
  // F-99 (V2 E5): c = cliente (padrão: o ativo); o cliente 1 fica na loja 'registros' de sempre, os outros na 'regcli' (faixa [id])
  faixa(c) { return IDBKeyRange.bound([c.id], [c.id, []]); },
  all(c = CLI) { return cliLegado(c) ? this.run('registros', 'readonly', s => s.getAll()).then(x => x || []) : this.run('regcli', 'readonly', s => s.getAll(this.faixa(c))).then(x => (x || []).map(r => { delete r.cli; return r; })); },
  put(list, c = CLI) { return cliLegado(c) ? this.run('registros', 'readwrite', s => { list.forEach(x => s.put(x)); }) : this.run('regcli', 'readwrite', s => { list.forEach(x => s.put(Object.assign({}, x, { cli: c.id }))); }); },
  clear(c = CLI) { return cliLegado(c) ? this.run('registros', 'readwrite', s => s.clear()) : this.run('regcli', 'readwrite', s => s.delete(this.faixa(c))); },
  oldAll() { return this.run('os', 'readonly', s => s.getAll()).then(x => x || []); },
  oldKey() { return this.open().then(d => d.transaction('os').objectStore('os').keyPath); },
  oldClear() { return this.run('os', 'readwrite', s => s.clear()); },
  memGet(k) { return this.run('memoria', 'readonly', s => s.get(k)); },
  memDel(k) { return this.run('memoria', 'readwrite', s => s.delete(k)); },
  memKeys() { return this.run('memoria', 'readonly', s => s.getAllKeys()).then(x => x || []); },
  memSobras() { return this.memKeys().then(ks => { const vale = new Set(CLIS.lista.map(c => c.mem)), fora = ks.filter(k => !vale.has(k)); return fora.length ? this.run('memoria', 'readwrite', s => { fora.forEach(k => s.delete(k)); }) : null; }); },
  memPut(k, uso) { return this.run('memoria', 'readwrite', s => { s.put({ k, uso }); }); },
  // F-100 (V2.6): histórico do cliente c, em lotes {n, quando, arquivo, conjunto, linhas}; put e del numa transação só
  histAll(c = CLI) { return this.run('hist', 'readonly', s => s.getAll(this.faixa(c))).then(x => (x || []).map(l => { delete l.cli; return l; })); },
  histMuda(put, del, c = CLI) { return this.run('hist', 'readwrite', s => { del.forEach(n => s.delete([c.id, n])); put.forEach(l => s.put(Object.assign({}, l, { cli: c.id }))); }); },
  histConta(c) { return this.run('hist', 'readonly', s => s.count(this.faixa(c))); },
  histClear(c = CLI) { return this.run('hist', 'readwrite', s => s.delete(this.faixa(c))); }
};

/* ---------- memória do uso (V2, E2): o que o Raio X aprendeu; só neste navegador, uma por cliente (F-99: a chave é do cliente, não do nome) ---------- */
const memChave = () => CLI.mem;
Core.memoria.liga(async uso => { await IDB.memPut(memChave(), uso); setTimeout(renderAprendeu, 0); });   // F-107 (B-9): a memória em uso só troca depois de gravar; por isso a tela redesenha depois
// ⚖️ D-153 (revê D-119): zera a memória do cliente ATIVO (os outros clientes não mudam) e as sobras que não são de nenhum cliente
// (memórias de nomes digitados na Config antes da E5); grava a nova só para o cliente ativo
async function zeraMemoria(uso) { await IDB.memDel(memChave()); await IDB.memSobras(); Core.memoria.definir(null); if (uso) await Core.memoria.salvar(uso); }   // F-108 (B-12): vazia já depois do clear; se gravar a do backup falhar, não volta a antiga
async function carregaMemoria() { try { const m = await IDB.memGet(memChave()); Core.memoria.definir(m && m.uso); } catch (e) { Core.memoria.definir(null); } }
const memVazia = u => { const r = Core.cerebro.resumo(u); return !r.pistas && !r.regras && !r.respostas; };

/* ---------- migração do histórico antigo (store 'os'), sem perder nada ---------- */
async function migrar() {
  if (localStorage.getItem('raiox_migrado')) return;
  const velhos = await IDB.oldAll(); if (!velhos.length) return;
  const kp = await IDB.oldKey(), nome = 'Histórico anterior';
  const chaves = []; velhos.forEach(o => Object.keys(o).forEach(k => { if (chaves.indexOf(k) < 0) chaves.push(k); }));
  const tipo = k => {
    if (k === kp) return 'codigo';
    const vs = velhos.slice(0, 500).map(o => o[k]).filter(v => v != null && v !== '');
    if (vs.length && vs.every(v => typeof v === 'number' && v > 1e11 && v < 4e12)) return 'data';
    if (vs.length && vs.every(v => typeof v === 'number')) return 'numero';
    const u = new Set(vs.map(v => Array.isArray(v) ? v.join('; ') : String(v)));
    return u.size <= 20 ? 'categoria' : 'texto';
  };
  const campos = chaves.map(k => ({ n: k, t: tipo(k) }));
  const lista = velhos.map(o => {
    const v = nulo();
    campos.forEach(c => { let x = o[c.n]; if (x == null || x === '') return; v[c.n] = c.t === 'data' ? Core.iso(new Date(x)) : Array.isArray(x) ? x.join('; ') : String(x); });
    return { conjunto: nome, codigo: String(o[kp]), v };
  });
  conjs[nome] = { campos }; salvaConjs();
  await IDB.put(lista); localStorage.setItem('raiox_migrado', String(velhos.length)); // o store antigo 'os' fica intacto
}

/* ---------- leitura do arquivo ---------- */
function perguntar(tit, txt, botoes) {
  return new Promise(ok => {
    const d = $('#dlgPergunta'); $('#pgTit').textContent = tit; $('#pgTxt').textContent = txt;
    const b = $('#pgBtns'); b.textContent = '';
    // janela modal: o fundo some para leitor de tela e para quem procura botão pelo nome (ex.: "Apagar" da lista de regras x "Apagar" da janela)
    const fundo = ['#painel', '#config', '#relatorio'].map(s => $(s)).filter(Boolean), volta = () => fundo.forEach(f => f.removeAttribute('aria-hidden'));
    botoes.forEach(x => b.append(el('button', { class: x.prim ? 'prim' : '', type: 'button', text: x.t, onclick: () => { volta(); d.close(); ok(x.v); } })));
    d.oncancel = () => { volta(); ok(null); }; fundo.forEach(f => f.setAttribute('aria-hidden', 'true')); document.body.append(d); d.showModal();   // F-99: a janela aberta fica por último no documento
  });
}
/* ---------- V2 E3 (F-97): nova tela de colunas, parte 1 (substitui a 9a; especificação V2.4, CA-320 a CA-327) ----------
   A planilha é montada a partir do cérebro: Core.formula (olhos) + Core.cerebro.pensar (conclusões e boca).
   Dois jeitos de montar (⚖️ D-123): "col" = tabela simples (os grupos da fórmula são as colunas do cabeçalho), o formato
   lembrado continua por posição de coluna como antes; "formula" = ficha, relatório agrupado ou sem cabeçalho: as linhas da
   planilha são os registros da fórmula (mapa.tabela) e o formato lembra o grupo de cada coluna (g).
   Ao confirmar: o formato fica lembrado (raiox_fmt) e as respostas viram memória do uso (Core.cerebro.aprender, E2). */
const SOZ = 'Já identifiquei sozinho', AJU = 'Preciso da sua ajuda', ID_TIPO = 'Código (identifica o registro)';
const TIPO_INT = { [ID_TIPO]: 'codigo', 'Código': 'texto', 'Categoria': 'categoria', 'Data': 'data', 'Tempo (duração)': 'texto', 'Valor (R$)': 'numero', 'Número': 'numero', 'Texto': 'texto' };
const papelTxt = p => p === 'Compra / nota' ? 'Compra de material' : p;   // CA-325: botão próprio, separado de Abertura / pedido
const SEM_NOME = /^Grupo \d+ \(sem nome\)$/;
const sujeira = v => !v || /^[^\p{L}\p{N}]+$/u.test(v) || /^(.)\1+$/u.test(v);   // vazio, traço, asterisco, pontuação ou um caractere repetido
const PALAVRA_VAZIA = new Set('a o as os de da do das dos e em no na nos nas que um uma uns umas para pra por com se sua seu suas seus ao aos à às pelo pela'.split(' '));
const nomeCurto = s => { const ps = s.split(/\s+/).filter(Boolean); return ps.filter((p, i) => i === 0 || !PALAVRA_VAZIA.has(p.toLowerCase())).slice(0, 4).join(' '); };   // ⚖️ D-126
const PROVA_TXT = { 'cara:data': 'os valores têm cara de data', 'cara:numero': 'são números', 'cara:termo': 'são palavras curtas', 'cara:frase': 'são frases', 'cara:codigo': 'têm cara de código',
  'cara:hora': 'têm cara de hora', 'cara:moeda': 'têm cara de dinheiro', 'repete:nunca': 'não se repete', 'repete:muito': 'repete muito', 'repete:pouco': 'repete pouco', 'preenche:sempre': 'está sempre preenchida',
  'preenche:pouco': 'quase sempre vazia', 'centavos': 'tem centavos', 'tem_decimal': 'tem casas decimais', 'tempo:a_mais_antiga': 'é a data mais antiga do registro',
  'tempo:a_mais_recente': 'é a data mais recente do registro', 'tempo:no_meio': 'fica entre as outras datas do registro', 'tempo:comeco_de_par_curto': 'abre um par de datas próximas',
  'tempo:fim_de_par_curto': 'fecha um par de datas próximas', 'tempo:sem_par': 'não anda junto com outra data', 'ano:recente': 'as datas são recentes', 'ano:decadas_atras': 'as datas são de décadas atrás' };
function provaCurta(c) {
  if (!c) return 'pelo jeito dos valores';
  const ps = [];
  (Array.isArray(c.prova) ? c.prova : []).forEach(f => {
    f = String(f); let t = PROVA_TXT[f];
    if (!t && f.indexOf('regra:') === 0) t = f.slice(6) === c.conceito ? 'as regras concordam' : '';
    if (!t && /^(rot|raiz):/.test(f)) t = 'o nome fala de “' + f.split(':')[1] + '”';
    if (!t && /^(viz|vizraiz):/.test(f)) t = 'ao lado de “' + f.split(':')[1] + '”';
    if (t && ps.indexOf(t) < 0) ps.push(t);
  });
  const sc = (Array.isArray(c.senso_critico) ? c.senso_critico : []).map(String);
  return (ps.slice(0, 3).join(', ') || 'pelo jeito dos valores') + (sc.length ? ' (' + sc.slice(0, 2).join('; ').replace(/[.]/g, '') + ')' : '');
}
// grupo montado à mão para uma coluna que a fórmula não separou (ex.: tabela simples em que a fórmula não achou os rótulos)
function grupoDaColuna(nome, corpo, j, hi) {
  const cel = [], conta = new Map();
  corpo.forEach((r, i) => { const v = Core.t(r[j]); if (!v) return; cel.push([i, hi + 2 + i, j + 1, v]); let tp = null; try { tp = Core.formula.tipo(v); } catch (e) { tp = null; } if (tp) conta.set(tp, (conta.get(tp) || 0) + 1); });
  let tm = null, mx = 0; conta.forEach((q, k) => { if (q > mx) { mx = q; tm = k; } });
  return { nome, tipo_maioria: tm, ctx: false, cel, valores: cel.map(c => c[3]), viz_perto: [], viz_todos: [], qual_data: null };
}
const pensarSeguro = mp => { try { return Core.cerebro.pensar(mp); } catch (e) { return []; } };
const casaCom = (m, nomes) => { const gs = m ? m.grupos.filter(g => g.cel && g.cel.length) : []; return gs.length > 0 && gs.every(g => !g.ctx && nomes.indexOf(g.nome) >= 0); };
// decide o jeito de montar: tabela simples (col) ou pelos registros da fórmula (formula)
function jeitoDeMontar(rows, hi, m) {
  if (hi < 0) return 'formula';
  if (!m || !m.registros) return 'col';
  const hdr = rows[hi].map(Core.t), gs = m.grupos.filter(g => g.cel && g.cel.length);
  if (gs.some(g => g.ctx)) return 'formula';
  return gs.filter(g => !SEM_NOME.test(g.nome)).every(g => hdr.indexOf(g.nome) >= 0) ? 'col' : 'formula';   // só grupos "sem nome" = a fórmula não achou os rótulos: fica a tabela
}
const semNomeDe = n => SEM_NOME.test(n) || /^(Sem nome|Campo \d+$|Coluna \d+$)/.test(n);   // V2.4 (req. 25c): data sem nome recebe o papel como nome
function colunaNova(o) {
  const ct = o.ct || null, cd = ct && ct.conceito === 'Data' ? (o.cd || null) : null;
  const boca = o.vazia ? null : ct && ct.boca === SOZ && (!cd || cd.boca === SOZ) ? SOZ : AJU;
  const semNome = semNomeDe(o.orig);
  return Object.assign({ expl: '', nomeAuto: false, tirada: false, oculta: false, vazia: false, aberta: false, opcoes: false, pend: null, marcada: false, digitado: false, resp: { tipo: false, data: false } }, o,
    { ct, cd, boca, nome: cd && semNome ? papelTxt(cd.conceito) : o.orig, nomeAuto: !!(cd && semNome), tipo: ct ? ct.conceito : 'Texto', papel: cd ? cd.conceito : null });
}
// colunas no jeito "col": uma por coluna do arquivo (cabeçalho na linha hi; -1 = sem cabeçalho)
function colunasDaTabela(rows, hi, m, arquivo) {
  const nc = maxPor(rows.slice(0, 60), r => r.length, 1), hdr = Array.from({ length: nc }, (_, j) => hi >= 0 ? Core.t((rows[hi] || [])[j]) : '');
  const nomes = hdr.map((h, j) => h || 'Campo ' + (j + 1)), corpo = rows.slice(hi + 1).filter(r => r.some(x => Core.t(x)));
  let mp = casaCom(m, nomes) ? m : null;
  if (!mp && corpo.length) { try { const m2 = Core.formula([nomes].concat(corpo.slice(0, AMOSTRA)), arquivo); if (casaCom(m2, nomes)) mp = m2; } catch (e) { mp = null; } }
  const cs = mp ? pensarSeguro(mp) : [], faltam = [];
  const cols = nomes.map((n, j) => {
    const vs = corpo.map(r => Core.t(r[j])), val = i => Core.t((corpo[i] || [])[j]);
    if (!hdr[j] && vs.every(v => !v)) return colunaNova({ j, orig: n, oculta: true, vazia: true, val });
    if (vs.every(sujeira)) return colunaNova({ j, orig: n, vazia: true, val });
    const ct = cs.find(c => c.parte === 'tipo' && c.grupo === n);
    if (!ct) faltam.push(j);
    return colunaNova({ j, orig: n, grupo: n, mapa: mp, ct, cd: cs.find(c => c.parte === 'data' && c.grupo === n), val });
  });
  if (faltam.length) {   // colunas sem grupo da fórmula: o cérebro pensa sobre a coluna inteira
    const am = corpo.slice(0, AMOSTRA), ms = { registros: am.length, datas: [], grupos: faltam.map(j => grupoDaColuna(nomes[j], am, j, hi)), rotulos_de_coluna: faltam.map(j => nomes[j]) }, cs2 = pensarSeguro(ms);
    faltam.forEach(j => { const n = nomes[j]; cols[j] = colunaNova({ j, orig: n, grupo: n, mapa: ms, ct: cs2.find(c => c.parte === 'tipo' && c.grupo === n), cd: cs2.find(c => c.parte === 'data' && c.grupo === n), val: cols[j].val }); });
  }
  return { cols, total: corpo.length, branco: rows.slice(hi + 1).length - corpo.length, corpo, hdr };
}
// colunas no jeito "formula": uma por grupo da fórmula; as linhas são os registros (mapa.tabela)
function colunasDaFormula(rows, hi, m0, P) {
  // F-127 (V2.18c itens 10 e 13): a 2ª volta corrige a 1ª (rótulo lido como valor, valor lido como nome); P.desfeitas = o que a pessoa desfez.
  // A memória do cliente entra como "já desfeito" (texto que a pessoa disse ser valor, ⚖️ D-233)
  let m = m0, corrs = [];
  if (P) {
    try {
      // revisão F-127 (B-2): a correção é guardada por (mapa da 1ª volta, desfeitas); o redesenho não refaz a conta
      const C0 = P._corr && P._corr.m0 === m0 ? P._corr : (P._corr = { m0, todas: Core.corrigirMapa(m0).correcoes, ch: null, cm: null }), todas = C0.todas;
      if (!P.desfeitas) { const u = Core.memoria.uso(); P.desfeitas = todas.filter(k => k.tipo === 'nome' && Core.cerebro.rotuloAprendido(u, k.nome) === 'valor').map(k => k.chave); }
      const ch = JSON.stringify(P.desfeitas); if (C0.ch !== ch) { C0.ch = ch; C0.cm = Core.corrigirMapa(m0, { desfeitas: P.desfeitas }); }
      const cm = C0.cm; m = cm.mapa; corrs = cm.correcoes; P.corrTodas = todas;
    } catch (e) { m = m0; corrs = []; }
  }
  const cs = pensarSeguro(m), tab = m.tabela || [], hdr = hi >= 0 ? (rows[hi] || []).map(Core.t) : [];
  const cols = m.grupos.filter(g => !g.ctx && g.cel && g.cel.length).map(g => colunaNova({ g: g.nome, orig: g.nome, grupo: g.nome, mapa: m,
    ct: cs.find(c => c.parte === 'tipo' && c.grupo === g.nome), cd: cs.find(c => c.parte === 'data' && c.grupo === g.nome),
    corrs: corrs.filter(k => k.nome === g.nome),
    val: i => { const x = tab[i] && tab[i][g.nome]; return Array.isArray(x) ? x.join('; ') : ''; } }));
  (m.colunas_sujeira || []).forEach(j => cols.push(colunaNova({ orig: hdr[j - 1] || 'Coluna ' + j, vazia: true, val: () => '' })));
  return { cols, total: tab.length, branco: 0 };
}
// F-127: "Corrigi sozinho" da 2ª volta na tela de colunas, com o porquê e "Desfazer" (a resposta vira aprendizado ao confirmar)
function corrigiSozinho(c, desfazer) {
  return (c.corrs || []).map(k => el('div', { class: 'corrigi', role: 'group', 'aria-label': 'Corrigi sozinho: ' + (k.tipo === 'nome' ? k.nome : k.rotulo) },
    el('p', null, el('b', { text: 'Corrigi sozinho' }), ' (certeza ' + k.certeza + '%): ' + (k.tipo === 'nome' ? 'no arquivo esta coluna veio como “' + k.chave + '”; o nome dela é “' + k.nome + '”.' : '“' + k.rotulo + '” é valor de ' + k.nome + ', não o nome de uma coluna.')),
    el('p', { class: 'muted', text: 'Porque ' + k.porque + '.' }),
    el('button', { type: 'button', text: 'Desfazer', 'aria-label': 'Desfazer a correção de ' + (k.tipo === 'nome' ? k.nome : k.rotulo), onclick: () => desfazer(k) })));
}
async function aprenderRotulos(txts) {   // F-127: correção desfeita = o texto é valor (só rótulo constante; nome de pessoa não vai para a memória)
  if (!txts.length) return;
  try { let u = Core.memoria.uso(); txts.forEach(x => { u = Core.cerebro.aprendeRotulo(u, x, 'valor'); }); await Core.memoria.salvar(u); }
  catch (e) { toast('Não consegui guardar o que aprendi com as suas respostas.'); }
}
// CA-326: resposta de data contra a ordem no tempo (≥ 90% dos registros, nota da fórmula R19) -> texto da prova; null = não contradiz
function contraProva(cols, col, P) {
  if (!col.cd || !col.mapa || P === col.cd.conceito) return null;
  const lv = Core.cerebro.livro(), ORD = (lv && lv.ordem_natural_das_datas) || [], ip = ORD.indexOf(P);
  if (ip < 0) return null;
  for (const n of (Array.isArray(col.mapa.datas) ? col.mapa.datas : [])) {
    const antes = n.antes === col.grupo, outro = antes ? n.depois : n.depois === col.grupo ? n.antes : null;
    if (!outro) continue;
    const oc = cols.find(c => c !== col && c.mapa === col.mapa && c.grupo === outro && !c.tirada && c.tipo === 'Data'), io = oc ? ORD.indexOf(oc.papel) : -1;
    if (io < 0 || (antes ? ip < io : ip > io)) continue;
    return col.orig + ' vem ' + (antes ? 'antes' : 'depois') + ' de ' + oc.orig + ' em ' + (n.casos - (n.n_furam || 0)) + ' de ' + n.casos + ' registros (em geral ' + n.tipico + '), mas ' +
      papelTxt(P) + ' costuma vir ' + (antes ? 'depois' : 'antes') + ' de ' + papelTxt(oc.papel) + '.';
  }
  return null;
}
// as respostas da tela para a memória do uso: pessoa = confirmou ou corrigiu (firme); app = concluiu sozinho e ninguém mexeu (provisório)
function respostasDaTela(cols) {
  const por = new Map();
  cols.forEach(c => {
    if (!c.mapa || c.vazia || c.tirada) return;
    [['tipo', c.ct, c.tipo], ['data', c.cd, c.tipo === 'Data' ? c.papel : null]].forEach(([parte, conc, final]) => {
      if (!conc || !final) return;
      let r = null;
      if (c.resp[parte]) r = { parte, grupo: c.grupo, conceito: final, origem: 'pessoa', antes: conc.conceito };
      else if (c.boca === SOZ && final === conc.conceito) r = { parte, grupo: c.grupo, conceito: final, origem: 'app' };
      if (r) { if (!por.has(c.mapa)) por.set(c.mapa, []); por.get(c.mapa).push(r); }
    });
  });
  return por;
}
// F-109 (B-15, B-16): `linhas` = o arquivo inteiro sem a linha do cabeçalho: palavra que aparece em qualquer célula nunca vai para a memória
const valoresDosRegistros = m => (m && Array.isArray(m.tabela) ? m.tabela : []).map(rec => Object.values(rec || {}).reduce((a, x) => a.concat(x), []));   // só valores, sem rótulo
async function aprenderDaTela(cols, arquivo, linhas) {
  const por = respostasDaTela(cols); if (!por.size) return;
  try { let u = Core.memoria.uso(); por.forEach((rs, mp) => { u = Core.cerebro.aprender(u, mp, rs, arquivo, linhas); }); await Core.memoria.salvar(u); }
  catch (e) { toast('Não consegui guardar o que aprendi com as suas respostas.'); }
}
// F-98 (E4): Config → Formatos lembrados → Editar abre esta mesma tela (⚖️ D-137). O app não guarda o arquivo: a planilha
// é montada com os registros já guardados do formato; os nomes ficam fixos (os registros são guardados por nome).
function colunasDaEdicao(rows, fm) {
  const corpo = rows.slice(1), TIPO_DE = { codigo: ID_TIPO, situacao: 'Categoria', categoria: 'Categoria', data: 'Data', numero: 'Número', texto: 'Texto' };
  const cols = fm.cols.map((x, j) => {
    const c = colunaNova({ j, orig: x.n, g: x.g, ct: { parte: 'tipo', conceito: TIPO_DE[x.t] || 'Texto', boca: SOZ, prova: [] }, val: i => Core.t((corpo[i] || [])[j]) });
    c.tirada = x.t === 'ignorar'; c.fixo = true; return c;
  });
  return { cols, total: corpo.length, branco: 0, corpo, hdr: rows[0].map(Core.t) };
}
/* ---------- V2 E4 (F-98): registro inteiro, lupa, vários arquivos, cruzamento, consistência, caixas e "Não pertence?" ----------
   partes = um arquivo (tabela) por parte; a parte que tem a mesma assinatura de uma anterior "segue" a primeira (mesmo
   formato: não pergunta de novo, mas as linhas dela entram na planilha montada). Devolve uma resposta por parte (null nas
   que seguem) ou null (Cancelar). */
const isoDe = v => { try { return Core.dataISO(Core.t(v)) || ''; } catch (e) { return ''; } };
const tiraDp = s => String(s).replace(/:+$/, '').trim();
function telaColunas(entrada, edicao) {
  const partes = (Array.isArray(entrada) ? entrada : [entrada]).map((p, k) => Object.assign({ k, segue: -1 }, p));
  return new Promise(ok => {
    const d = $('#dlgCol'), f = $('#fCol'), lv = Core.cerebro.livro() || {};
    d.onclose = () => { if (!d.open) f.textContent = ''; };   // F-115: fechada, a tela não guarda a planilha montada (nem os valores do arquivo)
    const TIPOS_C = Object.keys(lv.tipos_de_campo || TIPO_INT), PAPEIS = Object.keys(lv.tipos_de_data || {});
    const lideres = partes.filter(P => P.segue < 0), varios = partes.length > 1;
    const abertas = {}, cacheIds = new Map(), cacheEx = new Map(), cacheIso = new Map();
    let ajustes = [];
    partes.forEach(P => {
      P.S = { hi: P.hi0, modo: edicao ? 'col' : jeitoDeMontar(P.rows, P.hi0, P.m0), escolhendo: false, idSel: -1, sitSel: -1 };
      if (P.segue < 0 && !edicao) {
        P.nomeRel = el('input', { type: 'text', maxlength: '200', value: (P.nome || P.arquivo.replace(/\.[^.]+$/, '')).slice(0, 200) });
        if (P.k === 0) P.nomeRel.id = 'colRel';
        P.nomeRel.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };   // Enter não fecha a janela sem resposta
      }
    });
    // valor "cru" da coluna (antes de "Não pertence?")
    const cru = (c, i) => Core.t(c.val0 ? c.val0(i) : c.val(i));
    const marcaMesmo = c => {   // caixas "Mesmo valor em todas as linhas" e "Quase vazios" (V2.4, req. 5 e 26)
      const tot = c.parte.M.total; let ch = 0, v0 = null, igual = true;
      for (let i = 0; i < tot; i++) { const v = Core.t(c.val(i)); if (!v) { igual = false; continue; } ch++; if (v0 === null) v0 = v; else if (v !== v0) igual = false; }
      c.mesmo = !c.vazia && tot >= 2 && igual && ch === tot; c.quase = !c.vazia && ch > 0 && ch / tot < 0.05;
    };
    const reinicia = P => {
      const m0 = P.S.hi === P.hi0 ? P.m0 : null;
      P.M = edicao ? colunasDaEdicao(P.rows, edicao) : P.S.modo === 'col' ? colunasDaTabela(P.rows, P.S.hi, m0, P.arquivo) : colunasDaFormula(P.rows, P.S.hi, P.m0, P);
      P.M.cols.forEach(c => { c.parte = P; c.np = { aberto: false, marcados: new Set() }; marcaMesmo(c); });
      if (edicao) { P.S.idSel = Math.max(0, edicao.cols.findIndex(x => x.t === 'codigo')); P.S.sitSel = edicao.cols.findIndex(x => x.t === 'situacao'); }
      else {
        const vis = P.M.cols.map((c, i) => [c, i]).filter(([c]) => !c.vazia);
        const id = vis.find(([c]) => c.tipo === ID_TIPO) || vis.find(([c]) => /^(COD|CODIGO|ID|NUMERO|NUM|NR|N|PROTOCOLO|PEDIDO|CHAMADO|REGISTRO|ORDEM)\b/.test(Core.norm(c.orig))) || vis[0] || P.M.cols.map((c, i) => [c, i]).find(([c]) => !c.oculta);
        P.S.idSel = id ? id[1] : 0;
        const sit = vis.find(([c, i]) => i !== P.S.idSel && c.tipo === 'Categoria' && /(SITUA|STATUS|ESTADO)/.test(Core.norm(c.orig)));
        P.S.sitSel = sit ? sit[1] : -1;
      }
      if (P.segue >= 0) { const L = partes[P.segue]; P.M.cols.forEach(c => { c.lider = L.M ? L.M.cols.find(x => !x.nova && x.orig === c.orig && (x.g || '') === (c.g || '')) || null : null; }); }
      cacheIds.clear(); cacheEx.clear(); cacheIso.clear();
    };
    partes.filter(P => P.segue < 0).forEach(reinicia); partes.filter(P => P.segue >= 0).forEach(reinicia);
    // ---- o mesmo registro nos outros arquivos (pelo identificador) ----
    const idDe = (P, i) => { const c = P.M.cols[P.S.idSel]; return c ? cru(c, i) : ''; };
    function mapaIds(Q, P) {   // registros de Q pela coluna de Q que mais tem os identificadores de P
      const k = P.k + '>' + Q.k; if (cacheIds.has(k)) return cacheIds.get(k);
      const ids = new Set(); for (let i = 0; i < P.M.total; i++) { const v = idDe(P, i); if (v) ids.add(v); }
      let best = null, bq = 0;
      const nq = Math.min(Q.M.total, AMOSTRA);   // F-112 (B-22): a coluna-identificador se escolhe pela amostra, como o cruzamento
      Q.M.cols.forEach(c => {
        if (c.vazia || c.nova) return;
        const vistos = new Set(); for (let j = 0; j < nq; j++) { const v = cru(c, j); if (v && ids.has(v)) vistos.add(v); }
        if (vistos.size > bq) { bq = vistos.size; best = c; }
      });
      let r = null;
      if (best && bq >= Math.min(3, ids.size)) { const idx = new Map(); for (let j = 0; j < Q.M.total; j++) { const v = cru(best, j); if (v && !idx.has(v)) idx.set(v, j); } r = { col: best, idx, comuns: bq }; }
      cacheIds.set(k, r); return r;
    }
    const registroEm = (Q, P, i) => { const mp = mapaIds(Q, P), v = idDe(P, i); return mp && v && mp.idx.has(v) ? mp.idx.get(v) : -1; };
    // ---- CA-332: cruzamento. Grupo de um arquivo igual (≥ 80% dos registros que aparecem nos dois) a um grupo com nome de um arquivo anterior ----
    function cruzar() {
      lideres.forEach(P => P.M.cols.forEach(c => { c.cruz = null; }));
      lideres.forEach((Pk, a) => {
        if (!a) return;
        lideres.slice(0, a).forEach(Pj => {
          const mp = mapaIds(Pk, Pj); if (!mp) return;
          const pares = []; for (let i = 0; i < Pj.M.total && pares.length < AMOSTRA; i++) { const v = idDe(Pj, i);   // F-110 (M-9): no máximo AMOSTRA pares, não o arquivo inteiro
            if (v && mp.idx.has(v)) pares.push([i, mp.idx.get(v)]); }
          const M = pares.length; if (M < 3) return;
          const colsJ = Pj.M.cols.filter(c => !c.vazia && !c.oculta && !c.nova && !semNomeDe(c.orig)).map(c => [c, pares.map(([i]) => Core.norm(cru(c, i)))]);
          Pk.M.cols.forEach(cb => {
            if (cb.vazia || cb.oculta || cb.nova) return;
            const vb = pares.map(([, j]) => Core.norm(cru(cb, j)));
            colsJ.forEach(([ca, va]) => {
              let n = 0; for (let p = 0; p < M; p++) if (va[p] && va[p] === vb[p]) n++;
              if (n / M >= 0.8 && (!cb.cruz || n / M > cb.cruz.n / cb.cruz.m)) cb.cruz = { ca, n, m: M, P: Pj };
            });
          });
        });
      });
      lideres.forEach(P => P.M.cols.forEach(c => {
        if (!c.cruz || c.resp.tipo || c.resp.data) return;
        c.boca = SOZ; c.tipo = c.cruz.ca.tipo; c.papel = c.cruz.ca.papel;
        if (c.cruz.P.M.cols.indexOf(c.cruz.ca) === c.cruz.P.S.idSel) P.S.idSel = P.M.cols.indexOf(c);   // ⚖️ D-139: identificador igual = identificador
      }));
    }
    if (!edicao) cruzar();
    const aplicaNome = (c, v) => {
      v = Core.t(v);
      c.nomeAuto = false;
      if (!v) { c.nome = c.orig; c.expl = ''; c.digitado = false; return; }
      if (v.split(/\s+/).length > 6) { c.expl = v; c.nome = nomeCurto(v); } else { c.nome = v; c.expl = ''; }   // CA-327
      c.digitado = true;
    };
    const conceitoTxt = c => c.tipo === 'Data' && c.papel ? 'Data (' + papelTxt(c.papel) + ')' : c.tipo;
    const contraCruz = c => c.cruz && conceitoTxt(c) !== conceitoTxt(c.cruz.ca) ? c.orig + ' é igual a ' + c.cruz.ca.orig + ' (' + c.cruz.P.arquivo + ') em ' + c.cruz.n + ' de ' + c.cruz.m + ' registros, que está como ' + conceitoTxt(c.cruz.ca) + '.' : null;
    const escolheTipo = (c, t) => {
      c.tipo = t; c.resp.tipo = true;
      if (t === 'Data') { if (!c.papel) c.papel = c.cd ? c.cd.conceito : 'Outra'; } else { c.papel = null; c.pend = null; if (c.nomeAuto) { c.nome = c.orig; c.nomeAuto = false; } }
      if (t === ID_TIPO) c.parte.S.idSel = c.parte.M.cols.indexOf(c);
      const pc = contraCruz(c); c.pend = pc || (t === 'Data' ? c.pend : null); c.pendCruz = !!pc;
    };
    const escolhePapel = (c, p) => {
      c.tipo = 'Data'; c.papel = p; c.resp.tipo = c.resp.data = true;
      if (!c.digitado) { c.nome = papelTxt(p); c.nomeAuto = true; }
      const pc = contraCruz(c); c.pend = pc || contraProva(c.parte.M.cols, c, p); c.pendCruz = !!pc;
    };
    // ---- miniatura do registro inteiro (CA-330, CA-331, CA-334) ----
    const JANELA_COLS = 10;   // F-110 (M-9): a miniatura de tabela mostra só as colunas em volta da célula perguntada (±10); a lupa ve o resto da janela
    function trechoDe(Q, j, centro) {   // linhas do registro j de Q, no desenho original: { linhas: [[texto]], col0, cab, l0 }
      if (Q.S.modo === 'col' || edicao) {
        const row = (Q.M.corpo[j] || []).map(Core.t), nc = Math.max(row.length, Q.M.hdr.length);
        let a = 0, b = nc - 1;
        if (nc > 2 * JANELA_COLS + 1) { const m = Math.max(JANELA_COLS, Math.min(nc - 1 - JANELA_COLS, centro == null || centro < 0 ? JANELA_COLS : centro)); a = m - JANELA_COLS; b = m + JANELA_COLS; }
        return { linhas: [Array.from({ length: b - a + 1 }, (_, x) => row[a + x] || '')], cab: Array.from({ length: b - a + 1 }, (_, x) => Q.M.hdr[a + x] || ''), l0: -1, col0: a };
      }
      const lr = (Q.m0.linhas_do_registro || [])[j]; if (!lr) return { linhas: [], col0: 0, l0: 0 };
      let ls = Q.rows.slice(lr[0], Math.min(lr[1], lr[0] + 39) + 1).map(r => (r || []).map(Core.t));
      while (ls.length > 1 && !ls[ls.length - 1].some(Boolean)) ls.pop();
      let a = Infinity, b = -1; ls.forEach(r => r.forEach((x, y) => { if (x) { a = Math.min(a, y); b = Math.max(b, y); } }));
      if (b < 0) { a = 0; b = 0; }
      return { linhas: ls.map(r => Array.from({ length: b - a + 1 }, (_, y) => r[a + y] || '')), col0: a, l0: lr[0] };
    }
    function celulasDe(c, i) {   // posições "linha,coluna" (no arquivo) da célula perguntada no registro i
      const P = c.parte, s = new Set(), base = c.de || c;
      if (P.S.modo === 'col' || edicao) { s.add('-1,' + base.j); return s; }
      if (!base._porReg) { base._porReg = new Map(); const g = (P.m0.grupos || []).find(x => x.nome === base.g); (g ? g.cel : []).forEach(x => { if (x[1] == null) return; if (!base._porReg.has(x[0])) base._porReg.set(x[0], []); base._porReg.get(x[0]).push(x); }); }
      (base._porReg.get(i) || []).forEach(x => { if (!c.nova || c.vals.has(Core.t(x[3]))) s.add((x[1] - 1) + ',' + (x[2] - 1)); });
      return s;
    }
    function folhaDe(Q, j, marcar, verdeIso, centro) {   // <table> do registro; marcar = Set de posições; verdeIso = data a pintar de verde
      const tr = trechoDe(Q, j, centro); let achou = 0;
      const tb = el('tbody', null, tr.linhas.map((r, li) => el('tr', null, r.map((x, y) => {
        const pos = (tr.l0 < 0 ? -1 : tr.l0 + li) + ',' + (tr.col0 + y), td = el('td');
        const igual = verdeIso && x && isoDe(x) === verdeIso;
        if (marcar && marcar.has(pos)) { const mk = el('mark', { text: x, 'aria-current': 'true' }); td.append(mk); td._mk = mk; }
        else { td.textContent = x; if (igual) { td.className = 'igual'; achou++; } }
        return td;
      }))));
      const t = el('table', { class: 'miniTab' }, tr.cab ? el('thead', null, el('tr', null, tr.cab.map(h => el('th', { 'data-rot': h })))) : null, tb);
      return { t, achou };
    }
    const nomeRegistro = (P, i) => { const c = P.M.cols[P.S.idSel], v = idDe(P, i); return c && v && !semNomeDe(c.orig) ? tiraDp(c.orig) + ' ' + v : 'Registro ' + (i + 1); };
    // F-110 (M-9): os exemplos de cada coluna ficam guardados e só se refazem quando muda o que eles usam (identificador de qualquer
    // arquivo, cabeçalho, tipo, "Não pertence?"); antes eram refeitos a cada clique, varrendo até 3.000 registros por coluna de data
    const EXAMINA = 400;
    const chaveEx = c => partes.map(Q => Q.S.hi + '|' + Q.S.modo + '|' + Q.S.idSel + '|' + Q.M.total).join(';') + '#' + c.tipo + '#' + (c.nova ? [...c.vals].join('\u0001') : '') + '#' + (c.np ? c.np.marcados.size : 0);
    function exemplosDe(c) {
      const k = chaveEx(c), g = cacheEx.get(c);
      if (g && g.k === k) return g.r;
      const r = exemplosDe0(c); cacheEx.set(c, { k, r }); return r;
    }
    function isosDe(Q, j) {   // quantas vezes cada data (ISO) aparece no registro j de Q; uma vez por registro, para todas as colunas
      const k = Q.k + ':' + j; let m = cacheIso.get(k);
      if (!m) { m = new Map(); trechoDe(Q, j).linhas.forEach(r => r.forEach(x => { const d = x ? isoDe(x) : ''; if (d) m.set(d, (m.get(d) || 0) + 1); })); cacheIso.set(k, m); }
      return m;
    }
    function exemplosDe0(c) {   // V2.4: 3 por pergunta; primeiro os que desempatam (a data bate com uma só data do outro arquivo)
      const P = c.parte, tot = P.M.total, outras = partes.filter(Q => Q !== P), ehData = c.tipo === 'Data';
      const A = [], B = [], R = [];
      for (let i = 0; i < tot && i < EXAMINA && (A.length < 2 || B.length < 1 || R.length < 3); i++) {
        const v = Core.t(c.val(i)); if (!v) continue;
        if (!outras.length) { R.push(i); if (R.length >= 3) break; continue; }
        let ausente = false, bate = false; const iso = ehData ? isoDe(v) : '';
        outras.forEach(Q => {
          const j = registroEm(Q, P, i); if (j < 0) { ausente = true; return; }
          if (iso && isosDe(Q, j).get(iso) === 1) bate = true;
        });
        (bate ? A : ausente ? B : R).push(i);
      }
      const esc = A.slice(0, 2).concat(B.slice(0, 1));
      R.concat(A, B).forEach(i => { if (esc.length < 3 && esc.indexOf(i) < 0) esc.push(i); });
      return esc.sort((x, y) => x - y);
    }
    function miniatura(c, i) {
      const P = c.parte, v = Core.t(c.val(i)), iso = c.tipo === 'Data' ? isoDe(v) : '';
      const folha = el('div', { class: 'miniFolha', 'aria-label': 'Folha' }), vista = el('div', { class: 'miniVista' }, folha);
      const meu = folhaDe(P, i, celulasDe(c, i), null, (c.de || c).j), outrasPartes = [];
      let verde = 0;
      partes.forEach(Q => {
        if (Q === P) return;
        const j = registroEm(Q, P, i);
        if (j < 0) { outrasPartes.push(el('div', { class: 'miniParte' }, el('p', { class: 'miniArq', text: Q.arquivo }), el('p', { class: 'miniFalta', text: 'Este registro não aparece em ' + Q.arquivo + '.' }))); return; }
        let centroQ = -1;   // outro arquivo: em volta da coluna que tem a data igual; senão, em volta da coluna do identificador
        if (iso && Q.S.modo === 'col') centroQ = (Q.M.corpo[j] || []).findIndex(x => x && isoDe(x) === iso);
        if (centroQ < 0) { const mp = mapaIds(Q, P); centroQ = mp && mp.col ? mp.col.j : -1; }
        const o = folhaDe(Q, j, null, iso, centroQ); verde += o.achou;
        outrasPartes.push(el('div', { class: 'miniParte' }, el('p', { class: 'miniArq', text: Q.arquivo }), o.t));
      });
      if (verde) meu.t.querySelectorAll('mark').forEach(m => { if (isoDe(m.textContent) === iso) m.className = 'igual'; });
      folha.append(el('div', { class: 'miniParte' }, varios ? el('p', { class: 'miniArq', text: P.arquivo }) : null, meu.t), ...outrasPartes);
      const z = { k: 1, k0: 1, x: 0, y: 0 }, aplica = () => { folha.style.transform = 'translate(' + z.x + 'px,' + z.y + 'px) scale(' + z.k + ')'; };
      const encaixa = () => {
        const w = folha.offsetWidth, h = folha.offsetHeight, vw = vista.clientWidth; if (!w || !vw) return false;
        z.k0 = Math.min(1, vw / w, 220 / h); z.k = z.k0; z.x = 0; z.y = 0; vista.style.height = Math.max(120, Math.ceil(h * z.k0) + 2) + 'px'; aplica(); return true;
      };
      const lupa = f2 => { const cx = vista.clientWidth / 2, cy = vista.clientHeight / 2, k = Math.max(z.k0 / 2, Math.min(z.k0 * 8, z.k * f2)); z.x = cx - (cx - z.x) * k / z.k; z.y = cy - (cy - z.y) * k / z.k; z.k = k; aplica(); };
      let arr = null;
      vista.onpointerdown = e => { arr = { px: e.clientX, py: e.clientY, x: z.x, y: z.y }; try { vista.setPointerCapture(e.pointerId); } catch (x) { /* sem captura */ } e.preventDefault(); };
      vista.onpointermove = e => { if (!arr) return; z.x = arr.x + e.clientX - arr.px; z.y = arr.y + e.clientY - arr.py; aplica(); };
      vista.onpointerup = vista.onpointercancel = () => { arr = null; };
      ajustes.push(encaixa);
      return el('div', { class: 'mini', role: 'group', 'aria-label': 'Registro inteiro' },
        el('div', { class: 'miniBar' }, el('b', { text: nomeRegistro(P, i) }),
          el('button', { type: 'button', text: '🔍+', title: 'Aproximar', onclick: () => lupa(1.5) }),
          el('button', { type: 'button', text: '🔍−', title: 'Afastar', onclick: () => lupa(1 / 1.5) }),
          el('button', { type: 'button', text: 'Ver o registro inteiro', onclick: () => encaixa() })), vista);
    }
    const exemplos = c => c.parte.M.total ? el('div', { class: 'miniLista' }, exemplosDe(c).map(i => miniatura(c, i))) : null;
    // ---- "Não pertence?" (V2.4, req. 3) ----
    function valoresDe(c) {   // valores diferentes do grupo (com os arquivos que seguem), os de formato raro primeiro
      const P = c.parte, cont = new Map(), mas = new Map(), forma = v => v.replace(/\p{L}+/gu, 'a').replace(/\d+/g, '9');
      const junta = (cc, tot) => { for (let i = 0; i < tot; i++) { const v = Core.t(cc.val(i)); if (v) cont.set(v, (cont.get(v) || 0) + 1); } };
      junta(c, P.M.total);
      partes.forEach(Q => { if (Q.segue === P.k) Q.M.cols.forEach(x => { if (x.lider === c) junta(x, Q.M.total); }); });
      cont.forEach((q, v) => { const k = forma(v); mas.set(k, (mas.get(k) || 0) + q); });
      return Array.from(cont.keys()).sort((a, b) => mas.get(forma(a)) - mas.get(forma(b)) || (a < b ? -1 : 1)).slice(0, 300);
    }
    function separa(c, para, redesenha) {
      const P = c.parte, vals = new Set(c.np.marcados);
      if (!c.val0) { c.val0 = c.val; c.fora = new Set(); c.val = i => { const v = c.val0(i); return c.fora.has(Core.t(v)) ? '' : v; }; }
      vals.forEach(v => c.fora.add(v));
      if (para) {
        if (!para.val0) { para.val0 = para.val; para.junta = []; para.val = i => { const vs = [Core.t(para.val0(i))]; para.junta.forEach(([o, s]) => { const v = Core.t(o.val0(i)); if (s.has(v)) vs.push(v); }); return vs.filter(Boolean).join('; '); }; }
        para.junta.push([c, vals]);
      } else {
        const ms = { registros: P.M.total, datas: [], grupos: [], rotulos_de_coluna: [] }, nome = 'Separado de ' + tiraDp(c.nome);
        const am = []; for (let i = 0; i < P.M.total && am.length < AMOSTRA; i++) { const v = Core.t(c.val0(i)); am.push([vals.has(v) ? v : '']); }
        ms.grupos.push(grupoDaColuna(nome, am, 0, 0));
        const cs = pensarSeguro(ms), nc = colunaNova({ orig: nome, nova: true, de: c, vals, mapa: null, ct: cs.find(x => x.parte === 'tipo'), val: i => { const v = Core.t(c.val0(i)); return vals.has(v) ? v : ''; } });
        nc.boca = AJU; nc.parte = P; nc.np = { aberto: false, marcados: new Set() }; P.M.cols.push(nc); marcaMesmo(nc);
      }
      c.np = { aberto: false, marcados: new Set() }; marcaMesmo(c); if (para) marcaMesmo(para);
      redesenha();
    }
    function naoPertence(c, redesenha) {
      const decide = el('div', { class: 'npDecide' }), P = c.parte;
      const outras = P.M.cols.filter(x => x !== c && !x.vazia && !x.oculta && !x.tirada);
      const atualiza = () => {
        decide.textContent = ''; if (!c.np.marcados.size) return;
        const forma = v => v.replace(/\p{L}+/gu, 'a').replace(/\d+/g, '9'), fm1 = new Set(Array.from(c.np.marcados).map(forma));
        let X = null, bx = -1;
        outras.forEach(o => { let q = 0; for (let i = 0; i < Math.min(P.M.total, 500); i++) { const v = Core.t(o.val(i)); if (v && fm1.has(forma(v))) q++; } if (q > bx) { bx = q; X = o; } });
        decide.append(el('p', { text: 'O que você marcou vai para o grupo ' + (X ? X.nome : 'novo') + ' ou para um grupo novo?' }),
          el('div', { class: 'row' }, X ? el('button', { type: 'button', text: 'Para o grupo ' + X.nome, onclick: () => separa(c, X, redesenha) }) : null,
            el('button', { type: 'button', text: 'Grupo novo', onclick: () => separa(c, null, redesenha) })));
      };
      const box = el('div', { class: 'np', role: 'group', 'aria-label': 'Valores de ' + c.nome },
        el('p', { class: 'muted', text: 'Marque os valores que não pertencem a ' + c.nome + '.' }),
        el('div', { class: 'npLista' }, valoresDe(c).map(v => { const cb = el('input', { type: 'checkbox' }); cb.checked = c.np.marcados.has(v); cb.onchange = () => { if (cb.checked) c.np.marcados.add(v); else c.np.marcados.delete(v); atualiza(); }; return el('label', { class: 'chk' }, cb, v); })), decide);
      atualiza();
      return box;
    }
    const pergunta = (c, redesenha) => {
      const sug = c.cd && (c.cd.boca === AJU || !c.ct || c.ct.boca === SOZ) ? c.cd : c.ct;
      const X = sug ? (sug.parte === 'data' ? papelTxt(sug.conceito) : sug.conceito) : 'Texto';
      const kids = [el('p', { text: 'Parece ' + X + ', porque ' + provaCurta(sug) + '. Confere?' }), exemplos(c),
        el('div', { class: 'row' },
          el('button', { type: 'button', text: 'Sim', 'aria-pressed': String(!c.opcoes && (c.resp.tipo || c.resp.data)), onclick: () => {
            if (c.ct) { c.tipo = c.ct.conceito; c.resp.tipo = true; }
            if (c.cd && c.tipo === 'Data') { c.papel = c.cd.conceito; c.resp.data = true; }
            if (c.nomeAuto) { c.nome = c.tipo === 'Data' && c.papel && semNomeDe(c.orig) ? papelTxt(c.papel) : c.orig; c.nomeAuto = c.nome !== c.orig; }
            if (c.tipo === ID_TIPO) c.parte.S.idSel = c.parte.M.cols.indexOf(c);
            c.pend = null; c.opcoes = false; redesenha();
          } }),
          el('button', { type: 'button', text: 'Não, é…', 'aria-expanded': String(c.opcoes), onclick: () => { c.opcoes = !c.opcoes; redesenha(); } }))];
      if (c.opcoes) {
        kids.push(el('div', { class: 'opc', role: 'group', 'aria-label': 'Tipo de campo' }, el('span', { class: 'muted', text: 'Tipo: ' }),
          TIPOS_C.map(t => el('button', { type: 'button', text: t, 'aria-pressed': String(c.tipo === t), onclick: () => { escolheTipo(c, t); redesenha(); } }))));
        if (c.tipo === 'Data') kids.push(el('div', { class: 'opc', role: 'group', 'aria-label': 'Qual data é' }, el('span', { class: 'muted', text: 'Qual data é: ' }),
          PAPEIS.map(p => el('button', { type: 'button', text: papelTxt(p), 'aria-pressed': String(c.papel === p), onclick: () => { escolhePapel(c, p); redesenha(); } }))));
      }
      if (c.pend) kids.push(el('div', { class: 'pend', role: 'alert' }, el('p', null, el('b', { text: 'Quer manter mesmo assim?' })), el('p', { class: 'muted', text: c.pend }),
        el('div', { class: 'row' },
          el('button', { type: 'button', text: 'Manter minha resposta', onclick: () => { c.pend = null; c.pendCruz = false; redesenha(); } }),
          el('button', { type: 'button', text: 'Usar a sugestão', onclick: () => {
            if (c.pendCruz) { c.tipo = c.cruz.ca.tipo; c.papel = c.cruz.ca.papel; } else c.papel = c.cd.conceito;
            if (c.nomeAuto) c.nome = c.papel ? papelTxt(c.papel) : c.orig; c.pend = null; c.pendCruz = false; redesenha();
          } }))));
      const campo = el('input', { type: 'text', value: c.nome, maxlength: '200', 'data-f': 'nome' + c.parte.k + '_' + c.parte.M.cols.indexOf(c) });
      if (c.fixo) campo.readOnly = true;
      campo.onchange = () => { aplicaNome(c, campo.value); redesenha(); };
      campo.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); campo.onchange(); } };
      kids.push(el('label', { class: 'f' }, 'Entra na planilha como:', campo));
      if (c.expl) kids.push(el('p', { class: 'muted', text: 'Explicação: ' + c.expl }));
      return el('div', { class: 'perg' }, kids);
    };
    const chaveDe = c => Core.norm(Core.t(c.nome) || c.orig) || ('#' + c.orig);
    const monta = () => {
      const topo = d.scrollTop, foco = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-f');
      const redesenha = monta;
      ajustes = [];
      f.textContent = '';
      lideres.forEach(P => P.M.cols.forEach(c => { if (c.cruz && !c.resp.tipo && !c.resp.data) { c.tipo = c.cruz.ca.tipo; c.papel = c.cruz.ca.papel; } }));   // o cruzado acompanha o outro
      partes.forEach(P => { if (P.segue >= 0) P.M.cols.forEach(c => { if (c.lider) { c.tirada = c.lider.tirada; c.nome = c.lider.nome; } }); });
      const C = [].concat(...lideres.map(P => P.M.cols)), tiradas = C.filter(c => c.tirada && !c.oculta);
      const arqs = partes.map(P => P.arquivo).join(', ');
      f.append(el('h3', { text: 'Esta coluna é o quê?' }), botaoInfo('Esta coluna é o quê?', { oque: 'Antes de guardar, o programa mostra a planilha que vai montar com o seu arquivo e o que entendeu de cada coluna.', como: '1. Olhe a planilha montada no alto. 2. Confira “Já identifiquei sozinho” (Corrigir, se precisar). 3. Responda “Preciso da sua ajuda” com Sim ou Não, é…; o registro inteiro aparece embaixo da pergunta (🔍+ aproxima, arraste para andar). 4. O × tira uma coluna. 5. Toque em Confirmar.', ex: 'Uma coluna de datas: “Parece Abertura / pedido”. Se for a data da compra, toque em Não, é… e escolha Compra de material.' }),
        el('p', { class: 'muted', text: edicao ? 'Formato lembrado: ' + edicao.conjunto + '. A planilha mostra os registros já guardados. Os nomes ficam como estão; dá para trocar o tipo e tirar colunas.' : (varios ? 'Arquivos: ' : 'Arquivo: ') + arqs + '. Confira o que o programa entendeu. A planilha abaixo é como os dados vão entrar; embaixo dela, o que eu identifiquei sozinho e onde preciso da sua ajuda. Você só faz isso uma vez por formato.' }));
      if (!edicao) lideres.forEach(P => f.append(el('label', { class: 'f' }, lideres.length > 1 ? 'Nome do relatório (' + P.arquivo + ')' : 'Nome do relatório', P.nomeRel)));
      const branco = partes.reduce((a, P) => a + (P.M.branco || 0), 0);
      if (branco > 0) f.append(el('p', { class: 'muted', id: 'colBranco', text: branco + (branco === 1 ? ' linha em branco será deixada de fora.' : ' linhas em branco serão deixadas de fora.') }));
      f.append(el('section', { 'aria-label': 'Colunas tiradas', class: 'colTir' }, el('h4', { text: 'Colunas tiradas' }),
        tiradas.length ? el('ul', null, tiradas.map(c => el('li', null, el('span', { text: c.nome + (c.nome !== c.orig ? ' (' + c.orig + ')' : '') + ' ' }),
          el('button', { type: 'button', text: 'Voltar', onclick: () => { c.tirada = false; redesenha(); } })))) : el('p', { class: 'muted', text: 'Nenhuma.' })));
      // planilha montada: as colunas de todos os arquivos, juntas pelo nome (mesmo nome = mesma coluna)
      const plan = [];
      C.forEach(c => { if (c.oculta || c.tirada) return; const k = chaveDe(c); let x = plan.find(y => y.k === k); if (!x) plan.push(x = { k, nome: c.nome, origs: [], cs: [], expl: c.expl }); x.cs.push(c); if (x.origs.indexOf(c.orig) < 0) x.origs.push(c.orig); });
      { // V2.16 (F-115): a planilha montada já sai na ordem automática (código, datas na ordem natural, resto, mais vazias no fim)
        const cheio = c => { if (c._chV !== c.val) { const tot = c.parte.M.total, k = Math.max(1, Math.ceil(tot / 1000)); let ch = 0, n = 0; for (let i = 0; i < tot; i += k) { n++; if (Core.t(c.val(i))) ch++; } c._ch = n ? ch / n : 1; c._chV = c.val; } return c._ch; };   // amostra de até 1000 linhas
        const ehCod = c => c.parte.M.cols[c.parte.S.idSel] === c;
        const ix = Core.ordemColunas(plan.map(x => { const c = x.cs[0]; return { n: x.nome, t: x.cs.some(ehCod) ? 'codigo' : TIPO_INT[c.tipo] === 'data' ? 'data' : 'texto', papel: c.papel || null, cheio: cheio(c) }; }));
        const ord = ix.map(i => plan[i]); plan.length = 0; ord.forEach(x => plan.push(x));
      }
      const total = partes.reduce((a, P) => a + P.M.total, 0), linhas = [];
      partes.forEach(P => { for (let i = 0; i < P.M.total && linhas.length < 10; i++) linhas.push(plan.map(x => { const c = P.segue < 0 ? x.cs.find(y => y.parte === P) : P.M.cols.find(y => y.lider && x.cs.indexOf(y.lider) >= 0); return c ? c.val(i) : ''; })); });
      f.append(el('section', { 'aria-label': 'Planilha montada' }, el('h4', { text: 'Planilha montada' }),
        el('p', { class: 'muted', text: total ? 'As ' + linhas.length + ' primeiras de ' + total + (total === 1 ? ' linha' : ' linhas') + ', como vão entrar. Passe o mouse no título para ver o nome no arquivo.' : 'Nenhuma linha com dados.' }),
        el('div', { class: 'tw', style: 'max-height:40vh;overflow:auto;margin:6px 0' }, el('table', { id: 'colPlan' },
          el('thead', null, el('tr', null, plan.map(x => el('th', { scope: 'col', title: 'No arquivo: ' + x.origs.join(' / ') + (x.expl ? '\n' + x.expl : '') }, x.nome,
            el('button', { type: 'button', class: 'tirar', 'aria-label': 'Tirar ' + x.nome, title: 'Tirar da planilha', onclick: () => { x.cs.forEach(c => { c.tirada = true; }); redesenha(); } }))))),
          el('tbody', null, linhas.map(r => el('tr', null, r.map(v => el('td', { text: v })))))))));
      const item = c => {
        const li = el('li', { class: 'colItem' + (c.tirada ? ' tirada' : '') }), arq = lideres.length > 1 ? ' · ' + c.parte.arquivo : '';
        if (c.boca === SOZ) {
          li.append(el('p', null, el('b', { text: c.orig }), ' = ' + conceitoTxt(c) + (c.nome !== c.orig ? ' · entra como “' + c.nome + '”' : '') + (c.tirada ? ' · tirada da planilha' : '') + arq),
            el('p', { class: 'muted', text: 'Porque ' + (c.cruz && !c.resp.tipo && !c.resp.data ? 'é igual a ' + c.cruz.ca.orig + ' em ' + c.cruz.n + ' de ' + c.cruz.m + ' registros que aparecem nos dois arquivos' : provaCurta(c.cd && c.tipo === 'Data' ? c.cd : c.ct)) + '.' }));
        } else li.append(el('p', null, el('b', { text: c.orig }), (c.resp.tipo || c.resp.data ? ' = ' + conceitoTxt(c) : '') + (c.nome !== c.orig ? ' · entra como “' + c.nome + '”' : '') + (c.tirada ? ' · tirada da planilha' : '') + arq));
        // CA-333: mesma informação (cruzamento) com nome ou tipo diferente no outro relatório
        if (c.cruz) {
          const ca = c.cruz.ca, difs = [];
          if (chaveDe(c) !== chaveDe(ca)) difs.push('chamou de ' + ca.nome);
          if (conceitoTxt(c) !== conceitoTxt(ca)) difs.push('tratou como ' + conceitoTxt(ca));
          if (difs.length) li.append(el('div', { class: 'consist' }, el('p', { text: 'No outro relatório você ' + difs.join(' e ') + '. Usar o mesmo?' }),
            el('button', { type: 'button', text: 'Usar o mesmo', onclick: () => { c.nome = ca.nome; c.expl = ca.expl; c.digitado = true; c.nomeAuto = false; c.tipo = ca.tipo; c.papel = ca.papel; c.pend = null; redesenha(); } })));
        }
        if (c.corrs && c.corrs.length) li.append(...corrigiSozinho(c, k => { const P = c.parte; P.desfeitas = (P.desfeitas || []).concat([k.chave]); reinicia(P); cruzar(); redesenha(); }));
        if (c.boca === SOZ && !c.aberta) li.append(el('button', { type: 'button', text: 'Corrigir', onclick: () => { c.aberta = true; redesenha(); } }));
        else li.append(pergunta(c, redesenha));
        if (!edicao) {
          li.append(el('button', { type: 'button', text: 'Não pertence?', 'aria-expanded': String(c.np.aberto), onclick: () => { c.np.aberto = !c.np.aberto; c.np.marcados = new Set(); redesenha(); } }));
          if (c.np.aberto) li.append(naoPertence(c, redesenha));
        }
        return li;
      };
      const lista = (rot, boca) => { const cs = C.filter(c => c.boca === boca); return el('section', { 'aria-label': rot, class: 'colLista' }, el('h4', { text: rot + ' (' + cs.length + ')' }), cs.length ? el('ul', null, cs.map(item)) : el('p', { class: 'muted', text: 'Nenhuma coluna.' })); };
      f.append(lista(SOZ, SOZ), lista(AJU, AJU));
      // caixas que abrem para baixo (V2.4, req. 5 e 26)
      const caixa = (rot, cs, txt) => {
        if (!cs.length) return;
        const mk = 'm_' + rot, det = el('details', { 'aria-label': rot, class: 'fbox colVaz' }, el('summary', { text: rot + ' (' + cs.length + ')' }), el('p', { class: 'muted', text: txt }),
          cs.map(c => { const cb = el('input', { type: 'checkbox' }); cb.checked = !!c[mk]; cb.onchange = () => { c[mk] = cb.checked; }; return el('label', { class: 'chk' }, cb, ' ' + c.nome + (c.tirada ? ' (tirada)' : '')); }),
          el('div', { class: 'row' }, el('button', { type: 'button', text: 'Selecionar todas', onclick: () => { cs.forEach(c => { c[mk] = true; }); redesenha(); } }),
            el('button', { type: 'button', text: 'Excluir', onclick: () => { cs.forEach(c => { if (c[mk]) { c.tirada = true; c[mk] = false; } }); redesenha(); } })));
        det.open = !!abertas[rot]; det.ontoggle = () => { abertas[rot] = det.open; };
        f.append(det);
      };
      caixa('Vazias ou só sujeira', C.filter(c => c.vazia && !c.oculta), 'Colunas só com traço, asterisco, pontuação, um caractere repetido ou nada. Marque e toque em Excluir para tirá-las da planilha.');
      caixa('Mesmo valor em todas as linhas', C.filter(c => c.mesmo && !c.oculta), 'Colunas que têm o mesmo valor em todos os registros: não separam nada. Marque e toque em Excluir para tirá-las da planilha.');
      caixa('Quase vazios', C.filter(c => c.quase && !c.oculta), 'Colunas preenchidas em menos de 5% dos registros. Marque e toque em Excluir para tirá-las da planilha.');
      const erro = el('p', { class: 'muted', role: 'alert' });
      lideres.forEach(P => {
        if (edicao) return;
        const sfx = lideres.length > 1 ? ' (' + P.arquivo + ')' : '', S = P.S, prim = P.k === 0;
        f.append(el('div', { class: 'row' }, el('button', { type: 'button', id: prim ? 'colCab' : null, text: 'O cabeçalho está em outra linha' + sfx, onclick: () => { S.escolhendo = !S.escolhendo; redesenha(); } }),
          el('button', { type: 'button', id: prim ? 'colSemCab' : null, text: 'O arquivo não tem cabeçalho' + sfx, onclick: () => { S.hi = -1; S.modo = 'col'; S.escolhendo = false; reinicia(P); cruzar(); redesenha(); } })));
        if (S.escolhendo) {
          const nc = maxPor(P.rows.slice(0, 60), r => r.length, 1);
          f.append(el('p', { class: 'muted', text: 'Toque na linha que tem os títulos das colunas' + sfx + '.' }), el('div', { class: 'tw', style: 'max-height:30vh;overflow:auto' }, el('table', { id: prim ? 'colLinhas' : null }, el('tbody', null,
            P.rows.slice(0, 15).map((r, i) => el('tr', { class: i === S.hi ? 'sel' : '', tabindex: 0, onclick: () => { S.hi = i; S.modo = 'col'; S.escolhendo = false; reinicia(P); cruzar(); redesenha(); } },
              el('td', { text: 'linha ' + (i + 1) }), Array.from({ length: nc }, (_, j) => el('td', { text: Core.t(r[j]).slice(0, 30) }))))))));
        }
      });
      lideres.forEach(P => {
        const S = P.S, sfx = lideres.length > 1 ? ' (' + P.arquivo + ')' : '', prim = P.k === 0;
        const visiveis = P.M.cols.map((c, i) => [c, i]).filter(([c]) => !c.oculta && !c.nova);
        const ops = () => visiveis.map(([c, i]) => el('option', { value: String(i), text: c.nome }));
        const selCod = el('select', { id: prim ? 'colId' : null, 'aria-label': 'Qual coluna identifica cada linha?' + sfx }, ops()); selCod.value = String(S.idSel); selCod.onchange = () => { S.idSel = +selCod.value; cacheIds.clear(); };
        const selSit = el('select', { id: prim ? 'colSit' : null, 'aria-label': 'Qual coluna mostra o andamento?' + sfx }, el('option', { value: '-1', text: '(nenhuma)' }), ops()); selSit.value = String(S.sitSel); selSit.onchange = () => { S.sitSel = +selSit.value; };
        f.append(el('div', { class: 'grid2' }, el('label', { class: 'f' }, 'Qual coluna identifica cada linha? (obrigatório; o número do pedido, por exemplo)' + sfx, selCod), el('label', { class: 'f' }, 'Qual coluna mostra o andamento? (se houver: aberto, entregue, cancelado)' + sfx, selSit)));
      });
      f.append(erro, el('div', { class: 'row' },
        el('button', { class: 'prim', type: 'button', id: 'colOk', text: 'Confirmar', onclick: () => {
          for (const P of lideres) {
            const Cp = P.M.cols, ic = P.S.idSel, is = P.S.sitSel, sfx = lideres.length > 1 ? ' (' + P.arquivo + ')' : '';
            if (!Cp[ic] || Cp[ic].tirada || (P.S.modo === 'formula' && !Cp[ic].g)) { erro.textContent = 'A coluna que identifica cada linha precisa aparecer' + sfx + '. Toque em Voltar nela (em Colunas tiradas) ou escolha outra.'; return; }
            if (is === ic) { erro.textContent = 'A coluna do andamento precisa ser diferente da que identifica cada linha' + sfx + '.'; return; }
          }
          if (C.some(c => c.pend)) { erro.textContent = 'Responda “Quer manter mesmo assim?” antes de confirmar.'; return; }
          d.close();
          ok(partes.map(P => {
            if (P.segue >= 0) return null;
            const S = P.S, Cp = P.M.cols, ic = S.idSel, is = S.sitSel, modoF = S.modo === 'formula', usados = {};
            const tipoDe = (c, i) => c.tirada || c.oculta ? 'ignorar' : i === ic ? 'codigo' : i === is ? 'situacao' : c.tipo === ID_TIPO ? 'texto' : (TIPO_INT[c.tipo] || 'texto');
            const nomes = Cp.map(c => { let n = Core.t(c.nome) || c.orig; const b = n; let k = 2; while (usados[n.toLowerCase()]) n = b + ' ' + k++; usados[n.toLowerCase()] = 1; return n; });
            const reais = Cp.map((c, i) => [c, i]).filter(([c]) => !c.nova && (!modoF || c.g));
            const cols = reais.map(([c, i]) => modoF ? { n: edicao ? c.orig : nomes[i], t: tipoDe(c, i), g: c.g || '' } : { n: edicao ? c.orig : nomes[i], t: tipoDe(c, i) });
            if (edicao) return { cols };
            const pos = c => reais.findIndex(([x]) => x === c), ext = [];   // "Não pertence?" vale para esta importação (⚖️ D-141)
            Cp.forEach((c, i) => { if (c.nova && pos(c.de) >= 0) ext.push({ n: nomes[i], t: c.tirada ? 'ignorar' : (TIPO_INT[c.tipo] || 'texto'), de: pos(c.de), vals: c.vals }); });
            Cp.forEach(c => { if (c.junta && pos(c) >= 0) c.junta.forEach(([o, s]) => { if (pos(o) >= 0) ext.push({ de: pos(o), vals: s, para: pos(c) }); }); });
            Cp.forEach(c => { if (c.fora && pos(c) >= 0 && !Cp.some(x => x.nova && x.de === c) && !Cp.some(x => x.junta && x.junta.some(([o]) => o === c))) ext.push({ de: pos(c), vals: c.fora, para: -1 }); });
            // F-110 (nota da F-98): na tela única o "arquivo do momento" são todos os do envio; célula de VALOR dos outros arquivos também veta a palavra
            const celulasDosOutros = P => partes.filter(Q => Q !== P && !edicao).reduce((a, Q) => a.concat(Q.S.modo === 'formula' ? valoresDosRegistros(Q.m0) : Q.rows.filter((r, i) => i !== Q.hi0 && i !== Q.S.hi)), []);
            const nomeF = (Core.t(P.nomeRel.value) || 'Relatório').slice(0, 200);
            // B-17: a memória só aprende depois que a importação for aceita (quem chama roda `ensina`). B-16: cabeçalho escolhido à mão não ensina.
            // Jeito ficha: as "palavras de célula" são só as células de VALOR do arquivo inteiro (registros da fórmula), nunca os rótulos (D-134).
            const ensina = S.hi === P.hi0 || modoF ? mFull => aprenderDaTela(Cp, P.arquivo, (modoF ? valoresDosRegistros(mFull) : P.rows.filter((r, i) => i !== P.hi0 && i !== S.hi)).concat(celulasDosOutros(P))) : null;
            // F-127: correção desfeita de rótulo (tipo nome) vira aprendizado só depois que a importação for aceita (B-17)
            const desfTxt = modoF ? (P.corrTodas || []).filter(k => k.tipo === 'nome' && (P.desfeitas || []).indexOf(k.chave) >= 0).map(k => k.nome) : [];
            const ensina2 = desfTxt.length ? async mFull => { if (ensina) await ensina(mFull); await aprenderRotulos(desfTxt); } : ensina;
            return modoF ? { conjunto: nomeF, cols, modo: 'formula', ensina: ensina2, ext, corr: { desfeitas: (P.desfeitas || []).slice() } } : { conjunto: nomeF, cols, hi: S.hi, branco: P.M.branco, ensina, ext };
          }));
        } }),
        el('button', { type: 'button', text: 'Cancelar', onclick: () => { d.close(); ok(null); } })));
      d.scrollTop = topo;
      if (foco) { const x = f.querySelector('[data-f="' + foco + '"]'); if (x) x.focus(); }
      if (d.open) encaixar();
    };
    const encaixar = () => { const a = ajustes; ajustes = []; a.forEach(fn => { if (!fn()) ajustes.push(fn); }); };
    monta(); d.oncancel = () => ok(null); if (!d.open) d.showModal(); encaixar();
  });
}
/* ---- leitores por tipo (etapa 7a): cada um devolve [{nome, rows}] ---- */
const EXTS = ['csv', 'txt', 'tsv', 'xlsx', 'xls', 'ods', 'json', 'xml', 'pdf', 'zip', 'jpg', 'jpeg', 'png'], MAXCOL = 200, PDFPAG = 200, ZIP = { arqs: 50, total: 200 * 1048576 };
const p2 = n => (n < 10 ? '0' : '') + n;
const numTxt = n => String(n).replace('.', ',');
function dataTxt(d0) { const d = new Date(d0.getTime() + 30000); const s = p2(d.getUTCDate()) + '/' + p2(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); return d.getUTCHours() || d.getUTCMinutes() ? s + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) : s; }
function valorTxt(v) {
  if (v == null) return '';
  if (v instanceof Date) return isNaN(v) ? '' : dataTxt(v);
  if (typeof v === 'number') return isFinite(v) ? numTxt(v) : '';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}
async function lerPlanilha(buf, nome, ext) {
  // assinatura do arquivo: .xlsx/.ods são zip ('PK'), .xls é OLE; texto qualquer com essa extensão é arquivo corrompido (o leitor o tomaria por CSV)
  const u8 = new Uint8Array(buf);
  const okAss = ext === 'xls' ? (u8[0] === 0xD0 && u8[1] === 0xCF && u8[2] === 0x11 && u8[3] === 0xE0) || u8[0] === 0x3C : (u8[0] === 0x50 && u8[1] === 0x4B);
  if (!okAss) throw new Error('assinatura');
  if (ext !== 'xls') await confereDescompactado(buf);
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array', cellDates: true, sheetRows: 200001, cellFormula: false }), out = [];
  wb.SheetNames.slice(0, 20).forEach(n => {
    const ws = wb.Sheets[n]; if (!ws || !ws['!ref']) return;
    // só as células que existem (uma célula em XFD200000 não pode montar uma grade de 200 mil x 200); teto de células por aba
    const rg = XLSX.utils.decode_range(ws['!ref']), cel = [], porLin = new Map(); let nCel = 0, maxC = -1;
    for (const k in ws) {
      if (k.charCodeAt(0) === 33) continue;   // '!ref', '!merges'...
      const ce = ws[k]; if (!ce || ce.t === 'e' || ce.t === 'z') continue;
      const a1 = XLSX.utils.decode_cell(k); if (a1.r < rg.s.r || a1.r > rg.s.r + 200000 || a1.c < rg.s.c || a1.c > rg.s.c + MAXCOL - 1) continue;
      const v = valorTxt(ce.v); if (!v) continue;
      if (++nCel > PLAN_CELULAS) break;
      if (!porLin.has(a1.r)) porLin.set(a1.r, []); porLin.get(a1.r).push([a1.c - rg.s.c, v]); if (a1.c - rg.s.c > maxC) maxC = a1.c - rg.s.c;
    }
    const rows = [...porLin.keys()].sort((x, y) => x - y).map(r => { const lin = new Array(maxC + 1).fill(''); porLin.get(r).forEach(([c, v]) => { lin[c] = v; }); return lin; });
    if (rows.some(l => l.some(Boolean))) out.push({ aba: n, rows });
  });
  return out.map(t => ({ nome: out.length > 1 ? nome + ' - ' + t.aba : nome, rows: t.rows }));
}
function tabelaDeObjetos(lista, nome) {
  const lin = lista.filter(o => o && typeof o === 'object' && !Array.isArray(o)); if (!lin.length) return [];
  const idx = nulo(), cols = [];
  lin.forEach(o => Object.keys(o).forEach(k => { if (!(k in idx) && cols.length < MAXCOL) { idx[k] = cols.length; cols.push(k); } }));
  const rows = [cols.slice()]; lin.forEach(o => { const r = cols.map(() => ''); Object.keys(o).forEach(k => { if (k in idx) r[idx[k]] = valorTxt(o[k]); }); rows.push(r); });
  return [{ nome, rows }];
}
function lerJSON(buf, nome) {
  let j = JSON.parse(Core.decode(buf).replace(/^﻿/, ''));
  if (j && typeof j === 'object' && !Array.isArray(j)) { const ks = Object.keys(j); j = ks.length === 1 ? j[ks[0]] : null; }
  return Array.isArray(j) ? tabelaDeObjetos(j, nome) : [];
}
function lerXML(buf, nome) {
  const d = new DOMParser().parseFromString(Core.decode(buf).replace(/^﻿/, ''), 'application/xml');
  if (!d.documentElement || d.getElementsByTagName('parsererror').length) throw new Error('xml');
  const grupos = new Map(), todos = d.getElementsByTagName('*'); let melhor = null;
  for (let i = 0; i < todos.length; i++) {
    const e = todos[i], p = e.parentNode; if (!p || p.nodeType !== 1) continue;
    let m = grupos.get(p); if (!m) grupos.set(p, m = new Map());
    let g = m.get(e.nodeName); if (!g) m.set(e.nodeName, g = []); g.push(e);
    if (g.length > 1 && (!melhor || g.length > melhor.length) && g.every(x => !Array.from(x.children).some(c => c.children.length))) melhor = g;
  }
  if (!melhor) return [];
  const idx = nulo(), cols = [], vals = melhor.map(e => {
    const v = nulo(), add = (k, s) => { if (!(k in idx) && cols.length < MAXCOL) { idx[k] = cols.length; cols.push(k); } if (k in idx && !(k in v)) v[k] = s; };
    Array.from(e.children).forEach(c => add(c.nodeName, c.textContent.trim())); Array.from(e.attributes).forEach(a => add(a.name, a.value)); return v;
  });
  const rows = [cols.slice()]; vals.forEach(v => rows.push(cols.map(k => v[k] || ''))); return [{ nome, rows }];
}
const PLAN_CELULAS = 2000000;
// .xlsx/.ods são zips: confere o tamanho REAL depois de descompactar (o declarado pode mentir) antes de entregar ao leitor
async function confereDescompactado(buf) {
  const z = await JSZip.loadAsync(buf); let tot = 0;
  for (const p of Object.keys(z.files)) {
    const en = z.files[p]; if (en.dir) continue;
    await new Promise((ok, no) => { const st = en.internalStream('uint8array'); st.on('data', d => { tot += d.length; if (tot > ZIP.total) { st.pause(); no(new Error('grande')); } }).on('error', no).on('end', ok).resume(); });
  }
}
const extDe = n => { const m = /\.([^.\/]+)$/.exec(n); return m ? m[1].toLowerCase() : ''; };
const semExt = n => n.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
async function tabelasDe(buf, arq) {
  const e = extDe(arq), nome = semExt(arq);
  if (e === 'xlsx' || e === 'xls' || e === 'ods') return await lerPlanilha(buf, nome, e);
  if (e === 'json') return lerJSON(buf, nome);
  if (e === 'xml') return lerXML(buf, nome);
  Prog.parte(0.05); const txt = Core.decode(buf); Prog.parte(0.1);
  return [{ nome, rows: await lerCSVemPartes(txt) }];
}
function lerZipEntrada(en) {   // lê em partes e para ao passar do limite (não confia no tamanho declarado)
  return new Promise((ok, no) => {
    const partes = []; let n = 0, s = en.internalStream('uint8array');
    s.on('data', d => { n += d.length; if (n > LIM.csv) { s.pause(); ok({ grande: true, n }); } else partes.push(d); }).on('error', no).on('end', () => ok({ n, partes })).resume();
  });
}
async function lerZip(buf, arq) {
  const z = await JSZip.loadAsync(buf), ent = [], lixo = [];
  z.forEach((p, en) => { if (!en.dir) ent.push(p); });
  ent.sort(); const ok = ent.filter(p => !/(^|\/)\.\.(\/|$)|^\/|^[A-Za-z]:|\\/.test(p) && extDe(p) !== '');
  if (ok.length > ZIP.arqs) throw 'grande';
  let tot = 0, decl = 0; ok.forEach(p => { decl += (z.files[p]._data && z.files[p]._data.uncompressedSize) || 0; }); if (decl > ZIP.total) throw 'grande';
  const lidos = [];
  for (const p of ok) {
    const e = extDe(p);
    if (!EXTS.includes(e) || e === 'zip') { lidos.push({ p, ign: true }); continue; }
    const r = await lerZipEntrada(z.files[p]); tot += r.n; if (tot > ZIP.total) throw 'grande';
    if (r.grande) { lidos.push({ p, grande: r.n }); continue; }
    const b = new Uint8Array(r.n); let o = 0; r.partes.forEach(x => { b.set(x, o); o += x.length; }); lidos.push({ p, buf: b.buffer });
  }
  return lidos;
}
/* ---- conferência da leitura (PDF e, na 7c, OCR): conferir(arquivo, rows, baixas) -> rows editadas ou null ---- */
function conferir(arquivo, rows, baixas, imgs) {
  return new Promise(ok => {
    const d = $('#dlgConf'), tw = $('#cfTw'), tb = el('table', { id: 'cfTab' }), ba = new Set((baixas || []).map(b => b[0] + ',' + b[1])), nc = rows[0].length, hdr = rows[0].map(Core.t), cel = [];
    const ci = $('#cfImgs'); ci.textContent = ''; ci.hidden = !(imgs && imgs.length); (imgs || []).forEach(m => ci.append(el('img', { src: m.src, alt: 'Imagem lida: ' + m.nome })));
    $('#cfArq').textContent = 'Arquivo: ' + arquivo + '.'; $('#cfCont').textContent = 'Linhas lidas: ' + (rows.length - 1) + ' · Células marcadas: ' + ba.size;
    const frag = document.createDocumentFragment(), cab = el('tr'), lin = (r, i) => { const tr = el('tr'), v = []; for (let j = 0; j < nc; j++) { const x = el('input', { type: 'text', value: Core.t(r[j]), 'aria-label': i ? 'Linha ' + i + ', ' + (hdr[j] || 'coluna ' + (j + 1)) : 'Cabeçalho, coluna ' + (j + 1) }); if (ba.has(i + ',' + j)) x.setAttribute('data-baixa', 'true'); v.push(x); tr.append(el('td', null, x)); } cel.push(v); return tr; };
    cab.append(...lin(rows[0], 0).children); frag.append(el('thead', null, cab));
    // tabela grande (mais de 30 mil células): só as primeiras linhas viram campos de edição; o botão "Mostrar mais linhas" acrescenta o resto aos poucos
    const corpo = el('tbody'), passo = Math.max(100, Math.floor(30000 / Math.max(1, nc))); let prox = 1;
    const mais = () => { const fim = Math.min(rows.length, prox + passo), f = document.createDocumentFragment(); for (; prox < fim; prox++) f.append(lin(rows[prox], prox)); corpo.append(f); bm.hidden = prox >= rows.length; };
    const bm = el('button', { type: 'button', id: 'cfMais', text: 'Mostrar mais linhas', onclick: mais }); frag.append(corpo);
    tw.textContent = ''; tw.append(tb); tb.append(frag); tb.after(bm); mais();   // F-115: a tabela só existe com a janela aberta
    let res = null; d.onclose = () => { tw.textContent = ''; ci.textContent = ''; ok(res); };
    $('#cfOk').onclick = () => { res = rows.map((r, i) => cel[i] ? cel[i].map(x => x.value) : r.slice()); d.close(); }; $('#cfNao').onclick = () => d.close();
    d.showModal();
  });
}
let pdfjs, pdfSemTexto = false, pdfAviso = '';
async function lerPdf(buf) {   // texto com posição de cada página -> tabela {rows, baixas} ou null (nada executado, sem rede)
  if (!pdfjs) { const m = await import('./vendor/pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs'; pdfjs = m; }
  pdfAviso = ''; toast('Lendo o PDF…');
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(buf).slice(), disableFontFace: true, useSystemFonts: false, enableXfa: false }); let tempo = null, esgotou = false;
  const doc = await tarefa.promise;
  try {
    const lim = new Promise((_, no) => { tempo = setTimeout(() => { esgotou = true; tarefa.destroy(); no(new Error('tempo')); }, 60000); });   // PDF-bomba: passou de 60 s, desiste
    const ler = (async () => {
      const pgs = []; let tot = 0, txt = 0;
      for (let i = 1; i <= Math.min(doc.numPages, PDFPAG) && !esgotou; i++) { const pg = await doc.getPage(i), tc = await pg.getTextContent(); const it = tc.items.filter(x => typeof x.str === 'string').slice(0, 100000); tot += it.length; txt += it.filter(x => x.str.trim()).length; pgs.push(it.map(x => ({ x: x.transform[4], y: x.transform[5], w: x.width, h: x.height, t: x.str }))); pg.cleanup(); Prog.parte(0.9 * i / Math.min(doc.numPages, PDFPAG)); if (tot > 400000) break; }
      pdfSemTexto = txt === 0; pdfAviso = doc.numPages > PDFPAG ? 'O arquivo foi cortado em ' + PDFPAG + ' páginas.' : '';
      const tb = Core.tabelaPdf(pgs, 20000); if (tb && tb.cortado) pdfAviso = (pdfAviso ? pdfAviso + ' ' : '') + 'O arquivo foi cortado em 20 mil linhas.';
      return tb;
    })();
    return await Promise.race([ler, lim]);
  } finally { clearTimeout(tempo); doc.destroy(); }
}
/* ---- OCR no aparelho (etapa 7c): imagem e PDF escaneado; só arquivos de vendor/ocr/, nunca rede externa ---- */
const OCR = { lim: 20, ms: 120000, carga: 30000, envio: 600000, pag: 60000, max: 3000, min: 1600 }, IMGS = ['jpg', 'jpeg', 'png'];
let ocrWs = {}, ocrTxt = n => 'Lendo a imagem… ' + n + '%';
const ocrUrl = p => new URL('vendor/ocr/' + p, location.href).href;
// F-141 (⚖️ D-63 V2, ⚖️ D-251): o idioma da leitura é automático, sem caixa no topo. Lê em português; se a leitura sair fraca
// (confiança média das palavras abaixo de 75, o mesmo limiar que já marca célula duvidosa), lê de novo em inglês e fica com a melhor.
const OCR_IDIOMAS = ['por', 'eng'], OCR_FRACA = 75;
const ocrIdioma = () => OCR_IDIOMAS[0];
const ocrMedia = ws => { const v = ws.filter(q => q.t.trim()); return v.length ? v.reduce((a, q) => a + q.c, 0) / v.length : 0; };
function toastFim() { const t = $('#toast'); if (/^Lendo a /.test(t.textContent)) t.style.display = 'none'; }
async function ocrPronto(lg) {   // 1ª vez: injeta tesseract.min.js e cria o leitor; falhou = indisponível (ex.: offline antes do 1º uso)
  lg = lg || ocrIdioma(); if (ocrWs[lg]) return ocrWs[lg];
  try {
    if (!window.Tesseract) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = ocrUrl('tesseract.min.js'); sc.onload = ok; sc.onerror = () => no(new Error('script')); document.head.append(sc); });
    const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
    const quem = { w: null }, espera = new Promise((_, no) => setTimeout(() => { if (!quem.w) no(new Error('leitor')); }, OCR.carga));   // arquivo do leitor que não chega (404, queda de rede): desiste em 30 s
    const w = await Promise.race([Tesseract.createWorker(lg, 1, { workerPath: ocrUrl('worker.min.js'), corePath: ocrUrl('core/tesseract-core-' + (simd ? 'simd-' : '') + 'lstm.wasm.js'), langPath: ocrUrl('lang'), workerBlobURL: false, gzip: true, cacheMethod: 'none', logger: m => { if (m.status === 'recognizing text') toast(ocrTxt(Math.round(m.progress * 100))); } }), espera]); quem.w = w;
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); ocrWs[lg] = w;
  } catch (e) { delete ocrWs[lg]; throw 'indisp'; }
  return ocrWs[lg];
}
function ocrPartes(x) {   // limpa e reparte uma palavra do leitor: letras repetidas por cima umas das outras, palavras coladas ("ZetaFerragens")
  const bb = x.bbox, h = bb.y1 - bb.y0, sy = [];
  (x.symbols || []).forEach(q => {
    if (!q.text || !q.text.trim()) return;
    const a = sy[sy.length - 1];
    if (a && /^[0OoDQ]$/.test(a.text) && /^[0OoDQ]$/.test(q.text) && Math.min(a.bbox.x1, q.bbox.x1) - Math.max(a.bbox.x0, q.bbox.x0) > 0.5 * Math.min(a.bbox.x1 - a.bbox.x0, q.bbox.x1 - q.bbox.x0)) { if (q.confidence > a.confidence) sy[sy.length - 1] = q; return; }   // zero/O fantasma por cima do outro
    sy.push(q);
  });
  if (!sy.length) return [{ t: x.text.trim(), x0: bb.x0, y0: bb.y0, x1: bb.x1, y1: bb.y1, c: x.confidence }];
  const ps = []; let at = null, ant = null;
  sy.forEach(q => { if (!at || q.bbox.x0 - ant.bbox.x1 > 0.3 * h) { at = { t: '', x0: q.bbox.x0, y0: bb.y0, x1: 0, y1: bb.y1, c: x.confidence }; ps.push(at); } at.t += q.text; at.x1 = q.bbox.x1; ant = q; });
  const out = [];   // minúscula seguida de maiúscula sem vão: reparte (célula fica marcada para conferir)
  ps.forEach(pt => {
    const m = pt.t.split(/(?<=[a-zà-ÿ])(?=[A-ZÀ-Ý])/); if (m.length < 2) { out.push(pt); return; }
    let o = 0; const L = pt.t.length, W = pt.x1 - pt.x0;
    m.forEach((tx, i) => { out.push({ t: tx, x0: pt.x0 + W * o / L, y0: pt.y0, x1: pt.x0 + W * (o + tx.length) / L - (i < m.length - 1 ? 0.25 * h : 0), y1: pt.y1, c: Math.min(pt.c, 60) }); o += tx.length; });
  });
  return out;
}
async function ocrLer(cv, ms) {   // F-141: português primeiro; leitura fraca -> inglês; fica a melhor
  const t0 = Date.now(), a = await ocrLerEm(cv, ms, OCR_IDIOMAS[0]);
  if (ocrMedia(a) >= OCR_FRACA || Date.now() - t0 > (ms || OCR.ms) / 3) return a;   // leitura já lenta (imagem enorme): não dobra o tempo
  let b; try { b = await ocrLerEm(cv, ms, OCR_IDIOMAS[1]); } catch (e) { return a; }   // inglês indisponível: fica com a leitura em português
  return ocrMedia(b) > ocrMedia(a) ? b : a;
}
async function ocrLerEm(cv, ms, lg) {   // canvas -> palavras [{t, x0, y0, x1, y1, c}]; passou de 120 s: abandona (worker.terminate)
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/png')); if (!blob) throw 'img';
  const w = await ocrPronto(lg); let tempo;
  const lim = new Promise((_, no) => { tempo = setTimeout(() => { try { w.terminate(); } catch (e) { /* já parou */ } delete ocrWs[lg]; no('tempo'); }, ms || OCR.ms); });
  try {
    const r = await Promise.race([w.recognize(blob, {}, { blocks: true }), lim]), ws = [];
    (r.data.blocks || []).forEach(b => b.paragraphs.forEach(pa => pa.lines.forEach(l => l.words.forEach(x => ocrPartes(x).forEach(q => ws.push(q))))));
    return ws;
  } finally { clearTimeout(tempo); }
}
function infoImg(b) {   // tamanho e integridade pelo cabeçalho (JPEG/PNG); null = corrompida/cortada/vazia
  const n = b.length;
  if (n > 40 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, n), w = dv.getUint32(16), h = dv.getUint32(20);
    return w && h && b[n - 8] === 0x49 && b[n - 7] === 0x45 && b[n - 6] === 0x4E && b[n - 5] === 0x44 ? { w, h, tipo: 'image/png' } : null;
  }
  if (n > 200 && b[0] === 0xFF && b[1] === 0xD8) {
    let fim = false; for (let i = n - 2; i >= Math.max(2, n - 64); i--) if (b[i] === 0xFF && b[i + 1] === 0xD9) { fim = true; break; }
    if (!fim) return null;
    for (let i = 2; i + 9 < n;) {
      if (b[i] !== 0xFF) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) { const h = (b[i + 5] << 8) | b[i + 6], w = (b[i + 7] << 8) | b[i + 8]; return w && h ? { w, h, tipo: 'image/jpeg' } : null; }
      if (m === 0xFF) i++; else if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) i += 2; else i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
  }
  return null;
}
function melhora(src, w0, h0) {   // cinza + contraste + tamanho (3000 máx., 1600 mín.) + endireitar ±5°; devolve canvas
  const mx = Math.max(w0, h0), k = mx > OCR.max ? OCR.max / mx : mx < OCR.min ? Math.min(4, OCR.min / mx) : 1, w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  let cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.imageSmoothingQuality = 'high'; cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(src, 0, 0, w, h);
  const id = cx.getImageData(0, 0, w, h), d = id.data, n = w * h, gr = new Uint8Array(n), hist = new Uint32Array(256);
  for (let i = 0, j = 0; i < n; i++, j += 4) { const g = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8; gr[i] = g; hist[g]++; }
  let lo = 0, hi = 255, ac = 0; for (let v = 0; v < 256; v++) { ac += hist[v]; if (ac >= n * 0.01) { lo = v; break; } } ac = 0; for (let v = 0; v < 256; v++) { ac += hist[v]; if (ac >= n * 0.99) { hi = v; break; } }
  if (hi - lo > 30) { const lut = new Uint8Array(256); for (let v = 0; v < 256; v++) lut[v] = Math.max(0, Math.min(255, Math.round((v - lo) * 255 / (hi - lo)))); for (let i = 0; i < n; i++) gr[i] = lut[gr[i]]; }
  for (let i = 0, j = 0; i < n; i++, j += 4) { d[j] = d[j + 1] = d[j + 2] = gr[i]; d[j + 3] = 255; }
  cx.putImageData(id, 0, 0);
  // endireitar: ângulo (−5° a +5°) em que as linhas de texto mais se alinham (projeção horizontal dos pontos escuros)
  const st = Math.max(1, Math.round(mx * k / 1200)), px = [], py = [];
  for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) if (gr[y * w + x] < 110) { px.push(x); py.push(y); }
  const cap = Math.max(1, Math.ceil(px.length / 150000)), qx = [], qy = []; for (let i = 0; i < px.length; i += cap) { qx.push(px[i]); qy.push(py[i]); }
  const off = Math.ceil(w * 0.1), nb = Math.ceil((h + 2 * off) / st) + 2;
  const pont = a => { const sn = Math.sin(a * Math.PI / 180), cs = Math.cos(a * Math.PI / 180), bins = new Float64Array(nb); for (let i = 0; i < qx.length; i++) bins[Math.floor((qx[i] * sn + qy[i] * cs + off) / st)]++; let q = 0; for (let i = 0; i < nb; i++) q += bins[i] * bins[i]; return q; };
  if (qx.length > 200) {
    let ma = 0, mp = pont(0); for (let a = -5; a <= 5.001; a += 0.5) { const q = pont(a); if (q > mp) { mp = q; ma = a; } }
    const c0 = ma; for (let a = c0 - 0.5; a <= c0 + 0.501; a += 0.1) { const q = pont(a); if (q > mp) { mp = q; ma = a; } }
    if (Math.abs(ma) >= 0.15) { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x2 = c2.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, w, h); x2.imageSmoothingQuality = 'high'; x2.translate(w / 2, h / 2); x2.rotate(ma * Math.PI / 180); x2.drawImage(cv, -w / 2, -h / 2); cv = c2; }
  }
  return cv;
}
function miniatura(cv) { const k = Math.min(1, 900 / Math.max(cv.width, cv.height)), m = document.createElement('canvas'); m.width = Math.max(1, Math.round(cv.width * k)); m.height = Math.max(1, Math.round(cv.height * k)); m.getContext('2d').drawImage(cv, 0, 0, m.width, m.height); return m.toDataURL('image/jpeg', 0.6); }
async function imgCanvas(buf) {   // arquivo -> canvas melhorado (reduz antes de desenhar: foto de 12 MP não trava)
  const inf = infoImg(new Uint8Array(buf)); if (!inf) throw 'img';
  const blob = new Blob([buf], { type: inf.tipo }), k = Math.min(1, OCR.max / Math.max(inf.w, inf.h)); let bm;
  if (window.createImageBitmap) bm = await (k < 1 ? createImageBitmap(blob, { resizeWidth: Math.round(inf.w * k), resizeHeight: Math.round(inf.h * k), resizeQuality: 'high' }) : createImageBitmap(blob));
  else bm = await new Promise((ok, no) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = no; im.src = u; });
  const cv = melhora(bm, bm.width, bm.height); if (bm.close) bm.close(); return cv;
}
async function lerItem(it, resta) {   // imagem ou PDF escaneado -> { t: {rows, baixas}|null, mini, n }
  if (it.fotos) {   // V2.9 (F-102): fotos da câmera = páginas de um mesmo documento, na ordem
    const pgs = [], np = Math.min(it.fotos.length, OCR.lim, resta); let mini = null;
    try { for (let i = 0; i < np; i++) { ocrTxt = () => 'Lendo a foto ' + (i + 1) + ' de ' + np + '…'; toast(ocrTxt()); const c0 = it.fotos[i], cv = melhora(c0, c0.width, c0.height); if (!i) mini = miniatura(cv); pgs.push(await ocrLer(cv, OCR.pag)); } }
    finally { ocrTxt = n => 'Lendo a imagem… ' + n + '%'; it.fotos.length = 0; }   // as fotos não ficam guardadas, nem quando a leitura falha (revisão F-102, B-2)
    return { t: Core.tabelaOcr(pgs), mini, n: np };
  }
  if (!it.pdf) { const cv = await imgCanvas(it.buf), ws = await ocrLer(cv); return { t: Core.tabelaOcr([ws]), mini: miniatura(cv), n: 1 }; }
  if (!pdfjs) { const m = await import('./vendor/pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs'; pdfjs = m; }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(it.buf), disableFontFace: true, useSystemFonts: false, enableXfa: false }).promise, np = Math.min(doc.numPages, OCR.lim, resta), pgs = []; let mini = '';
  try {
    if (doc.numPages > np) toast(it.nome + ': limite de 20 imagens.');
    for (let i = 1; i <= np; i++) {
      ocrTxt = () => 'Lendo a página ' + i + ' de ' + np + '…'; toast(ocrTxt());
      const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(4, 2000 / Math.max(v0.width, v0.height)) }), c0 = document.createElement('canvas');
      c0.width = Math.round(v.width); c0.height = Math.round(v.height); await pg.render({ canvasContext: c0.getContext('2d'), canvas: c0, viewport: v }).promise; pg.cleanup();
      const cv = melhora(c0, c0.width, c0.height); if (i === 1) mini = miniatura(cv); pgs.push(await ocrLer(cv, OCR.pag));
    }
  } finally { doc.destroy(); ocrTxt = n => 'Lendo a imagem… ' + n + '%'; }
  return { t: Core.tabelaOcr(pgs), mini, n: np };
}
async function lerImagens(fila) {   // R-133: mesmo cabeçalho = uma janela; devolve os resultados já importados
  const res = [], gr = new Map(), t0 = Date.now(); let n = 0;
  try {
    for (const it of fila) {
      if (n >= OCR.lim) { toast(it.nome + ': limite de 20 imagens.'); continue; }
      if (Date.now() - t0 > OCR.envio) { toast(it.nome + ': tempo esgotado.'); continue; }   // teto de 10 min por envio
      toast(ocrTxt(0));
      try {
        const r = await lerItem(it, OCR.lim - n); n += r.n;
        if (!r.t) { toast('Não encontrei uma tabela neste arquivo'); continue; }
        const k = r.t.rows[0].map(Core.norm).join('\u0001'); let g = gr.get(k);
        if (!g) { g = { nomes: [], rows: [r.t.rows[0]], baixas: [], imgs: [] }; gr.set(k, g); }
        const off = g.rows.length - 1; g.rows.push(...r.t.rows.slice(1)); r.t.baixas.forEach(b => { if (b[0] > 0 || off === 0) g.baixas.push([b[0] + off, b[1]]); });
        g.nomes.push(it.nome); g.imgs.push({ src: r.mini, nome: it.nome });
      } catch (e) {
        if (e === 'indisp') { toast('O leitor de imagens ainda não está disponível neste aparelho. Use uma vez com internet.'); break; }
        toast('Não consegui ler ' + it.nome + '.');
      }
    }
  } finally { for (const k in ocrWs) { try { ocrWs[k].terminate(); } catch (e) { /* já parou */ } } ocrWs = {}; toastFim(); }
  for (const g of gr.values()) { const rows = await conferir(g.nomes.join(', '), g.rows, g.baixas, g.imgs); if (!rows) continue; const r = await processar(g.nomes.join(', '), semExt(g.nomes[0]), rows); if (r) res.push(r); }
  return res;
}
const TETO_LINHAS_FICHA = 150000;   // F-109 (M-7): a fórmula roda no arquivo inteiro na thread principal (300 mil linhas = 15 s e ~500 MB); acima disso, aviso em vez de travar
const AMOSTRA = 5001;   // F-97: linhas que a tela de colunas manda à fórmula (100 mil linhas levam ~2 s); a importação no jeito "formula" lê tudo
const avisoGrande = (arq, n) => arq + ': arquivo grande demais para o jeito ficha (' + n.toLocaleString('pt-BR') + ' linhas; o limite é ' + TETO_LINHAS_FICHA.toLocaleString('pt-BR') + ').';
// F-98 (E4): a tabela é preparada (cabeçalho, assinatura, fórmula da amostra) antes; as de formato novo vão juntas para uma tela só
function prepararTabela(arq, nome, rows) {
  const hi = Core.acharCabecalho(rows), sig = hi >= 0 ? Core.assinatura(rows[hi].map(Core.t)) : '';
  let fm = sig ? fmts[sig] : null, m = null, sigF = '';
  if (!fm) {   // F-97 (E3): formato novo -> o cérebro olha o arquivo antes da tela de colunas
    try { m = Core.formula(rows.length > AMOSTRA ? rows.slice(0, AMOSTRA) : rows, arq); } catch (e) { m = null; }   // arquivo grande: a tela olha as primeiras linhas
    const gs = m && m.registros ? m.grupos.filter(g => !g.ctx && g.cel && g.cel.length) : [];
    if (hi < 0 && !gs.length) { toast('Não achei o cabeçalho em ' + arq + '.'); return null; }
    sigF = gs.length ? 'formula|' + Core.assinatura(gs.map(g => g.nome)) : '';   // ficha / sem cabeçalho: o formato é lembrado pelos grupos da fórmula
    fm = sigF ? fmts[sigF] : null;
  }
  return { arquivo: arq, nome, rows, hi0: hi, hi, sig, sigF, m0: m, m, fm };
}
async function concluir(p, ensina, ext) {
  const { arquivo: arq, rows, hi, fm } = p; let m = p.m;
  if (fm.modo === 'formula') {
    if (rows.length > TETO_LINHAS_FICHA) { toast(avisoGrande(arq, rows.length) + ' Se o formato lembrado atrapalha, toque em Esquecer nele, em Configurações.'); return null; }
    if (!m || rows.length > AMOSTRA) { try { m = Core.formula(rows, arq); } catch (e) { m = null; } }
    if (!m) return null;
    // F-127: formato novo (com corr) = mapa com as correções da 2ª volta, as mesmas da tela (as desfeitas ficam de fora)
    if (fm.corr) { try { m = Core.corrigirMapa(m, { desfeitas: fm.corr.desfeitas }).mapa; } catch (e) { /* fica a 1ª volta */ } }
    if (rows.length > AMOSTRA) {   // nota da revisão F-97: grupo que só aparece depois da amostra da tela não tem coluna no formato e sairia calado
      const tem = new Set(fm.cols.map(x => x.g)), novos = m.grupos.filter(g => !g.ctx && g.cel && g.cel.length && !tem.has(g.nome)).length;
      if (novos) toast(novos + (novos === 1 ? ' campo só aparece' : ' campos só aparecem') + ' depois da linha ' + AMOSTRA + ' de ' + arq + ' e ficou de fora. Para incluir, toque em Esquecer no formato, em Configurações.');
    }
    const res = await importarH(arq, fm, null, m, ext); if (res && fm.corr) await importarLinhas(arq, fm, m, res.c); if (res && ensina) await ensina(m); return res;
  }
  const hf = typeof fm.hi === 'number' ? fm.hi : hi, todas = rows.slice(hf + 1), corpo = todas.filter(r => r.some(x => Core.t(x)));
  if (todas.length - corpo.length > 0) toast((todas.length - corpo.length) + (todas.length - corpo.length === 1 ? ' linha em branco deixada de fora.' : ' linhas em branco deixadas de fora.'));
  const res = await importarH(arq, fm, corpo, null, ext); if (res && ensina) await ensina(null); return res;
}
// várias tabelas de uma vez (V2.4, req. 15 e 19): as de formato lembrado entram direto; as novas, numa tela só (cruzamento antes das perguntas)
async function processarVarios(tabs) {
  const res = [], novos = [];
  for (const t of tabs) {
    if (Prog.ativo) { Prog.poe(96); await respira(); }   // V2.17: a tela respira antes de preparar cada tabela
    let p; try { p = prepararTabela(t.arq, t.nome, t.rows); } catch (e) { toast('Não consegui ler ' + t.arq + '.'); continue; }   // F-110: uma tabela com erro não derruba as outras
    if (!p) continue;
    if (p.fm) { try { const r = await concluir(p); if (r) res.push(r); } catch (e) { toast('Não consegui importar ' + t.arq + '.'); } } else novos.push(p);
  }
  if (!novos.length) return res;
  novos.forEach((p, i) => { p.k = i; const j = novos.findIndex(q => q.sig === p.sig && q.sigF === p.sigF); p.segue = j < i ? j : -1; });   // mesmo formato: segue a primeira
  await Prog.fim();   // V2.17: a barra sai antes da tela de colunas (ela espera a pessoa)
  const rs = await telaColunas(novos); if (!rs) return res;
  for (let i = 0; i < novos.length; i++) {
    const p = novos[i], lider = p.segue >= 0 ? novos[p.segue] : p, r = rs[lider.k]; if (!r) continue;
    if (r.modo === 'formula' && p.rows.length > TETO_LINHAS_FICHA) { toast(avisoGrande(p.arquivo, p.rows.length)); continue; }   // F-109 (M-7): antes de gravar o formato, para não repetir
    if (p.segue < 0) {
      p.fm = r.modo === 'formula' ? { conjunto: r.conjunto, cols: r.cols, modo: 'formula', corr: r.corr || { desfeitas: [] } } : { conjunto: r.conjunto, cols: r.cols, hi: r.hi };
      fmts[r.modo === 'formula' || p.hi < 0 ? p.sigF : p.sig] = p.fm; store.set('raiox_fmt', fmts);
    } else if (lider.fm) p.fm = lider.fm; else continue;
    try { const x = await concluir(p, p.segue < 0 ? r.ensina || null : null, r.ext); if (x) res.push(x); } catch (e) { toast('Não consegui importar ' + p.arquivo + '.'); }
  }
  return res;
}
async function processar(arq, nome, rows) { const r = await processarVarios([{ arq, nome, rows }]); return r[0] || null; }
async function lerBuf(buf, arq, tabs, fila) {   // um arquivo (ou um de dentro do zip) -> uma ou mais tabelas; F-98: elas vão juntas para processarVarios
  if (IMGS.includes(extDe(arq))) { fila.push({ nome: arq, buf }); return; }   // imagens do envio vão juntas para o OCR
  if (extDe(arq) === 'pdf') {
    let t; try { t = await lerPdf(buf); } catch (e) { toast('Não consegui ler ' + arq + '.'); return; }
    if (!t) { if (pdfSemTexto) fila.push({ nome: arq, buf, pdf: true }); else toast('Não encontrei uma tabela neste arquivo'); return; }
    Prog.pausa(); const rows = await conferir(arq, t.rows, t.baixas); if (!rows) return;   // F-118 (B-1): só esconde a barra; ela volta no arquivo seguinte
    tabs.push({ arq, nome: semExt(arq), rows }); if (pdfAviso) toast(pdfAviso); return;
  }
  let ts; try { ts = await tabelasDe(buf, arq); } catch (e) { toast('Não consegui ler ' + arq + '.'); return; }
  if (!ts.length) { toast('Não achei o cabeçalho em ' + arq + '.'); return; }
  for (const t of ts) tabs.push({ arq, nome: t.nome, rows: t.rows });
}
/* V2.17 (F-116): barra de progresso da leitura. Só aparece se a leitura passa de 0,5 s (⚖️ D-191); uma vez na tela, fica ao
   menos 0,3 s no valor que mostra e 0,3 s em 100% para não piscar (⚖️ D-195). O nome do arquivo vai por textContent. */
const respira = () => new Promise(ok => setTimeout(ok, 0));
const Prog = {
  ativo: false, vis: false, pct: 0, nome: '', total: 1, base: 0, tam: 0, tm: null, desde: 0, t0: 0,
  passou() { return this.ativo && !this.pausada && !this.vis && performance.now() - this.t0 >= 500; },
  inicio(files) { this.ativo = true; this.pausada = false; this.vis = false; this.pct = 0; this.base = 0; this.tam = 0; this.nome = files[0] ? files[0].name : ''; this.total = Math.max(1, files.reduce((n, f) => n + (f.size || 0), 0)); this.t0 = performance.now(); clearTimeout(this.tm); this.tm = setTimeout(() => this.mostra(), 500); },
  arquivo(nome, tam) { if (!this.ativo) return; if (this.pausada) { this.pausada = false; this.t0 = performance.now(); }   // depois da pausa o relógio de 0,5 s recomeça no arquivo seguinte
 this.nome = nome; this.tam = tam || 0; this.desenha(); },
  parte(f) { if (!this.ativo) return; this.poe(95 * (this.base + Math.max(0, Math.min(1, f)) * this.tam) / this.total); },
  feito() { if (!this.ativo) return; this.base += this.tam; this.tam = 0; this.parte(0); },
  poe(p) { p = Math.floor(Math.max(0, Math.min(100, p))); if (p > this.pct) { this.pct = p; if (this.passou()) this.mostra(); this.desenha(); } },
  mostra() { if (!this.ativo || this.vis) return; this.vis = true; this.desde = performance.now(); $('#prog').hidden = false; this.desenha(); },
  desenha() { if (!this.vis) return; const b = $('#prog'), t = 'Lendo ' + this.nome + ' — ' + this.pct + '%'; b.setAttribute('aria-valuenow', String(this.pct)); b.setAttribute('aria-label', 'Lendo ' + this.nome); $('#progTxt').textContent = t; $('#progBarra').style.width = this.pct + '%'; },
  pausa() { if (!this.ativo) return; clearTimeout(this.tm); this.pausada = true; this.vis = false; $('#prog').hidden = true; },   // F-118 (B-1): esconde sem desligar
  async fim() {
    if (!this.ativo) return; if (this.passou()) this.mostra(); this.ativo = false; clearTimeout(this.tm);   // passou de 0,5 s: aparece, mesmo no fim
    if (this.vis) { const falta = 300 - (performance.now() - this.desde); if (falta > 0) await new Promise(ok => setTimeout(ok, falta)); this.pct = 100; this.desenha(); await new Promise(ok => setTimeout(ok, 300)); }
    this.vis = false; $('#prog').hidden = true;
  }
};
// CSV em partes: lê ~20 ms e solta a tela (um clique em outra aba funciona durante a leitura)
async function lerCSVemPartes(texto) {
  const L = Core.csvLeitor(texto); let t0 = performance.now();
  while (!L.passo(20000)) { if (performance.now() - t0 > 20) { Prog.parte(0.1 + 0.85 * L.pos / Math.max(1, L.total)); await respira(); t0 = performance.now(); } }
  return L.rows;
}
// F-110 (M-9): teto do envio inteiro. Todas as tabelas ficam na memória juntas (cerca de 6 MB de memória por MB de CSV) e a tela
// de colunas cruza e desenha todas; a soma de linhas e de tamanho tem teto, com aviso claro (⚖️ D-143)
const TETO_ENVIO_LINHAS = 600000; let TETO_ENVIO_BYTES = 200 * 1048576;   // let: o teste reduz o teto
let TETO_ARQUIVO_LINHAS = 1000000;   // F-112 (B-23): arquivo sozinho também tem teto (3,77 milhões de linhas travavam o Confirmar por mais de 10 min) ⚖️ D-149
const envio = { bytes: 0 };
const linhasDoEnvio = tabs => tabs.reduce((n, t) => n + t.rows.length, 0);
function cabeNoEnvio(tabs, n0, arq) {   // depois de ler um arquivo: se a soma estourou, tira as tabelas dele e avisa
  const n = linhasDoEnvio(tabs);
  if (n0 === 0 && n > TETO_ARQUIVO_LINHAS) {
    tabs.length = 0;
    toast(arq + ' ficou de fora: arquivo grande demais (' + n.toLocaleString('pt-BR') + ' linhas; o limite é ' + TETO_ARQUIVO_LINHAS.toLocaleString('pt-BR') + '). Divida o arquivo em partes menores.');
    return false;
  }
  if (n <= TETO_ENVIO_LINHAS || n0 === 0) return true;   // F-112 (B-21): o arquivo que está sozinho entra; o teto é para a soma de vários
  tabs.length = n0;
  toast(arq + ' ficou de fora: o envio passaria de ' + TETO_ENVIO_LINHAS.toLocaleString('pt-BR') + ' linhas somadas. Envie este arquivo separado dos outros.');
  return false;
}
async function lerArquivo(f, fila, tabs) {
  const e = extDe(f.name);
  if (!EXTS.includes(e)) { toast(f.name + ': formato não suportado.'); return; }
  if (f.size > LIM.csv) { toast(f.name + ': arquivo grande demais (' + mb(f.size) + '; o limite é ' + mb(LIM.csv) + ').'); return; }
  if (envio.bytes + f.size > TETO_ENVIO_BYTES) { toast(f.name + ' ficou de fora: o envio passaria de ' + mb(TETO_ENVIO_BYTES) + ' somados. Envie este arquivo separado dos outros.'); return; }
  const buf = await f.arrayBuffer();
  if (e !== 'zip') { envio.bytes += buf.byteLength; const n0 = tabs.length; await lerBuf(buf, f.name, tabs, fila); cabeNoEnvio(tabs, n0, f.name); return; }
  let L; try { L = await lerZip(buf, f.name); } catch (x) { toast(x === 'grande' ? f.name + ': zip grande demais.' : 'Não consegui ler ' + f.name + '.'); return; }
  for (const x of L) {
    if (x.ign) toast(x.p + ': formato não suportado (ignorado).');
    else if (x.grande) toast(x.p + ': arquivo grande demais (o limite é ' + mb(LIM.csv) + ').');
    else if (envio.bytes + x.buf.byteLength > TETO_ENVIO_BYTES) toast(x.p + ' ficou de fora: o envio passaria de ' + mb(TETO_ENVIO_BYTES) + ' somados (o zip conta o que tem dentro). Envie este arquivo separado dos outros.');
    else { envio.bytes += x.buf.byteLength; const n0 = tabs.length; Prog.arquivo(x.p, Prog.tam); await lerBuf(x.buf, x.p, tabs, fila); cabeNoEnvio(tabs, n0, x.p); }
  }
}
/* ---------- V2.18 (F-119, a): data e hora na mesma célula viram um par (o mesmo momento). A Hora não é guardada à parte:
   sai do momento guardado na Data (⚖️ D-199); cada metade é renomeável, móvel e pode ser tirada (V2.16). ---------- */
function nomeHora(n, campos) {
  let h = /\bdata\s*(?:\/|e|&|-)?\s*hora\b/i.test(n) ? n.replace(/\bdata\s*(?:\/|e|&|-)?\s*hora\b/i, 'Hora') : /\bdata\b/i.test(n) ? n.replace(/\bdata\b/i, 'Hora') : 'Hora de ' + n;
  h = h.replace(/\s+/g, ' ').trim(); if (h === n) h = 'Hora de ' + n;
  while (campos.some(k => cliIgual(k.n, h))) h += ' (hora)';
  return h;
}
function parHora(cj, n) {
  if (cj.campos.some(k => k.t === 'hora' && k.par === n)) return;
  const i = cj.campos.findIndex(k => k.n === n); if (i < 0) return;
  cj.campos.splice(i + 1, 0, { n: nomeHora(n, cj.campos), t: 'hora', par: n });
}
const horaDe = v => typeof v === 'string' && v.length >= 16 && v[10] === 'T' ? v.slice(11, 16) : '';
const diaDe = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (v || ''); };
// texto de uma célula numa lista; hp = Datas cuja Hora está na mesma lista (a Data mostra só o dia)
const celTxt = (r, c, hp) => c.f ? c.f(r) : c.t === 'codigo' ? r.codigo : c.t === 'hora' ? horaDe(r.v[c.par]) : c.t === 'data' ? (hp && hp.has(c.n) ? diaDe(r.v[c.n]) : fmtData(r.v[c.n])) : c.t === 'numero' && Core.numero(r.v[c.n]) != null ? fmtN(Core.numero(r.v[c.n])) : (r.v[c.n] || '');
const celCru = (r, c, hp) => c.t === 'numero' && !c.f ? (r.v[c.n] || '') : celTxt(r, c, hp);   // copiar e imprimir: número como veio
const horasNa = campos => new Set(campos.filter(k => k.t === 'hora').map(k => k.par));
// aprendizado dos intervalos (V2.18 c): { 'A→B': { ok: 1, nome? } }, até 100, nomes até 200 letras ⚖️ D-204
function temposLimpo(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null; const r = nulo(); let n = 0;
  for (const k of Object.keys(o)) { const x = o[k]; if (n >= 100 || typeof k !== 'string' || k.length > 700 || k.indexOf('\u2192') < 0 || !x || typeof x !== 'object') continue; const y = { ok: 1 }; if (typeof x.nome === 'string' && x.nome.trim() && x.nome.length <= 200 && !NOME_RUIM.test(x.nome) && !/["“”]/.test(x.nome)) y.nome = x.nome.trim(); r[k] = y; n++; }
  return n ? r : null;
}
// V2.19 E19b (F-129): papel de cada categoria respondido pela pessoa { 'ROTULO NORMALIZADO': { c: cena, p: papel } }, até 100
function papeisLimpo(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null; const r = nulo(); let n = 0;
  for (const k of Object.keys(o)) { const x = o[k]; if (n >= 100) break; if (!/^[A-Z0-9 ]{1,200}$/.test(k) || !x || typeof x !== 'object' || typeof x.c !== 'string' || typeof x.p !== 'string' || !/^[a-z_]{1,40}$/.test(x.c) || !/^[a-z_]{1,40}$/.test(x.p)) continue; r[k] = { c: x.c, p: x.p }; n++; }
  return n ? r : null;
}
async function importar(fm, corpo, mf, ext) {
  if (alvoLeitura && CLI !== alvoLeitura) return null;   // F-114 (B-31): o cliente mudou no meio da leitura: nada é gravado (quem chamou avisa o descarte)
  // F-97: formato "formula" -> as linhas são os registros da fórmula, cada coluna pelo seu grupo (g); o resto é o caminho de sempre
  if (mf) corpo = (mf.tabela || []).map(rec => fm.cols.map(x => x.g && Array.isArray(rec[x.g]) ? rec[x.g].join('; ') : ''));
  // F-98 ("Não pertence?"): valores marcados saem da coluna de origem e vão para a coluna nova (ou para outra), só nesta importação (⚖️ D-141)
  if (ext && ext.length) {
    const nc = fm.cols.length, novas = ext.filter(x => x.para === undefined);
    corpo = corpo.map(r => {
      const r2 = r.slice(0, nc); while (r2.length < nc) r2.push('');
      novas.forEach(() => r2.push(''));
      ext.forEach(x => {
        const v = Core.t(r2[x.de]); if (!v || !x.vals.has(v)) return;
        r2[x.de] = '';
        if (x.para === undefined) r2[nc + novas.indexOf(x)] = v; else if (x.para >= 0) r2[x.para] = Core.t(r2[x.para]) ? Core.t(r2[x.para]) + '; ' + v : v;
      });
      return r2;
    });
    fm = { conjunto: fm.conjunto, cols: fm.cols.concat(novas.map(x => ({ n: x.n, t: x.t }))) };
  }
  let c = fm.conjunto; const icod = fm.cols.findIndex(x => x.t === 'codigo'), campos = fm.cols.filter(x => x.t !== 'ignorar' && x.t !== 'codigo');
  const cod = fm.cols[icod].n;
  const noArq = new Map(), comHora = fm.cols.map(() => [0, 0]);   // V2.18 (a): [preenchidas, com hora diferente de 00:00] por coluna de data
  corpo.forEach(r => {
    const k = Core.t(r[icod]); if (!k) return;
    const v = nulo(); fm.cols.forEach((x, j) => { if (x.t === 'ignorar' || x.t === 'codigo') return; let s = Core.t(r[j]); if (x.t === 'data') { s = Core.dataISO(s); if (s) { comHora[j][0]++; if (s.slice(11, 16) !== '00:00') comHora[j][1]++; } } if (s) v[x.n] = s; });
    noArq.set(k, Core.juntar(noArq.get(k), v));
  });
  // Junção: mesmo nome de campo código e ao menos um código já guardado num conjunto -> entra nele, campo a campo.
  const comum = n => { for (const k of noArq.keys()) if (mapa.has(chave(n, k))) return true; return false; };
  const mesmoCod = n => (conjs[n].campos.find(y => y.t === 'codigo') || {}).n === cod;
  if (!(conjs[c] && mesmoCod(c) && comum(c))) { const alvo = Object.keys(conjs).find(n => mesmoCod(n) && comum(n)); if (alvo) c = alvo; }
  const novoC = !conjs[c], atual = conjs[c] || { campos: [] }, tiradaNoFmt = n => fm.cols.some(y => y.n === n && y.x);   // V2.16: o formato lembrado traz as colunas tiradas e a ordem manual
  [{ n: cod, t: 'codigo' }].concat(campos).forEach(x => { if (!atual.campos.some(y => y.n === x.n)) atual.campos.push(x.t !== 'codigo' && tiradaNoFmt(x.n) ? { n: x.n, t: x.t, x: 1 } : { n: x.n, t: x.t }); });
  if (novoC && Array.isArray(fm.ordem) && fm.ordem.length) { const pos = n => { const i = fm.ordem.indexOf(n); return i < 0 ? 1e9 : i; }; atual.campos = atual.campos.map((k, i) => [k, i]).sort((a, b) => pos(a[0].n) - pos(b[0].n) || a[1] - b[1]).map(x => x[0]); atual.manual = true; }
  fm.cols.forEach((x, j) => { if (x.t === 'data' && comHora[j][0] && comHora[j][1] * 2 >= comHora[j][0]) parHora(atual, x.n); });   // ⚖️ D-199
  conjs[c] = atual; salvaConjs();
  const mudou = []; let novos = 0;
  const alt = [], comHist = regs.some(r => r.conjunto === c);   // F-100 (V2.6, ⚖️ D-163): a carga que cria o relatório é a base; registro novo só entra no histórico depois dela
  noArq.forEach((v, k) => {
    const ant = mapa.get(chave(c, k));
    if (!ant) { const o = { conjunto: c, codigo: k, v }; regs.push(o); mapa.set(chave(c, k), o); mudou.push(o); novos++; if (comHist) alt.push([k, null, null, null]); }
    else { const nv = Core.juntar(ant.v, v); if (JSON.stringify(nv) !== JSON.stringify(ant.v)) { for (const f in nv) if (nv[f] !== ant.v[f]) alt.push([k, f, ant.v[f] == null ? '' : ant.v[f], nv[f]]); ant.v = nv; mudou.push(ant); } }
  });
  ordemAuto(c);   // V2.16: a ordem automática olha os registros já somados
  await IDB.put(mudou);
  return { c, lidos: noArq.size, novos, alt };
}
/* F-127 (V2.18c itens 11 e 12): as linhas do registro (Core.linhasDoRegistro) vão para o conjunto "<conjunto> · linhas": uma linha por
   linha da ficha, código "<registro> · n", coluna "Registro" e as colunas da linha com o tipo da tela (data com Hora, D-199). O registro
   continua com "a; b" (D-210). As datas da linha são o trabalho de cada um (conjs[..].trabalho, D-212) */
const COD_LINHA = 'Linha do registro';
async function importarLinhas(arq, fm, m, c) {
  let lr; try { lr = Core.linhasDoRegistro(m); } catch (e) { return; }
  if (!lr || !lr.tabelas.length) return;
  const xc = fm.cols.find(x => x.t === 'codigo'); if (!xc || !xc.g) return;
  const porG = new Map(fm.cols.filter(x => x.g).map(x => [x.g, x])), tab = m.tabela || [];
  for (let k = 0; k < lr.tabelas.length; k++) {
    const tb = lr.tabelas[k], tr = tb.trabalho || null;
    const cs = tb.colunas.map(g => { const x = porG.get(g); if (!x || x.t === 'ignorar' || x.x) return null;
      let t = x.t === 'codigo' ? 'texto' : x.t; if (tr && tr.pessoa === g && (t === 'texto' || t === 'categoria')) t = 'categoria';   // ⚖️ D-212: a pessoa é categoria
      return { g, n: x.n, t }; }).filter(Boolean);
    if (!cs.length) continue;
    const usados = new Set([COD_LINHA.toLowerCase(), 'registro']); cs.forEach(x => { let n = x.n, i = 2; while (usados.has(n.toLowerCase())) n = x.n + ' ' + i++; usados.add(n.toLowerCase()); x.n = n; });
    const corpo = [];
    lr.registros.forEach((x, r) => {
      const v = tab[r] && tab[r][xc.g], cod = Array.isArray(v) ? Core.t(v.join('; ')) : ''; if (!cod) return;
      x.linhas[k].forEach((l, i) => corpo.push([cod + ' · ' + (i + 1), cod].concat(cs.map(y => Core.t(l[y.g] || '')))));
    });
    if (!corpo.length) continue;
    const base = (c + ' · linhas' + (k ? ' ' + (k + 1) : '')).slice(0, 290), ehNosso = n => (conjs[n].campos || []).some(y => y.t === 'codigo' && y.n === COD_LINHA);
    let nomeC = base, iC = 2; while (conjs[nomeC] && !ehNosso(nomeC)) nomeC = base + ' (' + iC++ + ')';   // revisão F-127 (B-3): não grava por cima de um relatório da pessoa com o mesmo nome
    const fm2 = { conjunto: nomeC, cols: [{ n: COD_LINHA, t: 'codigo' }, { n: 'Registro', t: 'texto' }].concat(cs.map(x => ({ n: x.n, t: x.t }))) };
    const res = await importarH(arq, fm2, corpo, null); if (!res) continue;
    const cj = conjs[res.c], nm = g => { const x = cs.find(y => y.g === g); return x ? x.n : null; };
    if (cj && tr) { const o = { nome: tr.nome || null, porque: String(tr.porque || '').slice(0, 600), pessoa: nm(tr.pessoa) };
      if (tr.inicio) { o.inicio = nm(tr.inicio); o.fim = nm(tr.fim); } else o.data = nm(tr.data);
      cj.trabalho = trabalhoLimpo(o, cj.campos); salvaConjs(); }
  }
}
// F-127: trabalho da linha guardado no relatório "· linhas" (também vem do backup): nomes de colunas que existem, textos curtos
function trabalhoLimpo(o, campos) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || !Array.isArray(campos)) return null;
  const col = n => typeof n === 'string' && campos.some(k => k.n === n) ? n : null, txt = (s, n) => typeof s === 'string' && s.trim() && s.length <= n && !NOME_RUIM.test(s) ? s : null;
  const r = { pessoa: col(o.pessoa), porque: txt(o.porque, 600) };
  if (col(o.inicio) && col(o.fim) && o.inicio !== o.fim) { r.inicio = o.inicio; r.fim = o.fim; r.nome = txt(o.nome, 200) || 'Tempo trabalhado'; }
  else if (col(o.data)) r.data = o.data; else return null;
  return r;
}
let alvoLeitura = null;   // F-114 (B-31): cliente dono da leitura em andamento
let cargaP = null, cargaFim = () => {};   // F-100: gravação da carga em curso; o backup espera ela terminar para levar registros e histórico juntos
const descartou = () => toast('Você trocou de cliente durante a leitura. O arquivo foi descartado e nada foi gravado.');
async function carregar(files, fotos) {
  // F-113 (M-10): o arquivo é do cliente aberto AGORA; seletor e abas travam até acabar e, se mesmo assim o cliente mudar, nada é gravado
  const alvo = CLI, mudou = () => CLI !== alvo; if (lendo || restaurando) { toast('Espere terminar ' + (restaurando ? 'a restauração' : 'a leitura') + '.'); return; }   // F-114 (M-11)
  lendo = true; alvoLeitura = alvo; cliRender();
  cargaP = new Promise(ok => { cargaFim = ok; });
  let tocados = [];
  try { tocados = await carregarLer(files, alvo, mudou, fotos) || []; } finally { await Prog.fim(); cargaFim(); lendo = false; alvoLeitura = null; cliRender(); }
  // F-117 (a): a janela "O que você quer acompanhar?" abre com a trava já solta (dá para carregar outro arquivo); a resposta só vale para o cliente que leu
  if (mudou()) return;
  // F-142: depois de carregar, o Painel abre no relatório que acabou de entrar (por baixo da janela "O que você quer acompanhar?")
  const ult = tocados.filter(c => conjs[c]).pop(); if (ult) { F.conjunto = ult; abas('painel'); render(); }
  for (const c of tocados) { if (mudou()) break; if (!acomp[c] && conjs[c] && doConj(c).length) { F.conjunto = c; render(); await janelaAcomp(c, alvo); } }
}
async function carregarLer(files, alvo, mudou, fotos) {
  const msgs = [], tocados = [], fila = [], reg = r => { msgs.push(r.c + ': ' + r.lidos + ' lidos, ' + r.novos + ' novos'); if (tocados.indexOf(r.c) < 0) tocados.push(r.c); };
  const tabs = []; envio.bytes = 0; histAvisos.length = 0; Prog.inicio(files);
  for (const f of files) {
    Prog.arquivo(f.name, f.size);
    try { await lerArquivo(f, fila, tabs); }
    catch (e) { toast('Não consegui ler ' + f.name + '.'); }
    Prog.feito();
  }
  if (fotos && fotos.length) fila.push({ nome: 'Fotos da câmera', fotos });   // F-102
  if (mudou()) return descartou();
  try { for (const r of await processarVarios(tabs)) reg(r); } catch (e) { toast('Não consegui ler os arquivos.'); }
  await Prog.fim();   // F-110: cada tabela tem o seu try dentro de processarVarios
  if (mudou()) return descartou();
  try { for (const r of await lerImagens(fila)) reg(r); } catch (e) { toast('Não consegui ler as imagens.'); }
  if (mudou()) return descartou();
  $('#status').textContent = msgs.concat(histAvisos).join(' · ');   // F-100: o aviso do limite do histórico (D-104) fica escrito
  if (!F.conjunto || !conjs[F.conjunto]) F.conjunto = Object.keys(conjs)[0] || '';
  mostrar = 50; render(); renderConfig(); cargaFim();   // F-100: gravado
  return tocados;   // D-09: quem abre a janela "O que você quer acompanhar?" é carregar(), depois de soltar a trava (F-117)
}

/* ---------- V2 E6 (F-100): histórico de alterações (V2.6). Dado do cliente: só no aparelho dele e no backup dele ---------- */
// um lote por tabela carregada: { n, quando (ISO), arquivo, conjunto, linhas: [[código, campo, antigo, novo]] }; campo null = registro novo
const HIST_MAX = 200000;   // ⚖️ D-104: 200 mil linhas por cliente; passou, saem as mais antigas, com aviso
let hist = [], histIndisp = false;   // F-117 (B-36): histIndisp = a leitura do histórico falhou; nada é gravado até recarregar
const histAvisos = [];
let histCache = null;   // conjunto -> Set dos códigos com histórico; refeito quando o histórico muda
function histCods(c) { if (!histCache || histCache.n !== hist.length || histCache.ult !== hist[hist.length - 1] || histCache.t !== histTotal()) { const m = new Map(); hist.forEach(l => { const s = m.get(l.conjunto) || m.set(l.conjunto, new Set()).get(l.conjunto); l.linhas.forEach(x => s.add(x[0])); }); histCache = { n: hist.length, ult: hist[hist.length - 1], t: histTotal(), m }; } return histCache.m.get(c) || new Set(); }
const histTotal = () => hist.reduce((n, l) => n + l.linhas.length, 0);
async function importarH(arq, ...a) { const r = await importar(...a); if (r) await histRegistrar(r.c, arq, r.alt); return r; }
function histCorta() {   // tira as linhas mais antigas até caber no limite; devolve o que mudou no aparelho
  let sobra = histTotal() - HIST_MAX; const del = [], put = []; let saiu = 0;
  while (sobra > 0 && hist.length) {
    const l = hist[0];
    if (l.linhas.length <= sobra) { hist.shift(); del.push(l.n); sobra -= l.linhas.length; saiu += l.linhas.length; }
    else { l.linhas = l.linhas.slice(sobra); put.push(l); saiu += sobra; sobra = 0; }
  }
  return { del, put, saiu };
}
function histAviso(saiu) {
  const txt = 'Histórico de alterações: passou do limite de ' + fmtI(HIST_MAX) + ' linhas deste cliente; as ' + fmtI(saiu) + ' mais antigas saíram.';
  histAvisos.push(txt); toast(txt);
}
async function histRegistrar(conjunto, arquivo, alt) {
  if (!alt || !alt.length) return;
  if (histIndisp) { toast('O histórico de alterações deste cliente não abriu; esta carga não entra nele. Recarregue a página.'); return; }
  const l = { n: hist.length ? hist[hist.length - 1].n + 1 : 1, quando: new Date().toISOString(), arquivo: String(arquivo || '').slice(0, 300), conjunto, linhas: alt };
  hist.push(l); const k = histCorta();
  try { await IDB.histMuda(k.put.filter(x => x !== l).concat([l]), k.del); } catch (e) { toast('Não consegui guardar o histórico de alterações (sem espaço no aparelho?).'); }
  if (k.saiu) histAviso(k.saiu);
}
const histBackup = () => hist.map(l => ({ quando: l.quando, arquivo: l.arquivo, conjunto: l.conjunto, linhas: l.linhas }));
// histórico vindo de backup: estrutura conferida, valores sempre texto; null = estrutura errada
const HIST_TXT = 300;   // F-117 (B-34): código, campo e relatório do histórico de backup passam no máximo disto; valores, do tamanho de uma célula
function histLimpo(a, conjsOk) {
  if (!Array.isArray(a)) return null;
  let out = [], total = 0;
  for (let i = a.length - 1; i >= 0; i--) {   // do mais novo para o mais velho: ao chegar no limite o resto nem é copiado
    const l = a[i];
    if (!l || typeof l !== 'object' || typeof l.conjunto !== 'string' || !l.conjunto.trim() || !Array.isArray(l.linhas) || typeof l.quando !== 'string') return null;
    const ms = Date.parse(l.quando); if (!isFinite(ms)) return null;
    const ls = [], fica = !conjsOk || !!conjsOk[l.conjunto.slice(0, HIST_TXT)];   // F-117 (B-35): relatório que o backup não tem não entra
    const ini = Math.max(0, l.linhas.length - Math.max(0, HIST_MAX - total));
    for (let j = 0; j < l.linhas.length; j++) {
      const x = l.linhas[j];
      if (!Array.isArray(x) || !(typeof x[0] === 'string' || typeof x[0] === 'number') || String(x[0]).trim() === '') return null;
      if (x[1] != null && (typeof x[1] !== 'string' || !x[1])) return null;
      if (!fica || j < ini) continue;
      const cod = String(x[0]).slice(0, HIST_TXT);
      if (x[1] == null) ls.push([cod, null, null, null]);
      else ls.push([cod, x[1].slice(0, HIST_TXT), paraTexto(x[2]).slice(0, 32000), paraTexto(x[3]).slice(0, 32000)]);
    }
    if (ls.length) { out.push({ quando: new Date(ms).toISOString(), arquivo: typeof l.arquivo === 'string' ? l.arquivo.slice(0, 300) : '', conjunto: l.conjunto.slice(0, HIST_TXT), linhas: ls }); total += ls.length; }
  }
  return out.reverse();
}
// restaurar backup: substituir troca o histórico; somar junta os lotes que ainda não estão aqui (mesma hora, arquivo, relatório e tamanho = o mesmo lote)
async function histDoBackup(lotes, subst) {
  if (histIndisp) { toast('O histórico de alterações deste cliente não abriu; o do backup não foi restaurado. Recarregue a página.'); return; }
  const k = l => l.quando + '\u0001' + l.arquivo + '\u0001' + l.conjunto + '\u0001' + l.linhas.length;
  const base = subst ? [] : hist.slice(), tem = new Set(base.map(k));
  (lotes || []).forEach(l => { if (!tem.has(k(l))) { base.push(l); tem.add(k(l)); } });
  base.sort((a, b) => a.quando < b.quando ? -1 : a.quando > b.quando ? 1 : 0);
  const antigos = hist.map(l => l.n);
  hist = base.map((l, i) => ({ n: i + 1, quando: l.quando, arquivo: l.arquivo, conjunto: l.conjunto, linhas: l.linhas }));
  const c = histCorta(); await IDB.histMuda(hist, antigos); if (c.saiu) histAviso(c.saiu);
}
const quandoTxt = iso => { const d = new Date(iso); return isNaN(d) ? '' : z2(d.getDate()) + '/' + z2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()); };   // ⚖️ D-166: dd/mm/aaaa hh:mm, hora do aparelho
const histVal = (conj, campo, v) => { const k = ((conjs[conj] || {}).campos || []).find(x => x.n === campo); return k && k.t === 'data' ? fmtData(v) : v; };
const HIST_NOVO = '\u0001novo';
const HIST_COLS = ['Data e hora', 'Arquivo', 'Relatório', 'Registro', 'Campo', 'Valor antigo', 'Valor novo'];   // ⚖️ D-165: as mesmas colunas na tela e no Excel
// linhas do histórico, da mais recente para a mais antiga, já como texto; f = { campo, per, conj, cod }
function histLinhas(f) {
  f = f || {}; const out = [], ult = hist.length ? hist[hist.length - 1].n : 0;
  const desde = f.per === '7' || f.per === '30' ? Date.now() - (+f.per) * 86400000 : null;
  for (let i = hist.length - 1; i >= 0; i--) {
    const l = hist[i];
    if (f.conj && (Array.isArray(f.conj) ? f.conj.indexOf(l.conjunto) < 0 : l.conjunto !== f.conj)) continue;
    if (f.per === 'ultima' && l.n !== ult) continue;
    if (desde != null && Date.parse(l.quando) < desde) continue;
    const q = quandoTxt(l.quando);
    for (let j = l.linhas.length - 1; j >= 0; j--) {
      const x = l.linhas[j];
      if (f.cod != null && x[0] !== f.cod) continue;
      if (f.campo && (f.campo === HIST_NOVO ? x[1] !== null : x[1] !== f.campo)) continue;
      out.push(x[1] === null ? [q, l.arquivo, l.conjunto, x[0], '—', '', '(registro novo)'] : [q, l.arquivo, l.conjunto, x[0], x[1], histVal(l.conjunto, x[1], x[2]), histVal(l.conjunto, x[1], x[3])]);
    }
  }
  return out;
}
const histTabela = (cols, linhas) => el('table', null, el('thead', null, el('tr', null, cols.map(x => el('th', { text: x })))), el('tbody', null, linhas.map(l => el('tr', null, l.map(x => el('td', { text: x }))))));
// janela flutuante simples (mesmo jeito das janelas de registros)
function janelaSimples(titulo) {
  const j = el('div', { class: 'jan', role: 'dialog', 'aria-label': titulo }), corpo = el('div', { class: 'corpo' });
  const w = Math.min(720, window.innerWidth * 0.96); j.style.left = Math.max(4, Math.min(20 + (nJan % 8) * 28, window.innerWidth - w - 4)) + 'px'; const nav = document.querySelector('header.top'), y0 = Math.max(70, nav ? nav.getBoundingClientRect().bottom + 8 : 0);   // abre abaixo do topo e da 2ª faixa (F-144): cliente e Painel/Relatório/Config continuam ao alcance
  j.style.top = Math.min(y0 + (nJan % 8) * 28, Math.max(70, window.innerHeight - 200)) + 'px'; nJan++;
  j.append(el('header', null, el('b', { text: titulo }), el('button', { type: 'button', 'aria-label': 'Fechar', text: '×', onclick: () => j.remove() })), corpo);
  j.addEventListener('pointerdown', () => { j.style.zIndex = 20 + (++abrirJanela.z || (abrirJanela.z = 1)); });
  document.body.append(j); return { j, corpo };
}
// Painel -> "Histórico de alterações": tudo do cliente, com filtro de campo e de período
function abrirHistorico() {
  const { corpo } = janelaSimples('Histórico de alterações'), f = { campo: '', per: 'tudo' }; let lim = 500;
  const campos = new Set(); let temNovo = false; hist.forEach(l => l.linhas.forEach(x => { if (x[1] === null) temNovo = true; else campos.add(x[1]); }));
  const sCampo = el('select', { 'aria-label': 'Campo' }), sPer = el('select', { 'aria-label': 'Período' }), area = el('div');
  fillSel(sCampo, [['', '(todos)']].concat([...campos].sort((a, b) => a.localeCompare(b, 'pt')).map(x => [x, x]), temNovo ? [[HIST_NOVO, '(registro novo)']] : []), '');
  fillSel(sPer, [['tudo', 'Tudo'], ['ultima', 'Última carga'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias']], 'tudo');
  const desenha = () => {
    const ls = histLinhas(f); area.textContent = '';
    area.append(el('p', { class: 'muted', text: ls.length ? fmtI(ls.length) + (ls.length === 1 ? ' alteração' : ' alterações') + (ls.length > lim ? ' (mostrando ' + fmtI(lim) + ')' : '') + '. Guardo até ' + fmtI(HIST_MAX) + ' linhas por cliente; acima disso saem as mais antigas.' : 'Nenhuma alteração guardada' + (f.campo || f.per !== 'tudo' ? ' com esse filtro.' : '. A primeira carga é a base; as cargas seguintes que mudarem um registro aparecem aqui.') }));
    if (ls.length) area.append(el('div', { class: 'tw' }, histTabela(HIST_COLS, ls.slice(0, lim))));
    if (ls.length > lim) area.append(el('button', { type: 'button', text: 'Mostrar mais', onclick: () => { lim += 500; desenha(); } }));
  };
  sCampo.onchange = () => { f.campo = sCampo.value; lim = 500; desenha(); }; sPer.onchange = () => { f.per = sPer.value; lim = 500; desenha(); };
  corpo.append(el('div', { class: 'filters' }, el('label', { class: 'f' }, 'Campo', sCampo), el('label', { class: 'f' }, 'Período', sPer)), area); desenha();
}
// cartão no Painel: botão do histórico e os registros mudados na última carga (tocar abre o registro)
function renderHist() {
  const box = $('#histUlt'); if (!box) return; box.textContent = '';
  const n = histTotal(), l = hist[hist.length - 1];
  $('#histResumo').textContent = n ? fmtI(n) + (n === 1 ? ' linha guardada' : ' linhas guardadas') + ' (limite de ' + fmtI(HIST_MAX) + ' por cliente).' : 'Nenhuma alteração guardada ainda. A primeira carga é a base; as próximas que mudarem um registro aparecem aqui.';
  if (!l) return;
  const cods = []; for (let i = l.linhas.length - 1; i >= 0 && cods.length < 10; i--) if (cods.indexOf(l.linhas[i][0]) < 0) cods.push(l.linhas[i][0]);
  box.append(el('span', { class: 'muted', text: 'Última carga com mudanças (' + l.arquivo + ', ' + quandoTxt(l.quando) + '):' }));
  cods.reverse().forEach(k => { const r = mapa.get(chave(l.conjunto, k)); const b = el('button', { type: 'button', class: 'chip', text: k, onclick: () => r && abrirRegistro(r, l.conjunto) }); b.disabled = !r; box.append(b); });
}
const abrirRegistro = (r, c) => abrirJanela('Registro ' + r.codigo, [r], c, r);
// "Exibir histórico" na janela do registro: só as linhas dele
function histDoRegistro(r, c) {
  const ls = histLinhas({ conj: c, cod: r.codigo }).map(x => [x[0], x[1], x[4], x[5], x[6]]);
  return ls.length ? el('div', { class: 'tw' }, histTabela(['Data e hora', 'Arquivo', 'Campo', 'Valor antigo', 'Valor novo'], ls)) : el('p', { class: 'muted', text: 'Este registro não tem alterações guardadas.' });
}
// Excel: aba "Histórico" (só com "Incluir histórico" marcado), as mesmas colunas da tela
function abaHistorico(wb, cs) {
  const ls = histLinhas({ conj: cs }), ws = wb.addWorksheet(nomeAba(wb, 'Histórico'));
  ws.columns = [18, 24, 20, 14, 18, 24, 24].map(w => ({ width: w }));
  ws.addRow(HIST_COLS).eachCell(c => { c.font = { bold: true, color: { argb: XC.br } }; c.fill = xFill(XC.dest); c.border = xBordas; });
  ls.forEach(l => ws.addRow(l.map(x => cortaCelula(String(x)))));
  ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1 + ls.length, column: HIST_COLS.length } };
}
/* ---------- V2.16 (F-115): ordem, nomes e colunas tiradas (por conjunto; espelhados no formato lembrado) ---------- */
// ordem automática (Core.ordemColunas) enquanto a pessoa não arrumou à mão (⚖️ D-181: a manual vence); cheio = parte dos registros com valor
function ordemAuto(c) {
  const cj = conjs[c]; if (!cj || cj.manual || !Array.isArray(cj.campos)) return false;
  const L = doConj(c), tot = L.length;
  const sem = cj.campos.filter(k => k.t !== 'hora'), hs = cj.campos.filter(k => k.t === 'hora');   // V2.18: a Hora vai logo depois da sua Data
  const info = sem.map(k => { if (k.t === 'codigo' || !tot) return { n: k.n, t: k.t, cheio: 1 }; let ch = 0; for (let i = 0; i < tot; i++) if (L[i].v[k.n]) ch++; return { n: k.n, t: k.t, cheio: ch / tot }; });
  const novo = []; Core.ordemColunas(info).forEach(i => { novo.push(sem[i]); hs.forEach(h => { if (h.par === sem[i].n) novo.push(h); }); });
  hs.forEach(h => { if (novo.indexOf(h) < 0) novo.push(h); });
  if (novo.every((k, i) => k === cj.campos[i])) return false;
  cj.campos = novo; salvaConjs(); sincFmt(c); return true;
}
// espelha no formato lembrado (raiox_fmt) a ordem manual e as tiradas do conjunto (os nomes já vão pelas colunas)
function sincFmt(c) {
  const cj = conjs[c]; if (!cj) return; let mud = false;
  Object.keys(fmts).forEach(f => {
    const fm = fmts[f]; if (!fm || fm.conjunto !== c || !Array.isArray(fm.cols)) return; mud = true;
    if (cj.manual) fm.ordem = cj.campos.map(k => k.n); else delete fm.ordem;
    fm.cols.forEach(x => { const k = cj.campos.find(y => y.n === x.n); if (k && k.x) x.x = 1; else delete x.x; });
  });
  if (mud) store.set('raiox_fmt', fmts);
}
const salvaColunas = c => { salvaConjs(); sincFmt(c); render(); renderConfig(); };
function moverCampo(c, n, d) {   // ◀ ▶: troca com a vizinha que aparece
  const cj = conjs[c]; if (!cj) return; const a = cj.campos.findIndex(k => k.n === n); if (a < 0) return;
  let j = a + d; while (j >= 0 && j < cj.campos.length && cj.campos[j].x) j += d;
  if (j < 0 || j >= cj.campos.length) return;
  const t = cj.campos[a]; cj.campos[a] = cj.campos[j]; cj.campos[j] = t; cj.manual = true; salvaColunas(c);
}
function moverPara(c, de, para) {   // arrastar: a coluna cai no lugar da outra
  const cj = conjs[c]; if (!cj || de === para) return; const a = cj.campos.findIndex(k => k.n === de); if (a < 0 || !cj.campos.some(k => k.n === para)) return;
  const [k] = cj.campos.splice(a, 1); let b = cj.campos.findIndex(x => x.n === para); if (b >= a) b++;
  cj.campos.splice(b, 0, k); cj.manual = true; salvaColunas(c);
}
function tirarCampo(c, n) {
  const k = ((conjs[c] || {}).campos || []).find(x => x.n === n); if (!k || k.t === 'codigo') return;
  k.x = 1; salvaColunas(c); toast('Coluna “' + n + '” tirada. O dado continua guardado: “Mostrar colunas tiradas” traz de volta.');
}
function mostrarTiradas(c) { ((conjs[c] || {}).campos || []).forEach(k => { delete k.x; }); salvaColunas(c); }
const trocaSeg = (id, de, para) => String(id).split('\u0001').map(x => x === de ? para : x).join('\u0001');
// nome do campo dentro de uma conta personalizada: entre aspas ou como palavra solta (mesma comparação do Core.compilaFormula)
const trocaNaFormula = (f, de, para) => Core.trocaCampoFormula(f, de, para);   // F-117: pelo tokenizador do Core (nome de função e valor de filtro não mudam)
// renomear em "Registros": vale em todo o app (registros, formato lembrado, filtros, painel, relatório, contas e pedidos)
async function renomearCampo(c, de, para0) {
  const para = cliNome(para0), cj = conjs[c], k = cj && cj.campos.find(x => x.n === de);
  if (!k || !para || para === de) { render(); return; }
  if (lendo || restaurando) { toast('Espere terminar ' + (restaurando ? 'a restauração' : 'a leitura') + '. O nome não mudou.'); render(); return; }
  if (para.length > 200 || NOME_RUIM.test(para) || /["“”]/.test(para)) { toast('Esse nome não serve para coluna (sem aspas e sem caracteres invisíveis). O nome não mudou.'); render(); return; }
  if (cj.campos.some(x => x !== k && cliIgual(x.n, para))) { toast('Já existe a coluna “' + para + '” neste relatório. O nome não mudou.'); render(); return; }
  if ((contas[c] || []).some(x => trocaNaFormula(x.formula, de, para).length > 300)) { toast('Com esse nome, uma conta personalizada passaria de 300 caracteres. O nome não mudou; encurte a conta ou o nome.'); render(); return; }   // F-121 (M-13)
  const troca = s => s === de ? para : s, mudou = [];
  k.n = para; cj.campos.forEach(x => { if (x.t === 'hora' && x.par === de) x.par = para; });   // V2.18: a Hora acompanha a Data
  if (cj.papeis && cj.papeis[Core.norm(de)] && Core.norm(de) !== Core.norm(para)) { cj.papeis[Core.norm(para)] = cj.papeis[Core.norm(de)]; delete cj.papeis[Core.norm(de)]; }   // V2.19 E19b: a resposta do papel acompanha o nome
  if (cj.trabalho) ['inicio', 'fim', 'data', 'pessoa'].forEach(q => { if (cj.trabalho[q] === de) cj.trabalho[q] = para; });   // F-127
  if (cj.tempos) { const tp = nulo(); Object.keys(cj.tempos).forEach(q => { tp[q.split('\u2192').map(troca).join('\u2192')] = cj.tempos[q]; }); cj.tempos = tp; }
  Object.keys(fmts).forEach(f => { const fm = fmts[f]; if (!fm || fm.conjunto !== c) return; (fm.cols || []).forEach(x => { if (x.n === de) x.n = para; }); if (Array.isArray(fm.ordem)) fm.ordem = fm.ordem.map(troca); });
  regs.forEach(r => { if (r.conjunto !== c || !(de in r.v)) return; const v = nulo(); Object.keys(r.v).forEach(q => { v[q === de ? para : q] = r.v[q]; }); r.v = v; mudou.push(r); });
  if (F.conjunto === c) ['cd', 'cat', 'tA', 'tB'].forEach(q => { F[q] = troca(F[q]); });
  if (Array.isArray(acomp[c])) acomp[c] = acomp[c].map(i => trocaSeg(i, de, para));
  if (layouts[c]) layouts[c].itens.forEach(i => { i.id = trocaSeg(i.id, de, para); });
  if (relG[c]) relG[c].partes.forEach(p => { p.id = trocaSeg(p.id, de, para); });
  if (meus[c]) meus[c].forEach(p => { p.campo = p.campo == null ? p.campo : troca(p.campo); p.agrupar = p.agrupar == null ? p.agrupar : troca(p.agrupar); p.filtros.forEach(x => { x.campo = troca(x.campo); }); });
  if (contas[c]) contas[c].forEach(x => { x.formula = trocaNaFormula(x.formula, de, para); });
  { const sn = sinMap(); let ms = false; if (!Object.keys(conjs).some(o => o !== c && conjs[o].campos.some(x => x.n === de))) Object.keys(sn).forEach(a => { if (sn[a] === de) { sn[a] = para; ms = true; } }); if (ms) store.set('raiox_sin', sn); }   // F-117: sinônimo que aponta para a coluna acompanha
  store.set('raiox_fmt', fmts); salvaAcomp(); salvaLay(); salvaRel(); salvaMeus(); salvaContas(); salvaColunas(c);
  try { await IDB.put(mudou); } catch (e) { toast('Não consegui gravar o nome novo nos registros guardados (sem espaço no aparelho?).'); }
}

/* ---------- filtros ---------- */
// V2.16 (F-115): coluna tirada (x: 1) some de todo o app, mas o dado fica (⚖️ D-180); camposVis = as que aparecem, na ordem guardada
const camposVis = c => ((conjs[c] || {}).campos || []).filter(k => !k.x);
const camposDe = (c, t) => camposVis(c).filter(x => x.t === t || (t === 'categoria' && x.t === 'situacao'));   // situação também é categoria
const doConj = c => regs.filter(r => r.conjunto === c);
function campoData(c) { const ds = camposDe(c, 'data'); return (ds.find(x => x.n === F.cd) || ds[0] || {}).n; }
const buscaTx = new WeakMap();   // F-117 (c): texto normalizado de cada registro, guardado por objeto de valores (troca de valores = objeto novo)
function textoBusca(r) { let t = buscaTx.get(r.v); if (!t || t.c !== r.codigo) { t = { c: r.codigo, s: Core.norm(r.codigo + ' ' + Object.values(r.v).join(' ')) }; buscaTx.set(r.v, t); } return t.s; }
function filtrar(c, comCat) {
  let L = doConj(c); const cd = campoData(c);
  if (F.per !== 'tudo' && cd) {
    const de = F.per === 'mes' ? F.mes : F.de, ate = F.per === 'mes' ? F.mes : F.ate;
    L = L.filter(r => { const d = (r.v[cd] || '').slice(0, F.per === 'mes' ? 7 : 10); return d && (!de || d >= de) && (!ate || d <= ate); });
  } else if (F.per !== 'tudo') L = [];
  if (comCat !== false && F.cat && F.val && camposDe(c, 'categoria').some(x => x.n === F.cat)) L = L.filter(r => r.v[F.cat] === F.val);
  if (F.q) { const q = Core.norm(F.q); L = L.filter(r => textoBusca(r).indexOf(q) >= 0); }
  return L;
}
const textoFiltros = () => { const p = []; if (F.per === 'mes' && F.mes) p.push('Mês ' + F.mes); if (F.per === 'de') p.push('De ' + (F.de || '…') + ' até ' + (F.ate || '…')); if (F.cat && F.val) p.push(F.cat + ' = ' + F.val); if (F.q) p.push('Busca “' + F.q + '”'); return p.join(' · '); };

/* ---------- tela ---------- */
function fillSel(s, ops, cur) { s.textContent = ''; ops.forEach(([v, t]) => s.append(el('option', { value: v, text: t }))); if (ops.some(o => o[0] === cur)) s.value = cur; }
function tabela(campos, lista, abre, semCab) {   // F-100: com abre, o código vira botão que abre a janela do registro (Exibir histórico)
  return el('table', null, el('thead', null, el('tr', null, semCab ? [] : campos.map(c => el('th', { text: c.n })))),
    el('tbody', null, (hp => lista.map(r => el('tr', null, campos.map(c => c.t === 'codigo' && abre ? el('td', null, el('button', Object.assign({ type: 'button', class: 'codReg', text: r.codigo, onclick: () => abre(r) }, abre.hc && abre.hc.has(r.codigo) ? { title: 'Tem histórico de alterações: toque para ver' } : {}))) : el('td', { text: celTxt(r, c, hp) })))))(horasNa(campos))));
}
// V2.16 (F-115): "Registros" com os títulos que se arrumam: toque no nome = renomear; ◀ ▶ e arrastar = mudar de lugar; × = tirar
let colEd = null, colArr = null;   // coluna em edição de nome { c, n } e coluna sendo arrastada (só na memória)
function tabelaReg(c, campos, lista, abre) {
  const t = tabela(campos, lista, abre, true), tr = t.querySelector('thead tr');   // F-117: o cabeçalho só é montado uma vez
  campos.forEach((k, ix) => tr.append(thReg(c, k, ix, campos.length)));
  return t;
}
function thReg(c, k, ix, n) {
  const th = el('th', { scope: 'col', class: 'thReg' });
  if (colEd && colEd.c === c && colEd.n === k.n) {
    const inp = el('input', { type: 'text', value: k.n, maxlength: '200', 'aria-label': 'Novo nome da coluna ' + k.n }); let feito = false;
    const fim = ok => { if (feito) return; feito = true; colEd = null; if (ok && inp.value !== k.n) renomearCampo(c, k.n, inp.value); else render(); };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); fim(true); } else if (e.key === 'Escape') { e.preventDefault(); fim(false); } };
    inp.onblur = () => fim(true); inp.onclick = e => e.stopPropagation();
    th.append(inp); setTimeout(() => { if (inp.isConnected) { inp.focus(); inp.select(); } }, 0);
    return th;
  }
  const bt = (lab, txt, fn, off) => { const b = el('button', { type: 'button', class: 'colBt ' + txt, 'aria-label': lab, title: lab, onclick: e => { e.stopPropagation(); fn(); } }); b.disabled = !!off; return b; };
  th.append(el('div', { class: 'thLin' }, bt('Mover para a esquerda', 'cbEsq', () => moverCampo(c, k.n, -1), ix === 0), el('span', { class: 'thNome', text: k.n }),
    bt('Mover para a direita', 'cbDir', () => moverCampo(c, k.n, 1), ix === n - 1), k.t === 'codigo' ? null : bt('Tirar coluna', 'cbTir', () => tirarCampo(c, k.n))));
  th.title = 'Toque no nome para renomear. Arraste para mudar de lugar.'; th.tabIndex = 0; th.draggable = true;
  const edita = () => { colEd = { c, n: k.n }; render(); };
  th.onclick = e => { if (!e.target.closest('button')) edita(); };
  th.onkeydown = e => { if ((e.key === 'Enter' || e.key === 'F2') && e.target === th) { e.preventDefault(); edita(); } };
  th.ondragstart = e => { colArr = { c, n: k.n }; try { e.dataTransfer.setData('text/plain', k.n); e.dataTransfer.effectAllowed = 'move'; } catch (x) { /* segue */ } };
  th.ondragover = e => { if (colArr && colArr.c === c) { e.preventDefault(); th.classList.add('alvo'); } };
  th.ondragleave = () => th.classList.remove('alvo');
  th.ondrop = e => { e.preventDefault(); th.classList.remove('alvo'); const a = colArr; colArr = null; if (a && a.c === c && a.n !== k.n) moverPara(c, a.n, k.n); };
  th.ondragend = () => { colArr = null; };
  return th;
}
// F-89 (E1 M-1, E3 B-2): máximo e mínimo por laço (sem spread: o Safari recusa mais de ~65 mil argumentos) e só com valores finitos
const maxPor = (a, f, ini) => { let m = ini; for (let i = 0; i < a.length; i++) { const v = f(a[i]); if (Number.isFinite(v) && v > m) m = v; } return m; };
const minPor = (a, f, ini) => { let m = ini; for (let i = 0; i < a.length; i++) { const v = f(a[i]); if (Number.isFinite(v) && v < m) m = v; } return m; };
const fin = v => Number.isFinite(v) ? v : 0;
const PONTOS = 120, ult = a => a.length > PONTOS ? a.slice(-PONTOS) : a;   // ⚖️ F-89: linha e área desenham no máximo os últimos 120 pontos (a tabela traz todos)
let barrasVetor = false;   // ⚖️ D-87: dentro do Relatório as barras saem em SVG (vetor) para o PDF; fora dele continuam como botões
function barrasSvg(itens, abrir) {
  // V2.19 E19c (H-05): a coluna do número tem a largura do maior número (fonte 11, negrito, ~6,6 por caractere); a barra nunca passa dela
  const rots = itens.map(i => Number.isFinite(i[1]) ? String(i[3] != null ? i[3] : i[1]) : '—'), VX = Math.max(40, Math.ceil(rots.reduce((m, t) => Math.max(m, t.length), 0) * 6.6) + 8);
  const LH = 22, LX = 112, W = Math.max(360, LX + 40 + VX), BW = W - LX - VX, max = maxPor(itens, i => Math.abs(i[1]), 1);
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + Math.max(1, itens.length) * LH, width: '100%', role: 'group', 'aria-label': 'Gráfico de barras', class: 'barrasSvg' });   // BW mínimo 40: se o número for enorme a barra encurta, nunca cobre
  itens.forEach(([nome, n, lista, rot], i) => {
    const y = i * LH, v = Number.isFinite(n) ? String(rot != null ? rot : n) : '—', g = sv('g', {});
    g.append(sv('rect', { x: 0, y, width: W, height: LH, fill: 'transparent' }), svgTxt(curto(nome, 17), { x: 0, y: y + LH / 2, 'dominant-baseline': 'central', 'font-size': 11, fill: 'currentColor' }),
      sv('rect', { x: LX, y: y + 4, width: n4(Math.max(2, BW * (Math.abs(fin(n)) / max))), height: LH - 8, rx: 3, fill: '#2563eb', 'fill-opacity': 0.85 }), svgTxt(v, { x: W, y: y + LH / 2, 'text-anchor': 'end', 'dominant-baseline': 'central', 'font-size': 11, 'font-weight': 700, fill: 'currentColor' }));
    svg.append(pedaco(g, nome + ': ' + v, () => abrir(nome, lista)));
  });
  return svg;
}
function barras(itens, abrir) {
  if (barrasVetor) return barrasSvg(itens, abrir);
  const max = maxPor(itens, i => Math.abs(i[1]), 1);
  return el('div', { class: 'bars' }, itens.map(([nome, n, lista, rot]) => el('button', { class: 'bar', type: 'button', onclick: () => abrir(nome, lista) }, el('span', { text: nome }), el('i', { style: 'width:' + Math.max(2, 100 * (Math.abs(fin(n)) / max)) + '%' }), el('b', { text: Number.isFinite(n) ? (rot != null ? rot : n) : '—' }))));
}
function agrupa(lista, fn) { const m = new Map(); lista.forEach(r => { const k = fn(r); if (k == null || k === '') return; (m.get(k) || m.set(k, []).get(k)).push(r); }); return m; }

const COL_D = new Intl.Collator(), COL_N = new Intl.Collator('pt', { numeric: true });   // F-117 (c): comparadores criados uma vez (localeCompare por par custa caro)
function render() {
  const cs = Object.keys(conjs).filter(c => doConj(c).length);
  $('#semDados').hidden = cs.length > 0; $('#comDados').hidden = !cs.length; $('#acRow').hidden = !cs.length;
  if (!cs.length) { $('#dadosTopo').textContent = ''; if (relAberto) abas('painel'); return; }
  if (!conjs[F.conjunto]) F.conjunto = cs[0];
  const c = F.conjunto, camposC = camposVis(c);
  fillSel($('#fConj'), cs.map(x => [x, x]), c); $('#lConj').hidden = cs.length < 2;
  const ds = camposDe(c, 'data'), cats = camposDe(c, 'categoria');
  fillSel($('#fCD'), ds.map(x => [x.n, x.n]), F.cd); F.cd = $('#fCD').value; $('#lCD').hidden = ds.length < 2;
  fillSel($('#fCat'), [['', '(nenhum)']].concat(cats.map(x => [x.n, x.n])), F.cat); F.cat = $('#fCat').value;
  const base = filtrar(c, false);
  const vals = F.cat ? [...new Set(base.map(r => r.v[F.cat]).filter(Boolean))].sort() : [];
  fillSel($('#fVal'), [['', '(todos)']].concat(vals.map(x => [x, x])), F.val); F.val = $('#fVal').value;
  $('#fPer').value = F.per; $('#lMes').hidden = F.per !== 'mes'; $('#lDe').hidden = $('#lAte').hidden = F.per !== 'de';
  const L = filtrar(c), todos = doConj(c); $('#gerarXlsx').disabled = !todos.length;
  const cd = campoData(c), datas = cd ? L.map(r => r.v[cd]).filter(Boolean).sort() : [];
  $('#kTotal b').textContent = L.length; $('#kTotal span').textContent = 'Total de registros' + (L.length !== todos.length ? ' (de ' + todos.length + ' guardados)' : '');
  $('#kAnt b').textContent = datas.length ? fmtData(datas[0]) : '—'; $('#kNov b').textContent = datas.length ? fmtData(datas[datas.length - 1]) : '—';
  $('#kAnt span').textContent = 'Mais antigo' + (cd && ds.length > 1 ? ' (' + cd + ')' : ''); $('#kNov span').textContent = 'Mais novo' + (cd && ds.length > 1 ? ' (' + cd + ')' : '');
  $('#kTotal').onclick = () => abrirJanela('Todos os registros', L, c);
  const dia = r => String(r.v[cd] || '').slice(0, 10), pontaData = (alvo, nome) => () => { if (!datas.length) return; const d = String(alvo).slice(0, 10); abrirJanela(nome + ' (' + fmtData(alvo) + ')', L.filter(r => dia(r) === d), c); };
  $('#kAnt').onclick = pontaData(datas[0], 'Mais antigo'); $('#kNov').onclick = pontaData(datas[datas.length - 1], 'Mais novo');

  const escolhidos = blocosEscolhidos(c); $('#kpis').hidden = $('#blocos').hidden = !!escolhidos.length; $('#blocosEsc').hidden = !escolhidos.length;
  const meusB = blocosMeus(c); $('#btnEntender').hidden = !(escolhidos.length || meusB.length); $('#blocosEsc').textContent = '';
  $('#meusInd').hidden = !meusB.length; $('#meusGrade').textContent = ''; meusB.forEach(b => $('#meusGrade').append(b.desenha(L, c)));
  const ed = modoEd && !!escolhidos.length; $('#btnLay').hidden = !escolhidos.length; $('#btnLay').textContent = ed ? 'Concluir edição' : 'Editar layout'; $('#abasPainel').hidden = $('#layFerr').hidden = true; $('#blocosEsc').className = 'grid2';
  if (escolhidos.length) { if (layouts[c] || ed) renderLay(c, L, ed); else { const au = idsAuto(c); (au.length ? blocosLay(c, layGet(c)).map(x => x.b) : escolhidos).forEach(b => $('#blocosEsc').append(b.desenha(L, c))); } }   // sem quadro de tempo, não monta o catálogo de novo (busca rápida)
  const bl = $('#blocos'); bl.textContent = '';
  const bc = boca(c), qp = quadroPapeis(c, todos);   // V2.19 E19b: "Preciso da sua ajuda" com o papel das categorias (F-144: vai para a faixa âmbar da composição)
  const dsD0 = ds.filter(k => todos.some(r => r.v[k.n])), comp = composicao(L, c, todos, ds, dsD0, cats, cd);
  { const tp = dsD0.length >= 2 ? (parTempo(dsD0), paresTempo(L, F.tA, F.tB).map(x => x[1])) : [], pc = Core.pctDentro(tp, prazoMs()), mt = cfg.meta === undefined ? 90 : cfg.meta;   // Config: "Hoje: 64% dentro do prazo"
    $('#cfgHoje').textContent = pc == null ? '' : 'Hoje: ' + Math.round(pc) + '% dos ' + unidN(c, 2) + ' dentro do prazo.' + (mt != null && pc < mt ? ' Faltam ' + Math.round(mt - pc) + ' pontos para a meta.' : ''); }
  const faixa = $('#faixaAjuda'), gx = $('#gerarXlsx'); $('#cardRelLinha').append(gx); faixa.textContent = ''; faixa.hidden = !qp;
  if (qp) { faixa.append(qp, gx); $('#cardRel').hidden = true; } else $('#cardRel').hidden = false;
  $('#dadosTopo').textContent = (ORG() ? ' · ' : '') + c + ' · ' + fmtI(L.length) + ' registros';
  if (!escolhidos.length) { const qh = quadroHierarquia(c, todos); if (qh) bl.append(qh); }   // V2.19 E19d: uma categoria dentro da outra
  if (!escolhidos.length) cats.slice(0, 3).forEach(cat => {   // F-144 ⚖️ D-262: ficam aqui mesmo com o gráfico em pé no alto (a tela tem de ser igual ao Painel do Excel, CA-41/46)
    const g = [...agrupa(L, r => r.v[cat.n])].sort((a, b) => b[1].length - a[1].length).slice(0, 8).map(([k, l]) => [k, l.length, l]);
    if (g.length) bl.append(cartao({ regs: L, nome: 'Por ' + cat.n }, el('p', { class: 'muted bocaFrase', text: titCat(bc, cat.n) + ': ' + g[0][0] + ' (' + qtdUn(bc, g[0][1]) + ')' }), el('p', { class: 'muted', text: 'Contando ' + unidN(c, 2) + ' (coluna ' + cat.n + ')' }), barras(g, (k, l) => abrirJanela(cat.n + ': ' + k, l, c))));
  });
  if (cd && !escolhidos.length) {   // F-144 ⚖️ D-262: idem para "Por mês"
    const g = [...agrupa(L, r => (r.v[cd] || '').slice(0, 7))].sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-12).map(([k, l]) => [k.slice(5) + '/' + k.slice(0, 4), l.length, l]);
    if (g.length) bl.append(cartao({ regs: L, nome: 'Por mês (' + cd + ')' }, barras(g, (k, l) => abrirJanela('Mês ' + k, l, c))));
  }
  // F-115 (Galindo, 01/12): quadro que depende de coluna só aparece se a coluna tem valor em algum registro guardado
  const comDado = k => todos.some(r => r.v[k.n]), dsD = ds.filter(comDado);
  if (dsD.length >= 2 && !escolhidos.length) bl.append(cartaoTempo(L, c, dsD));
  if (!escolhidos.length) {   // V2.17: tempos ligados ao registro e às relações dele; sem valor e mais antigo em aberto com a unidade
    const rels = relacoes(c, todos), sv = segundaVolta(c, todos, dsD);
    quadrosTempoRel(L, c, sv.ints, rels).forEach(q => bl.append(q));
    const ma = quadroMaisAntigo(L, c, rels); if (ma) bl.append(ma);
    const semV = quadrosSemValor(L, c, todos, rels); semV.forEach(q => bl.append(q));
    const dt = quadroDaParaTirar(c, sv, rels, semV); if (dt) bl.append(dt);
  }
  // F-118 (c) → F-150: com indicadores escolhidos, os quadros de tempo são blocos do layout (catálogo 'trel'), não ficam mais fora das abas
  const txs = camposDe(c, 'texto').filter(comDado);
  if (txs.length && !escolhidos.length) bl.append(el('div', { class: 'card' }, el('h3', { text: 'Possíveis repetidos' }), el('p', { class: 'muted', text: 'Registros com texto parecido em “' + txs[0].n + '”, para você decidir.' }),
    el('button', { type: 'button', id: 'btnRep', text: 'Procurar repetidos', onclick: () => procurarRepetidos(L, c, txs[0].n) })));

  { const per = periodoTxt(L, cd), un2 = unidN(c, 2);   // F-154 (e): todo bloco diz período e quantos registros entraram
    [...bl.children].forEach(b => { if (b.classList.contains('card') && !b.querySelector('.quemMede')) b.append(linhaMede(fmtI(L.length) + ' ' + un2 + (per ? ' · ' + per + ' (pela coluna ' + cd + ')' : ''))); }); }
  const campos = camposC, vis = L.slice().sort((a, b) => cd ? COL_D.compare(b.v[cd] || '', a.v[cd] || '') : COL_N.compare(a.codigo, b.codigo));
  const tw = $('#tabReg'), sx = tw.scrollLeft; tw.textContent = ''; const abreR = r => abrirRegistro(r, c); abreR.hc = histCods(c); tw.append(tabelaReg(c, campos, vis.slice(0, mostrar), abreR)); tw.scrollLeft = sx;
  const tir = conjs[c].campos.filter(k => k.x); $('#regTiradas').hidden = !tir.length; $('#regTiradas').textContent = 'Mostrar colunas tiradas (' + tir.length + ')'; $('#regTiradas').title = tir.map(k => k.n).join(', '); $('#regTiradas').onclick = () => mostrarTiradas(c);

  $('#maisReg').hidden = vis.length <= mostrar; $('#infoReg').textContent = 'Mostrando ' + Math.min(mostrar, vis.length) + ' de ' + vis.length;
  $('#maisReg').onclick = () => { mostrar += 100; render(); };
  renderHist();
  if (relAberto) renderRel();
}
function parTempo(ds) { if (!ds.some(x => x.n === F.tA)) F.tA = ds[0].n; if (!ds.some(x => x.n === F.tB) || F.tB === F.tA) F.tB = (ds.find(x => x.n !== F.tA) || ds[1]).n; return [F.tA, F.tB]; }
const paresTempo = (L, A, B) => { const itens = []; L.forEach(r => { const a = Core.msISO(r.v[A]), b = Core.msISO(r.v[B]); if (a != null && b != null && b >= a) itens.push([r, b - a]); }); return itens; };
// F-153 (c)(f): nome do tempo pelo par de colunas (o usuário pode renomear em F.tNome); (e): período e recorte em cada bloco
const nomePar = (a, b) => {
  const A = Core.norm(a).toLowerCase(), B = Core.norm(b).toLowerCase(), ini = /inicio|inicial|atendimento|execucao|comeco/, fim = /\bfim\b|final|conclu|encerr|termino|entrega|baixa/, ped = /pedido|abertura|solicit|criacao|registro|entrada/;
  if (ped.test(A) && ini.test(B) && !fim.test(B)) return 'aguardo para execução';
  if (ini.test(A) && fim.test(B)) return 'tempo de execução';
  if (ped.test(A) && fim.test(B)) return 'tempo total até concluir';
  return 'tempo de ' + a + ' até ' + b;
};
const nomeTempo = () => (F.tNome && F.tNome[F.tA + '>' + F.tB]) || nomePar(F.tA, F.tB);
const periodoTxt = (L, cd) => { const v = cd ? L.map(r => String(r.v[cd] || '').slice(0, 10)).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort() : []; return v.length ? 'de ' + fmtD(v[0]) + ' a ' + fmtD(v[v.length - 1]) : ''; };
const relMedeTxt = (c, L) => { const per = periodoTxt(L, campoData(c)); return fmtI(L.length) + ' ' + unidN(c, 2) + ' entram' + (per ? ' · ' + per : ''); };
const linhaMede = (txt) => el('p', { class: 'quemMede muted', text: txt });
const semanaDe = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function cartaoTempo(L, c, ds, titulo) {
  parTempo(ds); const todos = paresTempo(L, F.tA, F.tB), ss = camposDe(c, 'situacao'), sit = ss.length ? ss[0].n : null;
  F.tSit = sit ? (F.tSit || 'todas') : 'todas'; F.tVis = F.tVis || 'faixas';
  const itens = sit && F.tSit !== 'todas' ? todos.filter(x => emAberto(x[0], sit) === (F.tSit === 'abertas')) : todos;
  const durs = itens.map(x => x[1]), pct = Core.pctDentro(durs, prazoMs()), m = Core.meta(pct, cfg.meta);
  const sa = el('select', { 'aria-label': 'De' }, ds.map(x => el('option', { value: x.n, text: x.n }))), sb = el('select', { 'aria-label': 'Até' }, ds.map(x => el('option', { value: x.n, text: x.n })));
  sa.value = F.tA; sb.value = F.tB; sa.onchange = () => { F.tA = sa.value; render(); }; sb.onchange = () => { F.tB = sb.value; render(); };
  const VIS = [['faixas', 'Por faixa'], ['dia', 'Por dia'], ['semana', 'Por semana'], ['mes', 'Por mês'], ['cat', 'Por categoria'], ['os', 'Por ' + unidade(c)]];
  const botoes = el('div', { class: 'row tVis', role: 'group', 'aria-label': 'Forma de ver o tempo' }, VIS.map(([k, t]) => el('button', { type: 'button', class: F.tVis === k ? 'on' : '', 'aria-pressed': String(F.tVis === k), text: t, onclick: () => { F.tVis = k; render(); } })));
  const selSit = sit ? el('label', { class: 'f' }, 'Situação ', (() => { const x = el('select', { 'aria-label': 'Situação dos registros no tempo' }, [['todas', 'Todas'], ['abertas', 'Só abertas'], ['fechadas', 'Só fechadas']].map(([v, t]) => el('option', { value: v, text: t }))); x.value = F.tSit; x.onchange = () => { F.tSit = x.value; render(); }; return x; })()) : null;
  let corpo;
  if (F.tVis === 'faixas') {
    const fx = Core.FAIXAS.map((n, i) => [n, 0, []]); itens.forEach(([r, d]) => { const f = fx[Core.faixa(d)]; f[1]++; f[2].push(r); });
    corpo = barras(fx, (k, l) => abrirJanela(k + ' (' + F.tA + ' → ' + F.tB + ')', l, c));
  } else {
    const cp = F.tVis === 'cat' ? catPrincipal(L, camposDe(c, 'categoria')) : null, por = new Map();
    itens.forEach(([r, d]) => { const ms = Core.msISO(r.v[F.tA]); let k = null;
      if (F.tVis === 'cat') k = cp ? r.v[cp.n] : null; else if (F.tVis === 'os') k = r.codigo; else if (ms != null) k = F.tVis === 'dia' ? String(r.v[F.tA]).slice(0, 10) : F.tVis === 'semana' ? semanaDe(ms) : String(r.v[F.tA]).slice(0, 7);
      if (k != null && k !== '') (por.get(k) || por.set(k, []).get(k)).push(d); });
    let linhas = [...por].map(([k, v]) => [k, Core.mediana(v), v.length]);
    linhas = F.tVis === 'cat' || F.tVis === 'os' ? linhas.sort((a, b) => b[1] - a[1]).slice(0, 12) : linhas.sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-24);
    const nome = k => F.tVis === 'semana' ? 'sem. ' + fmtD(k) : F.tVis === 'mes' ? k.slice(5, 7) + '/' + k.slice(0, 4) : F.tVis === 'dia' ? fmtD(k) : k;
    const mx = linhas.reduce((a, x) => x[1] > a ? x[1] : a, 0), dias = mx >= 48 * 3600000, u = dias ? 86400000 : 3600000;
    corpo = linhas.length ? el('div', { class: 'tcBloco' }, el('p', { class: 'muted', text: 'mediana do tempo em ' + (dias ? 'dias' : 'horas') + ' · nº de OS entre parênteses' }),
      linhas.map(([k, v, n], i) => el('div', { class: 'tcRow' }, el('span', { class: 'tcNome', text: nome(k) + ' (' + fmtI(n) + ')', title: String(k) }), el('div', { class: 'tcTrilha' }, el('div', { class: 'tcBarra', style: 'width:' + (mx ? v / mx * 100 : 0).toFixed(1) + '%;background:' + listrasH(i === 0) })), el('span', { class: 'tcNum', text: f1(v / u) }))))
      : el('p', { class: 'muted', text: F.tVis === 'cat' && !cp ? 'Não há categoria para separar.' : 'Sem registros com as duas datas nesta visão.' });
  }
  const un = unidN(c, 2), cd = F.tA;
  const sitTxt = sit ? ' · situações: ' + (F.tSit === 'abertas' ? 'só abertas' : F.tSit === 'fechadas' ? 'só fechadas' : 'todas') : '';
  return el('div', { class: 'card', id: 'cartaoTempo' }, el('h3', { text: titulo || 'Tempo entre datas' }), el('div', { class: 'row' }, sa, ' → ', sb), el('p', { class: 'quemMede' }, el('b', { text: nomeTempo() }), ' (de ' + F.tA + ' até ' + F.tB + ')'),
    botoes, selSit, el('label', { class: 'f' }, 'Nome deste tempo ', (() => { const x = el('input', { type: 'text', maxlength: '60', 'aria-label': 'Nome deste tempo', value: nomeTempo() }); x.onchange = () => { F.tNome = F.tNome || {}; F.tNome[F.tA + '>' + F.tB] = x.value.trim().slice(0, 60) || undefined; render(); }; return x; })()),
    linhaMede('mediana do ' + nomeTempo() + ', por registro · ' + fmtI(durs.length) + ' ' + un + ' com as duas datas' + sitTxt + (periodoTxt(itens.map(x => x[0]), cd) ? ' · ' + periodoTxt(itens.map(x => x[0]), cd) + ' (pela coluna ' + cd + ')' : '')),
    el('p', null, 'Mediana: ', el('b', { text: Core.hm(Core.mediana(durs)) })), !temPrazo() ? null : el('p', { class: pct != null && m.ok ? 'good' : '' }, 'Dentro de ' + cfg.prazoH + ' h: ', el('b', { text: pct == null ? '—' : pct.toFixed(1).replace('.', ',') + '%' }), m.txt ? ' · ' + m.txt : ''),
    corpo);   // F-144: os 3 mostradores moram na composição do alto do painel (composicao)
}
// F-144 (tema raio X): três mostradores redondos (no prazo, tempo típico, maior tempo), só desenho; os números são os do cartão
function mostrador(rotulo, valor, frac, nota) {
  const f = Number.isFinite(frac) ? Math.max(0, Math.min(1, frac)) : 0, C = 2 * Math.PI * 62, an = f * 2 * Math.PI - Math.PI / 2;
  const svg = sv('svg', { viewBox: '0 0 200 200', width: 150, height: 150, 'aria-hidden': 'true', class: 'mostrador' });
  svg.append(sv('circle', { cx: 100, cy: 100, r: 92, fill: 'none', stroke: '#24454F', 'stroke-width': 1 }));
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * 2 * Math.PI - Math.PI / 2, lg = i % 5 === 0, r1 = lg ? 76 : 80, P = (r, k) => n4(100 + r * (k ? Math.sin(a) : Math.cos(a)));
    svg.append(sv('line', { x1: P(r1, 0), y1: P(r1, 1), x2: P(88, 0), y2: P(88, 1), stroke: i / 60 <= f ? '#22D3EE' : '#2B5560', 'stroke-width': lg ? 2 : 1 }));
  }
  svg.append(sv('circle', { cx: 100, cy: 100, r: 62, fill: 'none', stroke: '#1A353D', 'stroke-width': 10 }),
    sv('circle', { cx: 100, cy: 100, r: 62, fill: 'none', stroke: '#22D3EE', 'stroke-width': 10, 'stroke-dasharray': n4(C * f) + ' ' + n4(C), transform: 'rotate(-90 100 100)', class: 'brilho' }),
    sv('circle', { cx: n4(100 + 62 * Math.cos(an)), cy: n4(100 + 62 * Math.sin(an)), r: 7, fill: '#E0FDFF', class: 'mPonta' }),   // F-150: o ponteiro cruzava o número; agora só uma bolinha na ponta do arco
    ...(valor.length > 9 ? (() => { const ps = valor.split(' '), k = Math.ceil(ps.length / 2); return [ps.slice(0, k).join(' '), ps.slice(k).join(' ')]; })().map((t, i) => svgTxt(t, { x: 100, y: 98 + 22 * i, 'text-anchor': 'middle', fill: '#E0FDFF', 'font-size': 18, 'font-weight': 700, 'font-family': "'Space Grotesk', Inter, sans-serif" }))
      : [svgTxt(valor, { x: 100, y: 110, 'text-anchor': 'middle', fill: '#E0FDFF', 'font-size': 28, 'font-weight': 700, 'font-family': "'Space Grotesk', Inter, sans-serif" })]));
  return el('div', { class: 'mostradorItem' }, svg, el('span', { class: 'mRot', text: rotulo }), el('span', { class: 'mNota', text: nota }));
}
function mostradoresTempo(durs, pct) {
  if (!durs.length) return null;
  const mx = maxA(durs), md = Core.mediana(durs), mt = cfg.meta === undefined ? 90 : cfg.meta, media = durs.reduce((a, b) => a + b, 0) / durs.length;
  const nota1 = mt == null ? 'prazo da Config' : 'meta ' + mt + '%' + (pct != null && pct < mt ? ' · faltam ' + Math.round(mt - pct) + ' pontos' : pct != null ? ' · meta batida' : '');
  return el('div', { class: 'mostradores' }, temPrazo() ? mostrador('No prazo (' + Core.fmtPrazo(cfg.prazoH) + ')', pct == null ? '—' : Math.round(pct) + '%', pct == null ? 0 : pct / 100, nota1) : null,
    mostrador('Tempo típico', Core.hm(md), mx ? md / mx : 0, 'valor do meio · média ' + Core.hm(media)), mostrador('Maior tempo', Core.hm(mx), 1, 'o que mais demorou'));
}
// F-144 (arrumação do modelo, Galindo 03/12/2026): composição do alto do painel, na ordem do modelo (Painel.dc.html), tudo calculado dos dados reais:
// 1ª fileira: tempo por categoria + 3 mostradores; 2ª: 4 cartões de números, gráfico em pé por categoria, registros por mês; depois a faixa "Preciso da sua ajuda".
// Sem datas ou sem categoria o bloco correspondente não aparece e a grade se reacomoda (classes cqN no CSS).
const maxA = a => a.reduce((x, y) => y > x ? y : x, -Infinity), minA = a => a.reduce((x, y) => y < x ? y : x, Infinity);   // sem spread (F-89)
const plurPal = u => /[.\d]$/.test(u) || /\s/.test(u) ? u : /[aeiouáéíóúâêôãõ]$/i.test(u) ? u + 's' : /[rzs]$/i.test(u) ? u + 'es' : /l$/i.test(u) ? u.slice(0, -1) + 'is' : /m$/i.test(u) ? u.slice(0, -1) + 'ns' : u;
const f1 = x => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
const listrasH = gelo => 'repeating-linear-gradient(90deg,' + (gelo ? '#E0FDFF' : '#22D3EE') + ' 0 5px,rgba(0,0,0,0) 5px 7px)';
const listrasV = cor => 'repeating-linear-gradient(0deg,' + cor + ' 0 6px,rgba(0,0,0,0) 6px 8px)';
function catPrincipal(L, cats) {   // ⚖️ D-260: a categoria com mais valores diferentes, de 2 a 12 (a "situação" só se não houver outra)
  let best = null;
  cats.forEach(k => { const n = new Set(L.map(r => r.v[k.n]).filter(Boolean)).size; if (n >= 2 && n <= 12 && (!best || n > best.n || (best.k.t === 'situacao' && k.t !== 'situacao' && n >= 2))) best = { k, n }; });
  return best && best.k;
}
// F-144, celular (390 px, Celular.dc.html): 4 cartões (total, tempo típico, maior tempo, no prazo), barras em pé por mês, tempo por categoria com "Tabela/Gráfico" e a faixa
let celTabela = false;
function composicaoCel(box, L, c, cats, cd, cp, tempo, durs, un, Un) {
  const meses = cd ? [...agrupa(L, r => String(r.v[cd] || '').slice(0, 7))].filter(([k]) => /^\d{4}-\d{2}$/.test(k)).sort((a, b) => a[0] < b[0] ? -1 : 1) : [], nm = k => MESES[+k.slice(5, 7) - 1].slice(0, 3);
  const kt = $('#kTotal'); $('#kTotalNota').textContent = durs.length ? (durs.length === L.length ? 'com as duas datas' : fmtI(durs.length) + ' com as duas datas') : '';
  const kp = (rot, val, nota, cor) => el('div', { class: 'kpi kpiTxt kpiCel', style: '--topo:' + cor }, el('b', { text: val }), el('span', { text: rot }), el('em', { text: nota }));
  kt.style.setProperty('--topo', '#22D3EE'); kt.classList.add('kpiCel');
  const kpis = el('section', { class: 'cq cqKpis cqCelKpis', id: 'cardKpis', 'aria-label': 'Números do painel' }, kt);
  if (durs.length) {
    const mx = maxA(durs), md = Core.mediana(durs), media = durs.reduce((a, b) => a + b, 0) / durs.length, pct = Core.pctDentro(durs, prazoMs()), mt = cfg.meta === undefined ? 90 : cfg.meta;
    kpis.append(kp('Tempo típico', Core.hm(md), 'média ' + Core.hm(media), '#14B8A6'), kp('Maior tempo', Core.hm(mx), 'o mais demorado', '#38BDF8'), ...(temPrazo() ? [kp('No prazo', pct == null ? '—' : Math.round(pct) + '%', mt != null ? 'meta ' + mt + '%' : 'prazo da Config', '#34D399')] : []));
  }
  box.append(kpis);
  if (meses.length >= 2) {
    const ms = meses.slice(-6), mx = maxA(ms.map(m => m[1].length));
    box.append(el('section', { class: 'card cq cqMes', id: 'cardMes', 'aria-label': Un + ' por mês' }, el('h3', { text: Un + ' por mês' }),
      el('div', { class: 'peCel' }, ms.map(m => el('div', { class: 'peColC' }, el('span', { class: 'peN', text: fmtI(m[1].length) }), el('span', { class: 'peB', style: 'height:' + Math.max(4, Math.round(m[1].length / mx * 90)) + 'px;background:' + listrasV('#22D3EE') })))),
      el('div', { class: 'peRot peRotC' }, ms.map(m => el('span', { text: nm(m[0]) })))));
  }
  const por = new Map(); if (cp && durs.length) tempo.forEach(([r, d]) => { const k = r.v[cp.n]; if (k == null || k === '') return; (por.get(k) || por.set(k, []).get(k)).push(d); });
  const med = [...por].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length, v.length]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (med.length) {
    const dias = med[0][1] >= 48 * 3600000, u = dias ? 86400000 : 3600000, sf = dias ? ' dias' : ' h', mx = med[0][1], corpo = el('div', { class: 'tcCel' });
    const desenha = () => {
      corpo.textContent = '';
      if (celTabela) corpo.append(el('div', { class: 'tw' }, el('table', null, el('thead', null, el('tr', null, el('th', { text: cp.n }), el('th', { text: 'Média', style: 'text-align:right' }), el('th', { text: Un, style: 'text-align:right' }))),
        el('tbody', null, med.map(([k, m, n]) => el('tr', null, el('td', { text: k }), el('td', { text: f1(m / u), style: 'text-align:right' }), el('td', { text: fmtI(n), style: 'text-align:right' })))))));
      else med.forEach(([k, m, n], i) => corpo.append(el('div', { class: 'tcLin' }, el('div', { class: 'tcLinT' }, el('span', { text: k }), el('span', null, el('strong', { text: f1(m / u) + sf }), el('span', { class: 'muted', text: ' · ' + fmtI(n) }))),
        el('div', { class: 'tcTrilha' }, el('div', { class: 'tcBarra', style: 'width:' + (m / mx * 100).toFixed(1) + '%;background:' + listrasH(i === 0) })))));
    };
    const bt = el('button', { type: 'button', id: 'celTroca', text: celTabela ? 'Gráfico' : 'Tabela', onclick: () => { celTabela = !celTabela; bt.textContent = celTabela ? 'Gráfico' : 'Tabela'; desenha(); } });
    desenha();
    box.append(el('section', { class: 'card cq cqTempoCat', id: 'cardTempoCat', 'aria-label': 'Tempo por ' + cp.n }, el('div', { class: 'cqTit' }, el('h3', { text: 'Tempo por ' + cp.n }), bt),
      el('p', { class: 'cqFraseCel' }, el('span', { text: med[0][0] }), ' demora mais: ' + f1(med[0][1] / u) + sf + '.'), corpo));
  }
  return { principal: cp, mes: meses.length >= 2 };
}
function composicao(L, c, todos, ds, dsD, cats, cd) {   // F-153 (e): cada bloco do alto diz período e quantos registros entraram
  const r = composicao0(L, c, todos, ds, dsD, cats, cd), un = unidN(c, 2), per = periodoTxt(L, cd), dur = dsD.length >= 2 ? paresTempo(L, F.tA, F.tB).length : 0, ntxt = fmtI(L.length) + ' ' + un;
  $('#composicao').querySelectorAll('section.card').forEach(sec => {
    if (sec.querySelector('.quemMede')) return;
    const tempo = sec.id === 'cardTempoCat' || sec.id === 'cardMostradores', medida = sec.id === 'cardTempoCat' ? 'média do ' + nomeTempo() + ' por categoria' : sec.id === 'cardMostradores' ? nomeTempo() + ', por registro (de ' + F.tA + ' até ' + F.tB + ')' : sec.id === 'cardMes' ? 'nº de ' + un + ' por mês' : '';
    const txt = [medida, tempo ? fmtI(dur) + ' ' + un + ' com as duas datas' : ntxt, per ? per + (cd ? ' (pela coluna ' + cd + ')' : '') : ''].filter(Boolean).join(' · ');
    sec.append(linhaMede(txt));
  });
  return r;
}
function composicao0(L, c, todos, ds, dsD, cats, cd) {
  const box = $('#composicao'); $('#kStash').append($('#kTotal')); box.textContent = '';
  const un = unidN(c, 2), Un = un.charAt(0).toUpperCase() + un.slice(1), cp = catPrincipal(L, cats);
  const tempo = dsD.length >= 2 ? (parTempo(dsD), paresTempo(L, F.tA, F.tB)) : [], durs = tempo.map(x => x[1]);
  const cats2 = cats.filter(k => L.some(r => r.v[k.n]));
  if (matchMedia('(max-width:700px)').matches) return composicaoCel(box, L, c, cats, cd, cp, tempo, durs, un, Un);   // celular: composição do Celular.dc.html
  const fileira1 = [], fileira2 = [];
  const grupos = cp ? [...agrupa(L, r => r.v[cp.n])].map(([k, l]) => [k, l.length, l]) : [];
  // tempo por categoria
  if (durs.length && cp) {
    const por = new Map(); tempo.forEach(([r, d]) => { const k = r.v[cp.n]; if (k == null || k === '') return; (por.get(k) || por.set(k, []).get(k)).push(d); });
    const med = [...por].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length, v.length]).sort((a, b) => b[1] - a[1]), top = med.slice(0, 6);
    if (top.length) {
      const dias = top[0][1] >= 48 * 3600000, u = dias ? 86400000 : 3600000, geral = durs.reduce((a, b) => a + b, 0) / durs.length / u, mx = top[0][1] / u;
      const linhas = top.map(([k, m], i) => el('div', { class: 'tcRow' }, el('span', { class: 'tcNome', text: k, title: k }), el('div', { class: 'tcTrilha' }, el('div', { class: 'tcBarra' + (i === 0 ? ' gelo' : ''), style: 'width:' + (m / u / mx * 100).toFixed(1) + '%;background:' + listrasH(i === 0) })), el('span', { class: 'tcNum' + (i === 0 ? ' gelo' : ''), text: f1(m / u) })));
      const dif = top[0][1] / u - geral;
      fileira1.push(el('section', { class: 'card cq cqTempoCat', id: 'cardTempoCat', 'aria-label': 'Tempo por ' + cp.n }, el('div', { class: 'cqTit' }, el('h3', { text: 'Tempo por ' + cp.n }), el('span', { text: 'média em ' + (dias ? 'dias' : 'horas') })),
        ...linhas, el('p', { class: 'cqFrase' }, el('strong', { text: top[0][0] }), ' demora mais: ' + f1(top[0][1] / u) + (dias ? ' dias' : ' h') + (dif > 0.05 ? ', ' + f1(dif) + ' acima do geral.' : '.'))));
    }
  }
  if (durs.length) {
    const pct = Core.pctDentro(durs, prazoMs());
    fileira1.push(el('section', { class: 'card cq cqDials', id: 'cardMostradores', 'aria-label': 'Mostradores de ' + F.tA + ' a ' + F.tB }, mostradoresTempo(durs, pct)));
  }
  fileira1.forEach(e => box.append(e)); if (fileira1.length === 1) fileira1[0].classList.add('cqTodo');
  // 2ª fileira: 4 cartões de números
  const meses = cd ? [...agrupa(L, r => String(r.v[cd] || '').slice(0, 7))].filter(([k]) => /^\d{4}-\d{2}$/.test(k)).sort((a, b) => a[0] < b[0] ? -1 : 1) : [];
  const kt = $('#kTotal'); $('#kTotalNota').textContent = durs.length ? (durs.length === L.length ? 'com as duas datas' : fmtI(durs.length) + ' com as duas datas') : '';
  const kpis = el('section', { class: 'card cq cqKpis', id: 'cardKpis', 'aria-label': 'Números do painel' }, kt);
  if (meses.length) {
    const [k, l] = meses[meses.length - 1], ant = meses[meses.length - 2], nm = k => MESES[+k.slice(5, 7) - 1].slice(0, 3);
    kpis.append(el('div', { class: 'kpi kpiTxt', id: 'kMes' }, el('b', { text: fmtI(l.length) }), el('span', { text: 'Em ' + nm(k) }), el('em', { text: ant ? (l.length > ant[1].length ? '↑ ' : l.length < ant[1].length ? '↓ ' : '= ') + (l.length === ant[1].length ? 'igual a ' : fmtI(Math.abs(l.length - ant[1].length)) + ' contra ') + nm(ant[0]) : 'no mês' })));
  }
  cats2.slice(0, 2).forEach((k, i) => {
    const g = [...agrupa(L, r => r.v[k.n])].map(([v, l]) => [v, l.length]).sort((a, b) => b[1] - a[1]); if (!g.length) return;
    let nota = g[0][0] + ' lidera (' + fmtI(g[0][1]) + ')';
    if (i === 1 && g.length >= 3) { let ac = 0, q = 0; for (const x of g) { ac += x[1]; q++; if (ac * 2 >= L.length) break; } nota = q + ' somam ' + Math.round(100 * ac / L.length) + '%'; }
    kpis.append(el('div', { class: 'kpi kpiTxt' }, el('b', { text: fmtI(g.length) }), el('span', { text: plurPal(k.n) }), el('em', { text: nota })));
  });
  fileira2.push(kpis);
  if (cp && grupos.length) {   // gráfico de barras em pé
    const top = grupos.sort((a, b) => b[1] - a[1]).slice(0, 6), mx = top[0][1], prim = top.map(g => String(g[0]).split(/\s+/)[0]), igual = new Set(prim).size < prim.length;
    fileira2.push(el('section', { class: 'card cq cqPe', id: 'cardPe', 'aria-label': Un + ' por ' + cp.n }, el('div', { class: 'cqTit' }, el('h3', { text: Un + ' por ' + cp.n }), el('span', { text: fmtI(L.length) + ' ' + un })),
      el('div', { class: 'pe' }, top.map(([k, n, l], i) => el('button', { type: 'button', class: 'peCol', title: k + ': ' + fmtI(n), onclick: () => abrirJanela(cp.n + ': ' + k, l, c) }, el('span', { class: 'peN', text: fmtI(n) }), el('span', { class: 'peB', style: 'height:' + Math.max(4, Math.round(n / mx * 140)) + 'px;background:' + listrasV(i === 0 ? '#67E8F9' : i % 2 ? '#1E7480' : '#22D3EE') })))),
      el('div', { class: 'peRot' }, top.map(([k], i) => el('span', { text: igual ? k : prim[i], title: k })))));
  }
  if (meses.length >= 2) {   // registros por mês: linha e duas barrinhas de %
    const ms = meses.slice(-6), ns = ms.map(m => m[1].length), hi = maxA(ns), lo = Math.max(0, minA(ns) - (hi - minA(ns)) * 0.4), X = i => ms.length === 1 ? 120 : 30 + 180 * i / (ms.length - 1), Y = n => hi === lo ? 60 : 100 - (n - lo) / (hi - lo) * 70;
    const linha = 'M' + ms.map((m, i) => n4(X(i)) + ' ' + n4(Y(m[1].length))).join(' L'), nm = k => MESES[+k.slice(5, 7) - 1].slice(0, 3);
    const svg = sv('svg', { viewBox: '0 0 240 120', width: '100%', height: 120, role: 'img', 'aria-label': Un + ' por mês: ' + ms.map(m => nm(m[0]) + ' ' + m[1].length).join(', ') },
      sv('line', { x1: 10, y1: 100, x2: 230, y2: 100, stroke: '#2B5560' }), sv('path', { d: linha + ' L' + n4(X(ms.length - 1)) + ' 100 L30 100 Z', fill: 'rgba(34,211,238,0.14)' }), sv('path', { d: linha, fill: 'none', stroke: '#22D3EE', 'stroke-width': 2, class: 'brilho' }),
      ...ms.flatMap((m, i) => [sv('circle', { cx: n4(X(i)), cy: n4(Y(m[1].length)), r: 4, fill: '#E0FDFF' }), svgTxt(String(m[1].length), { x: n4(X(i)), y: n4(Y(m[1].length) - 9), 'text-anchor': 'middle', fill: '#E0FDFF', 'font-size': 12, 'font-weight': 700, 'font-family': 'Inter,sans-serif' }), svgTxt(nm(m[0]), { x: n4(X(i)), y: 116, 'text-anchor': 'middle', fill: '#7FB3BC', 'font-size': 11, 'font-weight': 500, 'font-family': 'Inter,sans-serif' })]));
    const pct = durs.length ? Core.pctDentro(durs, prazoMs()) : null, tr = (rot, v) => el('div', { class: 'trilha' }, el('div', { class: 'trilhaT' }, el('span', { text: rot }), el('strong', { text: Math.round(v) + '%' })), el('div', { class: 'trilhaF' }, el('div', { style: 'width:' + Math.max(0, Math.min(100, v)) + '%' })));
    fileira2.push(el('section', { class: 'card cq cqMes', id: 'cardMes', 'aria-label': Un + ' por mês' }, el('h3', { text: Un + ' por mês' }), svg,
      durs.length ? el('div', { class: 'trilhas' }, pct != null ? tr('Dentro do prazo (' + Core.fmtPrazo(cfg.prazoH) + ')', pct) : null, tr(Un + ' com as duas datas', 100 * durs.length / L.length)) : null));
  }
  const n2 = fileira2.length; fileira2.forEach(e => { e.classList.add('cq2n' + n2, 'cq2i' + (fileira2.indexOf(e) + 1)); box.append(e); });
  return { principal: cp, mes: meses.length >= 2 };
}
/* ---------- V2.17 (F-116): toda informação ligada ao registro: unidade (nome do registro), relações e tempos por categoria ---------- */
// nome do registro: o da Config; senão sai do título da coluna que identifica ("Nota Fiscal" -> "N.F.", "Código do pedido" -> "pedido") ⚖️ D-193
const UNID_GEN = /^(c[oó]d(igo)?|id|n[uú]m(ero)?|n[º°o]|chave|registro|identificador|seq(u[eê]ncia)?|linha)$/i;
const nomeCod = c => ((conjs[c] || {}).campos || []).find(x => x.t === 'codigo') || { n: 'Código', t: 'codigo' };
function unidade(c) { const u = (conjs[c] || {}).unid; return typeof u === 'string' && u.trim() ? u.trim() : unidadeAuto(c); }
function unidadeAuto(c) {
  const ps = String(nomeCod(c).n).split(/[\s_\-\/.]+/).filter(p => p && !PALAVRA_VAZIA.has(p.toLowerCase()) && !UNID_GEN.test(p) && /\p{L}/u.test(p));
  if (!ps.length) return 'registro';
  return ps.length === 1 ? ps[0].toLowerCase() : ps.slice(0, 4).map(p => p.charAt(0).toUpperCase() + '.').join('');
}
function unidN(c, n) {   // "O.S." não muda; palavra simples vai ao plural quando n != 1
  const u = unidade(c); if (n === 1 || /[.\d]$/.test(u) || /\s/.test(u)) return u;
  return /[aeiouáéíóúâêôãõ]$/i.test(u) ? u + 's' : /[rzs]$/i.test(u) ? u + 'es' : /l$/i.test(u) ? u.slice(0, -1) + 'is' : /m$/i.test(u) ? u.slice(0, -1) + 'ns' : u;
}
/* ---------- V2.19 E19b (F-129): a boca do painel fala pelo cérebro. Cena do relatório e papel de cada categoria (Core.cerebro.cena /
   papeis); as respostas da pessoa ficam no relatório (conjs[c].papeis) e na memória do cérebro do cliente (entra no backup) ---------- */
const PAPEL_MAX = 100;
function boca(c) {
  const cj = conjs[c]; if (!cj) return null;
  const cols = camposVis(c).map(k => ({ n: k.n, t: k.t })), op = { nome: c, respostas: cj.papeis || {}, uso: Core.memoria.uso() };
  const cr = Core.cerebro.cena(cols, op), ps = new Map(Core.cerebro.papeis(cols, cr, op).map(p => [p.n, p]));
  return { cr, ps, plural: cr.firme ? cr.plural : unidN(c, 2), um: cr.firme ? cr.nome : unidade(c) };
}
const papelDaCat = (b, n) => (b && b.ps.get(n)) || { n, cena: b ? b.cr.cena : 'registro', papel: null, certeza: 0 };
const medidaDe = (b, k) => k ? { tipo: Core.cerebro.ehDinheiro(k) ? 'dinheiro' : 'soma', nome: k } : { tipo: 'contagem', plural: b ? b.plural : 'registros' };
const titCat = (b, cat, num) => Core.cerebro.frase(papelDaCat(b, cat), medidaDe(b, num));
const fmtDin = (k, x) => (Core.cerebro.ehDinheiro(k) ? 'R$ ' : '') + fmtN(x);
const qtdUn = (b, n) => fmtI(n) + ' ' + (n === 1 ? (b ? b.um : 'registro') : (b ? b.plural : 'registros'));
// sobre o quê: "todas as 500 vendas" ou "as 120 vendas com o filtro: só região Sul"
function sobreOque(b, n) { const fl = filtrosResumo(), pl = b ? b.plural : 'registros', art = /as$/.test(pl) || pl === 'O.S.' ? 'as' : 'os'; return fl === 'sem filtros' ? 'tod' + art + ' ' + art + ' ' + fmtI(n) + ' ' + pl : art + ' ' + fmtI(n) + ' ' + pl + ' com o filtro: ' + fl; }
function respondePapel(c, n, cena, papel) {
  const cj = conjs[c]; if (!cj) return;
  const pp = cj.papeis || (cj.papeis = nulo()), k = Core.norm(n);
  if (Object.keys(pp).length >= PAPEL_MAX && !pp[k]) { toast('Muitas respostas guardadas neste relatório.'); return; }
  pp[k] = { c: cena, p: papel }; salvaConjs(); render();
  Core.memoria.salvar(Core.cerebro.aprendePapel(Core.memoria.uso(), n, cena, papel)).catch(() => toast('Não consegui gravar o que o Raio X aprendeu (sem espaço no aparelho?).'));
}
// "Preciso da sua ajuda": uma pergunta por categoria sem papel firme (as 3 primeiras das relações), com a conclusão pronta
function quadroPapeis(c, todos) {
  const b = boca(c); if (!b) return null;
  const qs = relacoes(c, todos).map(k => b.ps.get(k.n)).filter(p => p && p.pergunta && !p.confirmado).slice(0, 3); if (!qs.length) return null;
  const num = camposDe(c, 'numero').find(k => Core.jeitoSomar(k.n, todos.slice(0, 200).map(r => r.v[k.n])) !== 'nunca');
  const card = el('div', { class: 'card bloco bocaPapel', role: 'group', 'aria-label': 'Papel das categorias' }, el('h3', { text: 'O que é cada categoria' }),
    el('p', null, el('b', { text: AJU }), ' (certeza ' + Math.round(100 * Math.max(b.cr.certeza, 0)) + '% de que ' + (b.cr.firme ? 'são ' + b.cr.plural : 'cada linha é um tipo de registro conhecido') + ')'));
  qs.forEach(p => {
    // F-143: sem sugestão de verdade (o cérebro não deu papel nenhum), a pergunta abre em "escolha…", não na 1ª opção da lista
    const vazia = !p.papel, sel = el('select', { 'aria-label': 'Papel de ' + p.n }, (vazia ? [el('option', { value: '', text: 'escolha…' })] : []).concat(p.opcoes.map((o, i) => el('option', { value: String(i), text: o.rot }))));
    const prev = el('p', { class: 'muted conclusaoPapel' }), med = medidaDe(b, num ? num.n : null);
    const atual = () => { if (sel.value === '') { prev.textContent = 'Hoje o título fica “' + Core.cerebro.frase(p, med) + '”; escolha uma resposta para ver como fica.'; return; } const o = p.opcoes[+sel.value]; prev.textContent = 'Hoje o título fica “' + Core.cerebro.frase(p, med) + '”; com essa resposta fica “' + Core.cerebro.frase({ n: p.n, cena: o.c, papel: o.p === 'nenhum' ? null : o.p, certeza: 1, confirmado: true }, med) + '”.'; };
    sel.onchange = atual; atual();
    card.append(el('div', { class: 'pergPapel' }, el('p', { text: p.pergunta }), sel, ' ', el('button', { type: 'button', text: 'Responder', onclick: () => { if (sel.value === '') { sel.focus(); return; } const o = p.opcoes[+sel.value]; respondePapel(c, p.n, o.c, o.p); } }), prev));
  });
  return card;
}
// V2.19 E19d (F-131): hierarquia (Core.cerebro.hierarquia, ⚖️ D-216/D-227): "Cidade fica dentro de Região", o botão "Abrir Região por
// Cidade" (tabela Região | Cidade | registros) e o achado das linhas que fogem da maioria, com "Ver" (janela com as linhas). Sobre todos os registros.
const hierDe = (c, regs) => { const cats = camposDe(c, 'categoria').map(k => k.n); return cats.length < 2 ? [] : Core.cerebro.hierarquia(regs.map(r => r.v), cats); };
function quadroHierarquia(c, todos) {
  const hs = hierDe(c, todos); if (!hs.length) return null;
  const card = el('div', { class: 'card bloco hierarquia', role: 'group', 'aria-label': 'Uma categoria dentro da outra' }, el('h3', { text: 'Uma categoria dentro da outra' }));
  hs.forEach(h => {
    const caixa = el('div', { class: 'hierAbrir' });
    const tab = () => el('table', { class: 'abrirHier' }, el('tr', null, el('th', { text: h.b }), el('th', { text: h.a }), el('th', { text: 'Registros' })),
      h.tabela.map(([b, a, n]) => el('tr', null, el('td', { text: b }), el('td', { text: a }), el('td', { text: fmtI(n) }))));
    card.append(el('p', null, el('b', { text: h.a + ' fica dentro de ' + h.b }), ': cada ' + h.a + ' cai na mesma ' + h.b + ' em ' + fmtP(100 * h.fiel) + ' das ' + fmtI(h.n) + ' linhas com as duas preenchidas.'),
      el('div', { class: 'row' }, el('button', { type: 'button', text: h.abrir, onclick: () => { if (caixa.firstChild) caixa.textContent = ''; else caixa.append(tab()); } })), caixa);
    if (h.achado) card.append(el('p', { class: 'achadoHier' }, h.frase + '. ', el('button', { type: 'button', text: h.fogem === 1 ? 'Ver o registro' : 'Ver os ' + fmtI(h.fogem) + ' registros', onclick: () => abrirJanela(h.frase, h.linhas.map(i => todos[i]), c) })));
  });
  return card;
}
// relações do registro (⚖️ D-197): colunas de categoria com valores que se repetem; fora código único, texto longo e coluna com mais da metade vazia; até 6, as mais preenchidas primeiro
function relacoes(c, todos) {
  const n = todos.length; if (!n) return [];
  return camposDe(c, 'categoria').map((k, i) => {
    const vs = new Set(); let ch = 0, tam = 0;
    for (let j = 0; j < n; j++) { const v = todos[j].v[k.n]; if (v) { ch++; tam += String(v).length; vs.add(v); } }
    return { k, ch, d: vs.size, med: ch ? tam / ch : 0, i };
  }).filter(x => x.ch * 2 >= n && x.d < x.ch && x.d <= Math.max(1, Math.floor(x.ch * 0.8)) && x.med <= 60)
    .sort((a, b) => b.ch - a.ch || a.i - b.i).slice(0, 6).map(x => x.k);
}
// tempo entre A e B do mesmo registro: certos (B depois de A) e invertidos (B antes de A, fora das contas ⚖️ D-192)
function tempoRel(L, A, B) { const ok = [], inv = []; for (const r of L) { const a = Core.msISO(r.v[A]), b = Core.msISO(r.v[B]); if (a == null || b == null) continue; (b >= a ? ok : inv).push([r, b - a]); } return { ok, inv }; }
function estatT(it) { const v = it.map(x => x[1]); if (!v.length) return null; return { media: v.reduce((a, b) => a + b, 0) / v.length, mediana: Core.mediana(v), maior: maxPor(v, x => x, -Infinity), n: v.length }; }
const tempoTxt = (r, A, B) => { const a = Core.msISO(r.v[A]), b = Core.msISO(r.v[B]); return a == null || b == null ? '' : b < a ? 'datas invertidas' : Core.hm(b - a); };
const colsTempo = (c, A, B, rels) => [nomeCod(c), { n: A, t: 'data' }, { n: B, t: 'data' }, { n: 'Tempo', t: 'calc', f: r => tempoTxt(r, A, B) }].concat(rels);
// quadro que abre a lista ao toque (o quadro inteiro é o botão)
function quadroAbre(rot, abrir, ...kids) {
  const q = el('div', { class: 'card bloco quadroAbre', role: 'button', tabindex: '0', 'aria-label': rot, title: 'Toque para ver a lista' }, el('h3', { text: rot }), ...kids);
  q.onclick = () => abrir(); q.onkeydown = e => { if (e.target === q && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrir(); } };
  return q;
}
/* ---------- V2.18 (F-119, b e c): 2ª volta. O cérebro olha o registro inteiro: papel de cada data (Core.momentos) e o nome do
   INTERVALO (Core.intervalos); a resposta da pessoa ("Sim" ou o nome novo) fica no relatório (conjs[c].tempos, ⚖️ D-204) ---------- */
const cacheSV = new Map();   // F-125 (B-1): { chave, vs (valores de cada registro), ms } por relatório
function segundaVolta(c, todos, ds) {
  if (!ds || ds.length < 2) return { ms: [], ints: [] };
  const ss = camposDe(c, 'situacao'), sit = ss.length ? ss[0].n : null, un = unidN(c, 2);
  // F-125 (B-1): a 2ª volta (Core.momentos) só é refeita quando muda o relatório, as datas, a situação, a unidade ou algum registro
  const chave = JSON.stringify([c, ds.map(k => k.n), sit, un]), sv0 = cacheSV.get(c);
  let ms = sv0 && sv0.chave === chave && sv0.vs.length === todos.length && sv0.vs.every((v, i) => v === todos[i].v) ? sv0.ms : null;
  if (!ms) { ms = Core.momentos(ds.map(k => ({ n: k.n })), todos, { unidade: un, aberto: sit ? r => r.v[sit] ? emAberto(r, sit) : null : null }); cacheSV.set(c, { chave, vs: todos.map(r => r.v), ms }); }
  ms = ms.map(m => Object.assign({}, m));
  const ap = (conjs[c] || {}).tempos || {}, tem = k => Object.prototype.hasOwnProperty.call(ap, k);
  const uso = Core.memoria.uso();   // V2.18b (F-125, ⚖️ D-205): o relatório vale primeiro; depois a memória do cérebro do cliente
  const ints = Core.intervalos(ms).map(x => {
    if (tem(x.chave)) { x.auto = x.nome; if (ap[x.chave].nome) x.nome = ap[x.chave].nome; x.confirmado = true; }
    else { const m = Core.cerebro.intervaloAprendido(uso, x.de, x.ate); if (m) { x.auto = x.nome; if (m.nome) x.nome = m.nome; x.confirmado = true; x.daMemoria = true; } }
    return x; });
  // F-127 (V2.18c item 12, D-212): no relatório "· linhas", o intervalo Início → Fim da linha é o trabalho de cada um
  const tr = (conjs[c] || {}).trabalho;
  if (tr && tr.inicio) ints.forEach(x => { if (x.de !== tr.inicio || x.ate !== tr.fim) return;
    if (x.confirmado) { const proprio = x.auto != null && x.nome !== x.auto; x.auto = tr.nome; if (!proprio) x.nome = tr.nome; }   // o nome dado pela pessoa vale
    else { x.nome = tr.nome; x.certeza = Math.max(x.certeza, 0.85); x.kpi = null; }
    x.porque = tr.porque || x.porque; x.trabalho = true; });
  return { ms, ints };
}
const LIMIAR_BOCA = 0.75;   // ⚖️ D-107
let intEd = null;   // intervalo com o nome em edição { c, chave } (só na memória)
function aprendeIntervalo(c, x, nome) {
  const cj = conjs[c]; if (!cj) return;
  if (nome != null) { nome = cliNome(nome); if (!nome || nome.length > 200 || NOME_RUIM.test(nome) || /["“”]/.test(nome)) { toast('Esse nome não serve (sem aspas e sem caracteres invisíveis). O nome não mudou.'); render(); return; } }
  const tp = cj.tempos || (cj.tempos = nulo()), y = { ok: 1 }; if (nome && nome !== (x.auto || x.nome)) y.nome = nome; else if (nome == null && tp[x.chave] && tp[x.chave].nome) y.nome = tp[x.chave].nome;
  if (Object.keys(tp).length >= 100 && !tp[x.chave]) { toast('Muitos intervalos guardados neste relatório.'); return; }
  tp[x.chave] = y; salvaConjs(); render();
  // V2.18b (F-125): a resposta vai também para a memória do cérebro do cliente (vale em outro relatório com as mesmas datas)
  Core.memoria.salvar(Core.cerebro.aprendeIntervalo(Core.memoria.uso(), x.de, x.ate, y.nome || '')).catch(() => toast('Não consegui gravar o que o Raio X aprendeu (sem espaço no aparelho?).'));
}
// boca do intervalo: "Já identifiquei sozinho" + "Por que esse nome", ou "Preciso da sua ajuda" + "É isso?"; "Renomear" sempre
function bocaIntervalo(c, x) {
  const para = fn => e => { e.stopPropagation(); fn(e); }, bt = (txt, fn) => el('button', { type: 'button', text: txt, onclick: para(fn), onkeydown: e => e.stopPropagation() });
  const box = el('div', { class: 'bocaInt' });   // só os botões e o campo param o toque; o resto do quadro abre a lista
  if (intEd && intEd.c === c && intEd.chave === x.chave) {
    const inp = el('input', { type: 'text', value: x.nome, maxlength: '200', 'aria-label': 'Novo nome do intervalo' }); let feito = false;
    const fim = ok => { if (feito) return; feito = true; intEd = null; if (ok && inp.value.trim() && inp.value.trim() !== x.nome) aprendeIntervalo(c, x, inp.value); else render(); };
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); fim(true); } else if (e.key === 'Escape') { e.preventDefault(); fim(false); } };
    inp.onblur = () => fim(true); inp.onclick = e => e.stopPropagation();
    box.append(inp); setTimeout(() => { if (inp.isConnected) { inp.focus(); inp.select(); } }, 0);
    return box;
  }
  const porque = el('p', { class: 'muted porqueInt', hidden: true, text: (x.aviso ? x.aviso + '. ' : '') + x.porque + '.' });
  const ren = bt('Renomear', () => { intEd = { c, chave: x.chave }; render(); });
  if (x.confirmado) box.append(el('p', { class: 'muted', text: 'Nome confirmado por você' + (x.daMemoria ? ' em outro relatório' : '') + (x.auto && x.auto !== x.nome ? ' (eu tinha dito “' + x.auto + '”)' : '') + '.' }), ren);
  else if (x.certeza >= LIMIAR_BOCA) {
    const b = bt('Por que esse nome', e => { porque.hidden = !porque.hidden; e.currentTarget.setAttribute('aria-expanded', String(!porque.hidden)); }); b.setAttribute('aria-expanded', 'false');
    box.append(el('p', null, el('b', { text: 'Já identifiquei sozinho' }), ' (certeza ' + Math.round(100 * x.certeza) + '%)'), b, ren, porque);
  } else {
    porque.hidden = false;
    box.append(el('p', null, el('b', { text: 'Preciso da sua ajuda' }), ' (certeza ' + Math.round(100 * x.certeza) + '%)'), porque,
      el('p', null, 'É isso? ', bt('Sim', () => aprendeIntervalo(c, x)), ' ', bt('Não, renomear', () => { intEd = { c, chave: x.chave }; render(); })));
  }
  return box;
}
function quadrosTempoRel(L, c, ints, rels, so) {
  const out = [], quer = k => so === undefined || so === k;   // F-150: so = '' só o quadro geral; so = nome da coluna só o "por <coluna>"
  (ints || []).forEach(x => {
    const A = x.de, B = x.ate, { ok, inv } = tempoRel(L, A, B), e = estatT(ok); if (!e && !inv.length) return;
    const cols = colsTempo(c, A, B, rels), base = x.nome, tit = base + ' (por ' + nomeCod(c).n + ')';
    const nInv = inv.length;   // F-125 (B-1): a lista só é montada e ordenada ao abrir a janela
    if (quer('')) out.push(quadroAbre(tit, () => abrirJanela(tit, ok.concat(inv).map(y => y[0]).sort((a, b) => COL_N.compare(a.codigo, b.codigo)), c, null, cols),
      el('p', { class: 'muted origemInt', text: 'de ' + A + ' até ' + B }),
      el('p', null, 'Média: ', el('b', { text: e ? Core.hm(e.media) : '—' }), ' · Mediana: ', el('b', { text: e ? Core.hm(e.mediana) : '—' }), ' · Maior: ', el('b', { text: e ? Core.hm(e.maior) : '—' })),
      el('p', { class: 'muted' }, el('b', { text: fmtI(e ? e.n : 0) }), ' ' + unidN(c, e ? e.n : 0) + ' com as duas datas'),
      nInv ? el('p', { class: 'muted' }, el('b', { text: fmtI(nInv) }), nInv === 1 ? ' data invertida' : ' datas invertidas', ' (' + B + ' antes de ' + A + '; fora da média)') : null,
      x.kpi && e ? el('p', { class: 'kpiInt' }, x.kpi + ': ', el('b', { text: Core.hm(e.media) })) : null,
      bocaIntervalo(c, x)));
    if (!e) return;
    rels.forEach(k => {
      if (!quer(k.n)) return;
      const t2 = base + ' por ' + k.n, g = ordenaGrupos(agrupa(ok, y => y[0].v[k.n])), vis = g.slice(0, 10);
      if (!g.length) return;
      const abreV = (v, it) => abrirJanela(t2 + ': ' + v, it.map(y => y[0]), c, null, cols);
      // F-150 (Galindo, 04/12/2026): tempo por grupo em BARRAS (tamanho = mediana), o mais lento em cima e em destaque; os números completos ficam embaixo de cada barra
      const est = vis.map(([v, it]) => [v, it, estatT(it)]).sort((a, b) => b[2].mediana - a[2].mediana || COL_N.compare(String(a[0]), String(b[0]))), mxM = est.reduce((m, x) => Math.max(m, x[2].mediana || 0), 1);
      const tb = el('ul', { class: 'tempoCat tcBars' }, est.map(([v, it, s], ix) => { const li = el('li', { tabindex: '0', class: 'abre tcBar' + (ix === 0 ? ' lento' : ''), title: 'Toque para ver a lista' },
          el('div', { class: 'tcTop' }, el('b', { text: v }), ' ', el('span', { class: 'tcTr', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(2, Math.round(100 * (s.mediana || 0) / mxM)) + '%' })), ' ', el('strong', { 'data-v': Core.hm(s.mediana), 'aria-hidden': 'true' })), ' ',   // o número da barra vem do CSS (attr): o texto da linha continua média · mediana · maior
          el('small', { class: 'tcDet' }, 'média ' + Core.hm(s.media) + ' · mediana ' + Core.hm(s.mediana) + ' · maior ' + Core.hm(s.maior) + ' · ', el('b', { text: fmtI(s.n) }), ' ' + unidN(c, s.n)));
        li.onclick = ev => { ev.stopPropagation(); abreV(v, it); }; li.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); abreV(v, it); } }; return li; }));
      const fr = est.length >= 2 ? el('p', { class: 'muted bocaFrase', text: 'Mais lento: ' + est[0][0] + ' (mediana ' + Core.hm(est[0][2].mediana) + ') · mais rápido: ' + est[est.length - 1][0] + ' (' + Core.hm(est[est.length - 1][2].mediana) + ')' }) : null;
      const h = el('h3', { class: 'abre', tabindex: '0', text: t2 }), ab = () => abrirJanela(t2, ok.map(y => y[0]), c, null, cols);
      h.onclick = ab; h.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ab(); } };
      out.push(el('div', { class: 'card bloco', role: 'group', 'aria-label': t2 }, el('span', { class: 'medida', text: 'mediana do tempo' }), h, el('p', { class: 'muted', text: 'de ' + A + ' até ' + B }), fr, tb,
        g.length > 10 ? el('p', { class: 'muted', text: 'Mostrando os 10 com mais ' + unidN(c, 2) + ' de ' + fmtI(g.length) + '. Toque no título para ver todos.' }) : null));
    });
  });
  return out;
}
// V2.18 (5): o que dá para tirar do registro inteiro, com nome
function quadroDaParaTirar(c, sv, rels, semV) {
  const ab = sv.ms.find(m => m.papel === 'Abertura'), rot = 'O que dá para tirar deste relatório';
  const l = Core.relatoriosDoRegistro({ intervalos: sv.ints, relacoes: rels.map(k => k.n), situacao: camposDe(c, 'situacao').length > 0, abertura: ab ? ab.n : null,
    incompletas: semV.map(q => String(q.getAttribute('aria-label') || '').replace(/^Sem valor em /, '')).filter(Boolean) });
  if (!l.length) return null;
  return el('div', { class: 'card bloco', role: 'region', 'aria-label': rot }, el('h3', { text: rot }),
    el('p', { class: 'muted', text: 'O que o Raio X viu olhando cada ' + unidade(c) + ' inteira (datas, situação e categorias).' }),
    el('ul', null, l.map(x => el('li', null, el('b', { text: x.nome }), ' — ' + x.porque))));
}
// "Sem valor em …" e "Mais antigo em aberto" dizem a unidade; a lista traz o código e as relações do registro
function quadrosSemValor(L, c, todos, rels) {
  const cod = nomeCod(c), ds = camposDe(c, 'data'), out = [];
  camposVis(c).filter(k => k.t !== 'codigo' && k.t !== 'ignorar' && todos.some(r => r.v[k.n]) && todos.some(r => !r.v[k.n])).slice(0, 8).forEach(k => {
    const l = L.filter(r => !r.v[k.n]), rot = 'Sem valor em ' + k.n, cols = [cod].concat(rels.filter(x => x.n !== k.n), ds.filter(x => x.n !== k.n));
    out.push(quadroAbre(rot, () => abrirJanela(rot, l, c, null, cols), el('p', null, el('b', { text: fmtI(l.length) }), ' ' + unidN(c, l.length) + ' sem valor em ' + k.n)));
  });
  return out;
}
function quadroMaisAntigo(L, c, rels) {
  const ss = camposDe(c, 'situacao'), cd = campoData(c); if (!ss.length || !cd) return null;
  const sit = ss[0].n, l = L.filter(r => r.v[cd] && emAberto(r, sit)).sort((a, b) => a.v[cd] < b.v[cd] ? -1 : a.v[cd] > b.v[cd] ? 1 : 0); if (!l.length) return null;
  const rot = 'Mais antigo em aberto', cols = [nomeCod(c), { n: cd, t: 'data' }, { n: sit, t: 'situacao' }].concat(rels.filter(x => x.n !== sit));
  return quadroAbre(rot, () => abrirJanela('Em aberto (' + sit + ')', l, c, null, cols),
    el('p', null, unidade(c) + ' ', el('b', { text: l[0].codigo }), ' · ' + cd + ' ' + fmtData(l[0].v[cd])),
    el('p', { class: 'muted' }, el('b', { text: fmtI(l.length) }), ' ' + unidN(c, l.length) + ' em aberto'));
}
// velocímetro do Tempo entre duas datas: % dentro do prazo da Config (9c.10)
function gaugeTempo(L, c, ds) {
  parTempo(ds); const it = paresTempo(L, F.tA, F.tB), lim = prazoMs(), dentro = it.filter(x => x[1] <= lim).map(x => x[0]);
  return { pct: Core.pctDentro(it.map(x => x[1]), lim), rot: temPrazo() ? 'Dentro de ' + Core.fmtPrazo(cfg.prazoH) : 'Sem prazo na Config', lista: dentro, abrir: () => abrirJanela('Dentro de ' + Core.fmtPrazo(cfg.prazoH) + ' (' + F.tA + ' → ' + F.tB + ')', dentro, c) };
}
function procurarRepetidos(L, c, campo) {
  const base = L.slice(0, 5000), pares = Core.repetidos(base, r => r.v[campo] || '', Core.lerSinonimos(cfg.sinonimos)).slice(0, 100);
  const cod = camposDe(c, 'codigo')[0].n;
  if (!pares.length) { toast('Nenhum possível repetido encontrado.'); return; }
  const lista = []; const vistos = new Set();
  pares.forEach(p => [base[p[0]], base[p[1]]].forEach(r => { if (!vistos.has(r.codigo)) { vistos.add(r.codigo); lista.push(r); } }));
  abrirJanela('Possíveis repetidos (' + pares.length + ' pares)', lista, c);
}

/* ---------- etapa 2: "O que você quer acompanhar?" (catálogo de indicadores, blocos e resumo "Seu painel") ---------- */
const NF2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });   // F-117 (c): o formatador é criado uma vez
const fmtN = n => NF2.format(n);
const fmtI = n => n.toLocaleString('pt-BR');
const fmtP = n => n.toFixed(1).replace('.', ',') + '%';
const fmtD = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); };
const fmtM = k => k.slice(5) + '/' + k.slice(0, 4);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const NAO_ABERTO = ['conclu', 'finaliz', 'encerr', 'fechad', 'entreg', 'cancel', 'resolvid', 'pag'];
const emAberto = (r, sit) => { const s = Core.norm(r.v[sit] || '').toLowerCase(); return !NAO_ABERTO.some(p => s.startsWith(p)); };
// V2.19 E19a (⚖️ D-214, D-215): cancelados ficam fora das somas e médias; preço, % e nota nunca somam
const cancMarc = () => String(cfg.cancelados || '').split(/[;\n]/).map(x => x.trim()).filter(Boolean);
const sitDe = L => { const c = L.length && L[0].conjunto, s = c && camposDe(c, 'situacao')[0]; return s ? s.n : null; };
const jeitoDe = (L, f) => Core.jeitoSomar(f, L.slice(0, 200).map(r => r.v[f]));
const semCanc = (L, f) => { const sit = sitDe(L); if (!sit || jeitoDe(L, f) === 'nunca') return L; const m = cancMarc(), R = L.filter(r => !Core.cancelado(r.v[sit], m)); return R.length ? R : L; };   // ⚖️ só cancelados na lista (filtro da pessoa): conta todos
function canceladosDe(L, f) { const sit = sitDe(L); if (!sit) return { n: 0, soma: 0 }; const m = cancMarc(), cl = L.filter(r => Core.cancelado(r.v[sit], m)); return { n: cl.length, soma: cl.reduce((a, r) => a + (Core.numero(r.v[f]) || 0), 0) }; }
const rotCanc = (L, f) => { const c = canceladosDe(L, f); return c.n ? 'Cancelados: ' + fmtI(c.n) + ', ' + (/(valor|total|receita|custo|venda|pago|r\$)/i.test(Core.norm(f) + ' ' + f) ? 'R$ ' : '') + fmtN(c.soma) + ' (fora das contas acima)' : null; };
const numeros = (L, f) => semCanc(L, f).map(r => Core.numero(r.v[f])).filter(n => n != null);
// F-143 (⚖️ D-253): o destaque ("Maior soma", "% por Situação") de uma coluna de situação não cai em Cancelado/Cancelada quando há outra
// situação; o gráfico e as contas seguem com todas. m = lista ordenada [[nome, ...], ...]
const destaque = (m, k) => (k && k.t === 'situacao' && m.find(x => !Core.cancelado(x[0], cancMarc()))) || m[0];
const ordenaGrupos = m => [...m].sort((a, b) => b[1].length - a[1].length || String(a[0]).localeCompare(String(b[0]), 'pt'));
// top 10 + "Outros" (itens: [nome, lista])
function top10(gr, valor) {
  const t = gr.slice(0, 10).map(([k, l]) => [k, l]); const resto = gr.slice(10).flatMap(x => x[1]);
  const r = t.map(([k, l]) => [k, valor ? valor(l) : l.length, l]); if (resto.length) { const o = ['Outros', valor ? valor(resto) : resto.length, resto]; o.outros = true; r.push(o); } return r;
}
/* ⓘ: caixinha "O que é / Como faz / Exemplo" (linguagem simples, texto do POP). Toque abre/fecha; no computador, passar o mouse também mostra. */
const ajudaBox = () => $('#ajudaBox');
function fechaAjuda() { const b = ajudaBox(); if (b) { b.hidden = true; b._dono = null; b._fixo = false; } }
function abreAjuda(btn, d) {
  const b = ajudaBox(); b.textContent = ''; b.append(el('p', null, el('b', { text: 'O que é: ' }), d.oque));
  if (d.como) b.append(el('p', null, el('b', { text: 'Como faz: ' }), d.como)); if (d.ex) b.append(el('p', null, el('b', { text: 'Exemplo: ' }), d.ex));
  b.hidden = false; b._dono = btn; const r = btn.getBoundingClientRect(); b.style.left = Math.max(6, Math.min(window.innerWidth - b.offsetWidth - 6, r.left)) + 'px'; b.style.top = Math.min(window.innerHeight - b.offsetHeight - 6, r.bottom + 6) + 'px';
}
function botaoInfo(nome, d) {
  const o = typeof d === 'function' ? d : () => d;
  const bt = el('button', { type: 'button', class: 'info', text: 'ⓘ', title: 'Explicação', 'data-ajuda': nome, onclick: e => { e.preventDefault(); e.stopPropagation(); const b = ajudaBox(); if (!b.hidden && b._dono === bt && b._fixo) fechaAjuda(); else { abreAjuda(bt, o()); b._fixo = true; } } });
  bt.addEventListener('mouseenter', () => { if (window.matchMedia && matchMedia('(hover:hover)').matches) { abreAjuda(bt, o()); ajudaBox()._fixo = false; } });
  bt.addEventListener('mouseleave', () => { if (window.matchMedia && matchMedia('(hover:hover)').matches && !ajudaBox()._fixo) fechaAjuda(); });
  return bt;
}
document.addEventListener('click', e => { if (!e.target.closest('.info') && !e.target.closest('#ajudaBox')) fechaAjuda(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') fechaAjuda(); });
const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
// texto do bloco em palavras do dia a dia (para quem não sabe Excel)
function simples(t) {
  t = String(t || '').trim().replace(/\.$/, '');
  if (/^quantos registros há$/i.test(t)) return 'Quantas linhas o arquivo tem';
  t = t.replace(/a soma, a média e a mediana de ([^,;]+)/i, 'o total somado de $1, o valor médio e o valor do meio (metade das linhas fica abaixo dele)')
       .replace(/\bmediana\b/gi, 'valor do meio').replace(/\bpercentual\b/gi, 'parte em %').replace(/\bcampo\b/gi, 'coluna');
  return cap(t);
}
function infoBloco(card, b) {
  if (!card || card.querySelector('.info') || !b || !b.oque) return card;
  let ex = null; try { ex = b.ex && F.conjunto ? b.ex(doConj(F.conjunto)) : null; } catch (e) { ex = null; }
  card.append(botaoInfo(b.nome, { oque: simples(b.oque) + '.', como: 'Toque no título do bloco para ver os registros que entram nele; toque num número ou barra para ver só aquele pedaço.', ex: ex ? 'com os seus dados, hoje: ' + ex : '' })); return card;
}
const kpiBtn = (pre, val, suf, abrir) => el('button', { class: 'kpi', type: 'button', onclick: abrir }, pre, el('b', { text: val }), suf);
const cartao = (b, ...kids) => {
  const h = el('h3', { text: b.nome });
  if (b.regs && F.conjunto && conjs[F.conjunto]) { const ab = () => { if (!modoEd) abrirJanela(b.nome, b.regs, F.conjunto); }; h.classList.add('abre'); h.tabIndex = 0; h.onclick = ab; h.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ab(); } }; }
  const card = el('div', { class: 'card bloco' }, h, ...kids); return b.oque ? infoBloco(card, b) : card;
};

// catálogo de indicadores possíveis do conjunto: só entram os que dá para calcular (ex() devolve null quando não dá)
function catalogo(c, soIds) {
  const todos = doConj(c), comDado = k => todos.some(r => r.v[k.n]);   // F-115: coluna sem valor em nenhum registro não vira quadro
  const campos = camposVis(c).filter(comDado), cs = camposDe(c, 'categoria').filter(comDado), ns = camposDe(c, 'numero').filter(comDado), ds = camposDe(c, 'data').filter(comDado), ss = camposDe(c, 'situacao').filter(comDado);
  const abrir = (t, l) => abrirJanela(t, l, c), SEP = '\u0001', out = [];
  const bc = boca(c), bocaP = t => el('p', { class: 'muted bocaFrase', text: t });   // V2.19 E19b: a frase-modelo do quadro
  out.push({ id: 'total', grupo: 'num', nome: 'Total de registros', oque: 'quantos registros há', conta: 'contagem de todos os registros', campos: 'nenhum campo específico, conta os registros',
    ex: L => L.length ? fmtI(L.length) + (L.length === 1 ? ' registro' : ' registros') : null,
    desenha: L => cartao({ regs: L, nome: 'Total de registros' }, kpiBtn('', fmtI(L.length), L.length === 1 ? ' registro' : ' registros', () => abrir('Todos os registros', L))) });
  cs.forEach(k => out.push({ id: 'cat' + SEP + k.n, grupo: 'graf', nome: 'Por ' + k.n, oque: 'quantos registros há em cada ' + k.n + ' (os 10 maiores; o resto em Outros)', conta: 'contagem de registros por ' + k.n, campos: k.n,
    ex: L => { const g = ordenaGrupos(agrupa(L, r => r.v[k.n])); return g.length ? k.n + ': ' + g[0][0] + ' lidera com ' + fmtI(g[0][1].length) : null; },
    graf: L => ({ itens: top10(ordenaGrupos(agrupa(L, r => r.v[k.n]))), abrir: (n, l) => abrir(k.n + ': ' + n, l) }),
    desenha: L => { const g = ordenaGrupos(agrupa(L, r => r.v[k.n])); return cartao({ regs: L, nome: 'Por ' + k.n }, ...(g.length ? [bocaP(titCat(bc, k.n) + ': ' + g[0][0] + ' (' + qtdUn(bc, g[0][1].length) + ')')] : []), barras(top10(g), (n, l) => abrir(k.n + ': ' + n, l))); } }));
  ns.forEach(k => { const nunca = Core.jeitoSomar(k.n, todos.slice(0, 200).map(r => r.v[k.n])) === 'nunca', nm = k.n + (nunca ? ' (média, mínimo e máximo)' : ' (soma, média e mediana)');
    const dv = v => ({ soma: v.reduce((a, b) => a + b, 0), min: v.reduce((a, b) => Math.min(a, b), Infinity), max: v.reduce((a, b) => Math.max(a, b), -Infinity) });
    out.push({ id: 'num' + SEP + k.n, grupo: 'num', nome: nm, oque: nunca ? 'a média, o menor e o maior valor de ' + k.n + ' (não se soma)' : 'a soma, a média e a mediana de ' + k.n, conta: nunca ? 'média, mínimo e máximo do campo ' + k.n + ' (este número não se soma)' : 'soma, média e mediana do campo ' + k.n + ' (registros cancelados ficam de fora)', campos: k.n,
    ex: L => { const v = numeros(L, k.n); if (!v.length) return null; const d = dv(v); return nunca ? 'Média: ' + fmtN(d.soma / v.length) + ' · Mínimo: ' + fmtN(d.min) + ' · Máximo: ' + fmtN(d.max) : 'Soma: ' + fmtN(d.soma) + ' · Média: ' + fmtN(d.soma / v.length) + ' · Mediana: ' + fmtN(Core.mediana(v)); },
    desenha: L => { const v = numeros(L, k.n), com = semCanc(L, k.n).filter(r => Core.numero(r.v[k.n]) != null), d = dv(v), ab = () => abrir(k.n, com), cc = nunca ? null : rotCanc(L, k.n);
      const kp = nunca ? [kpiBtn('Média: ', v.length ? fmtN(d.soma / v.length) : '—', '', ab), kpiBtn('Mínimo: ', v.length ? fmtN(d.min) : '—', '', ab), kpiBtn('Máximo: ', v.length ? fmtN(d.max) : '—', '', ab)]
        : [kpiBtn('Soma: ', v.length ? fmtN(d.soma) : '—', '', ab), kpiBtn('Média: ', v.length ? fmtN(d.soma / v.length) : '—', '', ab), kpiBtn('Mediana: ', v.length ? fmtN(Core.mediana(v)) : '—', '', ab)];
      return cartao({ regs: L, nome: nm }, ...kp, ...(cc ? [el('p', { class: 'muted', text: cc })] : [])); } }); });
  ns.filter(k => Core.jeitoSomar(k.n, todos.slice(0, 200).map(r => r.v[k.n])) !== 'nunca').forEach(k => cs.forEach(g => out.push({ id: 'numcat' + SEP + k.n + SEP + g.n, grupo: 'graf', nome: k.n + ' por ' + g.n, oque: 'quanto ' + k.n + ' soma em cada ' + g.n + ' (os 10 maiores; o resto em Outros)', conta: 'soma do campo ' + k.n + ', separada por ' + g.n, campos: k.n + ', ' + g.n,
    ex: L => { const m = ordenaGrupos(agrupa(L.filter(r => Core.numero(r.v[k.n]) != null), r => r.v[g.n])).map(([n, l]) => [n, l, numeros(l, k.n).reduce((a, b) => a + b, 0)]).sort((a, b) => b[2] - a[2]); const d = destaque(m, g); return m.length ? 'Maior soma: ' + d[0] + ' (' + fmtN(d[2]) + ')' : null; },
    graf: L => { const m = ordenaGrupos(agrupa(L.filter(r => Core.numero(r.v[k.n]) != null), r => r.v[g.n])).map(([n, l]) => [n, l, numeros(l, k.n).reduce((a, b) => a + b, 0)]).sort((a, b) => b[2] - a[2]); return { itens: top10(m.map(x => [x[0], x[1]]), l => numeros(l, k.n).reduce((a, b) => a + b, 0)).map(x => { const y = [x[0], x[1], x[2], fmtN(x[1])]; y.outros = x.outros; y.nv = numeros(x[2], k.n).length; return y; }), fmt: fmtN, abrir: (n, l) => abrir(k.n + ' por ' + g.n + ': ' + n, l) }; },
    desenha: L => { const m = ordenaGrupos(agrupa(L.filter(r => Core.numero(r.v[k.n]) != null), r => r.v[g.n])).map(([n, l]) => [n, l, numeros(l, k.n).reduce((a, b) => a + b, 0)]).sort((a, b) => b[2] - a[2]);
      return cartao({ regs: L, nome: k.n + ' por ' + g.n }, ...(m.length ? [bocaP(titCat(bc, g.n, k.n) + ': ' + destaque(m, g)[0] + ' (' + fmtDin(k.n, destaque(m, g)[2]) + ')')] : []), barras(top10(m.map(x => [x[0], x[1]]), l => numeros(l, k.n).reduce((a, b) => a + b, 0)).map(x => [x[0], x[1], x[2], fmtN(x[1])]), (n, l) => abrir(k.n + ' por ' + g.n + ': ' + n, l))); } })));
  ds.forEach(k => out.push({ id: 'mes' + SEP + k.n, grupo: 'graf', nome: 'Evolução por mês (' + k.n + ')', oque: 'quantos registros há em cada mês', conta: 'registros por mês do campo ' + k.n, campos: k.n, dataCampo: k.n,
    ex: L => { const g = [...agrupa(L, r => (r.v[k.n] || '').slice(0, 7))].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)); return g.length ? 'Mês com mais registros: ' + fmtM(g[0][0]) + ' (' + fmtI(g[0][1].length) + ')' : null; },
    graf: L => ({ itens: [...agrupa(L, r => (r.v[k.n] || '').slice(0, 7))].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([m, l]) => [fmtM(m), l.length, l]), abrir: (m, l) => abrir('Mês ' + m, l) }),
    desenha: L => { const g = [...agrupa(L, r => (r.v[k.n] || '').slice(0, 7))].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([m, l]) => [fmtM(m), l.length, l]);
      return cartao({ regs: L, nome: 'Evolução por mês (' + k.n + ')' }, barras(g, (m, l) => abrir('Mês ' + m, l))); } }));
  if (ds.length >= 2) out.push({ id: 'tempo', grupo: 'num', nome: 'Tempo entre duas datas', get oque() { const p = parTempo(ds); return 'o tempo que passa entre ' + p[0] + ' e ' + p[1] + ', em faixas e dentro do prazo'; }, get conta() { const p = parTempo(ds); return 'mediana do tempo entre ' + p[0] + ' e ' + p[1]; }, get campos() { return parTempo(ds).join(', '); }, get dataCampo() { return parTempo(ds)[0]; },
    ex: L => { const p = parTempo(ds), it = paresTempo(L, p[0], p[1]); return it.length ? 'Mediana: ' + Core.hm(Core.mediana(it.map(x => x[1]))) : null; },
    gauge: L => gaugeTempo(L, c, ds), desenha: L => cartaoTempo(L, c, ds, 'Tempo entre duas datas') });
  if (ds.length >= 2 && (!soIds || soIds.some(i => i.indexOf('trel' + SEP) === 0))) {   // F-150 (Galindo, 04/12/2026): os quadros de tempo (F-118 c) são blocos do painel, dentro das abas e editáveis
    const sv2 = segundaVolta(c, todos, ds), rels = relacoes(c, todos);
    sv2.ints.forEach(x => [''].concat(rels.map(k => k.n)).forEach(kn => {
      const nome = kn ? x.nome + ' por ' + kn : x.nome + ' (por ' + nomeCod(c).n + ')', um = L => quadrosTempoRel(L, c, [x], rels, kn)[0] || null;
      out.push({ id: 'trel' + SEP + x.chave + SEP + kn,   // chave fixa: renomear o intervalo não perde o lugar no layout
        grupo: 'graf', auto: true, nome, oque: 'o tempo de ' + x.de + ' até ' + x.ate + (kn ? ', separado por ' + kn : ''), conta: 'média, mediana e maior tempo entre ' + x.de + ' e ' + x.ate, campos: x.de + ', ' + x.ate,
        ex: L => tempoRel(L, x.de, x.ate).ok.length ? nome : null, desenha: L => um(L) || cartao({ regs: [], nome }, el('p', { class: 'muted', text: 'Sem registros com as duas datas neste filtro.' })) });
    }));
  }
  ss.forEach(k => out.push({ id: 'sit' + SEP + k.n, grupo: 'num', nome: '% por ' + k.n, oque: 'a parte de cada ' + k.n + ' no total', conta: 'percentual de registros por ' + k.n, campos: k.n,
    ex: L => { const g = ordenaGrupos(agrupa(L, r => r.v[k.n])), n = g.reduce((a, x) => a + x[1].length, 0), d = destaque(g, k); return g.length ? d[0] + ': ' + fmtP(100 * d[1].length / n) : null; },
    graf: L => { const g = ordenaGrupos(agrupa(L, r => r.v[k.n])), n = g.reduce((a, x) => a + x[1].length, 0); return { itens: g.map(([v, l]) => [v, l.length, l, fmtP(100 * l.length / n)]), abrir: (v, l) => abrir(k.n + ': ' + v, l) }; },
    gauge: L => { const conc = L.filter(r => !emAberto(r, k.n)); return { pct: L.length ? 100 * conc.length / L.length : null, rot: 'Concluídos', lista: conc, abrir: () => abrir(k.n + ': Concluídos', conc) }; },
    desenha: L => { const g = ordenaGrupos(agrupa(L, r => r.v[k.n])), n = g.reduce((a, x) => a + x[1].length, 0);
      return cartao({ regs: L, nome: '% por ' + k.n }, barras(g.map(([v, l]) => [v, l.length, l, fmtP(100 * l.length / n)]), (v, l) => abrir(k.n + ': ' + v, l))); } }));
  campos.filter(k => k.t !== 'codigo' && k.t !== 'ignorar').forEach(k => out.push({ id: 'vazio' + SEP + k.n, grupo: 'num', nome: 'Sem valor em ' + k.n, oque: 'quantos registros estão sem ' + k.n, conta: 'registros com o campo ' + k.n + ' vazio', campos: k.n,
    ex: L => { const n = L.filter(r => !r.v[k.n]).length; return n ? fmtI(n) + ' sem valor em ' + k.n : null; },
    desenha: L => { const l = L.filter(r => !r.v[k.n]); return cartao({ regs: l, nome: 'Sem valor em ' + k.n }, kpiBtn('', fmtI(l.length), ' sem valor em ' + k.n, () => abrir('Sem valor em ' + k.n, l))); } }));
  if (ds.length && ss.length) {
    const sit = ss[0].n, dat = () => campoData(c);
    const lista = L => L.filter(r => r.v[dat()] && emAberto(r, sit)).sort((a, b) => a.v[dat()] < b.v[dat()] ? -1 : 1);
    out.push({ id: 'aberto', grupo: 'num', nome: 'Mais antigos em aberto', oque: 'o registro em aberto mais antigo e quantos estão em aberto', get conta() { return 'registros em aberto mais antigos pela data ' + dat(); }, get campos() { return dat() + ', ' + sit; }, get dataCampo() { return dat(); },
      ex: L => { const l = lista(L); return l.length ? 'Mais antigo: ' + fmtData(l[0].v[dat()]) : null; },
      desenha: L => { const l = lista(L); return cartao({ regs: l, nome: 'Mais antigos em aberto' }, kpiBtn('Mais antigo: ', l.length ? fmtData(l[0].v[dat()]) : '—', '', () => abrir('Mais antigos em aberto', l)), el('p', { class: 'muted', text: fmtI(l.length) + ' em aberto' })); } });
  }
  (contas[c] || []).forEach(x => { const f = compilaConta(c, x.formula); if (!f.ok) return; const cf = camposFormula(f.ast);
    out.push({ id: 'conta' + SEP + x.nome, grupo: 'num', nome: x.nome, oque: 'a conta personalizada ' + x.nome, conta: x.formula, campos: cf.length ? cf.join(', ') : 'nenhum campo específico, conta os registros',
      ex: L => fmtConta(valorConta(c, x.nome, L)),
      desenha: L => cartao({ regs: L, nome: x.nome }, kpiBtn('', fmtConta(valorConta(c, x.nome, L)), '', () => abrir(x.nome, L))) }); });
  // F-150 (regra do Galindo, 04/12/2026): todo gráfico diz, no canto, o que o número mede (como o "média em dias" do Tempo por fornecedor)
  const un2 = unidN(c, 2), MED = { cat: 'nº de ' + un2, mes: 'nº de ' + un2, sit: '% do total', numcat: null, trel: 'mediana do tempo' };
  out.forEach(b => { const tp = b.id.split(SEP)[0]; if (b.medida == null) b.medida = tp === 'numcat' ? 'soma de ' + b.id.split(SEP)[1] : tp === 'trel' && !b.id.split(SEP)[2] ? null : MED[tp] || null; });
  out.forEach(b => { const d = b.desenha; b.desenha = (L, cc) => {   // F-118 (b): todo quadro diz a unidade contada e a coluna de origem (V2.17, item 3)
    const e = d(L, cc), cp = String(b.campos || ''), orig = cp && cp.indexOf('nenhum') !== 0 ? ' · coluna ' + cp : '';
    if (e && e.append && !(e.querySelector && e.querySelector('.unid'))) e.append(el('p', { class: 'muted unid', text: 'Contando ' + unidN(c, 2) + orig }));
    if (b.medida && e && e.append && !e.querySelector('.medida')) e.append(el('span', { class: 'medida', text: b.medida }));
    return infoBloco(e, b); }; });
  return (soIds ? out.filter(x => soIds.indexOf(x.id) >= 0) : out).filter(x => x.ex(todos) != null);
}
// blocos escolhidos do conjunto, na ordem da especificação: números, gráficos (cada grupo na ordem em que foram marcados); [] = painel da etapa 1
function blocosEscolhidos(c) {
  const ids = Array.isArray(acomp[c]) ? acomp[c] : []; if (!ids.length || !conjs[c]) return [];
  const cat = catalogo(c, ids), lista = ids.map(i => cat.find(x => x.id === i)).filter(Boolean);
  return lista.filter(b => b.grupo === 'num').concat(lista.filter(b => b.grupo !== 'num'));
}

/* resumo em texto ("Seu painel"): gerado a partir de uma lista de blocos; as etapas 3 e 6 só passam a lista nova */
function filtrosResumo() {
  const p = [];
  if (F.cat && F.val) p.push('só ' + F.cat.toLowerCase() + ' ' + F.val);
  if (F.per === 'mes' && F.mes) p.push(MESES[+F.mes.slice(5, 7) - 1] + '/' + F.mes.slice(0, 4));
  if (F.per === 'de' && (F.de || F.ate)) p.push(F.de && F.ate ? 'de ' + fmtD(F.de) + ' a ' + fmtD(F.ate) : F.de ? 'a partir de ' + fmtD(F.de) : 'até ' + fmtD(F.ate));
  if (F.q) p.push('busca “' + F.q + '”');
  return p.length ? p.join('; ') : 'sem filtros';
}
function resumoBlocos(c, blocos, L) {
  const fl = filtrosResumo();
  return blocos.map(b => {
    const Lb = b.aplica ? b.aplica(L) : L, cd = b.dataCampo || campoData(c), datas = cd ? Lb.map(r => r.v[cd]).filter(Boolean).sort() : [];
    const per = datas.length ? 'de ' + fmtD(datas[0]) + ' a ' + fmtD(datas[datas.length - 1]) : 'sem datas';
    const ehConta = /^conta/.test(String(b.id || '')) || !!b.ped, filtrosTxt = b.filtrosProprios ? (fl === 'sem filtros' ? '' : fl + '; ') + b.filtrosProprios : fl;
    return { nome: b.nome, texto: b.nome + ' — ' + simples(b.oque) + '.' + (ehConta ? ' Conta: ' + b.conta + '.' : '') + ' Período: ' + per + '. ' + cap(filtrosTxt === 'sem filtros' ? 'Sem filtros' : 'Filtros: ' + filtrosTxt) + '.' };
  });
}
function abrirPainel(c) {
  const bl = blocosPainel(c); if (!bl.length) return;
  const d = $('#dlgPainel'), ol = $('#painelLista'); ol.textContent = '';
  resumoBlocos(c, bl, filtrar(c)).forEach(x => ol.append(el('li', null, x.texto)));
  d.showModal();
}
// janela "O que você quer acompanhar?"; resolve ao fechar (Confirmar salva; Cancelar não salva nada)
function janelaAcomp(c, alvoCli) {
  return new Promise(ok => {
    const d = $('#dlgAcomp'), ul = $('#acompLista'), erro = $('#acompErro'); ul.textContent = ''; erro.textContent = '';
    const cat = catalogo(c).filter(b => !b.auto), todos = doConj(c), ja = (Array.isArray(acomp[c]) ? acomp[c] : []).filter(i => cat.some(x => x.id === i)), sel = ja.slice();
    cat.forEach(b => {
      const cx = el('input', { type: 'checkbox', 'aria-label': b.nome }); cx.checked = sel.indexOf(b.id) >= 0;
      cx.onchange = () => { const i = sel.indexOf(b.id); if (cx.checked && i < 0) sel.push(b.id); if (!cx.checked && i >= 0) sel.splice(i, 1); erro.textContent = ''; };
      ul.append(el('li', null, el('label', null, cx, el('span', { class: 'acNome', text: b.nome }), el('span', { class: 'acEx muted', text: b.ex(todos) }))));
    });
    $('#acompOk').onclick = () => { if (alvoCli && CLI !== alvoCli) { toast('O cliente aberto mudou; a escolha foi descartada.'); d.close('cancela'); return; } if (!sel.length) { erro.textContent = 'Marque pelo menos um indicador.'; return; } acomp[c] = sel.slice(); salvaAcomp(); if (layouts[c]) { layouts[c] = layGet(c); salvaLay(); } d.close('ok'); };
    $('#acompCancela').onclick = () => d.close('cancela');
    const marcaTodas = v => { sel.length = 0; ul.querySelectorAll('input[type=checkbox]').forEach((cx, i) => { cx.checked = v; if (v) sel.push(cat[i].id); }); erro.textContent = ''; };
    $('#acompTodas').onclick = () => marcaTodas(true);
    $('#acompNenhuma').onclick = () => marcaTodas(false);
    d.onclose = () => { const salvou = d.returnValue === 'ok'; d.returnValue = ''; if (salvou) { render(); abrirPainel(c); } ok(salvou); };
    d.showModal();
  });
}

/* ---------- etapa 3: "Peça um indicador" (pedido escrito com "É isso?"; sem rede e sem IA) ---------- */
const MEDS = ['quantidade', 'soma', 'media', 'mediana', 'minimo', 'maximo', 'percentual'];
const MED_NOME = { quantidade: 'Quantidade', soma: 'Soma', media: 'Média', mediana: 'Mediana', minimo: 'Mínimo', maximo: 'Máximo', percentual: 'Percentual' };
const MED_SIN = { quantidade: 'quantidade', soma: 'soma', media: 'média', mediana: 'mediana', minimo: 'mínimo', maximo: 'máximo', percentual: 'percentual' };
const z2 = n => String(n).padStart(2, '0');
const txtOk = x => typeof x === 'string' && x.length > 0 && x.length <= 200;
// sinônimos vindos de fora (localStorage, backup): até 200 pares de textos curtos; inválido = null
function sinLimpo(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const ks = Object.keys(o).slice(0, 200); const r = nulo();
  for (const k of ks) { if (!k.trim() || k.length > 100 || typeof o[k] !== 'string' || !o[k].trim() || o[k].length > 100) return null; r[k] = o[k]; }
  return r;
}
function pedLimpo(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  if (p.medida !== null && p.medida !== 'conta' && MEDS.indexOf(p.medida) < 0) return null;
  if (!(p.campo === null || txtOk(p.campo)) || !(p.agrupar === null || txtOk(p.agrupar))) return null;
  if (!Array.isArray(p.filtros) || p.filtros.length > 10 || !p.filtros.every(f => f && typeof f === 'object' && txtOk(f.campo) && txtOk(f.valor))) return null;
  let per = null; const q = p.periodo;
  if (q !== null) {
    if (!q || typeof q !== 'object') return null; const d = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
    if (q.tipo === 'mes' && Number.isInteger(q.mes) && q.mes >= 1 && q.mes <= 12 && Number.isInteger(q.ano)) per = { tipo: 'mes', mes: q.mes, ano: q.ano };
    else if (q.tipo === 'ano' && Number.isInteger(q.ano)) per = { tipo: 'ano', ano: q.ano };
    else if (q.tipo === 'intervalo' && d(q.de) && d(q.ate)) per = { tipo: 'intervalo', de: q.de, ate: q.ate }; else return null;
  }
  return { medida: p.medida, campo: p.campo, agrupar: p.agrupar, filtros: p.filtros.map(f => ({ campo: f.campo, valor: f.valor })), periodo: per };
}
function meusLimpo(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const ks = Object.keys(o).slice(0, 200); const r = nulo();
  for (const k of ks) { const l = o[k]; if (!Array.isArray(l)) return null; r[k] = l.slice(0, 50).map(pedLimpo).filter(Boolean); }
  return r;
}
let meus = meusLimpo(store.get('raiox_meus', {})) || nulo();   // conjunto -> [pedidos confirmados com "Sim"]
const salvaMeus = () => store.set('raiox_meus', meus);
const sinMap = () => sinLimpo(store.get('raiox_sin', {})) || nulo();

/* ---------- etapa 5: contas personalizadas (raiox_contas: conjunto -> [{nome, formula}]) ---------- */
function contasLimpo(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const r = nulo();
  for (const k of Object.keys(o).slice(0, 200)) {
    const l = o[k]; if (!Array.isArray(l)) return null; const vis = new Set(), out = [];
    for (const x of l.slice(0, 50)) {
      if (!x || typeof x !== 'object' || typeof x.nome !== 'string' || typeof x.formula !== 'string') return null;
      const n = x.nome.trim(); if (!n || n.length > 60 || NOME_RUIM.test(n) || !x.formula.trim()) return null;
      if (x.formula.length > 300) continue;   // F-121 (M-13): só a conta grande demais sai; o resto do backup continua valendo
      const nk = Core.norm(n); if (vis.has(nk)) continue; vis.add(nk); out.push({ nome: n, formula: x.formula });
    }
    r[k] = out;
  }
  return r;
}
let contas = contasLimpo(store.get('raiox_contas', {})) || nulo();
const salvaContas = () => store.set('raiox_contas', contas);
const contaDe = (c, nome) => (contas[c] || []).find(x => x.nome === nome) || null;
// compila a conta com os campos do conjunto: { ok, ast } ou { ok:false, erro }
// nome de conta: sem controle, invisíveis nem marcas de direção do texto

/* ---------- etapa 6: editar layout (raiox_layout: conjunto -> { abas:[{id,nome}], itens:[{k,id,aba,tam,oculto,forma}] }) ---------- */
const LAY_TAM = ['p', 'm', 'g'], LAY_FORMAS = ['numero', 'barras', 'linha', 'area', 'pizza', 'rosca', 'radar', 'velocimetro', 'bolhas', 'tabela'];
const TAM_NOME = { p: 'Pequeno', m: 'Médio', g: 'Grande' }, FORMA_NOME = { numero: 'Número', barras: 'Barras', linha: 'Linha', area: 'Área', pizza: 'Pizza', rosca: 'Rosca', radar: 'Radar', velocimetro: 'Velocímetro', bolhas: 'Bolhas', tabela: 'Tabela' };
const nomeAbaOk = n => typeof n === 'string' && n.length >= 1 && n.length <= 30 && !NOME_RUIM.test(n);
const chaveNome = n => Core.norm(n) || n.toLowerCase();
// valida o layout vindo de fora (backup, localStorage): até 200 conjuntos, 20 abas e 200 itens por conjunto; formato errado = null (rejeita tudo)
function layoutsLimpo(o, tolera) {   // tolera (só a carga do navegador): layout inválido de um relatório é descartado sozinho; o backup continua rejeitando tudo
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const ks = Object.keys(o); if (ks.length > 200) return null; const r = nulo();
  for (const c of ks) {
    const x = o[c]; if (!x || typeof x !== 'object' || !Array.isArray(x.abas) || !Array.isArray(x.itens) || !x.abas.length || x.abas.length > 20 || x.itens.length > 200) { if (tolera) continue; return null; }
    let ruim = false;
    const ids = new Set(), nomes = new Set(), abas = [], kk = new Set(), itens = [];
    for (const a of x.abas) {
      if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !a.id || a.id.length > 50 || typeof a.nome !== 'string') { if (tolera) { ruim = true; break; } return null; }
      const n = a.nome.trim(), nk = n && chaveNome(n); if (!nomeAbaOk(n) || ids.has(a.id) || nomes.has(nk)) { if (tolera) { ruim = true; break; } return null; }
      ids.add(a.id); nomes.add(nk); abas.push({ id: a.id, nome: n });
    }
    for (const i of x.itens) {
      if (!i || typeof i !== 'object' || typeof i.k !== 'string' || !i.k || i.k.length > 200 || typeof i.id !== 'string' || !i.id || i.id.length > 200 || typeof i.aba !== 'string' || !ids.has(i.aba) || kk.has(i.k)) { if (tolera) { ruim = true; break; } return null; }
      const tam = i.tam === undefined ? 'm' : i.tam, oc = i.oculto === undefined ? false : i.oculto, fo = i.forma == null ? '' : i.forma;
      if (LAY_TAM.indexOf(tam) < 0 || typeof oc !== 'boolean' || (fo !== '' && LAY_FORMAS.indexOf(fo) < 0)) { if (tolera) { ruim = true; break; } return null; }
      kk.add(i.k); itens.push({ k: i.k, id: i.id, aba: i.aba, tam, oculto: oc, forma: fo });
    }
    if (ruim) continue;
    r[c] = { abas, itens };
  }
  return r;
}
let layouts = layoutsLimpo(store.get('raiox_layout', {}), true) || nulo();
const salvaLay = () => store.set('raiox_layout', layouts);
let modoEd = false, arrasta = null, selK = null, soltouK = null; const abaAb = nulo();   // modo edição e aba aberta ficam só na memória (recarregar volta ao normal)
const tipoBloco = b => String(b.id || '').split('\u0001')[0];
const formaOrig = b => ['cat', 'numcat', 'sit', 'mes'].indexOf(tipoBloco(b)) >= 0 ? 'barras' : 'numero';
// formas permitidas por tipo de bloco (9c.10, ⚖️ D-77), na ordem de R-160
const FORMAS_TIPO = { mes: ['barras', 'linha', 'area', 'pizza', 'rosca', 'tabela'], cat: ['barras', 'pizza', 'rosca', 'radar', 'tabela'], numcat: ['barras', 'pizza', 'rosca', 'radar', 'bolhas', 'tabela'],
  sit: ['barras', 'pizza', 'rosca', 'radar', 'velocimetro', 'tabela'], tempo: ['numero', 'velocimetro'] };
const formasDe = b => FORMAS_TIPO[tipoBloco(b)] || ['numero'];
const novoK = (L, id) => { if (!L.itens.some(x => x.k === id)) return id; let n = 1; while (L.itens.some(x => x.k === id + '\u0002' + n)) n++; return id + '\u0002' + n; };
// layout efetivo do conjunto (cópia): o salvo, ou o padrão da etapa 2; sempre em dia com "O que acompanhar" (desmarcado sai; novo entra no fim da 1ª aba)
function layGet(c) {
  const esc = Array.isArray(acomp[c]) ? acomp[c] : [], auto = esc.length ? idsAuto(c) : [], ids = esc.concat(auto.filter(i => esc.indexOf(i) < 0)), raw = layouts[c];
  const L = raw ? { abas: raw.abas.map(a => Object.assign({}, a)), itens: raw.itens.map(i => Object.assign({}, i)) } : { abas: [{ id: 'a1', nome: 'Painel' }], itens: [] };
  const ab = new Set(L.abas.map(a => a.id)); L.itens = L.itens.filter(i => ids.indexOf(i.id) >= 0); L.itens.forEach(i => { if (!ab.has(i.aba)) i.aba = L.abas[0].id; });
  blocosEscolhidos(c).concat(auto.length ? catalogo(c, auto) : []).forEach(b => { if (!L.itens.some(i => i.id === b.id)) L.itens.push({ k: novoK(L, b.id), id: b.id, aba: L.abas[0].id, tam: 'm', oculto: false, forma: '' }); });
  L.itens = L.itens.slice(0, 200);   // mesmo teto do validador: o app nunca grava layout que ele mesmo recusaria
  return L;
}
// F-150: ids dos quadros de tempo automáticos, sem montar o catálogo inteiro (a busca chama render a cada tecla); guardado por relatório e tamanho
const cacheAuto = new Map();
function idsAuto(c) {
  const todos = doConj(c), ds = camposDe(c, 'data').filter(k => todos.some(r => r.v[k.n])); if (ds.length < 2) return [];
  const sv2 = segundaVolta(c, todos, ds), chave = JSON.stringify([c, todos.length, ds.map(k => k.n), sv2.ints.map(x => x.chave)]), ja = cacheAuto.get(c);
  if (ja && ja.chave === chave) return ja.ids;
  const SEP = '\u0001', rels = relacoes(c, todos), ids = [];
  sv2.ints.forEach(x => { if (tempoRel(todos, x.de, x.ate).ok.length) [''].concat(rels.map(k => k.n)).forEach(kn => ids.push('trel' + SEP + x.chave + SEP + kn)); });
  cacheAuto.set(c, { chave, ids }); return ids;
}
const layMut = (c, fn) => { const L = layGet(c); fn(L); layouts[c] = L; salvaLay(); render(); };
const abaAberta = (c, L) => L.abas.find(a => a.id === abaAb[c]) || L.abas[0];
const blocosLay = (c, L) => { const m = new Map(catalogo(c, L.itens.map(i => i.id)).map(b => [b.id, b])); return L.itens.map(i => ({ i, b: m.get(i.id) })).filter(x => x.b); };
// blocos visíveis na ordem do layout (abas em ordem, itens em ordem, escondidos fora); null = sem layout editado
function blocosVis(c) {
  if (!layouts[c] || !blocosEscolhidos(c).length) return null;
  const L = layGet(c), bs = blocosLay(c, L); return L.abas.flatMap(a => bs.filter(x => x.i.aba === a.id && !x.i.oculto).map(x => x.b));
}
const moveFim = (L, k, aba) => { const ix = L.itens.findIndex(x => x.k === k); if (ix < 0) return; const [it] = L.itens.splice(ix, 1); it.aba = aba; L.itens.push(it); };
const vizinho = (L, i, d) => { let j = L.itens.findIndex(x => x.k === i.k) + d; while (j >= 0 && j < L.itens.length && L.itens[j].aba !== i.aba) j += d; return j >= 0 && j < L.itens.length ? j : -1; };
const troca = (L, i, d) => { const a = L.itens.findIndex(x => x.k === i.k), j = vizinho(L, i, d); if (j >= 0) { const t = L.itens[a]; L.itens[a] = L.itens[j]; L.itens[j] = t; } };

const sv = (tag, p, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [a, v] of Object.entries(p || {})) e.setAttribute(a, String(v)); kids.forEach(k => e.append(k)); return e; };
const COR_PZ = ['#22D3EE', '#14B8A6', '#38BDF8', '#34D399', '#E0FDFF', '#1E7480', '#67E8F9', '#5EEAD4'];   // F-144: paleta ciano/verde-água, sem vermelho nem âmbar
const rotI = x => x[3] != null ? x[3] : x[1];
function pizzaSvg(it, abrir) {
  const tot = it.reduce((a, x) => a + Math.max(0, x[1]), 0); if (!tot || !Number.isFinite(tot)) return barras(it, abrir);
  const svg = sv('svg', { viewBox: '-1 -1 2 2', width: 160, height: 160, role: 'img', 'aria-label': 'Gráfico de pizza' }); let ang = -Math.PI / 2;
  it.forEach((x, ix) => {
    const f = Math.max(0, x[1]) / tot; if (!f) return; const a2 = ang + f * 2 * Math.PI, cor = COR_PZ[ix % 8];
    const p = f >= 0.9999 ? sv('circle', { cx: 0, cy: 0, r: 1, fill: cor }) : sv('path', { d: 'M0 0 L' + Math.cos(ang) + ' ' + Math.sin(ang) + ' A1 1 0 ' + (f > 0.5 ? 1 : 0) + ' 1 ' + Math.cos(a2) + ' ' + Math.sin(a2) + ' Z', fill: cor });
    p.append(sv('title', {}, document.createTextNode(x[0] + ': ' + rotI(x)))); p.setAttribute('aria-label', x[0] + ': ' + rotI(x)); p.setAttribute('role', 'button'); p.setAttribute('tabindex', '0'); p.onclick = () => abrir(x[0], x[2]); p.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(x[0], x[2]); } }; p.style.cursor = 'pointer'; svg.append(p); ang = a2;
  });
  return el('div', { class: 'pizza' }, svg, el('div', { class: 'bars' }, it.map((x, ix) => el('button', { class: 'bar', type: 'button', onclick: () => abrir(x[0], x[2]) }, el('span', { text: x[0] }), el('i', { style: 'width:14px;background:' + COR_PZ[ix % 8] }), el('b', { text: rotI(x) })))));
}
function linhaSvg(it, abrir) {
  it = ult(it); const W = 300, H = 100, P = 8, n = it.length, mx = maxPor(it, x => x[1], 1), X = i => n === 1 ? W / 2 : P + i * (W - 2 * P) / (n - 1), Y = v => H - P - (H - 2 * P) * Math.max(0, fin(v)) / mx;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Gráfico de linha' });
  svg.append(sv('polyline', { points: it.map((x, i) => X(i) + ',' + Y(x[1])).join(' '), fill: 'none', stroke: '#2563eb', 'stroke-width': 2 }));
  it.forEach((x, i) => { const p = sv('circle', { cx: X(i), cy: Y(x[1]), r: 4, fill: '#2563eb' }, sv('title', {}, document.createTextNode(x[0] + ': ' + rotI(x)))); p.onclick = () => abrir(x[0], x[2]); p.style.cursor = 'pointer'; svg.append(p); });
  return el('div', { class: 'linha' }, svg, el('p', { class: 'muted', text: it.length ? it[0][0] + ' a ' + it[n - 1][0] : '' }));
}
const tabelaForma = (it, abrir) => el('div', { class: 'tw' }, el('table', null, el('thead', null, el('tr', null, el('th', { text: 'Categoria' }), el('th', { text: 'Valor' }))),
  el('tbody', null, it.map(x => el('tr', null, el('td', null, el('button', { type: 'button', text: x[0], onclick: () => abrir(x[0], x[2]) })), el('td', { text: String(rotI(x)) }))))));
/* ---------- E3 (9c.10): rosca, radar, área, velocímetro e bolhas, em SVG próprio ----------
   Cada pedaço (fatia, ponto, bolha) é focável, tem aria-label "<nome>: <valor>" e abre a janela com clique, Enter ou espaço.
   Texto vindo do arquivo entra só por createTextNode/setAttribute (seção 10). */
const n4 = v => +(+v).toFixed(4);
const curto = (t, n) => { t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
function pedaco(e, rot, fn) {
  e.setAttribute('aria-label', rot); e.setAttribute('role', 'button'); e.setAttribute('tabindex', '0'); e.append(sv('title', {}, document.createTextNode(rot)));
  e.onclick = fn; e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn(); } }; e.style.cursor = 'pointer'; return e;
}
const legenda = (it, abrir) => el('div', { class: 'bars' }, it.map((x, ix) => el('button', { class: 'bar', type: 'button', onclick: () => abrir(x[0], x[2]) }, el('span', { text: x[0] }), el('i', { style: 'width:14px;background:' + COR_PZ[ix % 8] }), el('b', { text: String(rotI(x)) }))));
const svgTxt = (t, p) => sv('text', p, document.createTextNode(t));
function roscaSvg(it, abrir, tit, fmt) {
  const tot = it.reduce((a, x) => a + x[1], 0); if (!(tot > 0) || !Number.isFinite(tot)) return barras(it, abrir);
  const R = 1, r0 = 0.58, svg = sv('svg', { viewBox: '-1.05 -1.05 2.1 2.1', width: 170, height: 170, role: 'img', 'aria-label': 'Rosca: ' + tit }); let ang = -Math.PI / 2;
  const P = (rr, a) => n4(rr * Math.cos(a)) + ' ' + n4(rr * Math.sin(a));
  it.forEach((x, ix) => {
    const f = x[1] / tot; if (!f) return; const a2 = ang + f * 2 * Math.PI, cor = COR_PZ[ix % 8], lg = f > 0.5 ? 1 : 0;
    const p = f >= 0.9999 ? sv('circle', { cx: 0, cy: 0, r: (R + r0) / 2, fill: 'none', stroke: cor, 'stroke-width': R - r0 })
      : sv('path', { d: 'M' + P(R, ang) + ' A' + R + ' ' + R + ' 0 ' + lg + ' 1 ' + P(R, a2) + ' L' + P(r0, a2) + ' A' + r0 + ' ' + r0 + ' 0 ' + lg + ' 0 ' + P(r0, ang) + ' Z', fill: cor });
    svg.append(pedaco(p, x[0] + ': ' + rotI(x), () => abrir(x[0], x[2]))); ang = a2;
  });
  const t = (fmt || fmtI)(tot); svg.append(svgTxt(t, { x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': n4(Math.min(0.32, 1.9 / Math.max(1, t.length))), 'font-weight': 700, fill: 'currentColor' }));
  return el('div', { class: 'pizza' }, svg, legenda(it, abrir));
}
function radarSvg(it, abrir, tit) {
  const n = it.length, mx = maxPor(it, x => x[1], 0) || 1, ang = k => -Math.PI / 2 + 2 * Math.PI * k / n, pt = (k, v) => n4(v * Math.cos(ang(k))) + ',' + n4(v * Math.sin(ang(k)));
  const svg = sv('svg', { viewBox: '-2 -1.3 4 2.6', width: '100%', role: 'img', 'aria-label': 'Radar: ' + tit, class: 'radar' });
  [0.5, 1].forEach(f => svg.append(sv('polygon', { points: it.map((_, k) => pt(k, f)).join(' '), fill: 'none', stroke: '#cbd5e1', 'stroke-width': 0.01 })));
  it.forEach((x, k) => { const co = Math.cos(ang(k)), si = Math.sin(ang(k));
    svg.append(sv('line', { x1: 0, y1: 0, x2: n4(co), y2: n4(si), stroke: '#cbd5e1', 'stroke-width': 0.01 }));
    svg.append(svgTxt(curto(x[0], 12), { x: n4(1.1 * co), y: n4(1.1 * si), 'text-anchor': co > 0.2 ? 'start' : co < -0.2 ? 'end' : 'middle', 'dominant-baseline': 'central', 'font-size': 0.13, fill: 'currentColor' })); });
  svg.append(sv('polygon', { points: it.map((x, k) => pt(k, fin(x[1] / mx))).join(' '), fill: 'rgba(37,99,235,.25)', stroke: '#2563eb', 'stroke-width': 0.02 }));
  it.forEach((x, k) => { const v = fin(x[1] / mx); svg.append(pedaco(sv('circle', { cx: n4(v * Math.cos(ang(k))), cy: n4(v * Math.sin(ang(k))), r: 0.06, fill: '#2563eb' }), x[0] + ': ' + rotI(x), () => abrir(x[0], x[2]))); });
  return el('div', { class: 'graf' }, svg, legenda(it, abrir));   // F-89 (E3 B-4): legenda em botões HTML é a alternativa em texto do gráfico
}
function areaSvg(it, abrir, tit) {
  it = ult(it); const W = 300, H = 100, P = 8, n = it.length, mx = maxPor(it, x => x[1], 1), X = i => n4(n === 1 ? W / 2 : P + i * (W - 2 * P) / (n - 1)), Y = v => n4(H - P - (H - 2 * P) * Math.max(0, fin(v)) / mx);
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Área: ' + tit }), pts = it.map((x, i) => X(i) + ',' + Y(x[1]));
  if (n) svg.append(sv('polygon', { points: X(0) + ',' + (H - P) + ' ' + pts.join(' ') + ' ' + X(n - 1) + ',' + (H - P), fill: 'rgba(37,99,235,.25)', stroke: 'none' }));
  svg.append(sv('polyline', { points: pts.join(' '), fill: 'none', stroke: '#2563eb', 'stroke-width': 2 }));
  it.forEach((x, i) => svg.append(pedaco(sv('circle', { cx: X(i), cy: Y(x[1]), r: 4, fill: '#2563eb' }), x[0] + ': ' + rotI(x), () => abrir(x[0], x[2]))));
  return el('div', { class: 'linha' }, svg, el('p', { class: 'muted', text: n ? it[0][0] + ' a ' + it[n - 1][0] : '' }), legenda(it, abrir));
}
// área com duas séries (Entrou e saiu por mês): ls = [{ m, e:[], s:[] }]
function area2Svg(ls, abre, tit) {
  ls = ult(ls); const W = 300, H = 100, P = 8, n = ls.length, mx = maxPor(ls, x => Math.max(x.e.length, x.s.length), 1), X = i => n4(n === 1 ? W / 2 : P + i * (W - 2 * P) / (n - 1)), Y = v => n4(H - P - (H - 2 * P) * v / mx);
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Área: ' + tit });
  [['e', '#2563eb', 'rgba(37,99,235,.22)', 'Entrou'], ['s', '#f59e0b', 'rgba(245,158,11,.22)', 'Saiu']].forEach(([k, cor, fundo, nome]) => {
    const pts = ls.map((x, i) => X(i) + ',' + Y(x[k].length));
    if (n) svg.append(sv('polygon', { points: X(0) + ',' + (H - P) + ' ' + pts.join(' ') + ' ' + X(n - 1) + ',' + (H - P), fill: fundo, stroke: 'none' }));
    svg.append(sv('polyline', { points: pts.join(' '), fill: 'none', stroke: cor, 'stroke-width': 2 }));
    ls.forEach((x, i) => svg.append(pedaco(sv('circle', { cx: X(i), cy: Y(x[k].length), r: 4, fill: cor }), fmtM(x.m) + ' ' + nome + ': ' + x[k].length, () => abre('Mês ' + fmtM(x.m) + ' (' + nome + ')', x[k]))));
  });
  return el('div', { class: 'linha' }, svg, el('p', { class: 'muted', text: 'Azul: Entrou · Laranja: Saiu' }));
}
// velocímetro: meio círculo de 0 a 100%, ponteiro no valor, marca na meta da Config (R-162)
function velocSvg(gg, tit) {
  const p = gg.pct, alvo = cfg.meta === undefined ? 90 : cfg.meta, temMeta = typeof alvo === 'number' && Number.isFinite(alvo), m = Core.meta(p, alvo);
  const svg = sv('svg', { viewBox: '-1.2 -1.2 2.4 1.55', width: '100%', role: 'img', 'aria-label': 'Velocímetro: ' + tit, class: 'veloc' });
  const Q = (rr, f) => { const t = Math.PI * (1 - Math.min(1, Math.max(0, f))); return [n4(rr * Math.cos(t)), n4(-rr * Math.sin(t))]; };
  const arco = (f0, f1) => { const a = Q(1, f0), b = Q(1, f1); return 'M' + a[0] + ' ' + a[1] + ' A1 1 0 0 1 ' + b[0] + ' ' + b[1]; };
  const grp = sv('g', {}); grp.append(sv('path', { d: arco(0, 1), fill: 'none', stroke: '#e5e7eb', 'stroke-width': 0.2 }));
  const ok = p != null && Number.isFinite(p), f = ok ? Math.min(100, Math.max(0, p)) / 100 : 0;
  if (ok && f > 0) grp.append(sv('path', { d: arco(0, f), fill: 'none', stroke: m.ok ? '#16a34a' : '#2563eb', 'stroke-width': 0.2 }));
  if (temMeta) { const a = Q(0.84, alvo / 100), b = Q(1.16, alvo / 100); grp.append(sv('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#dc2626', 'stroke-width': 0.04 })); }
  if (ok) { const c = Q(0.78, f); grp.append(sv('line', { x1: 0, y1: 0, x2: c[0], y2: c[1], stroke: 'currentColor', 'stroke-width': 0.04, 'stroke-linecap': 'round' }), sv('circle', { cx: 0, cy: 0, r: 0.06, fill: 'currentColor' })); }
  svg.append(ok ? pedaco(grp, gg.rot + ': ' + fmtP(p), gg.abrir) : grp);
  svg.append(svgTxt(!ok ? '—' : temMeta ? fmtP(p) + ' de ' + String(alvo).replace('.', ',') + '%' : fmtP(p), { x: 0, y: 0.25, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 0.2, 'font-weight': 700, fill: 'currentColor' }));
  return el('div', { class: 'graf' }, svg, el('p', { class: 'muted', text: gg.rot }), m.txt && ok ? el('p', { class: m.ok ? 'good' : '', text: m.txt }) : null);
}
// bolhas: eixo X = registros, eixo Y = média, área proporcional à soma; itens [nome, soma, lista]
function bolhasSvg(it, abrir, tit) {
  const gs = it.map((x, ix) => ({ x, ix, s: x[1], n: x[2].length, m: (x.nv != null ? x.nv : x[2].length) ? x[1] / (x.nv != null ? x.nv : x[2].length) : 0 }));   // média só dos que entram na soma (cancelados fora)
  const W = 320, H = 210, P = 30, Rm = 22, nMin = minPor(gs, q => q.n, Infinity), nMax = maxPor(gs, q => q.n, -Infinity), mMin = minPor(gs, q => q.m, Infinity), mMax = maxPor(gs, q => q.m, -Infinity), sMax = maxPor(gs, q => q.s, 0) || 1;
  const X = v => n4(nMax === nMin ? W / 2 : P + Rm + (v - nMin) / (nMax - nMin) * (W - 2 * P - 2 * Rm)), Y = v => n4(mMax === mMin ? H / 2 : H - P - Rm - fin((fin(v) - mMin) / (mMax - mMin)) * (H - 2 * P - 2 * Rm));
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Bolhas: ' + tit, class: 'bolhas' });
  svg.append(sv('line', { x1: P, y1: H - P, x2: W - 4, y2: H - P, stroke: '#94a3b8', 'stroke-width': 1 }), sv('line', { x1: P, y1: 4, x2: P, y2: H - P, stroke: '#94a3b8', 'stroke-width': 1 }));
  svg.append(svgTxt('Registros', { x: W / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 10, fill: 'currentColor' }), svgTxt('Média', { x: 12, y: H / 2, 'text-anchor': 'middle', 'font-size': 10, fill: 'currentColor', transform: 'rotate(-90 12 ' + H / 2 + ')' }));
  gs.slice().sort((a, b) => b.s - a.s).forEach(q => svg.append(pedaco(sv('circle', { cx: X(q.n), cy: Y(q.m), r: n4(Rm * Math.sqrt(Math.max(0, q.s) / sMax)), fill: COR_PZ[q.ix % 8], 'fill-opacity': 0.7, stroke: '#fff', 'stroke-width': 1 }),
    q.x[0] + ': ' + fmtI(q.n) + ' registros, média ' + fmtN(q.m) + ', total ' + fmtN(q.s), () => abrir(q.x[0], q.x[2]))));
  return el('div', { class: 'graf' }, svg, legenda(it, abrir));
}
// F-89: por que a forma pedida não serve para estes itens ('' = serve). ⚖️ valor não finito ou soma que estoura (arquivo forjado) = "fora do comum"
function avisoQueda(f, it) {
  const reais = it.filter(x => !x.outros), nome = FORMA_NOME[f], cheia = f === 'pizza' || f === 'rosca' || f === 'radar' || f === 'bolhas';
  const fora = it.some(x => !Number.isFinite(x[1])) || !Number.isFinite(it.reduce((a, x) => a + x[1], 0)), neg = it.some(x => x[1] < 0);
  if (f === 'pizza' && it.length > 8) return 'Pizza com mais de 8 fatias: mostrando barras';
  if (f === 'rosca' && it.length > 8) return 'Rosca com mais de 8 fatias: mostrando barras';
  if (cheia && fora) return nome + ' não mostra valores fora do comum: mostrando barras';
  if ((f === 'rosca' || f === 'radar' || f === 'bolhas') && neg) return nome + ' não mostra valores negativos: mostrando barras';   // ⚖️ D-85
  if (f === 'radar' && (reais.length < 3 || reais.length > 10)) return 'Radar precisa de 3 a 10 grupos: mostrando barras';
  if (f === 'bolhas' && reais.length < 2) return 'Bolhas precisam de pelo menos 2 grupos: mostrando barras';
  return '';
}
// desenha o bloco na forma escolhida (a de origem usa o desenho de sempre); i.titulo = título do gráfico (Relatório)
function desenhaItem(b, i, L, c) {
  const f = formasDe(b).indexOf(i.forma) >= 0 ? i.forma : formaOrig(b), tit = i.titulo || b.nome;
  if (f === 'velocimetro' && b.gauge) { const card = cartao(Object.assign({}, b, { regs: L }), velocSvg(b.gauge(L), tit)); card.setAttribute('data-forma', 'velocimetro'); return card; }
  if (f === formaOrig(b) || !b.graf) return b.desenha(L, c);
  const g = b.graf(L), kids = []; let forma = f;
  const it = g.itens, reais = it.filter(x => !x.outros), aviso = avisoQueda(f, it);
  if (aviso) { forma = 'barras'; kids.push(el('p', { class: 'muted', text: aviso })); }
  const corpo = forma === 'barras' ? barras(it, g.abrir) : forma === 'tabela' ? tabelaForma(it, g.abrir) : forma === 'linha' ? linhaSvg(it, g.abrir) : forma === 'area' ? areaSvg(it, g.abrir, tit)
    : forma === 'rosca' ? roscaSvg(it, g.abrir, tit, g.fmt) : forma === 'radar' ? radarSvg(reais, g.abrir, tit) : forma === 'bolhas' ? bolhasSvg(reais.slice(0, 10), g.abrir, tit) : pizzaSvg(it, g.abrir);
  const card = cartao(b.aplica ? Object.assign({}, b, { regs: b.aplica(L) }) : Object.assign({}, b, { regs: L }), ...kids, corpo); card.setAttribute('data-forma', forma); return card;
}
const layAvisoFechado = () => { try { return localStorage.getItem('raiox_layaviso') === '1'; } catch (e) { return false; } };
function renderLay(c, L, ed) {
  const lay = layGet(c), aberta = abaAberta(c, lay), nav = $('#abasPainel'), grade = $('#blocosEsc'); abaAb[c] = aberta.id;
  nav.hidden = !(lay.abas.length >= 2 || ed); nav.textContent = ''; $('#layFerr').hidden = !ed; $('#layAviso').hidden = !ed || layAvisoFechado();
  lay.abas.forEach(a => {
    const on = a.id === aberta.id, bt = el('button', Object.assign({ type: 'button', class: on ? 'on' : '', 'data-testid': 'aba', text: a.nome, onclick: () => { abaAb[c] = a.id; render(); } }, on ? { 'aria-current': 'true' } : {}));
    if (ed) { bt.ondragover = e => { if (arrasta) { e.preventDefault(); bt.classList.add('acende'); } }; bt.ondragleave = () => bt.classList.remove('acende'); bt.ondrop = e => { bt.classList.remove('acende'); e.preventDefault(); const k = arrasta; arrasta = null; if (k) layMut(c, X => moveFim(X, k, a.id)); }; }
    nav.append(bt);
  });
  if (ed) {
    const i0 = lay.abas.findIndex(a => a.id === aberta.id);
    $('#layApagaAba').disabled = lay.abas.length < 2; $('#layEsq').disabled = i0 < 1; $('#layDir').disabled = i0 >= lay.abas.length - 1; $('#layNova').disabled = false;
  }
  grade.className = 'lay'; grade.textContent = '';
  const daAba = blocosLay(c, lay).filter(x => x.i.aba === aberta.id);
  daAba.forEach(({ i, b }, pos) => {
    if (i.oculto && !ed) return;
    const w = el('div', { class: 'layItem t' + i.tam, 'data-k': i.k, 'data-tam': { p: 'pequeno', m: 'medio', g: 'grande' }[i.tam] });
    if (i.oculto) w.setAttribute('data-escondido', 'true');
    w.append(desenhaItem(b, i, L, c));
    if (ed) {
      w.classList.add('edita'); if (selK === i.k) w.classList.add('sel'); if (soltouK === i.k) { w.classList.add('solta'); soltouK = null; }
      w.prepend(el('span', { class: 'alca', 'aria-hidden': 'true', title: 'Arraste para mudar de lugar', text: '⠿' }));
      w.addEventListener('click', () => { selK = i.k; grade.querySelectorAll('.layItem.sel').forEach(x => x.classList.remove('sel')); w.classList.add('sel'); });
      const bt = (t, fn, dis) => el('button', Object.assign({ type: 'button', text: t, onclick: fn }, dis ? { disabled: '' } : {}));
      const sel = (rot, ops, val, fn) => { const s = el('select', { 'aria-label': rot }, ops.map(([v, t]) => el('option', { value: v, text: t }))); s.value = val; s.onchange = () => fn(s.value); return s; };
      const fo = formasDe(b), forma = fo.indexOf(i.forma) >= 0 ? i.forma : formaOrig(b);
      w.append(el('div', { class: 'layCtl', role: 'group', 'aria-label': 'Controles de ' + b.nome },
        bt('Subir', () => layMut(c, X => troca(X, i, -1)), pos === 0), bt('Descer', () => layMut(c, X => troca(X, i, 1)), pos === daAba.length - 1),
        bt(i.oculto ? 'Mostrar' : 'Esconder', () => layMut(c, X => { const t = X.itens.find(x => x.k === i.k); if (t) t.oculto = !t.oculto; })),
        bt('Duplicar', () => { if (lay.itens.length >= 200) { toast('Limite de 200 blocos no layout.'); return; } layMut(c, X => { const ix = X.itens.findIndex(x => x.k === i.k); if (ix >= 0) X.itens.splice(ix + 1, 0, Object.assign({}, X.itens[ix], { k: novoK(X, i.id) })); }); }),
        sel('Mover para…', [['', 'Mover para…']].concat(lay.abas.filter(a => a.id !== aberta.id).map(a => [a.id, a.nome])), '', v => { if (v) layMut(c, X => moveFim(X, i.k, v)); }),
        sel('Tamanho', LAY_TAM.map(t => [t, TAM_NOME[t]]), i.tam, v => layMut(c, X => { const t = X.itens.find(x => x.k === i.k); if (t) t.tam = v; })),
        sel('Forma', fo.map(f => [f, FORMA_NOME[f]]), forma, v => layMut(c, X => { const t = X.itens.find(x => x.k === i.k); if (t) t.forma = v === formaOrig(b) ? '' : v; }))));
      w.draggable = true;
      w.ondragstart = e => { arrasta = i.k; setTimeout(() => w.classList.add('arrastando'), 0); try { e.dataTransfer.setData('text/plain', i.k); e.dataTransfer.effectAllowed = 'move'; } catch (x) { /* sem dataTransfer: segue */ } };
      w.ondragend = () => { arrasta = null; w.classList.remove('arrastando'); grade.querySelectorAll('.alvo').forEach(x => x.classList.remove('alvo')); }; w.ondragover = e => { if (arrasta) { e.preventDefault(); if (arrasta !== i.k) w.classList.add('alvo'); } }; w.ondragleave = () => w.classList.remove('alvo');
      w.ondrop = e => { e.preventDefault(); e.stopPropagation(); const k = arrasta; arrasta = null; if (!k || k === i.k) return; soltouK = k; selK = k;
        layMut(c, X => { const a = X.itens.find(x => x.k === k), t = X.itens.findIndex(x => x.k === i.k); if (!a || t < 0 || a.aba !== X.itens[t].aba) return; X.itens.splice(X.itens.indexOf(a), 1); X.itens.splice(t, 0, a); }); };
    }
    grade.append(w);
  });
}
// janela do nome da aba (nova/renomear): devolve o nome ou null
function pedeNomeAba(ini, lay, selfId) {
  return new Promise(ok => {
    const d = $('#dlgAba'), inp = $('#abaNome'), er = $('#abaErro'); inp.value = ini; er.textContent = ''; er.hidden = true; let fim = false;
    const sai = v => { if (fim) return; fim = true; if (d.open) d.close(); ok(v); };
    $('#abaSalvar').onclick = () => {
      const n = inp.value.trim().slice(0, 30); let m = '';
      if (!n || NOME_RUIM.test(n)) m = 'escreva o nome da aba'; else if (lay.abas.some(a => a.id !== selfId && chaveNome(a.nome) === chaveNome(n))) m = 'já existe uma aba com esse nome';
      if (m) { er.textContent = m; er.hidden = false; inp.focus(); return; } sai(n);
    };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#abaSalvar').click(); } };
    $('#abaCancela').onclick = () => sai(null); d.oncancel = () => sai(null); d.showModal(); inp.focus();
  });
}
function iniciaLay() {
  const cc = () => F.conjunto;
  $('#btnLay').onclick = () => { modoEd = !modoEd; selK = null; render(); };
  $('#layAvisoX').onclick = () => { try { localStorage.setItem('raiox_layaviso', '1'); } catch (e) { /* sem armazenamento */ } $('#layAviso').hidden = true; };
  $('#layNova').onclick = async () => { const c = cc(), lay = layGet(c); if (lay.abas.length >= 20) { toast('Limite de 20 abas.'); return; } const n = await pedeNomeAba('', lay, null); if (!n) return;
    layMut(c, X => { let q = X.abas.length + 1; while (X.abas.some(a => a.id === 'a' + q)) q++; X.abas.push({ id: 'a' + q, nome: n }); abaAb[c] = 'a' + q; }); };
  $('#layRenomeia').onclick = async () => { const c = cc(), lay = layGet(c), ab = abaAberta(c, lay), n = await pedeNomeAba(ab.nome, lay, ab.id); if (!n) return; layMut(c, X => { const a = X.abas.find(x => x.id === ab.id); if (a) a.nome = n; }); };
  $('#layApagaAba').onclick = async () => {
    const c = cc(), lay = layGet(c); if (lay.abas.length < 2) return; const ab = abaAberta(c, lay), n = lay.itens.filter(i => i.aba === ab.id).length;
    const r = await perguntar('Apagar a aba ' + ab.nome + '?', n ? (n === 1 ? 'O bloco dela vai para a primeira aba.' : 'Os ' + n + ' blocos dela vão para a primeira aba.') : '', [{ t: 'Apagar', v: true, prim: true }, { t: 'Cancelar', v: null }]); if (!r) return;
    layMut(c, X => { const resto = X.abas.filter(a => a.id !== ab.id), dest = resto[0].id, mv = X.itens.filter(i => i.aba === ab.id); X.itens = X.itens.filter(i => i.aba !== ab.id); mv.forEach(i => { i.aba = dest; X.itens.push(i); }); X.abas = resto; abaAb[c] = dest; });
  };
  const anda = d => { const c = cc(); layMut(c, X => { const ab = abaAberta(c, X), i = X.abas.findIndex(a => a.id === ab.id), j = i + d; if (j < 0 || j >= X.abas.length) return; const t = X.abas[i]; X.abas[i] = X.abas[j]; X.abas[j] = t; }); };
  $('#layEsq').onclick = () => anda(-1); $('#layDir').onclick = () => anda(1);
  $('#layPadrao').onclick = async () => { const c = cc(), r = await perguntar('Voltar ao padrão?', 'A ordem, as abas, os tamanhos, os blocos escondidos e as formas voltam ao padrão.', [{ t: 'Voltar ao padrão', v: true, prim: true }, { t: 'Cancelar', v: null }]); if (!r) return; delete layouts[c]; salvaLay(); abaAb[c] = null; render(); };
}
// fórmula compilada guardada por (conjunto, campos, fórmula): não recompila a cada valor
const cacheConta = new Map();
function compilaConta(c, formula) {
  const campos = (conjs[c] || {}).campos || [], chv = c + '\u0001' + campos.map(k => k.n + ':' + k.t).join('|') + '\u0001' + formula;
  let f = cacheConta.get(chv);
  if (!f) { f = Core.compilaFormula(formula, campos); if (cacheConta.size > 500) cacheConta.clear(); cacheConta.set(chv, f); }
  return f;
}
// valor da conta sobre uma lista de registros: número, ou null = "sem dados"
function valorConta(c, nome, L) {
  const x = contaDe(c, nome); if (!x) return null; const f = compilaConta(c, x.formula); if (!f.ok) return null;
  return Core.avaliaFormula(f.ast, L, (r, k) => r.v[k]);
}
function camposFormula(ast, out) { out = out || []; if (!ast) return out; if (ast.t === 'f') { ast.campos.forEach(k => { if (out.indexOf(k) < 0) out.push(k); }); if (ast.filtro && out.indexOf(ast.filtro.campo) < 0) out.push(ast.filtro.campo); } else if (ast.t === 'op') { camposFormula(ast.a, out); camposFormula(ast.b, out); } else if (ast.t === 'neg') camposFormula(ast.a, out); return out; }
const fmtConta = v => v == null ? 'sem dados' : fmtN(v);
// o nome de uma conta na frase do pedido (igual ou parecido ≥ 80%); devolve { nome, resto } com a frase sem o nome
function acharConta(frase, c) {
  const cs = (contas[c] || []).slice().sort((a, b) => b.nome.length - a.nome.length); if (!cs.length) return null;
  const tk = String(frase).split(/\s+/).filter(Boolean), nt = tk.map(t => Core.norm(t.replace(/^[("'“‘¿¡]+|[)"'”’,.;:!?]+$/g, '')));
  for (const x of cs) {
    const w = Core.norm(x.nome).split(' ').filter(Boolean), n = w.length; if (!n) continue;
    for (let i = 0; i + n <= tk.length; i++) {
      const g = nt.slice(i, i + n).join(' '), a = w.join(' ');
      if (g === a || (a.length >= 4 && Core.semelhanca(g, a) >= 0.8)) return { nome: x.nome, resto: tk.slice(0, i).concat(tk.slice(i + n)).join(' ') };
    }
  }
  return null;
}

function ctxPedido(c) {
  const L = doConj(c), valores = nulo(), meses = new Set(); let hoje = '';
  camposDe(c, 'categoria').forEach(k => { const s = new Set(); L.forEach(r => { const v = r.v[k.n]; if (v) s.add(v); }); valores[k.n] = [...s].slice(0, 500); });
  camposDe(c, 'data').forEach(k => L.forEach(r => { const v = r.v[k.n]; if (v) { if (v.slice(0, 10) > hoje) hoje = v.slice(0, 10); meses.add(v.slice(0, 7)); } }));   // "hoje" = maior data dos registros, nunca o relógio
  return { campos: camposVis(c).map(k => ({ n: k.n, t: k.t })), valores, hoje: hoje || null, meses: [...meses], sin: sinMap() };
}
const achaConj = nome => { if (conjs[nome]) return nome; const n = Core.norm(nome || ''); return Object.keys(conjs).find(k => Core.norm(k) === n) || F.conjunto; };
function entenderPed(frase, c) {
  frase = String(frase == null ? '' : frase).slice(0, 300); const a = acharConta(frase, c);
  if (!a) return Core.entender(frase, ctxPedido(c));
  const e = a.resto.trim() ? Core.entender(a.resto, ctxPedido(c)) : { medida: null, campo: null, agrupar: null, filtros: [], periodo: null, naoEntendi: [] };
  e.medida = 'conta'; e.campo = a.nome; e.percentual = undefined; delete e.percentual; return e;
}
window.__entender = (frase, nome) => { frase = String(frase == null ? '' : frase).slice(0, 300); const c = achaConj(nome); return JSON.parse(JSON.stringify(c && conjs[c] ? entenderPed(frase, c) : { medida: null, campo: null, agrupar: null, filtros: [], periodo: null, naoEntendi: [String(frase || '')] })); };

const perTxt = p => !p ? '' : p.tipo === 'mes' ? MESES[p.mes - 1] + '/' + p.ano : p.tipo === 'ano' ? String(p.ano) : p.de === p.ate ? fmtD(p.de) : 'de ' + fmtD(p.de) + ' a ' + fmtD(p.ate);
// na medida "percentual" o filtro da situação é o numerador (a fatia que se quer); os demais filtram os registros
function numerador(ped, c) { if (ped.medida !== 'percentual' || !ped.filtros.length) return null; const sit = camposDe(c, 'situacao').map(k => k.n); return (ped.filtros.find(f => sit.indexOf(f.campo) >= 0) || ped.filtros[0]).campo; }
function partesFiltro(ped, c) {
  const cn = numerador(ped, c), g = new Map(); ped.filtros.forEach(f => { if (f.campo === cn) return; (g.get(f.campo) || g.set(f.campo, []).get(f.campo)).push(f.valor); });
  return { cn, grupos: [...g].map(([campo, vals]) => ({ campo, vals })), nums: cn ? ped.filtros.filter(f => f.campo === cn).map(f => f.valor) : [] };
}
const filtrosPedTxt = (ped, c) => partesFiltro(ped, c).grupos.map(g => 'só ' + g.campo.toLowerCase() + ' ' + g.vals.join(' ou ')).join('; ');
function medidaTxt(ped, c) {
  if (!ped.medida) return '(escolha a medida)';
  if (ped.medida === 'conta') return ped.campo;
  if (ped.medida === 'quantidade') return 'Quantidade de registros';
  if (ped.medida === 'percentual') { const pf = partesFiltro(ped, c); return 'Percentual de registros' + (pf.cn ? ' com ' + pf.cn + ' ' + pf.nums.join(' ou ') : ' (escolha a situação em Filtro)'); }
  return MED_NOME[ped.medida] + ' de ' + (ped.campo || '(escolha o campo)');
}
const resumoPed = (ped, c) => [medidaTxt(ped, c), ped.agrupar ? 'por ' + ped.agrupar : '', filtrosPedTxt(ped, c), perTxt(ped.periodo)].filter(Boolean).join(' · ');
function faltaPed(ped, c) {
  if (ped.medida === 'conta') return contaDe(c, ped.campo) ? '' : 'A conta “' + ped.campo + '” não existe mais. Crie de novo em Config → Contas personalizadas.';
  if (!ped.medida) return 'Falta a medida. Toque em Não e escolha em Medida.';
  if (ped.medida === 'percentual') return ped.filtros.length ? '' : 'Falta a situação cuja fatia você quer. Toque em Não e escolha em Filtro.';
  if (ped.medida !== 'quantidade' && !ped.campo) return 'Falta o campo. Toque em Não e escolha em Campo.';
  return '';
}
function listaPed(ped, L, c) {
  const cd = campoData(c), p = ped.periodo; let B = L;
  if (p) B = !cd ? [] : B.filter(r => { const d = (r.v[cd] || '').slice(0, 10); return !!d && (p.tipo === 'mes' ? d.slice(0, 7) === p.ano + '-' + z2(p.mes) : p.tipo === 'ano' ? d.slice(0, 4) === String(p.ano) : d >= p.de && d <= p.ate); });
  const pf = partesFiltro(ped, c); pf.grupos.forEach(g => { B = B.filter(r => g.vals.indexOf(r.v[g.campo]) >= 0); });
  return { base: B, nset: new Set(pf.cn ? B.filter(r => pf.nums.indexOf(r.v[pf.cn]) >= 0) : []) };
}
const fmtVal = (ped, v) => ped.medida === 'conta' ? fmtConta(v) : v == null ? '—' : ped.medida === 'quantidade' ? fmtI(v) : ped.medida === 'percentual' ? fmtP(v) : fmtN(v);
function calcPed(ped, L, c) {
  const { base, nset } = listaPed(ped, L, c), cd = campoData(c);
  const val = l => {
    if (ped.medida === 'quantidade') return l.length;
    if (ped.medida === 'conta') return valorConta(c, ped.campo, l);
    if (ped.medida === 'percentual') return l.length ? 100 * l.filter(r => nset.has(r)).length / l.length : null;
    const v = numeros(l, ped.campo); if (!v.length) return null; const s = v.reduce((a, b) => a + b, 0);
    return ped.medida === 'soma' ? s : ped.medida === 'media' ? s / v.length : ped.medida === 'mediana' ? Core.mediana(v) : ped.medida === 'minimo' ? v.reduce((a, b) => Math.min(a, b)) : v.reduce((a, b) => Math.max(a, b));
  };
  if (!ped.agrupar) return { base, valor: val(base) };
  const gr = [...agrupa(base, r => ped.agrupar === 'mês' ? (cd ? (r.v[cd] || '').slice(0, 7) : '') : r.v[ped.agrupar])];
  let itens;
  if (ped.agrupar === 'mês') itens = gr.sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, l]) => [fmtM(k), val(l), l]);
  else {
    const o = gr.map(([k, l]) => [k, l, val(l)]).sort((a, b) => (b[2] == null ? -Infinity : b[2]) - (a[2] == null ? -Infinity : a[2]) || String(a[0]).localeCompare(String(b[0]), 'pt'));
    itens = o.slice(0, 10).map(([k, l, v]) => [k, v, l]); const resto = o.slice(10).flatMap(x => x[1]); if (resto.length) itens.push(['Outros', val(resto), resto]);
  }
  return { base, itens };
}
// corpo do bloco (número ou gráfico); na prévia o valor leva data-testid="previa-valor" e nada abre janela
function corpoPed(ped, L, c, previa, titulo) {
  const f = faltaPed(ped, c); if (f) return el('p', { class: 'muted', text: f });
  const r = calcPed(ped, L, c);
  if (!ped.agrupar) {
    const b = el('b', { text: fmtVal(ped, r.valor) }); if (previa) b.setAttribute('data-testid', 'previa-valor');
    const k = previa ? el('div', { class: 'kpi' }, b) : el('button', { class: 'kpi', type: 'button', onclick: () => abrirJanela(titulo, r.base, c) }, b);
    return el('div', null, k, el('p', { class: 'muted', text: fmtI(r.base.length) + ' registros considerados' }));
  }
  if (!r.itens.length) return el('p', { class: 'muted', text: 'Nenhum registro para este pedido.' });
  return barras(r.itens.map(([n, v, l]) => [n, v == null ? 0 : v, l, fmtVal(ped, v)]), previa ? () => {} : (n, l) => abrirJanela(titulo + ': ' + n, l, c));
}
function contaPed(ped, c) {
  const por = ped.agrupar ? ', separada por ' + ped.agrupar : '', k = ped.campo || '(campo)';
  if (ped.medida === 'conta') { const x = contaDe(c, ped.campo); return 'conta personalizada ' + ped.campo + (x ? ' (' + x.formula + ')' : '') + por; }
  if (ped.medida === 'quantidade') return 'contagem de registros' + (ped.agrupar ? ' por ' + ped.agrupar : '');
  if (ped.medida === 'percentual') { const pf = partesFiltro(ped, c); return 'percentual de registros com ' + pf.cn + ' ' + pf.nums.join(' ou ') + (ped.agrupar ? ', por ' + ped.agrupar : ''); }
  return { soma: 'soma do campo ', media: 'média do campo ', mediana: 'mediana do campo ', minimo: 'menor valor do campo ', maximo: 'maior valor do campo ' }[ped.medida] + k + por;
}
function camposPed(ped, c) {
  const l = []; const add = x => { if (x && l.indexOf(x) < 0) l.push(x); };
  if (ped.medida === 'conta') { const x = contaDe(c, ped.campo), f = x && compilaConta(c, x.formula); if (f && f.ok) camposFormula(f.ast).forEach(add); }
  else if (ped.medida && ped.medida !== 'quantidade' && ped.medida !== 'percentual') add(ped.campo);
  if (ped.agrupar) add(ped.agrupar === 'mês' ? campoData(c) : ped.agrupar); ped.filtros.forEach(f => add(f.campo)); if (ped.periodo) add(campoData(c));
  return l.length ? l.join(', ') : 'nenhum campo específico, conta os registros';
}
// bloco "Meu indicador": mesma forma dos blocos do catálogo, para entrar no Seu painel e na planilha
function blocoMeu(c, ped, idx) { const m = blocoMeu0(c, ped, idx), d = m.desenha; m.desenha = (L, cc) => infoBloco(d(L, cc), m); return m; }
function blocoMeu0(c, ped, idx) {
  const nome = resumoPed(ped, c);
  return { nome, ped, oque: 'o indicador pedido por escrito (' + nome + ')', conta: contaPed(ped, c), campos: camposPed(ped, c), filtrosProprios: [filtrosPedTxt(ped, c), perTxt(ped.periodo)].filter(Boolean).join('; '), aplica: L => listaPed(ped, L, c).base,
    desenha: L => cartao({ regs: listaPed(ped, L, c).base, nome }, corpoPed(ped, L, c, false, nome), el('button', { type: 'button', text: 'Remover', onclick: () => { meus[c].splice(idx, 1); salvaMeus(); render(); } })) };
}
const blocosMeus = c => (conjs[c] && meus[c] || []).map((p, i) => blocoMeu(c, p, i));
const blocosPainel = c => (blocosVis(c) || blocosEscolhidos(c)).concat(blocosMeus(c));

const nomeMesAno = k => MESES[+k.slice(5, 7) - 1] + '/' + k.slice(0, 4);
function exemplosPed(c) {
  const cs = camposDe(c, 'categoria'), ns = camposDe(c, 'numero'), ds = camposDe(c, 'data'), pool = [];
  if (cs[0]) pool.push('quantidade por ' + cs[0].n); if (ns[0] && cs[0]) pool.push('soma de ' + ns[0].n + ' por ' + cs[0].n); if (ns[0]) pool.push('média de ' + ns[0].n);
  if (ds[0]) pool.push('quantidade por ' + ds[0].n); if (cs[1]) pool.push('quantidade por ' + cs[1].n); if (ns[0]) pool.push('maior ' + ns[0].n);   // cada exemplo leva um campo real
  const ok = [...new Set(pool)].filter(f => { const e = entenderPed(f, c); return e.medida && !e.naoEntendi.length; });
  return ok.slice(0, 3);
}
function abrirPedido(frase, c) {
  const d = $('#pedCard'), box = $('#pedBox'), L = filtrar(c); let ped = entenderPed(frase, c), filtroOps = [], nao = false, corr = '', erro = '';
  const nada = !ped.medida && !ped.campo && !ped.agrupar && !ped.filtros.length && !ped.periodo, nEnt = ped.naoEntendi.slice();
  const fecha = el('button', { type: 'button', text: 'Cancelar', onclick: () => { d.hidden = true; } });
  const editor = () => {
    const nomes = { 'Medida': () => [[['', '(nenhuma)']].concat(MEDS.map(m => [m, MED_NOME[m]])), ped.medida || ''],
      'Campo': () => [[['', '(nenhum)']].concat(camposDe(c, 'numero').map(k => [k.n, k.n])), ped.campo || ''],
      'Agrupar por': () => [[['', '(nenhum)']].concat(camposDe(c, 'data').length ? [['mês', 'mês']] : [], camposDe(c, 'categoria').map(k => [k.n, k.n])), ped.agrupar || ''],
      'Filtro': () => { const ops = [], cont = nulo(); const vl = ctxPedido(c).valores; camposDe(c, 'categoria').forEach(k => vl[k.n].forEach(v => { ops.push([k.n, v]); cont[v] = (cont[v] || 0) + 1; }));
        filtroOps = ops; const ix = ped.filtros[0] ? ops.findIndex(o => o[0] === ped.filtros[0].campo && o[1] === ped.filtros[0].valor) : -1; return [[['', '(sem filtro)']].concat(ops.map(([k, v], i) => ['f' + i, cont[v] > 1 ? k + ': ' + v : v])), ix >= 0 ? 'f' + ix : '']; },
      'Período': () => { const ms = [...new Set(ctxPedido(c).meses)].sort().reverse(), anos = [...new Set(ms.map(m => m.slice(0, 4)))];
        const p = ped.periodo, cur = p ? (p.tipo === 'mes' ? 'm:' + p.ano + '-' + z2(p.mes) : p.tipo === 'ano' ? 'a:' + p.ano : '') : '';
        return [[['', '(sem período)']].concat(ms.map(m => ['m:' + m, nomeMesAno(m)]), anos.map(a => ['a:' + a, a])), cur]; } };
    const [ops, cur] = nomes[corr](), sel = el('select', {}); fillSel(sel, ops, cur);
    const aplica = () => {
      const v = sel.value;
      if (corr === 'Medida') ped.medida = v || null; else if (corr === 'Campo') ped.campo = v || null; else if (corr === 'Agrupar por') ped.agrupar = v || null;
      else if (corr === 'Filtro') ped.filtros = v && filtroOps[+v.slice(1)] ? [{ campo: filtroOps[+v.slice(1)][0], valor: filtroOps[+v.slice(1)][1] }] : [];
      else ped.periodo = !v ? null : v[0] === 'm' ? { tipo: 'mes', mes: +v.slice(7, 9), ano: +v.slice(2, 6) } : { tipo: 'ano', ano: +v.slice(2) };
      corr = ''; pinta();
    };
    return el('div', { class: 'row', style: 'margin:8px 0' }, el('label', { class: 'f' }, corr, sel), el('button', { type: 'button', class: 'prim', text: 'Aplicar', onclick: aplica }));
  };
  function pinta() {
    box.textContent = ''; box.append(el('h3', { text: 'Seu pedido' }));
    if (nada) {
      (nEnt.length ? nEnt : [frase.trim()]).forEach(t => box.append(el('p', { text: 'não entendi: ' + t })));
      box.append(el('p', { text: 'Tente um destes:' }), el('div', { class: 'row' }, exemplosPed(c).map(ex => el('button', { type: 'button', text: ex, onclick: () => { $('#pedTxt').value = ex; abrirPedido(ex, c); } }))));
      box.append(el('div', { class: 'row', style: 'margin-top:12px' }, fecha)); return;
    }
    box.append(el('p', { text: 'Entendi assim: ' + resumoPed(ped, c) }));
    nEnt.forEach(t => box.append(el('p', { text: 'não entendi: ' + t })));
    box.append(el('h3', { text: 'Prévia' }), corpoPed(ped, L, c, true, resumoPed(ped, c)));
    if (erro) box.append(el('p', { class: 'muted', role: 'alert', text: erro }));
    box.append(el('div', { class: 'row', style: 'margin:12px 0' }, el('span', { text: 'É isso?' }),
      el('button', { type: 'button', class: 'prim', text: 'Sim', onclick: () => {
        const f = faltaPed(ped, c); if (f) { erro = f; pinta(); return; }
        const lim = pedLimpo(ped), l = meus[c] || (meus[c] = []);
        if (!lim) { erro = 'Pedido grande demais: use até 10 filtros e textos de até 200 caracteres.'; pinta(); return; }
        if (l.length >= 50) { erro = 'Limite de 50 indicadores por relatório. Remova algum antes.'; toast('Limite de 50 indicadores por relatório.'); pinta(); return; }
        if (l.some(x => JSON.stringify(x) === JSON.stringify(lim))) { erro = 'Esse indicador já está no painel.'; pinta(); return; }
        l.push(lim); salvaMeus(); d.hidden = true; $('#pedTxt').value = ''; render(); toast('Indicador adicionado ao painel.');
      } }),
      el('button', { type: 'button', text: 'Não', onclick: () => { nao = true; erro = ''; pinta(); } })));
    if (nao) box.append(el('div', { class: 'row' }, ['Medida', 'Campo', 'Agrupar por', 'Filtro', 'Período'].map(n => el('button', { type: 'button', text: n, onclick: () => { corr = n; pinta(); } }))));
    if (nao && corr) box.append(editor());
    box.append(el('div', { class: 'row', style: 'margin-top:12px' }, fecha));
  }
  pinta(); d.hidden = false;
}

/* Config → Sinônimos (raiox_sin): apelido -> medida ou campo do conjunto atual */
function renderSin() {
  const c = F.conjunto, sel = $('#sinSig'), campos = camposVis(c).filter(k => k.t !== 'codigo' && k.t !== 'ignorar');
  const ops = Object.keys(MED_SIN).map(m => [MED_SIN[m], MED_SIN[m]]).concat(campos.map(k => [k.n, k.n])), chave = JSON.stringify(ops);
  if (sel.dataset.ops !== chave) { sel.dataset.ops = chave; fillSel(sel, ops, sel.value); }
  const l = $('#listaSin'); l.textContent = ''; const m = sinMap(), ks = Object.keys(m);
  if (!ks.length) l.append(el('p', { class: 'muted', text: 'Nenhum sinônimo ainda.' }));
  ks.forEach(k => l.append(el('div', { class: 'row', style: 'margin-bottom:6px' }, el('span', { text: k + ' = ' + m[k] }), el('button', { type: 'button', text: 'Remover', onclick: () => { const n = sinMap(); delete n[k]; store.set('raiox_sin', n); renderSin(); } }))));
}

/* F-152 (V2.21): montar indicador sem fórmula. Peças = colunas; duas casas; o app propõe as opções pelo tipo das peças, já com o número; nome editável; salva como conta (vira indicador). */
const MONTA = { a: null, b: null, op: null, nome: '' };
function opcoesMonta(c, ka, kb) {
  const q = n => '"' + n + '"', o = [];
  const ta = ka && ka.t, tb = kb && kb.t, num = t => t === 'numero', cat = t => t === 'categoria' || t === 'situacao' || t === 'texto' || t === 'codigo';
  if (ka && kb) {
    if (ta === 'data' && tb === 'data') o.push({ id: 'tempo', txt: 'Tempo médio entre as duas datas (em dias)', formula: 'dias(' + q(ka.n) + ', ' + q(kb.n) + ')', nome: nomePar(ka.n, kb.n) });
    if (ta === 'data' && tb === 'data') o.push({ id: 'tipico', txt: 'Valor típico do tempo entre as duas datas (em dias; metade fica abaixo, metade acima)', formula: 'diastipico(' + q(ka.n) + ', ' + q(kb.n) + ')', nome: 'valor típico do ' + nomePar(ka.n, kb.n) });
    else if (num(ta) && num(tb)) {
      o.push({ id: 'dif', txt: 'Diferença: soma de ' + ka.n + ' menos soma de ' + kb.n, formula: 'soma(' + q(ka.n) + ') - soma(' + q(kb.n) + ')', nome: 'diferença entre ' + ka.n + ' e ' + kb.n });
      o.push({ id: 'soma', txt: 'Soma dos dois', formula: 'soma(' + q(ka.n) + ') + soma(' + q(kb.n) + ')', nome: ka.n + ' mais ' + kb.n });
      o.push({ id: 'razao', txt: 'Quanto ' + ka.n + ' é de ' + kb.n + ' (razão)', formula: 'soma(' + q(ka.n) + ') / soma(' + q(kb.n) + ')', nome: ka.n + ' por ' + kb.n });
    }
    if ((ta === 'data' && num(tb)) || (num(ta) && tb === 'data')) {   // F-156 (3): data + número = o número ao longo do tempo (mês a mês)
      const kd = ta === 'data' ? ka : kb, kn = ta === 'data' ? kb : ka;
      o.push({ id: 'serie', txt: 'Soma de ' + kn.n + ' mês a mês (pela data ' + kd.n + ')', formula: 'soma(' + q(kn.n) + ')', nome: kn.n + ' ao longo do tempo', serie: { d: kd.n, n: kn.n } });
    }
  } else if (ka) {
    if (num(ta)) { o.push({ id: 'soma1', txt: 'Soma de ' + ka.n, formula: 'soma(' + q(ka.n) + ')', nome: 'soma de ' + ka.n }, { id: 'media1', txt: 'Média de ' + ka.n, formula: 'media(' + q(ka.n) + ')', nome: 'média de ' + ka.n }, { id: 'tip1', txt: 'Valor típico de ' + ka.n, formula: 'mediana(' + q(ka.n) + ')', nome: 'valor típico de ' + ka.n }); }
    else if (cat(ta)) o.push({ id: 'dist1', txt: 'Quantos valores diferentes há em ' + ka.n, formula: 'distintos(' + q(ka.n) + ')', nome: 'valores diferentes de ' + ka.n }, { id: 'qtd1', txt: 'Quantidade de registros', formula: 'quantidade()', nome: 'quantidade de registros' });
  }
  const f = ok => ok;
  return o.map(x => { const fx = compilaConta(c, x.formula); return Object.assign(x, { ok: fx.ok, valor: fx.ok ? Core.avaliaFormula(fx.ast, filtrar(c), (r, k) => r.v[k]) : null }); }).filter(x => f(x.ok));
}
// F-155 (V2.21 item 5): comparar dois valores de uma categoria (ex.: Leandro × Afonso) lado a lado, com a diferença
function montaComparar(box, c, ka) {
  const L = filtrar(c), vals = [...agrupa(L, r => r.v[ka.n])].sort((x, y) => y[1].length - x[1].length).map(x => x[0]).slice(0, 40);
  if (vals.length < 2) return;
  MONTA.v1 = vals.includes(MONTA.v1) ? MONTA.v1 : vals[0]; MONTA.v2 = vals.includes(MONTA.v2) && MONTA.v2 !== MONTA.v1 ? MONTA.v2 : vals.find(v => v !== MONTA.v1);
  const mk = (k, rot) => { const x = el('select', { 'aria-label': rot }, vals.map(v => el('option', { value: v, text: v }))); x.value = MONTA[k]; x.onchange = () => { MONTA[k] = x.value; renderMontador(); }; return x; };
  const A = L.filter(r => r.v[ka.n] === MONTA.v1), B = L.filter(r => r.v[ka.n] === MONTA.v2), campos = camposVis(c).filter(k => !/["“”\\]/.test(k.n)), un = unidN(c, 2), per = periodoTxt(L, campoData(c));
  const linhas = [['Quantidade de ' + un, A.length, B.length]];
  campos.filter(k => k.t === 'numero').slice(0, 3).forEach(k => { const f = compilaConta(c, 'soma("' + k.n + '")'); if (f.ok) linhas.push(['Soma de ' + k.n, Core.avaliaFormula(f.ast, A, (r, kk) => r.v[kk]), Core.avaliaFormula(f.ast, B, (r, kk) => r.v[kk])]); });
  const ds = campos.filter(k => k.t === 'data'); if (ds.length >= 2) { const f = compilaConta(c, 'dias("' + ds[0].n + '", "' + ds[1].n + '")'); if (f.ok) linhas.push(['Tempo médio de ' + ds[0].n + ' a ' + ds[1].n + ' (dias)', Core.avaliaFormula(f.ast, A, (r, kk) => r.v[kk]), Core.avaliaFormula(f.ast, B, (r, kk) => r.v[kk])]); }
  const dif = (a, b) => a == null || b == null ? '—' : fmtN(a - b);
  box.append(el('div', { class: 'comparar', id: 'montaComparar' }, el('h4', { text: 'Comparar valores de ' + ka.n + ': ' + MONTA.v1 + ' × ' + MONTA.v2 }),
    el('div', { class: 'row' }, mk('v1', 'Primeiro valor'), ' × ', mk('v2', 'Segundo valor')),
    el('table', null, el('thead', null, el('tr', null, el('th', { text: 'Medida' }), el('th', { text: MONTA.v1 }), el('th', { text: MONTA.v2 }), el('th', { text: 'Diferença' }))),
      el('tbody', null, linhas.map(([n, a, b]) => el('tr', null, el('td', { text: n }), el('td', { text: fmtConta(a) }), el('td', { text: fmtConta(b) }), el('td', { text: dif(a, b) }))))),
    el('p', { class: 'muted quemMede', text: 'Comparação "' + MONTA.v1 + ' × ' + MONTA.v2 + '" · ' + fmtI(A.length + B.length) + ' ' + un + ' entram' + (per ? ' · ' + per : '') })));
}
function renderMontador() {
  const box = $('#montaBox'); if (!box) return; box.textContent = '';
  const c = F.conjunto; if (!c || !conjs[c]) { box.append(el('p', { class: 'muted', text: 'Carregue um relatório primeiro.' })); return; }
  const campos = camposVis(c).filter(k => k.t !== 'ignorar' && !/["“”\\]/.test(k.n)), por = n => campos.find(k => k.n === n) || null;
  if (MONTA.a && !por(MONTA.a)) MONTA.a = null; if (MONTA.b && !por(MONTA.b)) MONTA.b = null;
  const poe = n => { if (MONTA.a === n) MONTA.a = null; else if (MONTA.b === n) MONTA.b = null; else if (!MONTA.a) MONTA.a = n; else if (!MONTA.b) MONTA.b = n; else MONTA.b = n; MONTA.op = null; MONTA.nome = ''; renderMontador(); };
  box.append(el('p', { text: 'Escolha as colunas:' }), el('div', { class: 'pecas', role: 'group', 'aria-label': 'Colunas' }, campos.map(k => {
    const b = el('button', { type: 'button', class: 'peca' + (MONTA.a === k.n || MONTA.b === k.n ? ' on' : ''), draggable: 'true', text: k.n, 'aria-pressed': String(MONTA.a === k.n || MONTA.b === k.n), onclick: () => poe(k.n) });
    b.ondragstart = e => { try { e.dataTransfer.setData('text/plain', k.n); } catch (x) { } };
    return b;
  })));
  const casa = (id, nome, rot) => { const d = el('div', { class: 'casa' + (nome ? ' cheia' : ''), id, 'aria-label': rot, text: nome || rot });
    d.ondragover = e => e.preventDefault(); d.ondrop = e => { e.preventDefault(); let n = ''; try { n = e.dataTransfer.getData('text/plain'); } catch (x) { } if (por(n)) { MONTA[id === 'casaA' ? 'a' : 'b'] = n; MONTA.op = null; MONTA.nome = ''; renderMontador(); } }; return d; };
  box.append(el('div', { class: 'casas' }, casa('casaA', MONTA.a, 'coluna 1'), ' + ', casa('casaB', MONTA.b, 'coluna 2 (opcional)'), el('button', { type: 'button', id: 'montaLimpar', text: 'Limpar', onclick: () => { MONTA.a = MONTA.b = MONTA.op = null; MONTA.nome = ''; renderMontador(); } })));
  const ka = por(MONTA.a), kb = por(MONTA.b);
  if (!ka) return;
  if (ka.t === 'categoria' || ka.t === 'situacao') { montaComparar(box, c, ka); }
  const ops = opcoesMonta(c, ka, kb);
  if (!ops.length) { box.append(el('p', { class: 'muted', text: 'Para esta combinação de colunas ainda não há opções. Tente duas datas, dois números ou uma coluna só.' })); return; }
  box.append(el('p', { text: 'O que dá para fazer (toque para escolher):' }), ...ops.map(x => el('button', { type: 'button', class: 'opcMonta' + (MONTA.op === x.id ? ' on' : ''), 'data-op': x.id, onclick: () => { MONTA.op = x.id; MONTA.nome = ''; renderMontador(); } }, el('b', { text: x.txt }), ' → ', el('span', { class: 'prev', text: fmtConta(x.valor) }))));
  const sel = ops.find(x => x.id === MONTA.op); if (!sel) return;
  if (!MONTA.nome) MONTA.nome = sel.nome.charAt(0).toUpperCase() + sel.nome.slice(1);
  const nome = el('input', { type: 'text', id: 'montaNome', maxlength: '60', value: MONTA.nome, 'aria-label': 'Nome do indicador' }); nome.oninput = () => { MONTA.nome = nome.value; };
  box.append(el('label', { class: 'f' }, 'Nome do indicador ', nome));
  if (sel.serie) {   // F-156 (3): número ao longo do tempo, mês a mês, com o que mede e o período
    const Ls = filtrar(c), m = new Map(); Ls.forEach(r => { const d = String(r.v[sel.serie.d] || '').slice(0, 7), x = Core.numero(r.v[sel.serie.n]); if (/^\d{4}-\d{2}$/.test(d) && x != null && isFinite(x)) m.set(d, (m.get(d) || 0) + x); });
    const ms = [...m].sort((x, y) => x[0] < y[0] ? -1 : 1);
    if (ms.length) box.append(el('div', { class: 'quebra serieMes', id: 'montaSerie' }, el('span', { class: 'medida', text: 'soma de ' + sel.serie.n + ', por mês' }), el('h4', { text: sel.serie.n + ' ao longo do tempo' }), el('ul', null, ms.map(([d, x]) => el('li', { text: d.slice(5) + '/' + d.slice(0, 4) + ': ' + fmtConta(x) }))), el('p', { class: 'muted', text: fmtI(Ls.length) + ' ' + unidN(c, 2) + ' entram' + (periodoTxt(Ls, sel.serie.d) ? ' · ' + periodoTxt(Ls, sel.serie.d) : '') })));
  }
  // quebra automática por todas as categorias (V2.21 item 4): cada valor com o número e quantos registros entram
  const L = filtrar(c), fx = compilaConta(c, sel.formula), per = periodoTxt(L, campoData(c)), un = unidN(c, 2);
  const cats = camposDe(c, 'categoria').filter(k => k.n !== MONTA.a && k.n !== MONTA.b).slice(0, 4);
  cats.forEach(k => { const g = [...agrupa(L, r => r.v[k.n])].filter(([, l]) => l.length >= 1).sort((x, y) => y[1].length - x[1].length).slice(0, 6); if (g.length < 2) return;
    box.append(el('div', { class: 'quebra' }, el('h4', { text: 'Por ' + k.n }), el('ul', null, g.map(([v, l]) => el('li', { text: v + ': ' + (sel.id === 'tipico' ? 'espera típica ' : sel.id === 'tempo' ? 'espera média ' : '') + fmtConta(Core.avaliaFormula(fx.ast, l, (r, kk) => r.v[kk])) + ' · ' + fmtI(l.length) + ' ' + un + (per ? ' · ' + per : '') })))));
  });
  box.append(el('p', { class: 'muted', id: 'montaErro', role: 'alert' }), el('div', { class: 'row' }, el('button', { type: 'button', class: 'prim', id: 'montaSalvar', text: 'Salvar indicador', onclick: () => {
    const er = $('#montaErro'), nm = MONTA.nome.trim();
    if (!nm || nm.length > 60 || NOME_RUIM.test(nm)) { er.textContent = 'Dê um nome de até 60 caracteres.'; return; }
    const l = (contas[c] || (contas[c] = [])).slice(), nk = Core.norm(nm), i = l.findIndex(x => Core.norm(x.nome) === nk);
    if (i < 0 && l.length >= 50) { er.textContent = 'Limite de 50 contas por relatório.'; return; }
    const nova = { nome: nm, formula: sel.formula }; if (i >= 0) l[i] = nova; else l.push(nova);
    contas[c] = l; salvaContas(); MONTA.a = MONTA.b = MONTA.op = null; MONTA.nome = ''; renderContas(); renderMontador(); render(); toast('Indicador salvo: ' + nm + '.');
  } })));
}

/* Config → Contas personalizadas: valida na hora, mostra a prévia e só salva sem erro */
function conferirConta() {
  const c = F.conjunto, nome = $('#contaNome').value.trim(), fx = $('#contaFormula').value, er = $('#contaErro'), pv = $('#contaPrevia'); er.textContent = ''; pv.textContent = '—';
  if (!c || !conjs[c]) { er.textContent = 'Carregue um relatório primeiro.'; return null; }
  if (!fx.trim()) return null;
  const f = compilaConta(c, fx); if (!f.ok) { er.textContent = f.erro; return null; }
  pv.textContent = fmtConta(Core.avaliaFormula(f.ast, filtrar(c), (r, k) => r.v[k])); return f;
}
function renderContas() {
  const c = F.conjunto, l = $('#listaContas'), cs = (c && contas[c]) || []; l.textContent = '';
  if (!cs.length) l.append(el('p', { class: 'muted', text: 'Nenhuma conta ainda.' }));
  cs.forEach(x => l.append(el('li', { class: 'row', style: 'margin-bottom:6px;list-style:none' }, el('span', { text: x.nome + ' = ' + x.formula }), el('button', { type: 'button', text: 'Remover', onclick: () => { contas[c] = contas[c].filter(y => y !== x); salvaContas(); renderContas(); render(); } }))));
  conferirConta();
}
function salvarConta() {
  const c = F.conjunto, nome = $('#contaNome').value.trim(), er = $('#contaErro');
  if (!c || !conjs[c]) { er.textContent = 'Carregue um relatório primeiro.'; return; }
  if (!nome) { er.textContent = 'escreva o nome da conta'; return; }
  if (nome.length > 60 || NOME_RUIM.test(nome)) { er.textContent = 'o nome da conta deve ter até 60 caracteres'; return; }
  const f = conferirConta(); if (!f) { if (!er.textContent) er.textContent = 'escreva a fórmula'; return; }
  const l = (contas[c] || (contas[c] = [])).slice(), nk = Core.norm(nome), i = l.findIndex(x => Core.norm(x.nome) === nk);
  if (i < 0 && l.length >= 50) { er.textContent = 'Limite de 50 contas por relatório. Remova alguma antes.'; return; }
  const nova = { nome, formula: $('#contaFormula').value }; if (i >= 0) l[i] = nova; else l.push(nova);
  contas[c] = l; salvaContas(); $('#contaNome').value = ''; $('#contaFormula').value = ''; renderContas(); render(); toast('Conta salva.');
}

/* ---------- janelas flutuantes ---------- */
let nJan = 0;
function abrirJanela(titulo, lista, c, reg, campos0) {   // reg: janela de um registro só (F-100: botão Exibir histórico); campos0: colunas da lista (V2.17)
  const campos = campos0 || camposVis(c), cats = campos.filter(x => x.t === 'categoria' || x.t === 'situacao').slice(0, 2), sel = {}, todas = {}; let lim = 200;
  const filtrada = (exc) => lista.filter(r => cats.every(k => k === exc || !sel[k.n] || !sel[k.n].size || sel[k.n].has(r.v[k.n])));
  const j = el('div', { class: 'jan', role: 'dialog', 'aria-label': titulo }), corpo = el('div', { class: 'corpo' }), info = el('p', { class: 'muted' });
  const w = Math.min(720, window.innerWidth * 0.96); j.style.left = Math.max(4, Math.min(20 + (nJan % 8) * 28, window.innerWidth - w - 4)) + 'px'; j.style.top = (Math.max(70, (document.querySelector('header.top') || document.body).getBoundingClientRect().bottom + 8) + (nJan % 8) * 28) + 'px'; nJan++;
  const tit = el('b', { text: titulo + ' (' + lista.length + ')' });
  const dock = el('button', { type: 'button', text: titulo, onclick: () => { j.style.display = ''; dock.remove(); } });
  const hd = el('header', null, tit, botaoInfo('Janela de registros', { oque: 'Lista os registros por trás do número em que você tocou.', como: '_ guarda a janela no rodapé; □ ocupa a tela toda (toque de novo para voltar); × fecha. Arraste o título para mudar de lugar.', ex: 'Tocar em “Sul” abre só os registros do Sul.' }),
    el('button', { type: 'button', 'aria-label': 'Minimizar', text: '_', onclick: () => { j.style.display = 'none'; $('#dock').append(dock); } }),
    el('button', { type: 'button', 'aria-label': 'Maximizar', text: '□', onclick: e => { const m = j.classList.toggle('max'); e.currentTarget.setAttribute('aria-label', m ? 'Restaurar' : 'Maximizar'); e.currentTarget.textContent = m ? '❐' : '□'; } }),
    el('button', { type: 'button', 'aria-label': 'Fechar', text: '×', onclick: () => { j.remove(); dock.remove(); } }));
  const desenha = () => {
    const f = filtrada(); corpo.textContent = '';
    cats.forEach(k => {
      const base = agrupa(filtrada(k), r => r.v[k.n]), g = [...agrupa(lista, r => r.v[k.n])].sort((a, b) => b[1].length - a[1].length).map(([v, l]) => [v, (base.get(v) || []).length]);
      if (!g.length) return;
      const vis = todas[k.n] ? g : g.filter(([v], i) => i < 8 || (sel[k.n] && sel[k.n].has(v)));
      corpo.append(el('div', { class: 'chips' }, el('span', { class: 'muted', text: k.n + ':' }), vis.map(([v, n]) => el('button', { type: 'button', class: 'chip' + (sel[k.n] && sel[k.n].has(v) ? ' on' : '') + (n ? '' : ' zero'), text: v + ' (' + n + ')', onclick: () => { const s = sel[k.n] || (sel[k.n] = new Set()); s.has(v) ? s.delete(v) : s.add(v); desenha(); } })),
        g.length > 8 ? el('button', { type: 'button', class: 'chip mais', text: todas[k.n] ? 'menos' : 'mais… (' + (g.length - vis.length) + ')', onclick: () => { todas[k.n] = !todas[k.n]; desenha(); } }) : null));
    });
    const txt = cats.map(k => sel[k.n] && sel[k.n].size ? k.n + ': ' + [...sel[k.n]].join(', ') : '').filter(Boolean).join(' · ');
    info.textContent = (txt ? 'Seleção: ' + txt + ' · ' : '') + f.length + ' registros' + (f.length > lim ? ' (mostrando ' + lim + ')' : ''); corpo.append(info, el('div', { class: 'tw' }, tabela(campos, f.slice(0, lim), reg ? null : Object.assign(x => abrirRegistro(x, c), { hc: histCods(c) }))));
    if (f.length > lim) corpo.append(el('button', { type: 'button', class: 'maisReg', text: 'Mostrar mais', onclick: () => { lim += 100; desenha(); } }));
    corpo._f = f; corpo._txt = txt;
  };
  const barra = el('div', { class: 'barra' },
    el('button', { type: 'button', text: 'Limpar seleção', onclick: () => { Object.keys(sel).forEach(k => delete sel[k]); desenha(); } }),
    el('button', { type: 'button', text: 'Imprimir', onclick: () => imprimir(titulo, corpo._f, campos, corpo._txt) }),
    el('button', { type: 'button', text: 'Copiar', onclick: () => copiar(corpo._f, campos) }),
    reg && histCods(c).has(reg.codigo) ? el('button', { type: 'button', text: 'Exibir histórico', onclick: e => { const b = e.currentTarget, ab = !hb.hidden; hb.hidden = ab; b.textContent = ab ? 'Exibir histórico' : 'Esconder histórico'; if (!ab) { hb.textContent = ''; hb.append(el('h4', { text: 'Histórico de ' + reg.codigo }), histDoRegistro(reg, c)); } } }) : null,
    botaoInfo('Botões da janela', { oque: 'Limpar seleção desfaz os filtros de cima; Imprimir manda a lista para a impressora; Copiar leva a lista para colar numa planilha.', como: 'Toque no botão que quiser.', ex: '' }));
  const hb = el('div', { class: 'corpo histReg', hidden: true });
  j.append(hd, corpo, hb, barra); document.body.append(j); desenha();
  j.addEventListener('pointerdown', () => { j.style.zIndex = 20 + (++abrirJanela.z || (abrirJanela.z = 1)); });
  hd.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || j.classList.contains('max')) return; const r = j.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; hd.setPointerCapture(e.pointerId);
    hd.onpointermove = ev => { j.style.left = Math.max(0, Math.min(window.innerWidth - 60, ev.clientX - dx)) + 'px'; j.style.top = Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - dy)) + 'px'; };
    hd.onpointerup = () => { hd.onpointermove = hd.onpointerup = null; };
  });
  return j;
}
function copiar(lista, campos) {
  const hp = horasNa(campos), tsv = [campos.map(c => c.n).join('\t')].concat(lista.map(r => campos.map(c => String(celCru(r, c, hp)).replace(/[\t\r\n]/g, ' ').replace(/^[=+\-@]/, "'$&")).join('\t'))).join('\n');
  (navigator.clipboard ? navigator.clipboard.writeText(tsv) : Promise.reject()).then(() => toast('Copiado.'), () => toast('Não consegui copiar neste navegador.'));
}
function imprimir(titulo, lista, campos, sel) {
  const w = window.open('', '_blank'); if (!w) { toast('O navegador bloqueou a janela de impressão.'); return; }
  const hp = horasNa(campos), lin = lista.slice(0, 2000).map(r => '<tr>' + campos.map(c => '<td>' + esc(celCru(r, c, hp)) + '</td>').join('') + '</tr>').join('');
  w.document.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(titulo) + '</title><style>@page{size:A4 landscape;margin:12mm}body{font:12px system-ui,sans-serif}h1{font-size:18px;margin:0}p{margin:2px 0 8px;color:#444}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:3px 5px;text-align:left;font-size:11px}thead{display:table-header-group}tr{page-break-inside:avoid}</style></head><body><h1>Raio X do Relatório · ' + esc(titulo) + '</h1><p>' + esc(ORG()) + '</p>' + (sel ? '<p><b>Seleção:</b> ' + esc(sel) + '</p>' : '') + '<p>' + lista.length + ' registros · ' + esc(new Date().toLocaleDateString('pt-BR')) + '</p><table><thead><tr>' + campos.map(c => '<th>' + esc(c.n) + '</th>').join('') + '</tr></thead><tbody>' + lin + '</tbody></table></body></html>');
  w.document.close(); w.focus(); setTimeout(() => w.print(), 200);
}

/* ---------- Excel ---------- */
function baixar(blob, nome) { const a = el('a', { href: URL.createObjectURL(blob), download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function nomeAba(wb, n) {   // M-1 (etapa 4): o ExcelJS recusa nome repetido sem diferenciar maiúsculas, com ' nas pontas e "History"
  // F-89 (E4 B-4): o corte conta unidades UTF-16 sem partir par substituto (o ExcelJS corta em 31 unidades); "!" também sai (B-2: o ExcelJS só reconhece link interno sem ele)
  const corta = (t, max) => { let o = '', k = 0; for (const ch of t) { if (k + ch.length > max) break; o += ch; k += ch.length; } return o; };
  let b = n.replace(/[\[\]:*?\/\\!]/g, ' ').replace(/^'+|'+$/g, '').trim(), x, i = 2; b = corta(b, 28).trim() || 'Aba'; x = b;
  const usado = k => k.toLowerCase() === 'history' || wb.worksheets.some(w => w.name.toLowerCase() === k.toLowerCase());
  while (usado(x)) x = corta(b, 26) + ' ' + i++; return x; }
const xLinkAba = nome => "#'" + String(nome).replace(/'/g, "''") + "'!A1";   // F-89 (E4 B-2): apóstrofo dentro do nome é dobrado
const agoraTxt = () => { const d = new Date(); return z2(d.getDate()) + '/' + z2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()); };
// R-87: cada ponta vem do filtro quando ele a define; senão, da menor/maior data dos registros filtrados
function periodoCapa(datas) { const pts = periodoPts(datas); return pts ? 'Registros de ' + fmtD(pts[0]) + ' a ' + fmtD(pts[1]) : 'sem datas'; }
/* ---------- E4: Excel visual (9c.8, F-76): faixa no topo, cartões, tabelas zebradas, barra de dados. Sem fórmula, macro ou gráfico nativo ---------- */
const XC = { esc: 'FF0F2A4A', dest: 'FF1F6FEB', cart: 'FFEEF3FB', zeb: 'FFF4F6FB', bor: 'FFDFE4EF', apag: 'FF5B6683', txt: 'FF1F2937', br: 'FFFFFFFF' };
const xFill = a => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: a } });
const xFio = { style: 'thin', color: { argb: XC.bor } }, xBordas = { top: xFio, left: xFio, bottom: xFio, right: xFio };
const xAlt = (txt, larg, sz) => Math.min(409, Math.max(16, String(txt == null ? '' : txt).split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length * 1.08 / Math.max(8, larg))), 0) * Math.ceil((sz || 11) * 1.45)));   // F-89 (E4 B-3): o Excel aceita no máximo 409 pontos
// texto pt-BR da tela -> { v, f, pct } (número com formato; percentual vira número com sinal %) ou { v: texto }; "0123" e rótulos com zero na frente seguem texto
function xValor(t) {
  const s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim().replace('−', '-').replace(/^R\$ (?=-?\d)/, ''), m = /^(-?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(%?)$/.exec(s);
  if (!m || /^0\d/.test(m[2])) return { v: cortaCelula(s) };
  const d = m[3] ? m[3].length : 0, n = parseFloat(m[1] + m[2].replace(/\./g, '') + (m[3] ? '.' + m[3] : ''));
  if (m[2].replace(/\./g, '').length > 15 || d > 10 || !Number.isFinite(n)) return { v: cortaCelula(s) };   // F-89 (E4 B-1): mais de 15 dígitos perde dígitos; Infinity estraga o arquivo; formato passa de 255
  return { v: n, f: m[4] ? (d ? '0.' + '0'.repeat(d) : '0') + '"%"' : d ? '#,##0.' + '0'.repeat(d) : '#,##0', pct: !!m[4], txt: s };
}
function xFolha(wb, nome, tab, larg) {
  const ws = wb.addWorksheet(nome, { properties: { tabColor: { argb: tab } }, views: [{ showGridLines: false }] }); ws.columns = larg.map(width => ({ width }));
  ws.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return { ws, larg, nc: larg.length, r: 5 };
}
const xLarg = (S, ate) => S.larg.slice(0, ate).reduce((a, x) => a + x, 0) || 20;
// faixa do topo de toda planilha (menos a Capa): A1 relatório · área · cliente; A2 título sobre faixa escura; A3 período, filtros e hora; linha 4 vazia
function xTopo(S, titulo, rel, per) {
  const ws = S.ws, n = Math.max(S.nc, 2), larg = xLarg(S, n), a3 = 'Período: ' + per + ' · Filtros: ' + filtrosResumo() + ' · Gerado em: ' + agoraTxt();
  const c1 = ws.getCell('A1'); c1.value = cortaCelula([rel, ORG()].filter(Boolean).join(' · ')); c1.font = { size: 9, color: { argb: XC.dest } }; c1.alignment = { wrapText: true, vertical: 'middle' };
  const c2 = ws.getCell('A2'); c2.value = cortaCelula(primitivo(titulo)); c2.font = { size: 14, bold: true, color: { argb: XC.br } }; c2.alignment = { vertical: 'middle', wrapText: true };
  for (let k = 1; k <= n; k++) ws.getCell(2, k).fill = xFill(XC.esc);
  const c3 = ws.getCell('A3'); c3.value = cortaCelula(a3); c3.font = { size: 9, italic: true, color: { argb: XC.apag } }; c3.alignment = { wrapText: true, vertical: 'middle' };
  [1, 2, 3].forEach(r => ws.mergeCells(r, 1, r, n));
  ws.getRow(1).height = xAlt(c1.value, larg, 9); ws.getRow(2).height = Math.max(26, xAlt(titulo, larg, 14)); ws.getRow(3).height = xAlt(a3, larg, 9);
}
// período curto das planilhas ("01/10/2026 a 31/10/2026" ou "sem datas") para os grupos dados
function xPeriodo(grupos) {
  const datas = []; grupos.forEach(g => { const cd = campoData(g.c); if (cd) g.lista.forEach(r => { if (r.v[cd]) datas.push(r.v[cd]); }); }); datas.sort();
  const pts = periodoPts(datas); return { datas, curto: pts ? fmtD(pts[0]) + ' a ' + fmtD(pts[1]) : 'sem datas' };
}
function xTexto(S, txt, o) {
  o = o || {}; const ws = S.ws, r = S.r++, ate = o.ate || S.nc, c = ws.getCell(r, 1);
  c.value = cortaCelula(primitivo(txt)); c.font = { size: o.sz || 11, bold: !!o.b, italic: !!o.i, color: { argb: o.cor || XC.txt } }; c.alignment = { wrapText: true, vertical: 'top' };
  if (ate > 1) { ws.mergeCells(r, 1, r, ate); ws.getRow(r).height = xAlt(txt, xLarg(S, ate), o.sz || 11); }
}
const xTitulo = (S, txt) => xTexto(S, txt, { b: true, sz: 13, cor: XC.esc });
function xCartoes(S, cards) {
  const ws = S.ws, por = Math.min(S.nc, 5);
  for (let i = 0; i < cards.length; i += por) {
    const grp = cards.slice(i, i + por), r = S.r, comSub = grp.some(k => k.subs.length); let hs = 15;
    grp.forEach((k, j) => {
      const a = ws.getCell(r, 1 + j), b = ws.getCell(r + 1, 1 + j), x = k.val;
      a.value = cortaCelula(primitivo(k.rot)); a.font = { size: 9, color: { argb: XC.apag } }; a.fill = xFill(XC.cart); a.border = { top: { style: 'medium', color: { argb: XC.dest } } }; a.alignment = { wrapText: true, vertical: 'top' };
      b.value = x.v; if (x.f) b.numFmt = x.f; b.font = { size: 16, bold: true, color: { argb: x.pct ? XC.dest : XC.esc } }; b.fill = xFill(XC.cart); b.alignment = { horizontal: 'left', vertical: 'middle' };
      if (comSub) { const c = ws.getCell(r + 2, 1 + j); c.value = cortaCelula(k.subs.join('\n')); c.font = { size: 8, italic: true, color: { argb: XC.apag } }; c.fill = xFill(XC.cart); c.alignment = { wrapText: true, vertical: 'top' }; hs = Math.max(hs, xAlt(k.subs.join('\n'), S.larg[j] || 20, 8)); }
    });
    ws.getRow(r + 1).height = 26; if (comSub) ws.getRow(r + 2).height = hs;
    S.r += comSub ? 4 : 3;
  }
}
const xBarraCF = (ws, ref) => ws.addConditionalFormatting({ ref, rules: [{ type: 'dataBar', gradient: false, border: false, minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: TE.ac } }] });
// tabela de texto da tela (cabeçalho + linhas de texto pt-BR); com `o.barra` (índice da coluna com o número) ganha a coluna Barra (número com formato ;;; + barra de dados)
function xTabela(S, cab, linhas, o) {
  o = o || {}; const ws = S.ws, nb = o.barra != null && cab.length > o.barra, r0 = S.r, hdr = cab.concat(nb ? ['Barra'] : []);
  hdr.forEach((h, j) => { const c = ws.getCell(r0, 1 + j); c.value = cortaCelula(primitivo(h)); c.font = { size: 10, bold: true, color: { argb: XC.br } }; c.fill = xFill(XC.dest); c.border = xBordas; c.alignment = { vertical: 'middle', wrapText: true }; });
  linhas.forEach((l, i) => {
    const r = r0 + 1 + i; let n = 0;
    cab.forEach((_, j) => {
      const c = ws.getCell(r, 1 + j), x = j === 0 ? { v: cortaCelula(primitivo(l[0])) } : xValor(l[j]);
      c.value = x.v; if (x.f) c.numFmt = x.f; if (nb && j === o.barra && typeof x.v === 'number') n = x.v; c.border = xBordas; if (i % 2) c.fill = xFill(XC.zeb); c.alignment = { vertical: 'top', wrapText: typeof x.v === 'string' };
    });
    if (nb) { const c = ws.getCell(r, 1 + cab.length); c.value = n; c.numFmt = ';;;'; c.border = xBordas; if (i % 2) c.fill = xFill(XC.zeb); }
  });
  if (nb && linhas.length) { const L = ws.getColumn(1 + cab.length).letter; xBarraCF(ws, L + (r0 + 1) + ':' + L + (r0 + linhas.length)); }
  S.r = r0 + linhas.length + 2;
}
// converte o que a tela desenhou numa parte (DOM, só texto) em linhas do Excel: frases, cartões, tabelas; gráfico vira tabela + barra de dados
function xNos(S, nos, d) {
  const lista = [].concat(nos).flat(Infinity).filter(n => n && n.nodeType === 1), temTab = lista.some(n => n.tagName === 'TABLE' || n.querySelector('table'));
  const barra = d.id === 'entrou' || /^conc:/.test(d.id) ? 1 : null, tx = n => n.textContent.replace(/\s+/g, ' ').trim();
  const tab = t => xTabela(S, [...t.querySelectorAll('thead th')].map(tx), [...t.querySelectorAll('tbody tr')].map(r => [...r.cells].map(tx)), { barra });
  const walk = n => {
    const t = n.tagName, cl = n.classList;
    if (cl.contains('soTela')) return;   // V2.19 E19c: botões e textos que só existem na tela
    if (cl.contains('relDe')) return [...n.children].forEach(walk);   // V2.19 E19c: o quadro "de quem" desce aos filhos
    if (t === 'TABLE') return tab(n);
    if (cl.contains('tw')) return n.querySelectorAll('table').forEach(tab);
    if (cl.contains('achados')) return [...n.children].forEach(li => { const b = li.querySelector('b'), ps = [...li.querySelectorAll('p')]; if (b) xTexto(S, tx(b), { b: true }); ps.forEach(p => xTexto(S, tx(p), p.classList.contains('muted') ? { i: true, cor: XC.apag, sz: 10 } : {})); S.r++; });
    if (t === 'OL' || t === 'UL') return [...n.children].forEach(li => xTexto(S, tx(li)));
    if (cl.contains('relNums')) return xCartoes(S, [...n.children].map(k => { const v = xValor(tx(k.querySelector('b'))); return { rot: tx(k.querySelector('span')), val: v.pct ? { v: v.txt, pct: true } : v, subs: [...k.querySelectorAll('small')].map(tx).filter(Boolean) }; }));
    if (cl.contains('bars')) { if (temTab) return; return xTabela(S, ['Categoria', 'Valor'], [...n.querySelectorAll('.bar')].map(b => [tx(b.querySelector('span')), tx(b.querySelector('b'))]), { barra: 1 }); }
    if (t === 'P') { const txt = tx(n); return txt && xTexto(S, txt, cl.contains('muted') ? { i: true, cor: XC.apag, sz: 10 } : {}); }
    if (t === 'H4') return xTexto(S, tx(n), { b: true, sz: 12, cor: XC.esc });
    if (t === 'DIV' && cl.contains('card')) { if (n.hasAttribute('data-forma') && temTab) return; return [...n.children].forEach(walk); }
    // o resto (SVG, linhas, áreas, seletores) é só desenho: o que ele mostra já está na tabela
  };
  lista.forEach(walk);
}
// Resumo e Análises de um relatório (9c.8): as mesmas partes visíveis, títulos e observações editados, na ordem da tela
function xRelatorio(wb, g, multi) {
  const c = g.c, L = g.lista, defs = relDefs(c, L), ordem = relOrdem(c, defs), cfg1 = d => relCfg(c, d.id), vis = ordem.filter(d => !cfg1(d).oculto), tit = d => cfg1(d).titulo || d.tit;
  const suf = multi ? ' - ' + c : '', per = xPeriodo([g]).curto;
  const R = xFolha(wb, nomeAba(wb, 'Resumo' + suf), XC.dest, [26, 26, 26, 26, 26]), A = xFolha(wb, nomeAba(wb, 'Análises' + suf), XC.dest, [34, 22, 22, 22, 26, 22]);
  vis.forEach(d => {
    if (d.id === 'painel' || d.id === 'reg') return;
    const S = ['resumo', 'numeros', 'achados'].indexOf(d.id) >= 0 ? R : A, cf = cfg1(d), forma = d.forma ? (d.formas.indexOf(cf.forma) >= 0 ? cf.forma : d.formas[0]) : '';
    xTitulo(S, tit(d)); xTexto(S, cf.obs || d.frase, { i: true, cor: XC.apag, sz: 10 });
    if (cf.obs && cf.n !== doConj(c).length) xTexto(S, 'Texto editado por você: confira se os números ainda valem.', { i: true, cor: XC.apag, sz: 10 });
    const nosX = d.id === 'tempo' ? cartaoTempo(L, c, camposDe(c, 'data'), '') : relFiltraK(c, d, d.desenha({ ed: false, forma, mut: () => {}, titulo: tit(d) }), false);
    xNos(S, nosX, d);
    if (![].concat(nosX).flat(Infinity).some(n => n && n.nodeType === 1 && (n.classList.contains('quemMede') || n.querySelector('.quemMede')))) xTexto(S, relMedeTxt(c, L), { i: true, cor: XC.apag, sz: 10 });   // F-156 (2): o mesmo selo do Relatório
    S.r++;
  });
  const fecho = defs.fecho ? defs.fecho() : '';   // V2.20 (F-138): o mesmo "Para fechar" da tela, no fim do Resumo
  if (fecho) { xTitulo(R, 'Para fechar'); xTexto(R, fecho); R.r++; }
  xTopo(R, R.ws.name, c, per); xTopo(A, A.ws.name, c, per);
}
const relComoTexto = (d, tit, per, fl) => tit(d) + ' — ' + d.frase.replace(/\.$/, '') + '. Período: ' + per + '. ' + cap(fl === 'sem filtros' ? 'Sem filtros' : 'Filtros: ' + fl) + '.';
const relPerTela = datas => datas.length ? 'de ' + fmtD(datas[0]) + ' a ' + fmtD(datas[datas.length - 1]) : 'sem datas';
const painelVisivel = c => !(blocosEscolhidos(c).length && relCfg(c, 'painel').oculto);   // sem escolha confirmada o Painel padrão continua (CA-46/49); com a parte "Do seu painel" escondida, some (CA-268)
const xFraseAba = (nome, paineis) => nome === 'Como ler este relatório' ? 'Como cada parte foi calculada.' : /^Resumo/.test(nome) ? 'As frases principais, os números principais e o que o Raio X encontrou.' : /^Análises/.test(nome) ? 'As partes do relatório, com tabelas e barras.' : paineis.indexOf(nome) >= 0 ? 'Os indicadores que você escolheu no painel.' : 'A lista dos registros considerados.';
/* F-148 (Galindo, 04/12/2026): o Excel com a cara do app: fundo escuro em toda a folha, cartões foscos, números em ciano, letra maior e
   tabelas centralizadas. Passo final sobre o arquivo montado (as funções acima montam a estrutura; aqui só muda a aparência). ⚖️ D-265 */
const TE = { bg: 'FF091317', panel: 'FF11262D', th: 'FF10272F', zeb: 'FF143039', band: 'FF0F2228', line: 'FF2B5560', ink: 'FFE8FBFD', sub: 'FFB4DDE3', muted: 'FF97C9D1', num: 'FF67E8F9', ac: 'FF22D3EE' };
const TE_SZ = { 8: 11, 9: 11, 10: 12, 11: 12, 12: 13, 13: 16, 14: 18, 16: 24, 20: 28 };
function xTemaEscuro(wb) {
  const fundo = { type: 'pattern', pattern: 'solid', fgColor: { argb: TE.bg } }, fio = { style: 'thin', color: { argb: TE.line } };
  wb.worksheets.forEach(ws => {
    const cels = [];
    ws.eachRow({ includeEmpty: false }, row => row.eachCell({ includeEmpty: false }, c => cels.push([c, c.fill && c.fill.fgColor && c.fill.fgColor.argb, Object.assign({}, c.font || {}), c.border ? JSON.parse(JSON.stringify(c.border)) : null, Object.assign({}, c.alignment || {})])));
    const ncol = Math.max(ws.columnCount, 1) + 12;
    for (let k = 1; k <= ncol; k++) { ws.getColumn(k).fill = fundo; }
    cels.forEach(([c, fill, f, b, al]) => {
      const sz = TE_SZ[f.size] || (f.size ? Math.max(12, f.size) : 12), cor = f.color && f.color.argb, tab = !!(b && b.left && b.right && b.top && b.bottom), cart = fill === XC.cart;
      let nf = TE.bg, nc = TE.ink;
      if (fill === XC.cart) nf = TE.panel; else if (fill === XC.zeb) nf = TE.zeb; else if (fill === XC.dest) nf = TE.th; else if (fill === XC.esc) nf = TE.band;
      if (cor === XC.apag) nc = TE.muted; else if (cor === XC.dest) nc = TE.num; else if (cor === XC.esc) nc = cart && f.bold ? TE.num : TE.sub; else if (cor === XC.br) nc = fill === XC.dest ? TE.ac : TE.ink;
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: nf } };
      c.font = Object.assign({}, f, { name: 'Calibri', size: sz, color: { argb: nc } });
      if (b) { const nb = {}; ['top', 'left', 'bottom', 'right'].forEach(l => { if (b[l]) nb[l] = b[l].style === 'medium' ? { style: 'medium', color: { argb: TE.ac } } : fio; }); c.border = nb; }
      if (tab || cart) c.alignment = Object.assign({}, al, { horizontal: 'center', vertical: 'middle' });
    });
    ws.eachRow({ includeEmpty: false }, row => {
      let maior = 0; row.eachCell({ includeEmpty: false }, c => { maior = Math.max(maior, (c.font && c.font.size) || 12); });
      if (row.height || maior >= 14) row.height = Math.min(409, Math.max(row.height ? row.height * 1.2 : 0, Math.ceil(maior * 1.9)));   // sem altura fixa o Excel ajusta sozinho
    });
  });
}
// Capa: criada primeiro (fica na frente) e preenchida no fim, quando as outras planilhas já existem
function capaCria(wb) { return xFolha(wb, 'Capa', XC.esc, [30, 60, 14, 14, 14, 14]); }
function capa(wb, S, grupos, paineis) {
  const ws = S.ws, nomes = grupos.map(g => g.c), g0 = grupos.length === 1 ? relG[nomes[0]] : null, titulo = (g0 && g0.titulo) || 'Relatório ' + nomes.join(', '), { datas } = xPeriodo(grupos);
  ws.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1 }; ws.headerFooter.oddFooter = '&LRaio X do Relatório&RPágina &P de &N';
  const c1 = ws.getCell('A1'); c1.value = ORG(); c1.font = { size: 9, color: { argb: XC.dest } };
  const c2 = ws.getCell('A2'); c2.value = cortaCelula(titulo); c2.font = { size: 20, bold: true, color: { argb: XC.br } }; c2.alignment = { vertical: 'middle' };
  const c3 = ws.getCell('A3'); c3.value = periodoCapa(datas); c3.font = { size: 11, color: { argb: XC.br } }; c3.alignment = { vertical: 'middle' };
  for (let k = 1; k <= 6; k++) { ws.getCell(2, k).fill = xFill(XC.esc); ws.getCell(3, k).fill = xFill(XC.esc); }
  ws.mergeCells('A2:F2'); ws.mergeCells('A3:F3'); ws.getRow(2).height = 36; ws.getRow(3).height = 20;
  const fonte = grupos.map(g => g.c + ' (' + fmtI(g.lista.length) + ' registros)').join('; ');
  [['Período', periodoCapa(datas)], ['Filtros', filtrosResumo()], ['Gerado em', agoraTxt()], ['Fonte', fonte]].forEach((p, i) => {
    const a = ws.getCell(5 + i, 1), b = ws.getCell(5 + i, 2); a.value = p[0]; a.font = { bold: true, color: { argb: XC.esc } }; b.value = cortaCelula(p[1]); b.alignment = { wrapText: true, vertical: 'top' }; a.alignment = { vertical: 'top' };
    a.border = b.border = { bottom: xFio };
  });
  const h = ws.getCell(10, 1); h.value = 'O que tem neste arquivo'; h.font = { size: 13, bold: true, color: { argb: XC.esc } };
  wb.worksheets.filter(w => w.name !== 'Capa').forEach((w, i) => {
    const a = ws.getCell(11 + i, 1), b = ws.getCell(11 + i, 2);
    a.value = { text: w.name, hyperlink: xLinkAba(w.name) }; a.font = { color: { argb: XC.dest }, underline: true }; b.value = xFraseAba(w.name, paineis); b.alignment = { wrapText: true, vertical: 'top' }; a.alignment = { vertical: 'top' };
    a.border = b.border = { bottom: xFio };
  });
  if (cfg.logo) try { const id = wb.addImage({ base64: cfg.logo, extension: 'png' }); ws.addImage(id, { tl: { col: 2.2, row: 4.2 }, ext: { width: 90, height: 60 } }); } catch (e) { /* logo ilegível: segue sem */ }
}
const cortaCelula = v => typeof v === 'string' && v.length > 32000 ? v.slice(0, 32000) : v;   // B-3: limite do Excel é 32.767 caracteres por célula
// "Como ler este relatório" (item 13): sempre; uma linha por parte visível (e as linhas do painel escolhido); coluna A de largura 110 com quebra de texto
function comoLer(wb, grupos) {
  const S = xFolha(wb, 'Como ler este relatório', XC.dest, [110, 3]), multi = grupos.length > 1, ws = S.ws, pn = [];
  grupos.forEach(g => {
    const c = g.c, defs = relDefs(c, g.lista), ordem = relOrdem(c, defs).filter(d => !relCfg(c, d.id).oculto), tit = d => relCfg(c, d.id).titulo || d.tit, cd = campoData(c);
    const datas = cd ? g.lista.map(r => r.v[cd]).filter(Boolean).sort() : [], per = relPerTela(datas), fl = filtrosResumo();
    ordem.forEach(d => xTexto(S, (multi ? '[' + c + '] ' : '') + relComoTexto(d, tit, per, fl), { ate: 1 }));
    const bl = blocosPainel(c); if (bl.length) resumoBlocos(c, bl, g.lista).forEach(x => pn.push((multi ? '[' + c + '] ' : '') + x.texto));
  });
  if (pn.length) { S.r++; xTexto(S, 'Indicadores do painel que você escolheu', { ate: 1, b: true, sz: 13, cor: XC.esc }); pn.forEach(t => xTexto(S, t, { ate: 1 })); }
  xTopo(S, 'Como ler este relatório', grupos.map(g => g.c).join(', '), xPeriodo(grupos).curto);
  ws.getRow(1).height = 16; ws.getRow(3).height = 16;
}
const primitivoXL = x => cortaCelula(primitivo(x));
function celulaReg(k, r) {
  if (k.t === 'codigo') return primitivoXL(r.codigo); if (k.t === 'hora') return horaDe(r.v[k.par]) || null; const v = r.v[k.n]; if (!v) return null;
  if (k.t === 'data') { const m = Core.msISO(v); return m == null ? primitivoXL(v) : new Date(Date.UTC(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10), +v.slice(11, 13), +v.slice(14, 16))); }
  if (k.t === 'numero') { const n = Core.numero(v); return n == null ? primitivoXL(v) : primitivoXL(n); } return primitivoXL(v);
}

/* ---------- etapa 4: planilha de painel (espelha a tela; só valores, sem fórmula, sem gráfico nativo) ---------- */
const XI = n => ({ n, f: '#,##0' }), XD = n => ({ n: Math.round(n * 100) / 100, f: '#,##0.00' });
// especificação de um bloco: { titulo, rot[], val[] } (cartão), { linhas: [[categoria, valor, n]] } (gráfico) ou { aviso }
function xlBloco(b, c, L) {
  const SEP = '\u0001', T = b.nome, p = b.ped ? [] : String(b.id || '').split(SEP), t = b.ped ? 'meu' : p[0], k = p[1];
  const cart = (rot, val) => ({ titulo: T, rot, val }), graf = linhas => ({ titulo: T, linhas });
  if (t === 'total') return cart(['Registros'], [XI(L.length)]);
  if (t === 'conta') { const v = valorConta(c, k, L); return cart(['Valor'], [v == null ? 'sem dados' : XD(v)]); }
  if (t === 'cat') return graf(top10(ordenaGrupos(agrupa(L, r => r.v[k]))).map(([n, v]) => [n, XI(v), v]));
  if (t === 'num') { const v = numeros(L, k), s = v.reduce((a, x) => a + x, 0); return cart(['Soma', 'Média', 'Mediana'], v.length ? [XD(s), XD(s / v.length), XD(Core.mediana(v))] : ['—', '—', '—']); }
  if (t === 'numcat') {
    const m = ordenaGrupos(agrupa(L.filter(r => Core.numero(r.v[k]) != null), r => r.v[p[2]])).map(([n, l]) => [n, l]);
    const soma = l => numeros(l, k).reduce((a, x) => a + x, 0); m.sort((a, b2) => soma(b2[1]) - soma(a[1]));
    return graf(top10(m, soma).map(x => [x[0], XD(x[1]), x[1]]));
  }
  if (t === 'mes') return graf([...agrupa(L, r => (r.v[k] || '').slice(0, 7))].sort((a, b2) => a[0] < b2[0] ? -1 : 1).map(([m, l]) => [fmtM(m), XI(l.length), l.length]));
  if (t === 'tempo') {
    const ds = camposDe(c, 'data'); parTempo(ds); const durs = paresTempo(L, F.tA, F.tB).map(x => x[1]), pct = Core.pctDentro(durs, prazoMs()), fx = Core.FAIXAS.map(n => [n, 0]);
    durs.forEach(d => { fx[Core.faixa(d)][1]++; });
    return { titulo: T, rot: ['De', 'Até', 'Mediana'].concat(temPrazo() ? ['Dentro de ' + cfg.prazoH + ' h'] : []), val: [F.tA, F.tB, Core.hm(Core.mediana(durs))].concat(temPrazo() ? [pct == null ? '—' : fmtP(pct)] : []), linhas: fx.map(([n, q]) => [n, XI(q), q]) };
  }
  if (t === 'sit') { const g = ordenaGrupos(agrupa(L, r => r.v[k])), n = g.reduce((a, x) => a + x[1].length, 0); return graf(g.map(([v, l]) => [v, fmtP(100 * l.length / n), l.length])); }
  if (t === 'vazio') return cart(['Registros'], [XI(L.filter(r => !r.v[k]).length)]);
  if (t === 'aberto') {
    const sit = camposDe(c, 'situacao')[0].n, dat = campoData(c), l = L.filter(r => r.v[dat] && emAberto(r, sit)).sort((a, b2) => a.v[dat] < b2.v[dat] ? -1 : 1);
    return cart(['Mais antigo', 'Em aberto'], [l.length ? fmtData(l[0].v[dat]) : '—', XI(l.length)]);
  }
  if (t === 'meu') {
    const ped = b.ped, f = faltaPed(ped, c); if (f) return { titulo: T, aviso: f };
    const r = calcPed(ped, L, c), tv = v => ped.medida === 'conta' ? (v == null ? 'sem dados' : XD(v)) : v == null ? '—' : ped.medida === 'quantidade' ? XI(v) : ped.medida === 'percentual' ? fmtP(v) : XD(v);
    if (!ped.agrupar) return cart(['Valor', 'Registros considerados'], [tv(r.valor), XI(r.base.length)]);
    if (!r.itens.length) return { titulo: T, aviso: 'Nenhum registro para este pedido.' };
    return graf(r.itens.map(([n, v]) => [n, tv(v), v == null ? 0 : v]));
  }
  return { titulo: T, aviso: '' };
}
// painel padrão (sem escolha confirmada): mesmos blocos da tela
function xlPadrao(c, L) {
  const ds = camposDe(c, 'data'), cats = camposDe(c, 'categoria'), cd = campoData(c), todos = doConj(c), out = [], datas = cd ? L.map(r => r.v[cd]).filter(Boolean).sort() : [];
  const cmp = cd && ds.length > 1 ? ' (' + cd + ')' : '';
  out.push({ titulo: 'Números', rot: ['Total de registros' + (L.length !== todos.length ? ' (de ' + todos.length + ' guardados)' : ''), 'Mais antigo' + cmp, 'Mais novo' + cmp], val: [XI(L.length), datas.length ? fmtData(datas[0]) : '—', datas.length ? fmtData(datas[datas.length - 1]) : '—'] });
  cats.slice(0, 3).forEach(k => { const g = [...agrupa(L, r => r.v[k.n])].sort((a, b2) => b2[1].length - a[1].length).slice(0, 8); if (g.length) out.push({ titulo: 'Por ' + k.n, linhas: g.map(([n, l]) => [n, XI(l.length), l.length]) }); });
  if (cd) { const g = [...agrupa(L, r => (r.v[cd] || '').slice(0, 7))].sort((a, b2) => a[0] < b2[0] ? -1 : 1).slice(-12); if (g.length) out.push({ titulo: 'Por mês (' + cd + ')', linhas: g.map(([m, l]) => [fmtM(m), XI(l.length), l.length]) }); }
  if (ds.length >= 2) out.push(xlBloco({ nome: 'Tempo entre datas', id: 'tempo' }, c, L));
  return out;
}
// lista de abas do painel de um conjunto: [{ nome, escondida, blocos }]; a etapa 6 só passa a lista nova
function abasPainelXl(c, L) {
  const esc = blocosEscolhidos(c);
  if (esc.length && layouts[c]) {   // etapa 6: uma planilha por aba do layout (escondidos ficam de fora; os "meus indicadores" vão na 1ª aba)
    const lay = layGet(c), bs = blocosLay(c, lay);
    return lay.abas.map((a, ix) => { const bl = bs.filter(x => x.i.aba === a.id && !x.i.oculto).map(x => xlBloco(x.b, c, L)); if (!ix) blocosMeus(c).forEach(b => bl.push(Object.assign(xlBloco(b, c, L), { meu: true }))); return { nome: a.nome, escondida: !bl.length, blocos: bl }; });
  }
  const bl = esc.length ? esc.map(b => xlBloco(b, c, L)) : xlPadrao(c, L);
  return [{ nome: 'Painel', escondida: false, blocos: bl.concat(blocosMeus(c).map(b => Object.assign(xlBloco(b, c, L), { meu: true }))) }];
}
window.__abasPainel = nome => { const c = achaConj(nome); return c && conjs[c] ? JSON.parse(JSON.stringify(abasPainelXl(c, filtrar(c)).filter(a => !a.escondida).map(a => ({ nome: a.nome, blocos: a.blocos.map(b => b.titulo) })))) : []; };
// registros: data só com dia = dd/mm/yyyy; com hora em algum registro = dd/mm/yyyy hh:mm (nunca 00:00 inventado); número = #,##0.00
const xHora = (k, vals) => k.t === 'data' && vals.some(v => typeof v === 'string' && v.length > 10 && v.slice(11, 16) !== '00:00');
function xRegCel(cl, k, x, hora) {
  cl.value = x; if (x instanceof Date) cl.numFmt = hora ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy'; else if (typeof x === 'number' && k.t === 'numero') cl.numFmt = '#,##0.00';
}
function abaPainel(wb, nomeFinal, c, ab, L, campos, semReg, per) {
  const S = xFolha(wb, nomeFinal, XC.dest, [38, 22, 26, 22]), ws = S.ws; ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  const put = (row, col, v) => { const cl = ws.getCell(row, col); if (v && typeof v === 'object' && !(v instanceof Date)) { cl.value = isFinite(v.n) ? v.n : '—'; cl.numFmt = v.f; } else cl.value = primitivoXL(v); return cl; };
  const neg = cl => { cl.font = { bold: true, size: 12, color: { argb: XC.esc } }; return cl; };
  const cab = cl => { cl.font = { size: 10, bold: true, color: { argb: XC.br } }; cl.fill = xFill(XC.dest); cl.border = xBordas; cl.alignment = { vertical: 'middle', wrapText: true }; };
  const corpo = (cl, i) => { cl.border = xBordas; if (i % 2) cl.fill = xFill(XC.zeb); };
  let r = 5, meuFeito = false;
  ab.blocos.forEach(b => {
    if (b.meu && !meuFeito) { meuFeito = true; neg(put(r++, 1, 'Meus indicadores')); }
    neg(put(r++, 1, b.titulo));
    if (b.aviso != null && !b.rot && !b.linhas) { put(r++, 1, b.aviso); }
    if (b.rot) {
      b.rot.forEach((x, i) => { const a = put(r, 1 + i, x), v = put(r + 1, 1 + i, b.val[i]), pct = typeof b.val[i] === 'string' && /%$/.test(b.val[i]);
        a.font = { size: 9, color: { argb: XC.apag } }; a.fill = xFill(XC.cart); a.border = { top: { style: 'medium', color: { argb: XC.dest } } }; a.alignment = { wrapText: true, vertical: 'top' };
        v.font = { size: 16, bold: true, color: { argb: pct ? XC.dest : XC.esc } }; v.fill = xFill(XC.cart); v.alignment = { horizontal: 'left', vertical: 'middle' }; });
      ws.getRow(r + 1).height = 26; r += 2;
    }
    if (b.linhas) {
      ['Categoria', 'Valor', 'Barra'].forEach((x, i) => cab(put(r, 1 + i, x))); const r1 = ++r;
      b.linhas.forEach(([n, v, q], i) => { corpo(put(r, 1, n), i); corpo(put(r, 2, v), i); const cb = put(r, 3, Number.isFinite(q) ? q : 0); cb.numFmt = ';;;'; corpo(cb, i); r++; });
      if (b.linhas.length) xBarraCF(ws, 'C' + r1 + ':C' + (r - 1));
    }
    r++;
  });
  if (!semReg) {
    neg(put(r++, 1, 'Registros')); const cd = campoData(c);
    campos.forEach((k, i) => { cab(put(r, 1 + i, k.n)); if (i >= 4) ws.getColumn(1 + i).width = 18; }); r++;
    const horas = campos.map(k => xHora(k, L.map(x => x.v[k.n])));
    L.slice().sort((a, b2) => cd ? (b2.v[cd] || '').localeCompare(a.v[cd] || '') : a.codigo.localeCompare(b2.codigo, 'pt', { numeric: true })).forEach((x, n) => {
      campos.forEach((k, i) => { const cl = ws.getCell(r, 1 + i); xRegCel(cl, k, celulaReg(k, x), horas[i]); corpo(cl, n); }); r++;
    });
    S.nc = Math.max(S.nc, campos.length);
  }
  xTopo(S, nomeFinal, c, per);
}
// planilhas de painel (só com a parte "Do seu painel" visível); devolve os nomes criados
function abasDoArquivo(wb, grupos) {
  const nomes = [];
  grupos.forEach(g => { if (!painelVisivel(g.c)) return; const per = xPeriodo([g]).curto;
    abasPainelXl(g.c, g.lista).filter(a => !a.escondida).forEach((a, ix) => { const n = nomeAba(wb, grupos.length > 1 ? a.nome + ' - ' + g.c : a.nome); nomes.push(n); abaPainel(wb, n, g.c, a, g.lista, g.campos, ix > 0, per); }); });
  return nomes;
}
function aba(wb, nome, campos, linhas, comRel, grupos) {
  const cols = (comRel ? [{ n: 'Relatório', t: 'texto' }] : []).concat(campos), nomeF = nomeAba(wb, nome), cel = (r, c, k, i) => comRel && i === 0 ? primitivoXL(c) : celulaReg(k, r);
  const horas = cols.map((k, i) => xHora(k, linhas.map(({ r }) => r.v[k.n]))), larg = cols.map((k, i) => { let w = k.n.length; for (let j = 0; j < Math.min(linhas.length, 400); j++) { const x = cel(linhas[j].r, linhas[j].c, k, i); w = Math.max(w, x instanceof Date ? 16 : String(x == null ? '' : x).length); } return Math.min(60, Math.max(10, w + 3)); });
  const S = xFolha(wb, nomeF, XC.apag, larg.length ? larg : [20]), ws = S.ws; ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '5:5' };
  cols.forEach((k, j) => { const c = ws.getCell(5, 1 + j); c.value = primitivoXL(k.n); c.font = { size: 10, bold: true, color: { argb: XC.br } }; c.fill = xFill(XC.dest); c.border = xBordas; c.alignment = { vertical: 'middle', wrapText: true }; });
  ws.getRow(5).height = 20;
  linhas.forEach(({ r, c }, i) => { const row = ws.getRow(6 + i); cols.forEach((k, j) => { const cl = row.getCell(1 + j); xRegCel(cl, k, cel(r, c, k, j), horas[j]); cl.border = xBordas; if (i % 2) cl.fill = xFill(XC.zeb); }); });
  ws.views = [{ state: 'frozen', ySplit: 5, showGridLines: false }]; if (cols.length) ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + linhas.length, column: cols.length } };
  ws.headerFooter.oddFooter = '&L' + (ORG() || 'Raio X do Relatório').replace(/&/g, '&&') + '&CPágina &P de &N&R&D';
  xTopo(S, nomeF, grupos.map(g => g.c).join(', '), xPeriodo(grupos).curto);
}
async function gerarExcel() {
  const msg = $('#xMsg');
  if (!window.ExcelJS) { msg.textContent = 'O gerador de Excel não carregou. Recarregue a página.'; return; }
  const cs = Object.keys(conjs).filter(c => doConj(c).length), fm = $('#xFmt').value, data = hojeISO(), comHist = $('#xHist').checked;   // F-100: aba Histórico só marcada (⚖️ D-164)
  const grupos = cs.map(c => ({ c, campos: camposVis(c), lista: filtrar(c) }));
  msg.textContent = 'Gerando…';
  try {
    const novo = () => { const wb = new ExcelJS.Workbook(); wb.creator = 'Raio X do Relatório'; wb.title = 'Raio X do Relatório' + (ORG() ? ' · ' + ORG() : ''); wb.created = new Date(); return wb; };
    const grava = async (wb, nome) => { xTemaEscuro(wb); return baixar(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'RaioX_' + slug(nome) + '_' + data + '.xlsx'); };
    // ordem (9c.8): Capa, Como ler, Resumo/Análises de cada relatório, painéis, registros; a Capa é preenchida no fim
    const frente = (wb, gs) => { const S = capaCria(wb); comoLer(wb, gs); gs.forEach(g => xRelatorio(wb, g, gs.length > 1)); return { S, paineis: abasDoArquivo(wb, gs) }; };
    if (fm === 'sep') { for (const g of grupos) { const wb = novo(), f = frente(wb, [g]); aba(wb, g.c, g.campos, g.lista.map(r => ({ r, c: g.c })), false, [g]); if (comHist) abaHistorico(wb, [g.c]); capa(wb, f.S, [g], f.paineis); await grava(wb, g.c); await new Promise(r => setTimeout(r, 300)); } }
    else {
      const nome = grupos.length === 1 ? grupos[0].c : 'Tudo', wb = novo(), f = frente(wb, grupos);
      if (fm === 'tudo') { const u = []; grupos.forEach(g => g.campos.forEach(k => { if (!u.some(x => x.n === k.n)) u.push({ n: k.n, t: k.t === 'codigo' ? 'texto' : k.t }); })); aba(wb, 'Tudo', u, grupos.flatMap(g => g.lista.map(r => ({ r: { codigo: r.codigo, v: Object.assign({ [camposDe(g.c, 'codigo')[0].n]: r.codigo }, r.v) }, c: g.c }))), true, grupos); }
      else grupos.forEach(g => aba(wb, g.c, g.campos, g.lista.map(r => ({ r, c: g.c })), false, [g]));
      if (comHist) abaHistorico(wb, cs);
      capa(wb, f.S, grupos, f.paineis); await grava(wb, nome);
    }
    msg.textContent = 'Excel gerado.';
  } catch (e) { msg.textContent = 'Não consegui gerar o Excel: ' + e.message; }
}

/* ---------- tela Relatório (seção 9c, etapa E1): monta sozinha o que importa; a pessoa só ajusta ---------- */
const REL_LIM = { titulo: 80, resumo: 1000, obs: 500, partes: 50 };
const REL_MAX = 200, REL_BYTES = 1000000, REL_CHAVE = 200;   // F-89 (E1 B-1/B-2): no máximo 200 relatórios, chave de até 200 caracteres, 1 milhão de caracteres no total (a cota do localStorage é ~5 milhões)
// um relatório guardado: formato errado = null; textos cortados nos limites
function relUm(c, x) {
  if (c.length > REL_CHAVE || !x || typeof x !== 'object' || Array.isArray(x) || typeof x.titulo !== 'string' || !Array.isArray(x.partes) || x.partes.length > REL_LIM.partes || (x.resumo != null && typeof x.resumo !== 'string')) return null;
  const ids = new Set(), partes = [];
  for (const p of x.partes) {
    if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !p.id || p.id.length > 200 || ids.has(p.id) || typeof p.titulo !== 'string' || typeof p.obs !== 'string' || typeof p.oculto !== 'boolean' || (p.forma != null && typeof p.forma !== 'string')) return null;
    ids.add(p.id); const q = { id: p.id, titulo: p.titulo.slice(0, REL_LIM.titulo), obs: p.obs.slice(0, REL_LIM.obs), oculto: p.oculto, forma: (p.forma || '').slice(0, 20) };
    if (typeof p.n === 'number' && isFinite(p.n)) q.n = p.n;
    if (Array.isArray(p.semK)) q.semK = p.semK.filter(t => typeof t === 'string' && t.length <= 120).slice(0, 60);   // F-151: KPIs escondidos dentro da parte
    partes.push(q);
  }
  const g = { titulo: x.titulo.slice(0, REL_LIM.titulo), resumo: x.resumo == null ? null : x.resumo.slice(0, REL_LIM.resumo), partes };
  if (typeof x.resumoN === 'number' && isFinite(x.resumoN)) g.resumoN = x.resumoN;
  return g;
}
// guarda por relatório (R-158, 9c.6): formato errado = null (o backup rejeita o arquivo inteiro). tolera (só a carga do navegador, F-89 B-3): descarta só o relatório ruim ou o que passa dos limites e mantém o resto
function relatoriosLimpo(o, tolera) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const ks = Object.keys(o); if (ks.length > REL_MAX && !tolera) return null; const r = nulo(); let n = 0, tam = 0;
  for (const c of ks) {
    const g = relUm(c, o[c]), t = g ? JSON.stringify(g).length + c.length + 8 : 0;
    if (!g || n >= REL_MAX || tam + t > REL_BYTES) { if (tolera) continue; return null; }
    r[c] = g; n++; tam += t;
  }
  return r;
}
let relG = relatoriosLimpo(store.get('raiox_relatorio', {}), true) || nulo();   // relatório -> { titulo, resumo, partes: [{ id, titulo, obs, oculto, forma }] } (+ resumoN e n: nº de registros na hora da edição, para o aviso R-163)
const salvaRel = () => store.set('raiox_relatorio', relG);
let relAberto = false, relEd = false;
const relVazio = () => ({ titulo: '', obs: '', oculto: false, forma: '' });
const relCfg = (c, id) => { const g = relG[c]; return (g && g.partes.find(p => p.id === id)) || relVazio(); };
// ordem: a guardada; parte nova entra no fim, antes de "Registros"; parte que deixou de existir é ignorada
function relOrdem(c, defs) {
  const g = relG[c]; if (!g) return defs;
  const m = new Map(defs.map(d => [d.id, d])), out = [];
  g.partes.forEach(p => { const d = m.get(p.id); if (d && out.indexOf(d) < 0) out.push(d); });
  const novos = defs.filter(d => out.indexOf(d) < 0); let ix = out.findIndex(d => d.id === 'reg'); if (ix < 0) ix = out.length; out.splice(ix, 0, ...novos); return out;
}
function relMat(c, defs) {   // garante o registro guardado do relatório, com todas as partes atuais na ordem da tela
  let g = relG[c];
  if (!g) { if (Object.keys(relG).length >= REL_MAX) { toast('Limite de ' + REL_MAX + ' relatórios editados: este não será guardado.'); g = { titulo: '', resumo: null, partes: [] }; } else g = relG[c] = { titulo: '', resumo: null, partes: [] }; }
  const ord = relOrdem(c, defs).map(d => g.partes.find(p => p.id === d.id) || Object.assign({ id: d.id }, relVazio()));
  g.partes = ord.concat(g.partes.filter(p => !defs.some(d => d.id === p.id))).slice(0, REL_LIM.partes); return g;
}
const msAny = s => { const a = Core.msISO(s); if (a != null) return a; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null; };
const pTxt = p => p.toFixed(1).replace('.', ',');
function periodoPts(datas) {
  let ini = '', fim = '';
  if (F.per === 'mes' && /^\d{4}-\d{2}$/.test(F.mes || '')) { ini = F.mes + '-01'; fim = F.mes + '-' + z2(new Date(+F.mes.slice(0, 4), +F.mes.slice(5, 7), 0).getDate()); }
  else if (F.per === 'de') { ini = F.de || ''; fim = F.ate || ''; }
  const ds = datas.map(x => x.slice(0, 10)).sort(); if (!ini && ds.length) ini = ds[0]; if (!fim && ds.length) fim = ds[ds.length - 1];
  return ini && fim ? [ini, fim] : null;
}
// período atual e anterior (R-169): listas já com os filtros de categoria e busca, sem o filtro de período
function relBase(c) {
  const cd = campoData(c); if (!cd) return null;
  const per = F.per; let base; F.per = 'tudo'; try { base = filtrar(c); } finally { F.per = per; }
  let ult = ''; if (per === 'tudo') { const hj = hojeISO(); base.forEach(r => { const d = (r.v[cd] || '').slice(0, 10), m = d.slice(0, 7); if (m > ult && d <= hj) ult = m; }); }   // data no futuro não conta como "último mês" (D-65, 9c.3)
  const pp = Core.periodoAnterior(per, F.mes, F.de, F.ate, ult); if (!pp) return null;
  const faixa = x => base.filter(r => { const d = (r.v[cd] || '').slice(0, 10); return d && d >= x.ini && d <= x.fim; });
  return { rotA: pp.atual.rot, rotP: pp.ant.rot, A: faixa(pp.atual), P: faixa(pp.ant) };
}
function textoComp(cp, rot) { return cp.tipo === 'up' ? '↑ ' + pTxt(cp.p) + '% em relação a ' + rot : cp.tipo === 'down' ? '↓ ' + pTxt(cp.p) + '% em relação a ' + rot : cp.tipo === 'eq' ? '= igual a ' + rot : 'sem base para comparar'; }
const relUi = new Map();   // V2.19 E19c: a vista de cada quadro (gráfico/tabela) e o "de quem" da distribuição, enquanto a página está aberta
const tabelaTxt = (cols, linhas) => el('div', { class: 'tw' }, el('table', null, el('thead', null, el('tr', null, cols.map(x => el('th', { text: x })))), el('tbody', null, linhas.map(l => el('tr', null, l.map(x => el('td', null, x && x.nodeType ? x : String(x))))))));
const tiraH3 = card => { const h = card.querySelector('h3'); if (h) h.remove(); return card; };

// todas as partes que o relatório tem hoje (ordem padrão da 9c.3); cada uma: { id, tit, frase, desenha(ctx) }
function relDefs(c, L) {
  const ds = camposDe(c, 'data'), ss = camposDe(c, 'situacao'), ns = camposDe(c, 'numero'), gs = camposVis(c).filter(k => k.t === 'categoria'), cd = campoData(c), sit = ss[0] && ss[0].n;
  const h0 = new Date(), hoje0 = new Date(h0.getFullYear(), h0.getMonth(), h0.getDate()).getTime(), agora = Date.now(), abre = (t, l) => abrirJanela(t, l, c);
  const abertos = sit ? L.filter(r => emAberto(r, sit)) : [];
  const abData = cd && sit ? abertos.filter(r => r.v[cd]).map(r => ({ r, d: Core.idadeDias(r.v[cd], hoje0) })).filter(x => x.d != null) : [];
  const atras = abData.filter(x => { const m = msAny(x.r.v[cd]); return m != null && temPrazo() && agora - m > prazoMs(); }).map(x => x.r);
  const gOrd = gs.filter(k => { const z = new Set(L.map(r => r.v[k.n]).filter(Boolean)).size; return z >= 2 && z < L.length; }).slice(0, 3), nOk = ns.filter(k => numeros(L, k.n).length >= 1).slice(0, 3), n1 = ns.find(k => jeitoDe(L, k.n) !== 'nunca');
  const achados = relAchados(c, L), bc = boca(c), pl = bc ? bc.plural : 'registros', sob = n => sobreOque(bc, n);   // V2.19 E19b: a boca fala pelo cérebro
  const deOnde = t => el('p', { class: 'muted deOnde', text: t });
  // V2.20 (F-138): o parágrafo de cada parte, escrito pelo cérebro (frases-modelo, papéis, cena); só com os fatos contados aqui
  const escreve = (parte, f) => Core.cerebro.escrita(parte, Object.assign({ plural: pl, um: bc ? bc.um : 'registro', cena: bc && bc.cr }, f));
  const pTexto = (parte, f) => { const t = escreve(parte, f); return t ? el('p', { class: 'relTexto', text: t }) : null; };
  const somaDe = (l, n) => { const w = numeros(l, n); return w.length ? w.reduce((a, x) => a + x, 0) : null; };
  const fatosComp = () => { if (!cd) return { sem: 'data' }; const B = base(); if (!B) return { sem: 'base' };
    return { rotA: B.rotA, rotP: B.rotP, nA: B.A.length, nP: B.P.length, medidas: nOk.filter(k => jeitoDe(L, k.n) !== 'nunca').map(k => { const a = somaDe(B.A, k.n), p = somaDe(B.P, k.n); return { nome: k.n, a, p, fa: a == null ? '' : fmtDin(k.n, a), fp: p == null ? '' : fmtDin(k.n, p) }; }) }; };
  const fatosDestaque = (x, titulo) => { const l0 = x && x.cc.linhas.find(l => !l.outros); return l0 ? { titulo, lider: l0.nome, valor: x.fv(l0.valor), pct: fmtP(l0.pct), k80: x.cc.k80, n: x.cc.n } : {}; };
  // V2.19 E19c (H-03): um quadro mostra o gráfico OU a tabela (nunca os dois); "Ver como tabela / Ver como gráfico" troca e a escolha fica enquanto o relatório está aberto.
  // Os dois ficam no DOM (o Excel lê a tabela); o que não está na vez leva `hidden`.
  const quadro = (id, forma, graf, tabs) => {
    const k = c + '\u0001' + id, st = relUi.get(k) || (relUi.set(k, {}), relUi.get(k)), gs = graf.filter(Boolean), ts = tabs.filter(Boolean); let tab = st.vista ? st.vista === 'tabela' : forma === 'tabela';
    const bt = el('button', { type: 'button', class: 'relVer soTela' }), aplica = () => { gs.forEach(n => n.toggleAttribute('hidden', tab)); ts.forEach(n => n.toggleAttribute('hidden', !tab)); bt.textContent = tab ? 'Ver como gráfico' : 'Ver como tabela'; };
    bt.onclick = () => { tab = !tab; st.vista = tab ? 'tabela' : 'grafico'; aplica(); }; aplica(); return [bt, ...gs, ...ts];
  };
  let _base; const base = () => _base === undefined ? (_base = relBase(c)) : _base;
  const concDe = g => {
    const m = agrupa(L, r => r.v[g.n]), medida = n1 ? 'Soma de ' + n1.n : cap(pl);
    const val = l => n1 ? numeros(l, n1.n).reduce((a, x) => a + x, 0) : l.length;
    const cc = Core.concentracao([...m].map(([k, l]) => [k, val(l)])); if (!cc) return null;
    const top = new Set(cc.linhas.filter(x => !x.outros).map(x => x.nome)), listas = new Map([...m].filter(([k]) => top.has(k)));
    const resto = [...m].filter(([k]) => !top.has(k)).flatMap(x => x[1]);
    const fv = n1 ? x => fmtDin(n1.n, x) : fmtI, itens = cc.linhas.map(x => { const y = [x.nome, x.valor, x.outros ? resto : listas.get(x.nome) || [], fv(x.valor)]; if (x.outros) y.outros = true; return y; });
    return { cc, medida, itens, fv, abrir: (n, l) => abre(g.n + ': ' + n, l), titulo: titCat(bc, g.n, n1 && n1.n), frases: [Core.cerebro.fraseTop(papelDaCat(bc, g.n), medidaDe(bc, n1 && n1.n), cc.nTop, fmtP(cc.pctTop))].concat(cc.n >= 4 ? ['Para chegar a 80% do total são ' + cc.k80 + ' de ' + cc.n + '.'] : []) };
  };
  const distDe = k => { const v = numeros(L, k.n), e = Core.estat(v); return e && { e, v }; };
  const defs = [];
  const frasesResumo = () => {
    const f = [], N = L.length, pts = cd ? periodoPts(L.map(r => r.v[cd]).filter(Boolean)) : null;
    f.push('O relatório tem ' + qtdUn(bc, N) + (pts ? ' de ' + fmtD(pts[0]) + ' a ' + fmtD(pts[1]) : '') + '.');
    if (cd && sit && N) {
      if (!abertos.length) f.push('Nenhum registro está em aberto.');
      else f.push(fmtI(abertos.length) + ' estão em aberto (' + fmtP(100 * abertos.length / N) + ' do total)' + (abData.length ? '; ' + fmtI(atras.length) + ' estão atrasados e o mais antigo espera há ' + abData.reduce((m, x) => x.d > m ? x.d : m, -Infinity) + ' dias' : '') + '.');
    }
    const B = base();
    if (B) { const cp = Core.compara(B.A.length, B.P.length); if (cp.tipo !== 'sem') f.push('Em ' + B.rotA + ' entraram ' + qtdUn(bc, B.A.length) + ', ' + (cp.tipo === 'eq' ? 'o mesmo número que' : pTxt(cp.p) + '% a ' + (cp.tipo === 'up' ? 'mais' : 'menos') + ' que') + ' em ' + B.rotP + '.'); }
    if (achados.length) f.push('Atenção: ' + achados[0].frase);
    if (gOrd.length) { const x = concDe(gOrd[0]); if (x) f.push(x.frases[0]); }
    if (nOk.length) { const x = distDe(nOk[0]); if (x) f.push('Metade d' + (/as$/.test(pl) || pl === 'O.S.' ? 'as ' : 'os ') + pl + ' ficou abaixo de ' + fmtDin(nOk[0].n, x.e.mediana) + ' em ' + nOk[0].n + ' (o valor típico de ' + (bc && bc.cr.firme ? (bc.cr.artigo === 'a' ? 'uma ' : 'um ') + bc.um : 'um registro') + ', a mediana); a média é ' + fmtDin(nOk[0].n, x.e.media) + '.'); }
    return f.slice(0, 5);
  };
  const avisoEd = (txt, n) => txt && n !== doConj(c).length ? el('p', { class: 'relAlerta', text: 'Texto editado por você: confira se os números ainda valem.' }) : null;
  defs.push({ id: 'resumo', tit: 'Resumo executivo', frase: 'As frases principais, para ler em 1 minuto.', desenha: ctx => {
    const g = relG[c], proprio = !!(g && g.resumo != null && g.resumo.trim()), linhas = proprio ? g.resumo.split('\n').map(x => x.trim()).filter(Boolean) : frasesResumo(), out = [];
    if (ctx.ed) {
      const ta = el('textarea', { maxlength: REL_LIM.resumo, spellcheck: 'false' }); ta.value = proprio ? g.resumo : linhas.join('\n');
      ta.oninput = () => ctx.mut(G => { G.resumo = ta.value.slice(0, REL_LIM.resumo); G.resumoN = doConj(c).length; }, false);
      out.push(el('label', { class: 'f' }, 'Texto do resumo executivo', ta));
    }
    const pts = cd ? periodoPts(L.map(r => r.v[cd]).filter(Boolean)) : null, B = base(), fl = filtrosResumo();
    out.unshift(pTexto('abertura', { nome: c, n: L.length, periodo: pts ? 'de ' + fmtD(pts[0]) + ' a ' + fmtD(pts[1]) : '', semData: !cd, filtro: fl,
      partes: ['os números principais e o que eles significam', B ? 'a comparação com ' + B.rotP : null, gOrd.length ? 'quem se destaca' : null, 'os pontos de atenção', 'um fechamento'].filter(Boolean) }));
    out.push(el('ol', null, linhas.map(x => el('li', { text: x })))); if (proprio) { const a = avisoEd(true, g.resumoN); if (a) out.push(a); }
    return out;
  } });
  defs.push({ id: 'numeros', tit: 'Números principais', frase: 'Os números do período e a comparação com o período anterior.', desenha: () => {
    const B = base(), cards = [], N = L.length;
    const kpi = (rot, val, o) => { o = o || {}; const b = el('b', { text: val }); if (o.fora) { b.setAttribute('data-fora-meta', 'true'); b.className = 'ruim'; } else if (o.bom) b.className = 'good';
      return el('button', { class: 'kpi', type: 'button', onclick: () => abre(o.titulo || rot, o.lista || L) }, el('span', { text: rot }), b, ...(o.sub || []).filter(Boolean).map(t => el('small', { text: t })), o.de ? el('small', { class: 'deOnde', text: o.de }) : null); };
    const de = (un, n, conta) => un + ' · sobre: ' + sob(n) + ' · conta: ' + conta;   // V2.19 E19b (CA-416): unidade, sobre o quê e a conta
    const comp = fn => !B ? 'sem base para comparar' : textoComp(Core.compara(fn(B.A), fn(B.P)), B.rotA === B.rotP ? B.rotP : B.rotP);
    const metaOpts = pct => { const m = Core.meta(pct, cfg.meta); return { fora: !!m.txt && !m.ok, bom: m.ok, txt: m.txt }; };
    cards.push(kpi('Total de registros', fmtI(N), { titulo: 'Todos os registros', sub: [comp(x => x.length)], de: de(qtdUn(bc, N), N, 'contagem de ' + pl) }));
    if (sit && N) {
      cards.push(kpi('Em aberto', fmtI(abertos.length), { lista: abertos, sub: [fmtP(100 * abertos.length / N) + ' do total', comp(x => x.filter(r => emAberto(r, sit)).length)], de: de(qtdUn(bc, abertos.length), N, 'contagem pela coluna ' + sit) }));
      const conc = L.filter(r => !emAberto(r, sit)), pc = 100 * conc.length / N, mo = metaOpts(pc);
      cards.push(kpi('Concluídos', fmtP(pc), { lista: conc, fora: mo.fora, bom: mo.bom, sub: [mo.txt], de: de('% d' + (/as$/.test(pl) || pl === 'O.S.' ? 'as ' : 'os ') + pl, N, fmtI(conc.length) + ' concluídos ÷ ' + fmtI(N) + ' (coluna ' + sit + ')') }));
    }
    if (cd && sit && temPrazo()) cards.push(kpi('Atrasados', fmtI(atras.length), { lista: atras, titulo: 'Atrasados', sub: [fmtI(atras.length) + ' atrasados (mais de ' + Core.fmtPrazo(cfg.prazoH) + ' em aberto)', 'prazo da Config (mudar em Config)'], de: de(qtdUn(bc, atras.length), N, 'em aberto há mais de ' + Core.fmtPrazo(cfg.prazoH) + ' pela coluna ' + cd) }));
    if (ds.length >= 2 && temPrazo()) { parTempo(ds); const it = paresTempo(L, F.tA, F.tB), pct = Core.pctDentro(it.map(x => x[1]), prazoMs()); if (pct != null) { const mo = metaOpts(pct); cards.push(kpi('Dentro de ' + Core.fmtPrazo(cfg.prazoH), fmtP(pct), { lista: it.map(x => x[0]), fora: mo.fora, bom: mo.bom, sub: [mo.txt], de: de('% d' + (/as$/.test(pl) || pl === 'O.S.' ? 'as ' : 'os ') + pl + ' com as duas datas', N, 'tempo entre ' + F.tA + ' e ' + F.tB + ' até ' + Core.fmtPrazo(cfg.prazoH)) })); } }
    nOk.forEach(k => {
      const v = numeros(L, k.n), com = semCanc(L, k.n).filter(r => Core.numero(r.v[k.n]) != null), soma = fx => numeros(fx, k.n).length ? numeros(fx, k.n).reduce((a, x) => a + x, 0) : null, med = fx => Core.mediana(numeros(fx, k.n));
      const un = Core.cerebro.ehDinheiro(k.n) ? 'R$' : k.n, dv = fx => fmtDin(k.n, fx), cn = canceladosDe(L, k.n), semC = cn.n ? ', sem os ' + fmtI(cn.n) + ' cancelados' : '';
      const umTxt = bc && bc.cr.firme ? (bc.cr.artigo === 'a' ? 'uma ' : 'um ') + bc.um : 'um registro';
      if (jeitoDe(L, k.n) === 'nunca') { const mm = fx => { const w = numeros(fx, k.n); return w.length ? w.reduce((a, x) => a + x, 0) / w.length : null; };
        cards.push(kpi('Média de ' + k.n, dv(v.reduce((a, x) => a + x, 0) / v.length), { lista: com, titulo: k.n, sub: [comp(mm)], de: de(un, N, 'média de ' + k.n + ' (este número não se soma)') }));
        cards.push(kpi('Mínimo de ' + k.n, dv(v.reduce((a, x) => Math.min(a, x), Infinity)), { lista: com, titulo: k.n, de: de(un, N, 'o menor valor de ' + k.n) }));
        cards.push(kpi('Máximo de ' + k.n, dv(v.reduce((a, x) => Math.max(a, x), -Infinity)), { lista: com, titulo: k.n, de: de(un, N, 'o maior valor de ' + k.n) })); return; }
      cards.push(kpi('Soma de ' + k.n, dv(v.reduce((a, x) => a + x, 0)), { lista: com, titulo: k.n, sub: [comp(soma)], de: de(un, N, 'soma de ' + k.n + semC) }));
      cards.push(kpi('Mediana de ' + k.n, dv(Core.mediana(v)), { lista: com, titulo: k.n, sub: [comp(med)], de: de(un, N, 'valor típico de ' + umTxt + ' (mediana: metade fica abaixo)' + semC) }));
      if (cn.n) cards.push(kpi('Cancelados', fmtI(cn.n), { lista: L.filter(r => Core.cancelado(r.v[sit], cancMarc())), titulo: 'Cancelados', sub: [rotCanc(L, k.n)], de: de(qtdUn(bc, cn.n), N, 'contagem dos cancelados pela coluna ' + sit) }));
    });
    // V2.19 E19c (H-02): se todos os em aberto estão atrasados, o prazo está perdendo o poder de separar: avisa e sugere (a mediana do tempo até resolver); só muda se a pessoa aceitar
    const extra = [];
    if (cd && sit && temPrazo() && abertos.length >= 2 && atras.length === abertos.length) {
      extra.push(el('p', { class: 'relAlerta', text: 'Todos os ' + qtdUn(bc, abertos.length) + ' em aberto estão atrasados com o prazo de ' + Core.fmtPrazo(cfg.prazoH) + ' (prazo da Config).' }));
      let med = null; if (ds.length >= 2) { parTempo(ds); med = Core.mediana(paresTempo(L, F.tA, F.tB).map(x => x[1])); }
      const sug = med != null && Number.isFinite(med) && med > 0 ? Math.max(1, Math.ceil(med / 3600000)) : null, ir = el('button', { type: 'button', text: 'Mudar o prazo na Config', onclick: () => { abas('config'); const i = $('#cfgPrazo'); i.scrollIntoView(); i.focus(); } });
      if (sug) { extra.push(el('p', { text: 'Sugestão pelos dados: prazo de ' + Core.fmtPrazo(sug) + ' (a mediana do tempo até resolver, entre ' + F.tA + ' e ' + F.tB + ', é ' + Core.hm(med) + '). O prazo só muda se você aceitar.' }));
        extra.push(el('div', { class: 'soTela relAcoes' }, el('button', { type: 'button', text: 'Usar ' + Core.fmtPrazo(sug) + ' como prazo', onclick: () => { cfg.prazoH = sug; salvaCfg(); $('#cfgPrazo').value = sug; topo(); render(); if (relAberto) renderRel(); } }), ir)); }
      else extra.push(el('div', { class: 'soTela relAcoes' }, ir));
    }
    const medidas = nOk.map(k => { const v = numeros(L, k.n), e = Core.estat(v); if (!e) return null; const dv = x => fmtDin(k.n, x);
      return jeitoDe(L, k.n) === 'nunca' ? { nome: k.n, jeito: 'nunca', media: dv(e.media), min: dv(e.min), max: dv(e.max) }
        : { nome: k.n, total: dv(v.reduce((a, x) => a + x, 0)), mediana: dv(e.mediana), media: dv(e.media), mediaN: e.media, medianaN: e.mediana, cancN: canceladosDe(L, k.n).n }; }).filter(Boolean);
    const ab = sit && N ? { n: abertos.length, atrasados: cd && temPrazo() ? atras.length : null, prazo: cd && temPrazo() ? Core.fmtPrazo(cfg.prazoH) : null } : null;
    return [el('div', { class: 'relNums' }, cards), ...extra, pTexto('numeros', { n: N, abertos: ab, medidas }), pTexto('comparacao', fatosComp())].filter(Boolean);
  } });
  defs.push({ id: 'achados', tit: 'O que o Raio X encontrou', frase: 'O que foge do comum e merece atenção.', desenha: () => {
    if (!achados.length) return el('p', { text: 'O Raio X não encontrou nada fora do comum nestes registros.' });
    return [el('ul', { class: 'achados' }, achadosTela(achados).map(a => el('li', { class: 'achado' }, el('b', { text: a.titulo }), el('p', { text: a.frase }), el('p', { class: 'muted', text: 'Por que apareceu: ' + a.porque }), el('button', { type: 'button', text: 'Ver os registros', onclick: () => abre(a.titulo, a.lista || []) })))), pTexto('atencao', { achados })];
  } });
  if (abData.length) {
    defs.push({ id: 'pend', tit: 'Pendências por idade', frase: 'Há quanto tempo os registros em aberto esperam.', desenha: () => {
      const fx = Core.FAIXAS_IDADE.map(n => [n, 0, []]); abData.forEach(x => { const f = Core.faixaIdade(x.d); if (f >= 0) { fx[f][1]++; fx[f][2].push(x.r); } });
      return [barras(fx, (k, l) => abre(k, l)), el('p', { class: 'muted', text: 'Idade contada até ' + fmtD(hojeISO()) + '.' }),
        pTexto('pendencias', { abertos: abertos.length, atrasados: temPrazo() ? atras.length : null, prazo: temPrazo() ? Core.fmtPrazo(cfg.prazoH) : null, dias: abData.reduce((m, x) => x.d > m ? x.d : m, -Infinity) })].filter(Boolean);
    } });
    defs.push({ id: 'antigos', tit: 'Os 10 mais antigos em aberto', frase: 'Há quanto tempo os registros em aberto esperam.', desenha: () => {
      const cod = camposDe(c, 'codigo')[0], top = abData.filter(x => x.d >= 0).sort((a, b) => a.r.v[cd] < b.r.v[cd] ? -1 : a.r.v[cd] > b.r.v[cd] ? 1 : (a.r.codigo < b.r.codigo ? -1 : 1)).slice(0, 10);
      return tabelaTxt(['Código', cd, 'Dias em aberto', sit], top.map(x => [el('button', { type: 'button', text: x.r.codigo, 'aria-label': 'Registro ' + x.r.codigo, onclick: () => abre(x.r.codigo, [x.r]) }), fmtData(x.r.v[cd]), String(x.d), x.r.v[sit] || '']));
    } });
  }
  if (cd) {
    const p = ds.length >= 2 ? parTempo(ds) : null, saida = p ? (p[1] !== cd ? p[1] : p[0]) : null, duas = !!saida && saida !== cd;
    defs.push({ id: 'entrou', tit: Core.cerebro.porMes(bc && bc.cr, cd, pl, duas ? saida : null), frase: 'Quantos entraram (e saíram) em cada mês.', forma: true,
      formas: duas ? ['barras', 'linha', 'area', 'tabela'] : FORMAS_TIPO.mes, desenha: ctx => {
        const mE = agrupa(L, r => (r.v[cd] || '').slice(0, 7)), mS = duas ? agrupa(L, r => (r.v[saida] || '').slice(0, 7)) : new Map(), meses = [...new Set([...mE.keys(), ...mS.keys()])].sort();
        const lin = meses.map(m => ({ m, e: mE.has(m) ? mE.get(m) : [], s: mS.has(m) ? mS.get(m) : [] }));
        const tab = tabelaTxt(duas ? ['Mês', 'Entrou', 'Saiu', 'Saldo'] : ['Mês', cap(pl)], lin.map(x => duas ? [fmtM(x.m), fmtI(x.e.length), fmtI(x.s.length), fmtI(x.e.length - x.s.length)] : [fmtM(x.m), fmtI(x.e.length)]));
        const forma = ctx.forma, fG = forma === 'tabela' ? 'barras' : forma, de0 = 'Unidade: ' + pl + ' · sobre: ' + sob(L.length) + ' · conta: contagem por mês da coluna ' + cd + (duas ? ' (entrada) e ' + saida + ' (saída)' : '');
        let graf;   // V2.19 E19c (H-03): o gráfico e a tabela têm os mesmos números; só um aparece, e o botão troca
        if (!duas) { const b = { id: 'mes\u0001' + cd, nome: '', graf: () => ({ itens: ult(lin).map(x => [fmtM(x.m), x.e.length, x.e]), abrir: (m, l) => abre('Mês ' + m, l) }), desenha: () => cartao({ regs: L, nome: '' }, barras(ult(lin).map(x => [fmtM(x.m), x.e.length, x.e]), (m, l) => abre('Mês ' + m, l))) };
          graf = [tiraH3(desenhaItem(b, { forma: fG, titulo: ctx.titulo }, L, c))]; }
        else if (fG === 'area') graf = [area2Svg(lin, abre, ctx.titulo)];
        else if (fG === 'linha') {
          const linG = ult(lin), mx = maxPor(linG, x => Math.max(x.e.length, x.s.length), 1);
          const W = 300, H = 100, P = 8, n = linG.length, X = i => n === 1 ? W / 2 : P + i * (W - 2 * P) / (n - 1), Y = v => H - P - (H - 2 * P) * v / mx, svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Linha: Entrou e saiu por mês' });
          [['e', '#2563eb'], ['s', '#f59e0b']].forEach(([k, cor]) => { svg.append(sv('polyline', { points: linG.map((x, i) => X(i) + ',' + Y(x[k].length)).join(' '), fill: 'none', stroke: cor, 'stroke-width': 2 })); linG.forEach((x, i) => { const pt = sv('circle', { cx: X(i), cy: Y(x[k].length), r: 4, fill: cor }, sv('title', {}, document.createTextNode(fmtM(x.m) + ' ' + (k === 'e' ? 'Entrou' : 'Saiu') + ': ' + x[k].length))); pt.style.cursor = 'pointer'; pt.onclick = () => abre('Mês ' + fmtM(x.m) + (k === 'e' ? ' (Entrou)' : ' (Saiu)'), x[k]); svg.append(pt); }); });
          graf = [el('div', { class: 'linha' }, svg, el('p', { class: 'muted', text: 'Azul: Entrou · Laranja: Saiu' + (lin.length > linG.length ? ' · Gráfico dos últimos ' + PONTOS + ' meses; a tabela traz todos.' : '') }))];
        } else {
          const linG = ult(lin), mx = maxPor(linG, x => Math.max(x.e.length, x.s.length), 1);
          graf = [el('p', { class: 'relLeg' }, el('span', { class: 'a' }, el('i'), ' Entrou'), el('span', { class: 'b' }, el('i'), ' Saiu')), el('div', { class: 'relGraf2' }, linG.map(x => el('div', { class: 'lin' }, el('span', { text: fmtM(x.m) }), el('div', null,
            el('button', { class: 'a bar', type: 'button', 'aria-label': fmtM(x.m) + ' Entrou: ' + x.e.length, onclick: () => abre('Mês ' + fmtM(x.m) + ' (Entrou)', x.e) }, el('i', { style: 'width:' + Math.max(2, 100 * x.e.length / mx) + '%' }), el('b', { text: x.e.length })),
            el('button', { class: 'b bar', type: 'button', 'aria-label': fmtM(x.m) + ' Saiu: ' + x.s.length, onclick: () => abre('Mês ' + fmtM(x.m) + ' (Saiu)', x.s) }, el('i', { style: 'width:' + Math.max(2, 100 * x.s.length / mx) + '%' }), el('b', { text: x.s.length }))))))];
        }
        return [...quadro('entrou', forma, graf, [tab]), pTexto('meses', { meses: lin.map(x => ({ rot: fmtM(x.m), n: x.e.length })) }), deOnde(de0)].filter(Boolean);
      } });
  }
  nOk.forEach(k => defs.push({ id: 'dist:' + k.n, tit: k.n + ': como os valores se distribuem', frase: 'Média, mediana, menores e maiores de ' + k.n + '.', desenha: () => {
    const { e } = distDe(k), com = L.filter(r => Core.numero(r.v[k.n]) != null), g1 = gs[0], it = com.map(r => ({ codigo: r.codigo, valor: Core.numero(r.v[k.n]), grupo: g1 ? r.v[g1.n] || '' : '' }));
    const quad = (rot, v, fmt) => el('button', { class: 'kpi', type: 'button', onclick: () => abre(k.n, com) }, el('span', { text: rot }), el('b', { text: (fmt || fmtN)(v) }));
    const tab = (tit, maiores) => [el('h4', { text: tit }), tabelaTxt(['Código'].concat(g1 ? [g1.n] : [], [k.n]), Core.extremos(it, 5, maiores).map(x => [x.codigo].concat(g1 ? [x.grupo] : [], [fmtN(x.valor)])))];
    // V2.19 E19c (H-04): "de quem" = de cada registro (o jeito de sempre) ou do total de cada categoria
    const k0 = c + '\u0001dist:' + k.n, st = relUi.get(k0) || (relUi.set(k0, {}), relUi.get(k0)), um = bc && bc.cr.firme ? bc.um : 'registro';
    const cont = el('div', { class: 'relDe' }), sel = el('select', { 'aria-label': 'De quem' }, el('option', { value: '', text: 'cada ' + um }), gOrd.map(g => el('option', { value: g.n, text: 'por ' + g.n })));
    sel.value = gOrd.some(g => g.n === st.de) ? st.de : ''; const rotulo = el('label', { class: 'f soTela' }, 'De quem', sel);
    const corpo = () => {
      const g = gOrd.find(x => x.n === sel.value); st.de = g ? g.n : '';
      if (!g) return [el('div', { class: 'relNums' }, quad('Média', e.media), quad('Mediana', e.mediana), quad('Mínimo', e.min), quad('Máximo', e.max)), el('p', { text: Core.fraseDist(e, fmtN).join(' ') }),
        pTexto('distribuicao', { nome: k.n, mediana: fmtDin(k.n, e.mediana), min: fmtDin(k.n, e.min), max: fmtDin(k.n, e.max) }), ...tab('5 maiores', true), ...tab('5 menores', false)].filter(Boolean);
      const tot = [...agrupa(L, r => r.v[g.n])].map(([nome, l]) => ({ nome, v: numeros(l, k.n), l })).filter(x => x.v.length).map(x => ({ codigo: x.nome, nome: x.nome, valor: x.v.reduce((a, y) => a + y, 0), l: x.l })), ec = Core.estat(tot.map(x => x.valor)); if (!ec) return [el('p', { text: 'Nenhum total para calcular.' })];
      const fd = x => fmtDin(k.n, x), q2 = (rot, v) => el('button', { class: 'kpi', type: 'button', onclick: () => abre(k.n + ' por ' + g.n, com) }, el('span', { text: rot }), el('b', { text: fd(v) }), el('small', { text: 'total de ' + k.n + ' de cada ' + g.n }));
      const tb = (tit, maiores) => [el('h4', { text: tit }), tabelaTxt([g.n, 'Total de ' + k.n], Core.extremos(tot, 5, maiores).map(x => [el('button', { type: 'button', text: x.nome, onclick: () => abre(g.n + ': ' + x.nome, x.l) }), fd(x.valor)]))];
      return [el('div', { class: 'relNums' }, q2('Média', ec.media), q2('Mediana', ec.mediana), q2('Mínimo', ec.min), q2('Máximo', ec.max)),
        el('p', { text: 'Olhando o total de ' + k.n + ' de cada ' + g.n + ' (' + fmtI(ec.n) + ' no total): metade ficou abaixo de ' + fd(ec.mediana) + ' e a média é ' + fd(ec.media) + '.' }),
        ...tb('5 maiores (por ' + g.n + ')', true), ...tb('5 menores (por ' + g.n + ')', false)];
    };
    const monta = () => cont.replaceChildren(rotulo, ...corpo()); sel.onchange = monta; monta(); return [cont];
  } }));
  gOrd.forEach(g => { const x0 = concDe(g); if (!x0) return;
    defs.push({ id: 'conc:' + g.n, tit: x0.titulo, frase: 'Quem responde pela maior parte do total.', forma: true, formas: FORMAS_TIPO.cat, desenha: ctx => {
      const x = concDe(g), b = { id: 'cat\u0001' + g.n, nome: '', graf: () => ({ itens: x.itens, abrir: x.abrir, fmt: x.fv }), desenha: () => cartao({ regs: L, nome: '' }, barras(x.itens, x.abrir)) };
      const pcts = el('p', { class: 'muted soTela', text: '% do total e % acumulado: ' + x.cc.linhas.map(l => l.nome + ' ' + fmtP(l.pct) + ' e ' + fmtP(l.acum)).join(' · ') });   // o que a tabela tem a mais vai junto do gráfico (H-03)
      return [...quadro('conc:' + g.n, ctx.forma, [tiraH3(desenhaItem(b, { forma: ctx.forma === 'tabela' ? 'barras' : ctx.forma, titulo: ctx.titulo }, L, c)), pcts], [tabelaTxt([g.n, x.medida, '% do total', '% acumulado'], x.cc.linhas.map(l => [l.nome, x.fv(l.valor), fmtP(l.pct), fmtP(l.acum)]))]), el('p', { text: x.frases.join(' ') }), pTexto('destaque', fatosDestaque(x, ctx.titulo)),
        deOnde('Unidade: ' + (n1 ? (Core.cerebro.ehDinheiro(n1.n) ? 'R$' : n1.n) : pl) + ' · sobre: ' + sob(L.length) + ' · conta: ' + (n1 ? 'soma de ' + n1.n + ' de cada ' + g.n + ' (cancelados fora)' : 'contagem de ' + pl + ' de cada ' + g.n))];
    } }); });
  if (ds.length >= 2) defs.push({ id: 'tempo', tit: 'Tempo entre duas datas', frase: 'Quanto tempo passa entre ' + parTempo(ds)[0] + ' e ' + parTempo(ds)[1] + '.', forma: true, formas: FORMAS_TIPO.tempo,
    desenha: ctx => tiraH3(ctx.forma === 'velocimetro' ? desenhaItem({ id: 'tempo', nome: '', gauge: LL => gaugeTempo(LL, c, ds) }, { forma: 'velocimetro', titulo: ctx.titulo }, L, c) : cartaoTempo(L, c, ds, 'Tempo entre duas datas')) });   // ⚖️ D-86
  if (blocosEscolhidos(c).length) defs.push({ id: 'painel', tit: 'Do seu painel', frase: 'Os indicadores que você escolheu no painel.', desenha: () => {
    const out = [], esc = blocosEscolhidos(c);
    if (layouts[c]) { const lay = layGet(c), bs = blocosLay(c, lay); lay.abas.forEach(a => bs.filter(x => x.i.aba === a.id && !x.i.oculto).forEach(x => out.push(desenhaItem(x.b, x.i, L, c)))); } else esc.forEach(b => out.push(b.desenha(L, c)));
    blocosMeus(c).forEach(b => out.push(b.desenha(L, c))); return el('div', { class: 'grid2' }, out);
  } });
  defs.push({ id: 'reg', tit: 'Registros', frase: 'A lista dos registros considerados.', desenha: () => {
    const vis = L.slice().sort((a, b) => cd ? (b.v[cd] || '').localeCompare(a.v[cd] || '') : a.codigo.localeCompare(b.codigo, 'pt', { numeric: true }));
    return [el('div', { class: 'tw' }, tabela(camposVis(c), vis.slice(0, 100))), el('p', { class: 'muted', text: L.length > 100 ? 'Mostrando 100 de ' + fmtI(L.length) + ' registros. No Excel vão todos.' : 'Mostrando os ' + fmtI(L.length) + ' registros.' })];
  } });
  // V2.20 (F-138): "Para fechar", depois das partes: o período, a comparação, o primeiro destaque e o ponto de atenção principal
  defs.fecho = () => { const pts = cd ? periodoPts(L.map(r => r.v[cd]).filter(Boolean)) : null, fc = fatosComp(), x = gOrd.length ? concDe(gOrd[0]) : null;
    return escreve('fechamento', { n: L.length, periodo: pts ? 'de ' + fmtD(pts[0]) + ' a ' + fmtD(pts[1]) : '', comparacao: fc.sem ? '' : escreve('comparacao', Object.assign({}, fc, { medidas: [] })),
      destaque: x ? escreve('destaque', Object.assign(fatosDestaque(x, relCfg(c, 'conc:' + gOrd[0].n).titulo || x.titulo), { n: 0 })) : '', atencao: escreve('atencao', { achados }) }); };
  return defs;
}
// "O que o Raio X encontrou" (9c.7): contas em Core.achadosDe; aqui só montam-se os dados da tela. Devolve TODOS os achados, na ordem de prioridade
function relAchados(c, L) {
  const ds = camposDe(c, 'data'), sit = (camposDe(c, 'situacao')[0] || {}).n, cd = campoData(c), tx = camposDe(c, 'texto')[0];
  const h0 = new Date(), hojeMs = new Date(h0.getFullYear(), h0.getMonth(), h0.getDate()).getTime();
  let pares = [], base = L.slice(0, 5000);
  if (tx && L.length > 1) pares = Core.repetidos(base, r => r.v[tx.n] || '', Core.lerSinonimos(cfg.sinonimos)).slice(0, 100);
  const parIx = []; { const vistos = new Set(); pares.forEach(p => [p[0], p[1]].forEach(i => { if (!vistos.has(i)) { vistos.add(i); parIx.push(i); } })); }
  const par = ds.length >= 2 ? parTempo(ds) : null;
  const res = Core.achadosDe({ regs: L, campos: camposVis(c), cd, sit, aberto: r => emAberto(r, sit), hoje: hojeISO(), hojeMs, par, pares: pares.length, parIx, fmtN, fmtP });
  hierDe(c, L).filter(h => h.achado).forEach(h => res.push({ regra: 'A10', titulo: 'Fora da hierarquia', frase: h.frase + '.', porque: 'Cada ' + h.a + ' cai na mesma ' + h.b + ' em ' + fmtP(100 * h.fiel) + ' das linhas; estas fogem da maioria (⚖️ D-216).', ix: h.linhas }));   // V2.19 E19d
  return res.map(a => { const ix = a.ix, base2 = a.regra === 'A9' ? base : L; return { regra: a.regra, titulo: a.titulo, frase: a.frase, porque: a.porque, get codigos() { return ix.map(i => base2[i].codigo); }, get lista() { return ix.map(i => base2[i]); } }; });
}
window.__achados = nome => { const c = achaConj(nome); if (!c || !conjs[c]) return []; return JSON.parse(JSON.stringify(relAchados(c, filtrar(c)).map(a => ({ regra: a.regra, titulo: a.titulo, frase: a.frase, porque: a.porque, codigos: a.codigos })))); };
// na tela: no máximo 2 por regra e 5 no total, na ordem de prioridade (D-72)
function achadosTela(todos) { const n = {}; return todos.filter(a => (n[a.regra] = (n[a.regra] || 0) + 1) <= 2).slice(0, 5); }

function renderRel() {
  const c = F.conjunto, corpo = $('#relCorpo'); corpo.textContent = ''; if (!c || !conjs[c]) return;
  const L = filtrar(c), defs = relDefs(c, L), ordem = relOrdem(c, defs), g0 = relG[c] || null, ed = relEd;
  const mut = (fn, rerender) => { const G = relMat(c, defs); fn(G); salvaRel(); if (rerender !== false) renderRel(); };
  $('#relEditar').textContent = ed ? 'Concluir edição' : 'Editar relatório'; $('#relPadrao').hidden = !ed;
  // capa (R-142)
  const cd = campoData(c), datas = cd ? L.map(r => r.v[cd]).filter(Boolean).sort() : [], tituloOrig = 'Relatório ' + c, tituloRel = (g0 && g0.titulo) || tituloOrig;
  const capa = el('section', { class: 'relCapa', 'aria-label': 'Capa' }, ORG() ? el('p', { class: 'pq', text: ORG() }) : null, el('h2', { text: tituloRel }),
    el('p', { text: periodoCapa(datas) }), el('p', { text: 'Filtros: ' + filtrosResumo() }), el('p', { text: 'Gerado em: ' + agoraTxt() }), el('p', { text: 'Fonte: ' + c + ' (' + fmtI(L.length) + ' registros)' }),
    cfg.logo ? el('img', { src: cfg.logo, alt: 'Logo' }) : null, el('span', { class: 'gsi' }, el('span', { class: 'gsiSel', text: 'GSI' }), 'Galindo Soluções Inteligentes'));   // F-144: marca no topo da capa
  if (ed) { const inp = el('input', { type: 'text', maxlength: REL_LIM.titulo }); inp.value = g0 ? g0.titulo : ''; inp.placeholder = tituloOrig; inp.oninput = () => mut(G => { G.titulo = inp.value.slice(0, REL_LIM.titulo); }, false); capa.append(el('label', { class: 'f' }, 'Título do relatório', inp)); }
  corpo.append(capa);
  const vis = ordem.filter(d => ed || !relCfg(c, d.id).oculto), tit = d => relCfg(c, d.id).titulo || d.tit, ids = new Map(vis.map((d, i) => [d.id, 'rel-p' + (i + 1)]));
  const naLista = ordem.filter(d => !relCfg(c, d.id).oculto);
  const idx = el('section', { class: 'relParte relIdx', 'aria-label': 'O que tem neste relatório' }, el('h3', { text: 'O que tem neste relatório' }),
    el('ul', null, naLista.map(d => el('li', null, el('a', { href: '#' + (ids.get(d.id) || 'rel-como'), text: tit(d) }), ' ', el('span', { class: 'muted', text: d.frase }))), el('li', null, el('a', { href: '#rel-como', text: 'Como ler este relatório' }), ' ', el('span', { class: 'muted', text: 'Como cada parte foi calculada.' }))));
  idx.prepend(botaoInfo('O que tem neste relatório', { oque: 'A lista das partes deste relatório, com um atalho para cada uma.', como: 'Toque no nome da parte para ir até ela.', ex: '' })); corpo.append(idx);   // F-144: o índice segue logo depois da capa (no CSS parece a fileira de atalhos da capa; no PDF a capa fica sozinha)
  barrasVetor = true;
  try { vis.forEach((d, i) => {
    const cf = relCfg(c, d.id), pos = ordem.indexOf(d), forma = d.forma ? (d.formas.indexOf(cf.forma) >= 0 ? cf.forma : d.formas[0]) : '';
    const sec = el('section', { class: 'relParte', id: ids.get(d.id) }); if (cf.oculto) sec.setAttribute('data-escondido', 'true');
    sec.append(el('h3', { text: tit(d) }), botaoInfo('Relatório: ' + d.tit, { oque: d.frase.replace(/\.$/, '') + '.', como: 'Toque num número, barra ou linha para ver os registros por trás dele.', ex: '' }));
    if (cf.obs) { sec.append(el('p', { class: 'obs', text: 'Observação: ' + cf.obs })); const a = avisoRel(cf.obs, cf.n); if (a) sec.append(a); }
    if (ed) {
      const ti = el('input', { type: 'text', maxlength: REL_LIM.titulo }), ob = el('textarea', { maxlength: REL_LIM.obs }); ti.value = cf.titulo; ti.placeholder = d.tit; ob.value = cf.obs;
      const bt = (t, fn, dis) => el('button', Object.assign({ type: 'button', text: t, onclick: fn }, dis ? { disabled: '' } : {}));
      const troca = dir => mut(G => { const a = G.partes.findIndex(p => p.id === d.id); let j = a + dir; while (j >= 0 && j < G.partes.length && !defs.some(x => x.id === G.partes[j].id)) j += dir; if (j >= 0 && j < G.partes.length) { const t = G.partes[a]; G.partes[a] = G.partes[j]; G.partes[j] = t; } });
      const sel = d.forma ? el('select', { 'aria-label': 'Forma' }, d.formas.map(f => el('option', { value: f, text: FORMA_NOME[f] }))) : null; if (sel) { sel.value = forma; sel.onchange = () => mut(G => { relPartDe(G, d.id).forma = sel.value === d.formas[0] ? '' : sel.value; }); }
      ti.oninput = () => mut(G => { relPartDe(G, d.id).titulo = ti.value.slice(0, REL_LIM.titulo); }, false);
      ob.oninput = () => mut(G => { const p = relPartDe(G, d.id); p.obs = ob.value.slice(0, REL_LIM.obs); p.n = doConj(c).length; }, false);
      sec.append(el('div', { class: 'relCtl', role: 'group', 'aria-label': 'Controles de ' + d.tit }, bt('Subir', () => troca(-1), pos === 0), bt('Descer', () => troca(1), pos === ordem.length - 1),
        bt(cf.oculto ? 'Mostrar' : 'Esconder', () => mut(G => { const p = relPartDe(G, d.id); p.oculto = !p.oculto; })),
        el('label', { class: 'f' }, 'Título', ti), el('label', { class: 'f' }, 'Observação', ob), sel ? el('label', { class: 'f' }, 'Forma', sel) : null));
    }
    const nos = relFiltraK(c, d, d.desenha({ ed, forma, mut, titulo: tit(d) }), ed, mut); [].concat(nos).forEach(n => { if (n) sec.append(n); });
    if (!sec.querySelector('.quemMede')) sec.append(linhaMede(relMedeTxt(c, L)));   // F-156 (2): toda parte do Relatório diz quantos registros entraram e o período
    corpo.append(sec);
  }); } finally { barrasVetor = false; }
  // V2.20 (F-138): "Para fechar", logo antes do "Como ler" (fora do índice, como a capa)
  const fecho = defs.fecho ? defs.fecho() : '';
  if (fecho) corpo.append(el('section', { class: 'relParte relFecho', id: 'rel-fecho', 'aria-label': 'Para fechar' }, el('h3', { text: 'Para fechar' }), el('p', { class: 'relTexto', text: fecho })));
  // "Como ler este relatório" (R-156): sempre a última, uma linha por parte visível
  const fl = filtrosResumo(), per = datas.length ? 'de ' + fmtD(datas[0]) + ' a ' + fmtD(datas[datas.length - 1]) : 'sem datas';
  corpo.append(el('section', { class: 'relParte', id: 'rel-como', 'aria-label': 'Como ler este relatório' }, el('h3', { text: 'Como ler este relatório' }),
    botaoInfo('Como ler este relatório', { oque: 'Diz, parte por parte, de onde vem cada número deste relatório.', como: 'Leia a lista.', ex: '' }),
    el('ul', null, naLista.map(d => el('li', { text: relComoTexto(d, tit, per, fl) })))));
  // rodapé do PDF (9c.9): fica escondido na tela e se repete em toda página na impressão
  corpo.append(el('p', { id: 'relRodape', 'aria-hidden': 'true', text: [tituloRel, 'Período: ' + per, 'Filtros: ' + curto(fl, 120), 'Gerado em: ' + agoraTxt(), 'Fonte: ' + curto(c, 80) + ' (' + fmtI(L.length) + ' registros)'].join(' · ') }));   // F-89 (E5 B-2): o texto completo está na capa
}
const relPartDe = (G, id) => G.partes.find(p => p.id === id);
// F-151 (Galindo, 04/12/2026): cada KPI de uma parte do relatório pode ser escondido; fora da edição some da tela, do PDF e do Excel
function relFiltraK(c, d, nos, ed, mut) {
  const sem = relCfg(c, d.id).semK || [];
  [].concat(nos).forEach(n => { if (!n || !n.querySelectorAll) return; const ks = n.classList && n.classList.contains('relNums') ? [n] : [...n.querySelectorAll('.relNums')];
    ks.forEach(g => [...g.children].forEach(k => { const sp = k.querySelector('span'), rot = sp ? sp.textContent.trim() : ''; if (!rot) return; const off = sem.indexOf(rot) >= 0;
      if (!ed) { if (off) k.remove(); return; }
      const w = el('div', { class: 'kWrap' + (off ? ' kOff' : '') }); k.replaceWith(w); w.append(k);   // o × fica ao lado do cartão (botão dentro de botão não vale)
      w.append(el('button', { type: 'button', class: 'kTira soTela', 'aria-label': (off ? 'Mostrar ' : 'Esconder ') + rot, title: off ? 'Mostrar este número' : 'Esconder este número', text: off ? 'Mostrar' : '×',
        onclick: e => { e.preventDefault(); e.stopPropagation(); mut(G => { const p = relPartDe(G, d.id); const l = p.semK || (p.semK = []); const i = l.indexOf(rot); if (i >= 0) l.splice(i, 1); else l.push(rot); }); } }));
    })); });
  return nos;
}
const avisoRel = (txt, n) => txt && n !== doConj(F.conjunto).length ? el('p', { class: 'relAlerta', text: 'Texto editado por você: confira se os números ainda valem.' }) : null;
function abrirRel() {
  if (!F.conjunto || !conjs[F.conjunto]) return;
  abas('painel'); relAberto = true; relEd = false; $('#painel').hidden = true; $('#relatorio').hidden = false; marcaAba('rel'); renderRel(); window.scrollTo(0, 0);
}
// PDF (9c.9, ⚖️ D-81): sem biblioteca; o título do documento vira o nome sugerido e volta ao normal depois da impressão
// PDF tirado em modo edição sai igual ao de fora: sai da edição antes de imprimir (M-1 da revisão da E5)
function relSaiEdicao() { if (relAberto && relEd) { relEd = false; renderRel(); } }
function exportarPdf() {
  const c = F.conjunto, antes = document.title; if (!c || !conjs[c]) return;
  relSaiEdicao();
  document.title = 'RaioX_' + slug(c) + '_' + hojeISO();
  try { window.print(); } finally { document.title = antes; }
  $('#xMsg').textContent = 'Na janela que abrir, escolha “Salvar como PDF”.';
}
function iniciaRel() {
  window.addEventListener('beforeprint', relSaiEdicao);   // Ctrl+P no modo edição
  $('#gerarXlsx').onclick = abrirRel;
  $('#relVoltar').onclick = () => abas('painel');
  $('#relEditar').onclick = () => { relEd = !relEd; renderRel(); };
  $('#relPadrao').onclick = async () => { const r = await perguntar('Voltar ao padrão do relatório?', 'O título, o resumo, as observações, a ordem e as partes escondidas voltam ao padrão.', [{ t: 'Voltar ao padrão', v: true, prim: true }, { t: 'Cancelar', v: null }]); if (!r) return; delete relG[F.conjunto]; salvaRel(); renderRel(); };
  $('#relExportar').onclick = () => { $('#xMsg').textContent = ''; $('#dlgExp').showModal(); };
  $('#expCancela').onclick = () => $('#dlgExp').close();
  const tipoExp = () => (document.querySelector('input[name=expTipo]:checked') || {}).value;
  document.querySelectorAll('input[name=expTipo]').forEach(r => r.onchange = () => { $('#xFmtLinha').hidden = tipoExp() === 'pdf'; });
  let exportando = false;   // F-89 (E1 B-4): enquanto gera, o botão fica desativado e um segundo clique não monta outro arquivo
  $('#expOk').onclick = async () => {
    if (exportando) return; exportando = true; $('#expOk').disabled = true; $('#relExportar').disabled = true; $('#dlgExp').close();
    try { if (tipoExp() === 'pdf') exportarPdf(); else await gerarExcel(); } finally { exportando = false; $('#expOk').disabled = false; $('#relExportar').disabled = false; }
  };
}

/* ---------- Config ---------- */
const PASSOS = ['Baixe o arquivo RaioX_Relatorio.bas (botão “Baixar versão Excel para o PC”).', 'Abra o Excel (2016 ou mais novo), crie uma pasta de trabalho nova e salve como “Pasta de Trabalho Habilitada para Macro (.xlsm)”.', 'Aperte Alt+F11, vá em Arquivo → Importar arquivo e escolha o RaioX_Relatorio.bas.', 'Volte ao Excel, aperte Alt+F8, escolha a macro Instalar e clique em Executar (se o Excel avisar sobre macros, escolha “Habilitar conteúdo”).'];
function topo() {
  $('#clienteTopo').textContent = ORG() || '';
  const lt = $('#logoTopo'); lt.hidden = !cfg.logo; lt.textContent = ''; if (cfg.logo) lt.append(el('img', { src: cfg.logo, alt: 'Logo' }));
  const lp = $('#cfgLogoPrev'); lp.textContent = ''; lp.hidden = !cfg.logo; if (cfg.logo) lp.append(el('img', { src: cfg.logo, alt: 'Logo', style: 'height:34px' }));
  $('#cfgLogoX').hidden = !cfg.logo;
}
// Config → Formatos lembrados → Editar: reabre a mesma tela com os dados já guardados (os nomes ficam; muda Aparece?, Tipo e as duas perguntas)
async function editarFormato(k) {
  const fm = fmts[k]; if (!fm) return;
  // F-98 (E4): a tela nova, com os registros já guardados deste formato (o app não guarda o arquivo) ⚖️ D-137
  const amostra = regs.filter(r => r.conjunto === fm.conjunto).slice(0, 500).map(r => fm.cols.map(x => x.t === 'codigo' ? r.codigo : (r.v[x.n] || '')));
  const rows = [fm.cols.map(x => x.n)].concat(amostra);
  const rs = await telaColunas([{ arquivo: fm.conjunto, rows, hi0: 0, nome: fm.conjunto, m0: null }], fm), r = rs && rs[0];
  if (!r) return;
  if (ocupado()) return;   // F-122: a trava vale também depois da tela de colunas
  fm.cols = fm.cols.map((x, j) => Object.assign({}, x, { t: r.cols[j].t })); store.set('raiox_fmt', fmts);   // F-97: o grupo (g) do formato "formula" continua
  // V2.16: a ordem guardada continua e as colunas tiradas voltam (Config → Editar é um dos caminhos de volta, ⚖️ D-180)
  const cj = conjs[fm.conjunto];
  if (cj) { const novos0 = fm.cols.filter(x => x.t !== 'ignorar').map(x => ({ n: x.n, t: x.t })), novos = novos0.concat(cj.campos.filter(k => k.t === 'hora' && novos0.some(y => y.t === 'data' && y.n === k.par)).map(k => ({ n: k.n, t: 'hora', par: k.par }))), pos = k => { const i = cj.campos.findIndex(y => y.n === k.n); return i < 0 ? 1e9 : i; };
    cj.campos = novos.map((k, i) => [k, i]).sort((a, b) => pos(a[0]) - pos(b[0]) || a[1] - b[1]).map(x => x[0]); salvaConjs(); ordemAuto(fm.conjunto); sincFmt(fm.conjunto); }
  renderConfig(); render(); toast('Formato atualizado.');
}
// Config → "O que o Raio X aprendeu": contagem, "Regras que aprendi" (frase, provisória/firme, acertos, Apagar). Frase e rótulos entram sempre como texto.
// V2 E7 (F-101, V2.7, ⚖️ D-105): Config → "Compartilhar aprendizado com a GSI". Mostra o arquivo em texto ("É isso que vai?"); ao
// confirmar, baixa aprendizado_RaioX_AAAA-MM-DD.json e abre o e-mail da pessoa com assunto e texto prontos. Sem servidor: quem envia é a pessoa.
const EMAIL_GSI = 'solucaogsi@gmail.com';
function linkEmailGSI(nomeArq) {
  const assunto = 'Aprendizado do Raio X do Relatório', corpo = 'Olá, GSI!\n\nSegue em anexo o arquivo ' + nomeArq + ' com o que o Raio X aprendeu neste aparelho (sem os dados dos relatórios).\nAnexe o arquivo que acabou de ser baixado antes de enviar.\n\nObrigado!';
  return 'mailto:' + EMAIL_GSI + '?subject=' + encodeURIComponent(assunto) + '&body=' + encodeURIComponent(corpo);
}
function aprendizadoParaGSI() {
  const valores = new Set(); regs.forEach(r => Object.values(r.v || {}).forEach(v => { if (v != null && v !== '') valores.add(String(v)); }));
  const uso = Core.memoria.uso();
  return Core.aprendizadoGSI({ uso, regras: Core.cerebro.regrasCriadas(uso), fmts, valores: [...valores].concat(regs.map(r => r.codigo), [CLI.nome, cfg.cliente, cfg.area].filter(Boolean)), versao: VERSAO, hoje: hojeISO() });
}
function compartilharAprendizado() {
  const obj = aprendizadoParaGSI(), txt = JSON.stringify(obj, null, 1), nome = 'aprendizado_RaioX_' + hojeISO().slice(0, 10) + '.json';
  const d = el('dialog', { class: 'dlg', 'aria-label': 'Compartilhar aprendizado com a GSI' }), fecha = () => { d.close(); d.remove(); };
  const pre = el('pre', { class: 'tw', style: 'max-height:40vh;overflow:auto;white-space:pre-wrap', text: txt });
  const link = el('a', { href: linkEmailGSI(nome), id: 'linkEmailGSI', hidden: '' }, 'Abrir o e-mail para ' + EMAIL_GSI);
  d.append(el('h3', { text: 'É isso que vai?' }), el('p', { text: 'Este é o arquivo que vai para a GSI: só o que o Raio X aprendeu (palavras dos nomes de colunas, conclusões e regras) e os formatos lembrados. Nenhum registro, valor, nome do cliente ou logo vai junto.' }), pre,
    el('div', { class: 'row' }, el('button', { type: 'button', class: 'prim', text: 'Baixar e abrir o e-mail', onclick: () => { baixar(new Blob([txt], { type: 'application/json' }), nome); link.hidden = false; link.click(); toast('Arquivo baixado. Anexe ' + nome + ' no e-mail.'); } }),
      el('button', { type: 'button', text: 'Cancelar', onclick: fecha })), link);
  d.oncancel = () => d.remove(); document.body.append(d); d.showModal();
}
function renderAprendeu() {
  { const k = Core.cerebro.carga(), x = $('#infoFabrica');   // V2.10 (F-136): a versão da carga que veio da sala de aula
    if (x) x.textContent = k && k.embutida ? 'Conhecimento de fábrica: versão ' + k.versao + ' (' + Number(k.aulas || 0).toLocaleString('pt-BR') + ' aulas na sala de aula da GSI)' : 'Conhecimento de fábrica: só o básico (sem aulas)'; }
  const uso = Core.memoria.uso(), r = Core.cerebro.resumo(uso), regras = Core.cerebro.regrasCriadas(uso), l = $('#listaRegras');
  const n = (k, um, varios) => k + ' ' + (k === 1 ? um : varios);
  $('#infoAprendeu').textContent = r.respostas || r.pistas || regras.length ? 'Aprendi com ' + n(r.respostas, 'resposta sua', 'respostas suas') + ': ' + n(r.pistas, 'palavra de rótulo', 'palavras de rótulo') + ' e ' + n(regras.length, 'regra criada', 'regras criadas') + '.' : 'Ainda não aprendi nada com o seu uso.';
  l.textContent = '';
  if (!regras.length) l.append(el('p', { class: 'muted', text: 'Nenhuma regra criada ainda. Uma regra nasce quando a mesma combinação é confirmada em 3 arquivos diferentes.' }));
  regras.forEach(g => l.append(el('div', { class: 'row regraAprendi', style: 'margin-bottom:6px' },
    el('span', { text: g.frase }), el('b', { text: g.estado }), el('span', { class: 'muted', text: g.acertos + (g.acertos === 1 ? ' acerto' : ' acertos') + (g.correcoes ? ', ' + g.correcoes + (g.correcoes === 1 ? ' correção' : ' correções') : '') }),
    el('button', { type: 'button', text: 'Apagar', onclick: async () => { try { await Core.memoria.salvar(Core.cerebro.apagarRegra(Core.memoria.uso(), g.id)); renderAprendeu(); toast('Regra apagada.'); } catch (e) { renderAprendeu(); toast('Não consegui apagar a regra (sem espaço no aparelho?). Tente de novo.'); } } }))));
}
function renderConfig() {
  const l = $('#listaFmt'); l.textContent = '';
  const ks = Object.keys(fmts); if (!ks.length) l.append(el('p', { class: 'muted', text: 'Nenhum formato lembrado ainda.' }));
  ks.forEach(k => l.append(el('div', { class: 'row', style: 'margin-bottom:6px' }, el('span', { text: fmts[k].conjunto + ' (' + fmts[k].cols.length + ' colunas)' }), el('button', { type: 'button', text: 'Editar', onclick: () => { if (!ocupado()) editarFormato(k); } }), el('button', { type: 'button', text: 'Esquecer', onclick: () => { if (ocupado()) return; delete fmts[k]; store.set('raiox_fmt', fmts); renderConfig(); } }))));
  renderSin(); renderContas(); renderMontador(); renderAprendeu(); renderUnid();
  $('#infoDados').textContent = regs.length + ' registros guardados neste aparelho.';
}
// V2.17: nome do registro por relatório (a unidade que o painel conta); vazio = o que sai do título da coluna que identifica
function renderUnid() {
  const l = $('#listaUnid'); if (!l) return; l.textContent = '';
  const cs = Object.keys(conjs); if (!cs.length) { l.append(el('p', { class: 'muted', text: 'Carregue um arquivo para ver o nome do registro.' })); return; }
  cs.forEach(c => {
    const inp = el('input', { type: 'text', maxlength: '40', autocomplete: 'off', placeholder: unidadeAuto(c), 'aria-label': 'Nome do registro em ' + c });
    inp.value = typeof conjs[c].unid === 'string' ? conjs[c].unid : '';
    inp.onchange = () => { if (ocupado()) { inp.value = conjs[c].unid || ''; return; } const v = cliNome(inp.value); if (v && (v.length > 40 || NOME_RUIM.test(v))) { toast('Nome inválido.'); return; } if (v) conjs[c].unid = v; else delete conjs[c].unid; salvaConjs(); render(); renderUnid(); };
    l.append(el('label', { class: 'f' }, c + ' (coluna ' + nomeCod(c).n + ')', inp));
  });
}
function iniciaConfig() {
  const lig = (id, k, num) => { const i = $(id); i.value = cfg[k] == null ? '' : cfg[k]; i.oninput = () => { cfg[k] = num ? (k === 'meta' ? (isFinite(parseFloat(i.value)) ? parseFloat(i.value) : null) : (parseFloat(i.value) > 0 ? parseFloat(i.value) : null)) : i.value; salvaCfg(); topo(); render(); }; };
  lig('#cfgCliente', 'cliente'); lig('#cfgArea', 'area'); lig('#cfgMeta', 'meta', true); lig('#cfgPrazo', 'prazoH', true); lig('#cfgSin', 'sinonimos'); lig('#cfgCanc', 'cancelados');
  $('#cfgLogo').onchange = e => { const f = e.target.files[0]; if (!f) return; if (f.size > LIM.logo) { toast('Logo grande demais (' + mb(f.size) + '; o limite é ' + mb(LIM.logo) + ').'); e.target.value = ''; return; } const img = new Image(); img.onload = () => { const k = Math.min(1, 240 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); cfg.logo = cv.toDataURL('image/png'); salvaCfg(); topo(); URL.revokeObjectURL(img.src); }; img.onerror = () => toast('Não consegui ler essa imagem.'); img.src = URL.createObjectURL(f); e.target.value = ''; };
  $('#compAprendeu').onclick = compartilharAprendizado;   // F-101
$('#cfgLogoX').onclick = () => { cfg.logo = ''; salvaCfg(); topo(); };
  document.querySelectorAll('.passosBas').forEach(p => { const d = el('details', null, el('summary', { text: 'Como instalar a versão Excel (4 passos)' }), el('ol', { class: 'passos' }, PASSOS.map(x => el('li', { text: x })))); p.append(d); });
  document.querySelectorAll('[data-baixar-bas]').forEach(a => a.addEventListener('click', () => document.querySelectorAll('.passosBas details').forEach(d => { d.open = true; })));
  $('#contaFormula').oninput = conferirConta; $('#contaFormula').onchange = conferirConta; $('#contaSalvar').onclick = salvarConta;
  $('#sinAdd').onclick = () => { const ap = $('#sinAp').value.trim(), sg = $('#sinSig').value; if (!ap || ap.length > 100 || !sg) { toast('Escreva o apelido e escolha o que ele significa.'); return; } const n = sinMap(); if (!(ap in n) && Object.keys(n).length >= 200) { toast('Limite de 200 sinônimos atingido. Remova algum antes.'); return; } n[ap] = sg; store.set('raiox_sin', n); $('#sinAp').value = ''; renderSin(); };
  $('#bkBaixar').onclick = async () => { if (cargaP && lendo) { toast('Espere: terminando a leitura antes do backup.'); try { await cargaP; } catch (e) { /* segue */ } } baixar(new Blob([JSON.stringify(backupAtual())], { type: 'application/json' }), 'historico_RaioX_' + hojeISO() + '.json'); };   // F-99: só o cliente ativo
  $('#bkTodos').onclick = async () => {   // F-99 (V2.5): um arquivo com todos os clientes, cada um no formato do backup de um cliente
    if (restaurando) { toast('Espere terminar a restauração antes do backup.'); return; }   // F-117 (B-37)
    if (cargaP && lendo) { toast('Espere: terminando a leitura antes do backup.'); try { await cargaP; } catch (e) { /* segue */ } }
    if (montandoBk) return; montandoBk = true; lendo = true; cliRender();   // F-121 (B-39): a trava vale enquanto o arquivo é montado
    try { const cs = []; for (const c of CLIS.lista) cs.push({ nome: c.nome, cor: c.cor, backup: await backupDoCliente(c) }); baixar(new Blob([JSON.stringify({ app: 'raiox', formato: 2, todos: true, criado: new Date().toISOString(), clientes: cs })], { type: 'application/json' }), 'backup_todos_RaioX_' + hojeISO() + '.json'); } catch (e) { toast('Não consegui montar o backup de todos os clientes.'); } finally { lendo = false; montandoBk = false; cliRender(); }
  };
  $('#bkArq').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (ocupado()) return;   // F-115 (M-12): nem abre o arquivo durante a leitura ou a restauração
    if (f.size > LIM.backup) { toast('Backup grande demais (' + mb(f.size) + '; o limite é ' + mb(LIM.backup) + '). Nada foi alterado.'); return; }
    let o = null; try { o = JSON.parse(await f.text()); } catch (x) { o = null; }
    if (o && o.app === 'raiox' && Array.isArray(o.clientes)) { await restaurarTodos(o); return; }
    const b = validarBackup(o);
    if (!b) { toast('Esse arquivo não é um backup do Raio X (ou está com a estrutura errada). Nada foi alterado.'); return; }
    const alvo = CLI;
    const r = await perguntar('Restaurar backup', 'O backup tem ' + b.registros.length + ' registros. Vai para o cliente “' + CLI.nome + '” (os outros clientes não mudam). Somar aos dados atuais ou substituir tudo?', [{ t: 'Somar', v: 'somar', prim: true }, { t: 'Substituir', v: 'subst' }, { t: 'Cancelar', v: null }]);
    if (!r) return;
    if (ocupado() || CLI !== alvo) { if (CLI !== alvo) toast('O cliente aberto mudou durante a pergunta. Nada foi alterado.'); return; }   // F-115 (M-12): a trava e o cliente valem também depois da pergunta
    await aplicarBackup(b, r);
  };
  $('#apagarAprendeu').onclick = async () => {
    if (ocupado()) return; const alvo = CLI;   // F-115 (M-12)
    const r = await perguntar('Apagar o que aprendeu', 'Isso apaga o que o Raio X aprendeu com o uso do cliente “' + CLI.nome + '” e as regras que ele criou. Os registros e os outros clientes continuam. Apagar mesmo?', [{ t: 'Apagar', v: true, prim: true }, { t: 'Cancelar', v: null }]);
    if (!r) return;
    if (ocupado() || CLI !== alvo) { if (CLI !== alvo) toast('O cliente aberto mudou durante a pergunta. Nada foi alterado.'); return; }
    try { await zeraMemoria(); renderAprendeu(); toast('Apaguei o que aprendi com este cliente.'); } catch (e) { renderAprendeu(); toast('Não consegui apagar o que aprendi. Tente de novo.'); }
  };
  // F-99: o campo Cliente da Config é o nome do cliente ativo; mudar aqui renomeia (a memória e os dados ficam, D-154)
  $('#cfgCliente').addEventListener('input', () => { if (lendo || restaurando) return; const n = cliNome($('#cfgCliente').value); if (!cliErroNome(n, CLI)) { CLI.nome = n; cliSalvar(); cliRender(); } });
  $('#cfgCliente').addEventListener('change', () => { const i = $('#cfgCliente'), e = cliErroNome(cliNome(i.value), CLI); if (e) toast(e + ' O nome continua “' + CLI.nome + '”.'); i.value = CLI.nome; cfg.cliente = CLI.nome; salvaCfg(); topo(); });
  $('#apagarRecarregar').onclick = () => $('#apagarTudo').click();
  $('#apagarAparelho').onclick = cliApagarAparelho;
  $('#apagarTudo').onclick = async () => {
    if (lendo || restaurando) { toast('Espere terminar a leitura ou a restauração.'); return; }   // F-114 (M-11)
    const r = await perguntar('Apagar todos os dados', 'Isso apaga os ' + regs.length + ' registros do cliente “' + CLI.nome + '” neste aparelho (os outros clientes não mudam). Baixe um backup antes se quiser guardar. Apagar mesmo?', [{ t: 'Apagar', v: true, prim: true }, { t: 'Cancelar', v: null }]);
    if (!r) return; await IDB.clear(); await IDB.histClear(); hist = []; if (cliLegado(CLI)) await IDB.oldClear(); regs = []; mapa = new Map(); cacheSV.clear(); conjs = nulo(); salvaConjs(); acomp = nulo(); salvaAcomp(); meus = nulo(); salvaMeus(); contas = nulo(); salvaContas(); layouts = nulo(); salvaLay(); relG = nulo(); salvaRel(); let okMem = true; try { await zeraMemoria(); } catch (e) { okMem = false; } modoEd = false; F.conjunto = ''; render(); renderConfig(); toast(okMem ? 'Dados apagados.' : 'Dados apagados, mas não consegui apagar o que o Raio X aprendeu. Use "Apagar o que aprendeu".');
  };
}
// restaura um backup (já validado) no cliente ATIVO: 'somar' ou 'subst'; quieto = sem aviso no fim (backup de todos)
async function aplicarBackup(b, r, quieto) {
    cacheSV.clear();   // F-126 (B-1 da F-125): nada da 2ª volta anterior fica na memória da página
    if (r === 'subst') { await IDB.clear(); regs = []; mapa = new Map(); conjs = nulo(); fmts = nulo(); acomp = nulo(); meus = nulo(); contas = nulo(); layouts = nulo(); relG = nulo(); store.set('raiox_sin', {}); if (b.cfg) { cfg = cfgLimpa(b.cfg, cfg); const n = cliNome(cfg.cliente); if (n && !cliErroNome(n, CLI)) CLI.nome = n, cliSalvar(); cfg.cliente = CLI.nome; salvaCfg(); cliRender(); } }   // ⚖️ D-155: o nome do backup vale se nenhum outro cliente o usa
    let falhaMem = false;
    if (r === 'subst') { try { await zeraMemoria(b.memoria); } catch (e) { falhaMem = true; toast('Não consegui gravar o que o Raio X aprendeu (sem espaço no aparelho?).'); } } else if (b.memoria && memVazia(Core.memoria.uso())) { try { await Core.memoria.salvar(b.memoria); } catch (e) { falhaMem = true; } }   // E2: substituir troca a memória; somar só preenche se a atual está vazia
    Object.keys(b.conjs).forEach(k => { conjs[k] = b.conjs[k]; }); Object.keys(b.fmts).forEach(k => { fmts[k] = b.fmts[k]; }); Object.keys(b.acomp).forEach(k => { acomp[k] = b.acomp[k]; }); salvaAcomp(); let cheioR = false; { let tamR = JSON.stringify(relG).length; Object.keys(b.layout).forEach(k => { if (layouts[k]) return; if (Object.keys(layouts).length >= REL_MAX) { cheioR = true; return; } layouts[k] = b.layout[k]; }); salvaLay(); Object.keys(b.relatorio).forEach(k => { if (relG[k]) return; const t = JSON.stringify(b.relatorio[k]).length + k.length + 8; if (Object.keys(relG).length >= REL_MAX || tamR + t > REL_BYTES) { cheioR = true; return; } relG[k] = b.relatorio[k]; tamR += t; }); salvaRel(); }
    { let cheioM = false; Object.keys(b.meus).forEach(k => { const at = meus[k] || [], ch = at.map(x => JSON.stringify(x)); const l = at.slice(); b.meus[k].forEach(x => { const j = JSON.stringify(x); if (ch.indexOf(j) >= 0) return; if (l.length >= 50) { cheioM = true; return; } l.push(x); ch.push(j); }); meus[k] = l; }); if (cheioM) setTimeout(() => toast('Limite de 50 indicadores: alguns do backup ficaram de fora.'), 0); } salvaMeus(); { let cheioC = false; Object.keys(b.contas).forEach(k => { const at = (contas[k] || []).slice(), ks = new Set(at.map(x => Core.norm(x.nome))); b.contas[k].forEach(x => { const nk = Core.norm(x.nome); if (ks.has(nk)) return; if (at.length < 50) { at.push(x); ks.add(nk); } else cheioC = true; }); contas[k] = at; }); salvaContas(); if (cheioC) setTimeout(() => toast('Limite de 50 contas: algumas do backup ficaram de fora.'), 0); } { const sn = sinMap(); let cheio = false; Object.keys(b.sin).forEach(k => { if (k in sn || Object.keys(sn).length < 200) sn[k] = b.sin[k]; else cheio = true; }); store.set('raiox_sin', sn); if (cheio) setTimeout(() => toast('Limite de 200 sinônimos: alguns do backup ficaram de fora.'), 0); }
    const mud = []; b.registros.forEach(x => { const a = mapa.get(chave(x.conjunto, x.codigo)); if (!a) { regs.push(x); mapa.set(chave(x.conjunto, x.codigo), x); mud.push(x); } else { a.v = Core.juntar(a.v, x.v); mud.push(a); } });
    await IDB.put(mud); try { await histDoBackup(b.historico, r === 'subst'); } catch (e) { toast('Não consegui gravar o histórico do backup (sem espaço no aparelho?).'); }   // F-100
    salvaConjs(); store.set('raiox_fmt', fmts); F.conjunto = Object.keys(conjs)[0] || ''; iniciaCfgCampos(); topo(); render(); renderConfig(); const msg = (falhaMem ? ' Não consegui gravar o que o Raio X aprendeu (sem espaço no aparelho?).' : '') + (cheioR ? ' Limite de ' + REL_MAX + ' relatórios: alguns do backup ficaram de fora.' : ''); if (!quieto) toast('Backup restaurado.' + msg); return msg;
}
function iniciaCfgCampos() { $('#cfgCliente').value = cfg.cliente; $('#cfgArea').value = cfg.area; $('#cfgMeta').value = cfg.meta == null ? '' : cfg.meta; $('#cfgPrazo').value = cfg.prazoH; $('#cfgSin').value = cfg.sinonimos; $('#cfgCanc').value = cfg.cancelados || ''; }

/* ---------- V2 E5 (F-99): seletor "Cliente ▾", abas de cliente, novo, renomear, apagar, trocar e backups ---------- */
const backupAtual = () => ({ app: 'raiox', formato: 1, criado: new Date().toISOString(), cfg, fmts, conjs, acomp, sin: sinMap(), meus, contas, layout: layouts, relatorio: relG, memoria: Core.memoria.uso(), registros: regs, historico: histBackup() });
// backup (formato de um cliente) lido do aparelho; o ativo sai do que está em uso
async function backupDoCliente(c) {
  if (c === CLI) return backupAtual();
  const g = (k, d) => store.get(k, d, c), cf = cfgLimpa(g('gos_cfg', {}), CFG0); cf.cliente = c.nome;
  let mem = null; try { const m = await IDB.memGet(c.mem); mem = (m && m.uso) || null; } catch (e) { mem = null; }
  return { app: 'raiox', formato: 1, criado: new Date().toISOString(), cfg: cf, fmts: copiaNula(g('raiox_fmt', {})), conjs: copiaNula(g('raiox_conj', {})), acomp: acompLimpa(g('raiox_acomp', {})) || {}, sin: sinLimpo(g('raiox_sin', {})) || {}, meus: meusLimpo(g('raiox_meus', {})) || {}, contas: contasLimpo(g('raiox_contas', {})) || {}, layout: layoutsLimpo(g('raiox_layout', {}), true) || {}, relatorio: relatoriosLimpo(g('raiox_relatorio', {}), true) || {}, memoria: mem, registros: await IDB.all(c), historico: (await IDB.histAll(c)).map(l => ({ quando: l.quando, arquivo: l.arquivo, conjunto: l.conjunto, linhas: l.linhas })) };
}
const cliPorNome = (n, menos) => CLIS.lista.find(x => x !== menos && cliIgual(x.nome, n));
function cliErroNome(n, menos) {
  if (!n) return 'Escreva o nome do cliente.';
  if (n.length > CLI_NOME) return 'Nome longo demais (até ' + CLI_NOME + ' letras).';
  if (NOME_RUIM.test(n)) return 'O nome tem um caractere que não pode.';
  if (cliPorNome(n, menos)) return 'Já existe um cliente com esse nome.';
  return '';
}
function cliProxCor() { const us = CLIS.lista.map(x => x.cor); for (let i = 0; i < CLI_CORES.length; i++) if (us.indexOf(i) < 0) return i; return CLIS.lista.length % CLI_CORES.length; }
function cliRender() {
  const t = $('#cliAbas'); t.textContent = '';
  CLIS.lista.forEach(c => t.append(el('button', { type: 'button', role: 'tab', class: 'cliAba' + (c === CLI ? ' on' : ''), 'aria-selected': c === CLI ? 'true' : 'false', style: '--c:' + CLI_CORES[c.cor], text: c.nome, onclick: () => cliTrocar(c.id) })));
  $('#bkTodos').hidden = CLIS.lista.length < 2;
  t.querySelectorAll('button').forEach(b => { b.disabled = lendo || restaurando; }); $('#cliSel').disabled = lendo || restaurando; if (lendo || restaurando) cliMenu(false);
}
function cliMenu(abre) {
  const m = $('#cliMenu'), b = $('#cliSel'); if (abre == null) abre = m.hidden;
  m.hidden = !abre; b.setAttribute('aria-expanded', String(abre)); if (!abre) return;
  m.textContent = '';
  const item = (txt, fn, extra) => el('button', Object.assign({ type: 'button', role: 'menuitem', text: txt, onclick: () => { cliMenu(false); fn(); } }, extra || {}));
  CLIS.lista.forEach(c => m.append(item(c.nome, () => cliTrocar(c.id), { class: 'cliItem', style: '--c:' + CLI_CORES[c.cor], 'aria-current': c === CLI ? 'true' : 'false' })));
  m.append(el('hr'), item('+ Novo cliente', cliNovo), item('Renomear', cliRenomear), item('Apagar cliente', cliApagar));
  m.querySelector('button').focus();
}
// janela com um campo de nome; conferir(nome) devolve o erro ('' = pode); devolve o nome ou null
function cliJanela(tit, txt, okTxt, val, conferir) {
  return new Promise(ok => {
    const d = $('#dlgCli'), i = $('#cliCampo'), er = $('#cliErro'); let feito = false;
    const fim = v => { if (feito) return; feito = true; if (d.open) d.close(); ok(v); };
    $('#cliTit').textContent = tit; $('#cliTxt').textContent = txt; $('#cliOk').textContent = okTxt; i.value = val; er.hidden = true;
    $('#cliOk').onclick = () => { const n = cliNome(i.value), e = conferir(n); if (e) { er.textContent = e; er.hidden = false; i.focus(); return; } fim(n); };
    $('#cliCancela').onclick = () => fim(null); d.oncancel = () => fim(null);
    i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#cliOk').click(); } };
    document.body.append(d); d.showModal(); i.focus(); i.select();   // a janela aberta fica por último no documento (como a de perguntar)
  });
}
// tira do aparelho tudo o que é do cliente c (registros, chaves do localStorage, memória)
async function cliLimpaDados(c) { await IDB.clear(c); await IDB.histClear(c); if (cliLegado(c)) await IDB.oldClear(); await IDB.memDel(c.mem); CLI_LS.forEach(k => { try { localStorage.removeItem(cliK(k, c)); } catch (e) { /* segue */ } }); }
async function cliOcupado(id) {
  const c = { id };
  try { if (CLI_LS.some(k => localStorage.getItem(cliK(k, c)) !== null)) return true; } catch (e) { /* segue */ }
  return (await IDB.all(c)).length > 0 || (await IDB.histConta(c)) > 0 || (await IDB.memKeys()).indexOf('\u0001' + id) >= 0;
}
async function cliCria(nome) {
  if (CLIS.lista.length >= CLI_MAX) return null;
  let n = CLIS.seq + 1; while (await cliOcupado('c' + n)) n++;   // ⚖️ D-161 (B-29): nunca reaproveita um número que ainda tem dado no aparelho
  const c = { id: 'c' + n, nome, cor: cliProxCor(), mem: '' }; c.mem = '\u0001' + c.id;
  CLIS.seq = n; CLIS.lista.push(c); cliSalvar(); return c;
}
async function cliNovo() {
  if (CLIS.lista.length >= CLI_MAX) { toast('Limite de ' + CLI_MAX + ' clientes neste aparelho.'); return; }
  const n = await cliJanela('Novo cliente', 'Cada cliente (ou contrato) tem os seus relatórios, configurações, memória e backup. Ele começa vazio.', 'Criar', '', x => cliErroNome(x));
  if (!n) return;
  let c = null; try { c = await cliCria(n); } catch (e) { c = null; }
  if (!c) { toast('Não consegui criar o cliente.'); return; }
  await cliTrocar(c.id);
}
async function cliRenomear() {
  const n = await cliJanela('Renomear cliente', 'Os dados, a memória e o backup do cliente continuam os mesmos.', 'Salvar', CLI.nome, x => cliErroNome(x, CLI));
  if (!n) return;
  CLI.nome = n; cliSalvar(); cfg.cliente = n; salvaCfg(); $('#cfgCliente').value = n; topo(); cliRender();
}
async function cliApagar() {
  if (CLIS.lista.length < 2) { toast('É o único cliente. Para limpar os dados dele, use “Apagar todos os dados” na Config.'); return; }   // ⚖️ D-156
  const alvo = CLI;
  const n = await cliJanela('Apagar cliente', 'Isso apaga o cliente “' + alvo.nome + '” e tudo o que é dele neste aparelho (relatórios, configurações, memória). Os outros clientes não mudam. Baixe o backup antes se quiser guardar. Para confirmar, digite o nome do cliente.', 'Apagar', '', x => x === alvo.nome ? '' : 'O nome não confere. Digite “' + alvo.nome + '” para apagar.');
  if (!n || CLIS.lista.indexOf(alvo) < 0) return;
  try { await cliLimpaDados(alvo); } catch (e) { toast('Não consegui apagar os dados deste cliente. Ele continua na lista.'); return; }
  CLIS.lista = CLIS.lista.filter(x => x !== alvo); CLIS.ativo = CLIS.lista[0].id; cliSalvar();
  try { await IDB.memSobras(); } catch (e) { /* segue */ }   // F-113 (B-26): as memórias antigas de outros nomes também saem
  await cliTrocar(CLIS.ativo, true); toast('Cliente “' + alvo.nome + '” apagado.');
}
// ⚖️ D-160 (B-28): limpa o aparelho inteiro (todos os clientes, memórias e configurações), para quem vai entregar o aparelho; confirma digitando
const FRASE_TUDO = 'APAGAR TUDO';
async function cliApagarAparelho() {
  if (lendo || restaurando) { toast('Espere terminar a leitura ou a restauração.'); return; }
  const n = await cliJanela('Apagar tudo do aparelho', 'Isso apaga TODOS os clientes (' + CLIS.lista.length + ') com relatórios, configurações e memória, e deixa o aparelho como novo. Baixe o backup de todos antes se quiser guardar. Para confirmar, digite ' + FRASE_TUDO + '.', 'Apagar', '', x => x === FRASE_TUDO ? '' : 'A frase não confere. Digite ' + FRASE_TUDO + ' para apagar tudo.');
  if (!n) return;
  try {
    for (const c of CLIS.lista) await cliLimpaDados(c);
    await IDB.run('regcli', 'readwrite', st => st.clear()); await IDB.run('registros', 'readwrite', st => st.clear()); await IDB.oldClear(); await IDB.run('memoria', 'readwrite', st => st.clear()); await IDB.run('hist', 'readwrite', st => st.clear());
    Object.keys(localStorage).filter(k => /^(gos_cfg|raiox_(fmt|conj|acomp|meus|sin|contas|layout|relatorio))(@c\d+)?$/.test(k)).forEach(k => localStorage.removeItem(k));
  } catch (e) { toast('Não consegui apagar tudo. Tente de novo.'); return; }
  CLIS = { v: 1, seq: 1, ativo: 'c1', lista: [{ id: 'c1', nome: CLI_PADRAO, cor: 0, mem: '' }] }; CLI = CLIS.lista[0]; cliSalvar();
  await cliTrocar('c1', true); toast('O aparelho foi limpo.');
}
// troca de cliente sem recarregar a página (S6); uma troca de cada vez
let cliFila = Promise.resolve();
let restaurando = false;   // F-114 (M-11): true enquanto o "backup de todos" é restaurado (troca de cliente só por ele)
let montandoBk = false;
let lendo = false;   // F-113 (M-10): true enquanto um arquivo é lido; seletor e abas de cliente ficam travados
// F-115 (M-12, B-33): recusa com o aviso certo (leitura ou restauração) e diz que nada mudou
const ocupado = () => { if (!lendo && !restaurando) return false; toast('Espere terminar ' + (restaurando ? 'a restauração' : 'a leitura') + '. Nada foi alterado.'); return true; };

// devolve (promessa de) true se o cliente pedido ficou aberto, false se a troca foi recusada ou falhou (F-114, M-11); `interno` só para a restauração
function cliTrocar(id, forca, interno) {
  const p = cliFila.then(async () => {
    if (lendo || (restaurando && !interno)) { toast(lendo ? 'Espere terminar a leitura para trocar de cliente.' : 'Espere terminar a restauração para trocar de cliente.'); return false; }   // F-113 (M-10)
    const c = CLIS.lista.find(x => x.id === id); if (!c) return false; if (c === CLI && !forca) return true;
    CLI = c; CLIS.ativo = c.id; cliSalvar(); await cliCarregar(); return true;
  }).catch(() => { toast('Não consegui abrir os dados deste cliente.'); return false; });
  cliFila = p; return p;
}
// lê tudo do cliente ativo (localStorage + IndexedDB) e redesenha; nada do cliente anterior fica na tela
async function cliCarregar() {
  cfg = cfgLimpa(store.get('gos_cfg', {}), CFG0); cfg.cliente = CLI.nome;
  fmts = copiaNula(store.get('raiox_fmt', {})); conjs = copiaNula(store.get('raiox_conj', {})); acomp = acompLimpa(store.get('raiox_acomp', {})) || nulo();
  meus = meusLimpo(store.get('raiox_meus', {})) || nulo(); contas = contasLimpo(store.get('raiox_contas', {})) || nulo();
  layouts = layoutsLimpo(store.get('raiox_layout', {}), true) || nulo(); relG = relatoriosLimpo(store.get('raiox_relatorio', {}), true) || nulo();
  regs = []; mapa = new Map(); cacheSV.clear(); Core.memoria.definir(null); $('#status').textContent = '';   // F-113 (B-25); F-126 (B-1)
  document.querySelectorAll('.jan').forEach(j => j.remove()); $('#dock').textContent = '';
  modoEd = false; Object.keys(abaAb).forEach(k => { delete abaAb[k]; });
  Object.assign(F, { conjunto: '', per: 'tudo', mes: '', de: '', ate: '', cd: '', cat: '', val: '', q: '', tA: '', tB: '' }); mostrar = 50;
  ['#fQ', '#fMes', '#fDe', '#fAte'].forEach(q => { const i = $(q); if (i) i.value = ''; }); $('#fPer').value = 'tudo';
  $('#pedCard').hidden = true; if (relAberto) abas('painel');
  try { regs = (await IDB.all()).map(r => Object.assign(r, { v: copiaNula(r.v) })); } catch (e) { toast('Não consegui abrir os dados guardados neste aparelho.'); }
  regs.forEach(r => mapa.set(chave(r.conjunto, r.codigo), r));
  hist = []; histIndisp = false; try { hist = await IDB.histAll(); } catch (e) { histIndisp = true; toast('Não consegui abrir o histórico de alterações deste cliente.'); }   // F-100
  Object.keys(conjs).forEach(ordemAuto);   // V2.16: dados de antes também ganham a ordem automática (a manual fica)
  await carregaMemoria();
  F.conjunto = Object.keys(conjs).find(c => doConj(c).length) || '';
  iniciaCfgCampos(); topo(); cliRender(); render(); renderConfig();
}
// backup de todos: cliente de mesmo nome recebe os dados somados; os outros são criados (⚖️ D-155)
async function restaurarTodos(o) {
  if (lendo || restaurando) { toast('Espere terminar ' + (restaurando ? 'a restauração' : 'a leitura') + ' para restaurar. Nada foi alterado.'); return; }   // F-114 (M-11); F-115 (B-33): o aviso certo
  const lista = [];
  for (const x of o.clientes.slice(0, CLI_MAX + 1)) { const b = x && validarBackup(x.backup), n = x && cliNome(x.nome).slice(0, CLI_NOME); if (!b) { toast('Esse backup de todos tem um cliente com a estrutura errada. Nada foi alterado.'); return; } lista.push({ nome: cliNomeOk(n) ? n : '', b }); }
  // F-113 (B-24): nome inválido ganha "Cliente N" que não é de nenhum cliente daqui nem de outro do backup
  let nr0 = 0; lista.forEach(x => { if (x.nome) return; let nome; do { nome = 'Cliente ' + (++nr0); } while (cliPorNome(nome) || lista.some(y => y.nome && cliIgual(y.nome, nome))); x.nome = nome; });
  if (!lista.length || lista.length > CLI_MAX) { toast('Esse backup de todos está vazio ou tem clientes demais. Nada foi alterado.'); return; }
  const nr = lista.reduce((t, x) => t + x.b.registros.length, 0);
  const r = await perguntar('Restaurar backup de todos', 'O backup tem ' + lista.length + ' clientes e ' + nr + ' registros. Cliente com o mesmo nome de um que já existe aqui recebe os dados somados; os outros são criados. Continuar?', [{ t: 'Restaurar', v: true, prim: true }, { t: 'Cancelar', v: null }]);
  if (!r) return;
  if (lendo || restaurando) { toast('Espere terminar ' + (restaurando ? 'a restauração' : 'a leitura') + ' para restaurar. Nada foi alterado.'); return; }   // F-114 (M-11): a trava vale também depois da pergunta
  restaurando = true; cliRender();
  const volta = CLI.id; let avisos = '', fora = 0, parou = '', voltou = false;
  try {
    for (const x of lista) {
      let c = cliPorNome(x.nome); if (!c) { try { c = await cliCria(x.nome); } catch (e) { c = null; } }
      if (!c) { fora++; continue; }
      if (!(await cliTrocar(c.id, false, true)) || CLI !== c) { parou = 'não consegui abrir um dos clientes'; break; }   // F-114 (M-11): só grava se o cliente certo ficou aberto
      try { avisos += (await aplicarBackup(x.b, 'somar', true)) || ''; } catch (e) { parou = 'deu erro ao gravar o cliente “' + x.nome + '” (sem espaço no aparelho?)'; break; }   // F-115 (B-32)
    }
  } finally {   // F-115 (B-32): volta ao cliente de antes mesmo com erro, e só depois solta a trava
    try { voltou = await cliTrocar(volta, true, true); } catch (e) { voltou = false; }
    restaurando = false; cliRender();
  }
  const semVolta = voltou && CLI.id === volta ? '' : ' Não consegui voltar ao cliente de antes: escolha-o nas abas.';
  if (parou) { toast('A restauração parou: ' + parou + '. O que veio antes já foi gravado; o resto não.' + semVolta); return; }
  if (semVolta) { toast('Backup de todos restaurado.' + semVolta); return; }
  toast('Backup de todos restaurado.' + (fora ? ' ' + fora + ' cliente(s) ficaram de fora (limite de ' + CLI_MAX + ').' : '') + (avisos ? ' Alguns itens ficaram de fora por limite.' : ''));
}

/* ---------- partida ---------- */
const AJUDAS = [
  ['label.pick:has(#arquivo)', 'Carregar dados', 'Traz para o programa o arquivo que você tirou do seu sistema (planilha, CSV, JSON, XML, zip, PDF ou foto).', '1. Toque em Carregar relatório. 2. Escolha o arquivo. 3. Na primeira vez de cada tipo de arquivo, diga o que é cada coluna.', 'Um arquivo vendas.xlsx com uma linha por venda.'],
  ['#btnAcomp', 'O que acompanhar', 'Escolha quais números e gráficos aparecem no seu painel.', '1. Toque em O que acompanhar. 2. Marque os que quer. 3. Toque em Confirmar.', 'Marcar “Total de registros” e “Por Região”.'],
  ['#btnLay', 'Editar layout', 'Muda a ordem e o tamanho dos blocos do painel e cria abas.', '1. Toque em Editar layout. 2. Use as setas ou arraste os blocos. 3. Toque em Concluir edição.', 'Pôr o gráfico por região em primeiro lugar.'],
  ['#btnEntender', 'Entender este painel', 'Mostra, em palavras simples, de onde vem cada número do seu painel.', 'Toque no botão e leia a lista.', 'Total de registros: quantas linhas o arquivo tem.'],
  ['#fPed button.prim', 'Peça um indicador', 'Você escreve o número que quer e o programa monta o bloco para você.', '1. Escreva o pedido. 2. Toque em Pedir. 3. Veja a prévia e responda “É isso?”: Sim guarda no painel, Não deixa você corrigir.', 'soma de Valor por Cliente'],
  ['#filtros summary', 'Filtros', 'Mostra só um pedaço dos registros (um mês, uma região, uma palavra). Todos os números e o Excel seguem o filtro.', 'Toque em Filtros, escolha o que quer ver; para voltar a tudo, escolha “Tudo” e “(todos)”.', 'Período: Mês, outubro de 2026.'],
  ['#fPer', 'Período', 'Escolhe o intervalo de datas que vale para o painel.', 'Escolha Tudo, um Mês ou De–até.', 'De 01/10/2026 até 31/10/2026.'],
  ['#fCD', 'Campo de data', 'Quando há mais de uma data no relatório, diz qual delas manda no Período.', 'Escolha na lista.', 'Data da venda ou data da entrega.'],
  ['#fCat', 'Campo categoria', 'Escolhe a coluna que agrupa os registros em grupos que se repetem.', 'Escolha a coluna e depois o Valor.', 'Região.'],
  ['#fVal', 'Valor', 'Escolhe qual grupo da categoria você quer ver.', 'Escolha na lista (primeiro a categoria).', 'Região = Sul.'],
  ['#fQ', 'Buscar texto', 'Procura uma palavra em qualquer coluna e mostra só os registros que a têm.', 'Escreva a palavra.', 'Zeta.'],
  ['#kpis', 'Total, Mais antigo e Mais novo', 'Resumo do relatório: quantos registros há e as datas do primeiro e do último.', 'Toque num deles para ver os registros: todos, os do dia mais antigo ou os do dia mais novo.', 'Mais antigo: 03/01/2026.'],
  ['#maisReg', 'Mostrar mais', 'Mostra mais 100 registros na lista.', 'Toque no botão.', ''],
  ['#gerarXlsx', 'Gerar relatório', 'Monta um relatório pronto para ler, ajustar e exportar, com os mesmos filtros e período do painel.', '1. Ajuste os filtros. 2. Toque em Gerar relatório. 3. Leia, edite se quiser e toque em Exportar arquivo.', 'Capa, resumo, números principais e as partes do seu relatório.'],
  ['#relVoltar', 'Voltar ao painel', 'Sai do relatório e volta ao painel, do jeito que você deixou.', 'Toque no botão.', ''],
  ['#relEditar', 'Editar relatório', 'Liga a edição: você muda títulos e textos, escreve observações, esconde partes, muda a ordem e a forma do gráfico. Os números não mudam.', '1. Toque em Editar relatório. 2. Faça os ajustes. 3. Toque em Concluir edição; fica guardado neste aparelho.', 'Esconder uma parte que você não quer mostrar.'],
  ['#relExportar', 'Exportar arquivo', 'Gera o arquivo do relatório para guardar ou mandar.', '1. Toque em Exportar arquivo. 2. Escolha o formato. 3. Toque em Exportar.', 'RaioX_vendas_27-11-2026.xlsx'],
  ['#cfgLogo', 'Escolher logo', 'Põe a imagem da sua empresa no topo, na impressão e no Excel.', 'Toque em Escolher logo e ache a imagem no aparelho.', ''],
  ['#cliSel', 'Cliente', 'Separa os dados de cada cliente ou contrato: cada um tem a sua aba, de cor própria, com os seus relatórios, configurações, memória e backup.', '1. Toque em Cliente ▾. 2. Escolha + Novo cliente, Renomear ou Apagar cliente. 3. Toque numa aba para trocar de cliente.', 'Uma aba para o Contrato Norte e outra para o Contrato Sul.'],
  ['#bkBaixar', 'Baixar backup', 'Salva num arquivo tudo o que o programa guardou neste aparelho para o cliente aberto.', 'Toque em Baixar backup e guarde o arquivo num lugar seguro.', 'historico_RaioX_26-11-2026.json'],
  ['#apagarTudo', 'Apagar todos os dados', 'Limpa os relatórios guardados neste aparelho. Não tem volta sem um backup.', 'Faça um backup antes; depois toque e confirme.', ''],
  ['#apagarAparelho', 'Apagar tudo do aparelho', 'Apaga todos os clientes, relatórios, configurações e memória deste aparelho. Não tem volta sem um backup.', 'Baixe o backup de todos; toque, digite APAGAR TUDO e confirme.', ''],
  ['#cfTit', 'Conferir leitura', 'Quando o arquivo é um PDF ou uma foto, o programa lê o texto e você confere se ele acertou.', '1. Olhe a tabela; as células marcadas podem estar erradas. 2. Corrija o que precisar. 3. Toque em Confirmar.', 'Trocar “1O0,50” por “100,50”.'],
  ['#painelTit', 'Seu painel', 'Explica, bloco por bloco, o que cada número do seu painel conta.', 'Leia a lista e toque em Fechar.', ''],
  ['#acompTit', 'O que você quer acompanhar?', 'Lista tudo o que o programa sabe mostrar com os seus dados, com um exemplo de cada.', 'Marque o que quer e toque em Confirmar.', '']
];
const AJUDAS_CFG = {
  'Empresa e logo': ['Nome do cliente, área e logo que aparecem no topo, na impressão e no Excel. Ficam só neste aparelho.', 'Escreva nos campos e escolha a imagem.', 'Cliente: Padaria Sol; Área: Vendas.'],
  'Metas': ['A meta é a porcentagem que você quer atingir; o prazo diz quantas horas valem como “no prazo”.', 'Digite o número. Deixe a meta vazia se não quiser meta.', 'Meta 90% e prazo de 24 horas: o painel diz se 90% dos chamados foram resolvidos em até 24 horas.'],
  'Apelidos para o pedido escrito': ['Palavras suas que o programa passa a entender no “Peça um indicador”.', '1. Escreva o apelido. 2. Escolha o que ele significa. 3. Toque em Adicionar sinônimo.', 'Apelido “fat” significa Valor: “fat por cliente” vira soma de Valor por cliente.'],
  'Meus cálculos': ['Contas que você inventa com as colunas do relatório, como uma média ou a diferença entre duas datas.', '1. Dê um nome. 2. Escreva a conta, por exemplo soma(Valor) / quantidade(). 3. Veja a prévia e toque em Salvar conta.', 'Ticket médio = soma(Valor) / quantidade().'],
  'Palavras que significam a mesma coisa (para achar repetidos)': ['Ajuda o programa a achar registros repetidos que foram escritos de jeitos diferentes.', 'Escreva uma regra por linha, assim: av = avenida.', 'Com “av = avenida”, “Av. Brasil” e “Avenida Brasil” contam como parecidos.'],
  'Formatos lembrados': ['O programa lembra o que é cada coluna de um tipo de arquivo, para não perguntar de novo.', 'Para perguntar outra vez, toque em Esquecer ao lado do formato.', ''],
  'Backup e dados deste aparelho': ['Tudo fica só neste aparelho. O backup é uma cópia em arquivo, para guardar ou levar para outro aparelho.', 'Baixar backup salva a cópia do cliente aberto; Baixar backup de todos (com 2 clientes ou mais) leva todos num arquivo só; Restaurar backup traz de volta; Apagar todos os dados limpa o cliente aberto.', 'Faça um backup antes de trocar de celular.']
};
function iniciaAjudas() {
  AJUDAS.forEach(([sel, nome, oque, como, ex]) => { const e0 = document.querySelector(sel), e = e0 && (e0.closest('label') || e0); if (!e || (e.nextElementSibling && e.nextElementSibling.classList.contains('info'))) return; e.after(botaoInfo(nome, { oque, como, ex })); });
  document.querySelectorAll('#config .card > h3').forEach(h => { const d = AJUDAS_CFG[h.textContent.trim()]; if (d && !(h.nextElementSibling && h.nextElementSibling.classList.contains('info'))) h.after(botaoInfo(h.textContent.trim(), { oque: d[0], como: d[1], ex: d[2] })); });
}
iniciaAjudas();
matchMedia('(max-width:700px)').addEventListener('change', () => { if (F.conjunto && conjs[F.conjunto]) render(); });   // F-144: a composição do celular é outra
{ const ib = document.querySelector('header.top > .info'); if (ib) $('#ferr .cmd').prepend(ib); }   // F-144: o ⓘ do "Carregar dados" vai para a faixa de ferramentas (o topo fica como no modelo)
function abas(qual) { relAberto = false; relEd = false; $('#relatorio').hidden = true; $('#painel').hidden = qual !== 'painel'; $('#config').hidden = qual !== 'config'; marcaAba(qual); window.scrollTo(0, 0); }
// F-144 (arrumação do modelo): Painel / Relatório / Config são abas do topo; a faixa de ferramentas (O que acompanhar…) só aparece no Painel
function marcaAba(qual) { document.body.dataset.tela = qual; $('#tPainel').classList.toggle('on', qual === 'painel'); $('#tRel').classList.toggle('on', qual === 'rel'); $('#tConfig').classList.toggle('on', qual === 'config'); ['tPainel', 'tRel', 'tConfig'].forEach(i => $('#' + i).setAttribute('aria-selected', String($('#' + i).classList.contains('on')))); }
$('#cliSel').onclick = () => cliMenu();
$('#cliMenu').onkeydown = e => { if (e.key === 'Escape') { cliMenu(false); $('#cliSel').focus(); } };
document.addEventListener('click', e => { if (!$('#cliMenu').hidden && !e.target.closest('.cliSelW')) cliMenu(false); });
cliRender();
$('#tRel').onclick = () => { if (!F.conjunto || !conjs[F.conjunto] || !doConj(F.conjunto).length) { toast('Carregue os dados primeiro: o relatório sai deles.'); return; } abrirRel(); }; $('#tPainel').onclick = () => abas('painel'); $('#tConfig').onclick = () => { abas('config'); renderAprendeu(); };
// V2.9 (F-102): "Tirar fotos" — câmera traseira, fila com miniaturas e X, "+ Adicionar foto", "Ler as fotos" e Fechar
async function tirarFotos() {
  let st = null;
  try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch (e) { toast('Não consegui abrir a câmera. Use "Carregar dados" para escolher a foto.'); return; }
  const fotos = [], v = el('video', { autoplay: '', playsinline: '', muted: '', style: 'width:100%;max-height:45vh;background:#000' }), fila = el('div', { class: 'row', id: 'filaFotos' });
  v.srcObject = st; v.muted = true;
  const d = el('dialog', { class: 'dlg', 'aria-label': 'Tirar fotos' }), para = () => { st.getTracks().forEach(t => t.stop()); }, fecha = () => { para(); fotos.length = 0; d.close(); d.remove(); };
  const ler = el('button', { type: 'button', class: 'prim', text: 'Ler as fotos', disabled: '' });
  const mostra = () => { fila.textContent = ''; fotos.forEach((cv, i) => { const u = cv.mini || (cv.mini = cv.toDataURL('image/jpeg', 0.5)); fila.append(el('span', { class: 'foto' }, el('img', { src: u, alt: 'Foto ' + (i + 1), style: 'height:64px' }), el('button', { type: 'button', 'aria-label': 'Tirar a foto ' + (i + 1), text: 'X', onclick: () => { fotos.splice(i, 1); mostra(); } }))); }); ler.disabled = !fotos.length; };
  const tira = () => { if (fotos.length >= OCR.lim) { toast('Limite de 20 fotos.'); return; } const w0 = v.videoWidth || 640, h0 = v.videoHeight || 480, k = Math.min(1, OCR.min / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k), cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(v, 0, 0, w, h); /* revisão F-102 (M-1): reduzida ao tirar */ fotos.push(cv); mostra(); };
  ler.onclick = () => { if (lendo || restaurando) { toast('Espere terminar ' + (restaurando ? 'a restauração' : 'a leitura') + '.'); return; } para(); const lista = fotos.slice(); fotos.length = 0; d.close(); d.remove(); carregar([], lista); };   // revisão F-102 (B-2): não perde as fotos
  d.append(el('div', { class: 'row' }, el('h3', { text: 'Tirar fotos' }), el('button', { type: 'button', 'aria-label': 'Fechar', text: 'X', onclick: fecha })), v, fila,
    el('div', { class: 'row' }, el('button', { type: 'button', text: '+ Adicionar foto', onclick: tira }), ler));
  d.oncancel = () => { para(); d.remove(); }; window.addEventListener('pagehide', para, { once: true });   // revisão F-102 (B-1): a câmera nunca fica ligada
  try { document.body.append(d); d.showModal(); } catch (e) { para(); d.remove(); toast('Não consegui abrir a câmera.'); }
}
$('#tirarFotos').onclick = tirarFotos;
$('#arquivo').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) carregar(fs); };
$('#fConj').onchange = e => { $('#pedCard').hidden = true; F.conjunto = e.target.value; F.cat = F.val = F.cd = ''; mostrar = 50; render(); renderContas(); renderMontador(); };
$('#fPer').onchange = e => { F.per = e.target.value; render(); };
$('#fMes').oninput = e => { F.mes = e.target.value; render(); }; $('#fDe').oninput = e => { F.de = e.target.value; render(); }; $('#fAte').oninput = e => { F.ate = e.target.value; render(); };
$('#fCD').onchange = e => { F.cd = e.target.value; render(); }; $('#fCat').onchange = e => { F.cat = e.target.value; F.val = ''; render(); }; $('#fVal').onchange = e => { F.val = e.target.value; render(); };
$('#fQ').oninput = e => { F.q = e.target.value; mostrar = 50; render(); };
iniciaRel();
iniciaLay(); $('#btnAcomp').onclick = () => { if (F.conjunto) janelaAcomp(F.conjunto); };
$('#fPed').onsubmit = e => { e.preventDefault(); const f = $('#pedTxt').value.trim(); if (f && F.conjunto) abrirPedido(f, F.conjunto); };
$('#btnEntender').onclick = () => abrirPainel(F.conjunto);
$('#btnHist').onclick = $('#btnHist0').onclick = abrirHistorico;   // ⚖️ D-167: o botão também aparece no cliente sem dados (mostra que não há alterações)
$('#painelFechar').onclick = () => $('#dlgPainel').close();
$('#versao').textContent = 'Versão ' + VERSAO;
// F-90: selo de versão no canto de cima. Confere no próprio site (index.html) se há versão nova: igual = "✓ Versão mais recente";
// diferente = botão "Nova versão disponível: atualizar" (recarrega); sem internet = mostra a versão rodando e avisa que não conferiu.
let conferindoV = false;
async function conferirVersao() {
  const selo = $('#seloVersao'); if (!selo || conferindoV) return; conferindoV = true;
  const quando = 'Versão de ' + VERSAO_DATA;
  try {
    const r = await fetch('index.html?conferir=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('http');
    const m = /const VERSAO = "([0-9a-f]{6,40})"(?:, VERSAO_DATA = "([^"]{1,40})")?/.exec(await r.text());
    selo.textContent = '';
    if (m && m[1] !== VERSAO) selo.append(el('button', { type: 'button', class: 'prim', text: 'Nova versão disponível: atualizar', title: m[2] ? 'Versão de ' + m[2] : '', onclick: () => location.reload() }));
    else selo.textContent = '✓ Versão mais recente: ' + VERSAO_DATA;
  } catch (e) { selo.textContent = quando + ' · sem internet: não conferi se há versão nova'; }
  finally { conferindoV = false; }
}
conferirVersao(); window.addEventListener('online', conferirVersao); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') conferirVersao(); });
$('#sobreN').textContent = fmtI(Core.cerebro.familias().palavras);   // F-131: atribuição do OpenWordNet-PT (CC BY-SA 3.0)

(async function iniciar() {
  iniciaConfig(); topo();
  const vAnt = localStorage.getItem('raiox_ver'); if (vAnt && vAnt !== VERSAO) toast('Versão nova instalada'); try { localStorage.setItem('raiox_ver', VERSAO); } catch (e) { /* sem espaço: segue */ }
  if ('serviceWorker' in navigator) { const tinha = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {}); navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha) toast('Versão nova instalada'); }); }
  if (cliLegado(CLI)) { try { await migrar(); } catch (e) { toast('Não consegui abrir os dados guardados neste aparelho.'); } }   // o histórico de antes da v1 é do cliente 1
  await cliCarregar();
})();
