/* ===== Raio X do Relatório · núcleo genérico: leitura de CSV, tipos, tempo entre datas, semelhança de texto ===== */
var Core = (function () {
  function decode(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, ''); }
    catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }
  function t(s) { return (s == null ? '' : String(s)).replace(/\s+/g, ' ').trim(); }

  // CSV: separador ; , ou tab (o mais frequente nas primeiras linhas), aspas, quebras dentro de aspas
  function parseCSV(text) { var l = csvLeitor(text); l.passo(Infinity); return l.rows; }
  // V2.17 (F-116): o mesmo leitor em partes; passo(n) lê até n caracteres e devolve true ao terminar (a tela respira entre as partes)
  function csvLeitor(text) {
    var amostra = text.slice(0, 4000).split('\n').slice(0, 15).join('\n'), sep = ',', best = -1;
    [';', ',', '\t'].forEach(function (s) { var n = amostra.split(s).length - 1; if (n > best) { best = n; sep = s; } });
    var rows = [], row = [], cell = '', q = false, i = 0, n = text.length;
    var L = { rows: rows, pos: 0, total: n, passo: function (lim) {
      var c, fim = Math.min(n, i + lim);
      for (; i < fim; i++) {
        c = text[i];
        if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
        else if (c === '"') q = true;
        else if (c === sep) { row.push(cell); cell = ''; }
        else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
        else if (c !== '\r') cell += c;
      }
      L.pos = i;
      if (i < n) return false;
      if (cell !== '' || row.length) { row.push(cell); rows.push(row); row = []; cell = ''; }
      return true;
    } };
    return L;
  }
  // acha sozinho a linha do cabeçalho: a primeira com 2+ células, quase todas texto, seguida de linha preenchida
  function acharCabecalho(rows) {
    var cheio = function (r) { return (r || []).filter(function (x) { return t(x); }).length; };
    for (var i = 0; i < Math.min(40, rows.length - 1); i++) {
      var r = rows[i], n = cheio(r);
      if (n < 2) continue;
      var texto = r.filter(function (x) { x = t(x); return x && !/^[\d\s\/:.,-]+$/.test(x); }).length;
      if (texto >= Math.max(2, n * 0.7) && cheio(rows[i + 1]) >= 2) return i;
    }
    return -1;
  }
  function norm(x) { return (x || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function assinatura(hdr) { return hdr.map(norm).filter(Boolean).join('|'); }

  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  // data em vários jeitos -> texto padrão AAAA-MM-DDTHH:MM (ou '')
  function dataISO(v) {
    v = t(v); var m, d;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(v))) d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    else if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})(?:[ T,]+(\d{1,2}):(\d{2}))?/.exec(v))) { var y = +m[3]; if (y < 100) y += 2000; d = new Date(y, +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)); if (+m[2] > 12 || +m[1] > 31) return ''; }
    else return '';
    return isNaN(d) ? '' : iso(d);
  }
  // ⚖️ F-89: número fora do comum (não finito ou acima de 1e15, o que o Excel e a tela não guardam sem perder dígitos) não é número: null
  function numero(v) {
    v = t(v); if (!v) return null; var r = null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) r = parseFloat(v.replace(/\./g, '').replace(',', '.'));
    else if (/^-?\d+,\d+$/.test(v)) r = parseFloat(v.replace(',', '.'));
    else if (/^-?\d+(\.\d+)?$/.test(v)) r = parseFloat(v);
    return r !== null && isFinite(r) && Math.abs(r) < 1e15 ? r : null;
  }
  // palpite do tipo de cada coluna: codigo | data | numero | categoria | texto | ignorar
  function palpites(hdr, rows) {
    var out = hdr.map(function (h, j) {
      var vals = rows.slice(0, 200).map(function (r) { return t(r[j]); }).filter(Boolean);
      if (!vals.length) return 'ignorar';
      var k = vals.length, nd = vals.filter(function (v) { return dataISO(v); }).length, nn = vals.filter(function (v) { return numero(v) !== null; }).length;
      var dist = {}; vals.forEach(function (v) { dist[v] = 1; }); var nu = Object.keys(dist).length;
      if (nd >= k * 0.8) return 'data';
      if (nn >= k * 0.9 && nu > 20) return 'numero';
      if (nu <= Math.max(12, k * 0.15)) return 'categoria';
      return 'texto';
    });
    var ci = -1;
    hdr.forEach(function (h, j) { if (ci < 0 && /^(COD|CODIGO|ID|NUMERO|NUM|NR|N|PROTOCOLO|PEDIDO|CHAMADO|REGISTRO)\b/.test(norm(h)) && out[j] !== 'data') ci = j; });
    if (ci < 0) hdr.forEach(function (h, j) {
      if (ci >= 0 || out[j] === 'data' || out[j] === 'ignorar') return;
      var vs = rows.slice(0, 200).map(function (r) { return t(r[j]); }).filter(Boolean);
      var u = {}; vs.forEach(function (v) { u[v] = 1; }); if (vs.length > 5 && Object.keys(u).length === vs.length && out[j] !== 'texto') ci = j;
    });
    if (ci < 0) ci = 0;
    out[ci] = 'codigo';
    // situação: sugestão (não palpite): campo categoria cujo nome tem situa, status ou estado; a pessoa troca na tela de colunas
    hdr.forEach(function (h, j) { if (out[j] === 'categoria' && /(SITUA|STATUS|ESTADO)/.test(norm(h))) out[j] = 'situacao'; });
    return out;
  }

  // junta registros por código, campo a campo: campo vazio do novo não apaga o que já existe
  function juntar(velho, novo) {
    var v = Object.create(null), k;
    for (k in (velho || {})) v[k] = velho[k];
    for (k in novo) if (t(novo[k]) !== '') v[k] = novo[k];
    return v;
  }

  // ---- tempo entre duas datas ----
  var H = 3600000;
  var FAIXAS = ['Até 1 h', 'De 1 a 4 h', 'De 4 a 24 h', 'De 1 a 3 dias', 'De 3 a 7 dias', 'Mais de 7 dias'];
  function faixa(ms) { var h = ms / H; return h <= 1 ? 0 : h <= 4 ? 1 : h <= 24 ? 2 : h <= 72 ? 3 : h <= 168 ? 4 : 5; }
  function hm(ms) {
    if (ms == null || isNaN(ms)) return '—';
    var m = Math.round(ms / 60000), h = Math.floor(m / 60), mi = m % 60;
    if (m > 48 * 60) { var d = Math.floor(m / 1440), hh = Math.floor((m % 1440) / 60), mm = m % 60;   // F-143: acima de 48 h, em dias sem perder horas e minutos
      return d + ' dias' + (hh ? ' ' + hh + ' h' : '') + (mm ? ' ' + mm + ' min' : ''); }   // 317 h = "13 dias 5 h", 72 h = "3 dias"; até 48 h, em horas
    return h ? h + ' h ' + (mi < 10 ? '0' : '') + mi + ' min' : mi + ' min';
  }
  function mediana(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function pctDentro(durs, limiteMs) { return durs.length && limiteMs != null ? 100 * durs.filter(function (x) { return x <= limiteMs; }).length / durs.length : null; }
  function msISO(s) { var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : null; }
  // meta: acima da meta fica verde; senão "faltam X para a meta"
  function meta(pct, alvo) {
    if (pct == null) return { ok: false, txt: '' };
    if (alvo === null) return { ok: false, txt: '' };
    alvo = alvo === undefined ? 90 : alvo;
    return pct >= alvo ? { ok: true, txt: 'Acima da meta de ' + alvo + '%' } : { ok: false, txt: 'faltam ' + (Math.round((alvo - pct) * 10) / 10).toString().replace('.', ',') + ' pontos para a meta de ' + alvo + '%' };
  }

  // ---- semelhança de texto ----
  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    if (!m) return n; if (!n) return m;
    for (j = 0; j <= n; j++) d[j] = j;
    for (i = 1; i <= m; i++) { var prev = d[0]; d[0] = i; for (j = 1; j <= n; j++) { var tmp = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp; } }
    return d[n];
  }
  // 0 a 1; vale como "parecido" a partir de 0,8 (erro de digitação)
  function semelhanca(a, b) { a = norm(a); b = norm(b); var L = Math.max(a.length, b.length); return L ? 1 - lev(a, b) / L : 1; }
  function parecido(a, b, lim) { return semelhanca(a, b) >= (lim || 0.8); }
  function aplicaSinonimos(txt, sin) { var s = ' ' + norm(txt) + ' '; (sin || []).forEach(function (p) { if (p[0]) s = s.split(' ' + p[0] + ' ').join(' ' + p[1] + ' '); }); return s.trim(); }
  function lerSinonimos(texto) { return (texto || '').split('\n').map(function (l) { var p = l.split('='); return p.length === 2 ? [norm(p[0]), norm(p[1])] : null; }).filter(function (p) { return p && p[0] && p[1]; }); }

  // possíveis repetidos: registros com texto parecido; palavra rara pesa mais (log da raridade)
  function repetidos(lista, getTxt, sin, lim) {
    lim = lim || 0.6;
    var P = lista.map(function (o) { return aplicaSinonimos(getTxt(o), sin).split(' ').filter(function (w) { return w.length >= 3; }); });
    var df = {}; P.forEach(function (ws) { var u = {}; ws.forEach(function (w) { u[w.slice(0, 5)] = 1; }); Object.keys(u).forEach(function (k) { df[k] = (df[k] || 0) + 1; }); });
    var peso = function (w) { return Math.log((lista.length + 1) / (df[w.slice(0, 5)] || 1)) + 0.1; };
    var idx = {}; P.forEach(function (ws, i) { var u = {}; ws.forEach(function (w) { u[w.slice(0, 5)] = 1; }); Object.keys(u).forEach(function (k) { if (df[k] <= 40) (idx[k] = idx[k] || []).push(i); }); });
    var vistos = {}, pares = [];
    Object.keys(idx).forEach(function (k) {
      var l = idx[k];
      for (var x = 0; x < l.length; x++) for (var y = x + 1; y < l.length; y++) {
        var a = l[x], b = l[y], key = a + '_' + b; if (vistos[key]) continue; vistos[key] = 1;
        var sa = 0, sb = 0, ok = 0;
        P[a].forEach(function (w) { var p = peso(w); sa += p; if (P[b].some(function (z) { return z === w || (w.length > 3 && z.length > 3 && semelhanca(w, z) >= 0.8); })) ok += p; });
        P[b].forEach(function (w) { sb += peso(w); });
        var sc = Math.max(sa, sb) ? ok / Math.max(sa, sb) : 0;
        if (sc >= lim) pares.push([a, b, sc]);
      }
    });
    pares.sort(function (x, y) { return y[2] - x[2]; });
    return pares;
  }

  // ---- pedido escrito ("Peça um indicador"): separa a frase em medida, campo, agrupar, filtros e período; sem rede e sem IA ----
  var P_STOP = ' de do da dos das o a os as um uma uns umas e em no na nos nas ao aos para pra pelo pela pelos pelas com sem que foi foram ser sao esta estao tem teve houve me mostre mostra mostrar ver veja quero queria gostaria so soh somente apenas agrupado agrupada separado separada dividido dividida segundo conforme ate entre desde por cada este esse neste nesse qual quais ';
  var P_MED = [['quantidade', 'quantidade'], ['quanto', 'quantidade'], ['quanta', 'quantidade'], ['qtd', 'quantidade'], ['qtde', 'quantidade'], ['qte', 'quantidade'], ['contagem', 'quantidade'],
    ['soma', 'soma'], ['somar', 'soma'], ['some', 'soma'], ['somatorio', 'soma'], ['total', 'total'], ['totalizar', 'total'], ['media', 'media'], ['medio', 'media'], ['mediana', 'mediana'],
    ['minimo', 'minimo'], ['minima', 'minimo'], ['menor', 'minimo'], ['maximo', 'maximo'], ['maxima', 'maximo'], ['maior', 'maximo'],
    ['percentual', 'percentual'], ['porcentagem', 'percentual'], ['percentagem', 'percentual'], ['pct', 'percentual'], ['proporcao', 'percentual'], ['porcento', 'percentual'], ['%', 'percentual']];
  var P_SUBST = ' registro linha item ocorrencia caso resultado dado ';
  var P_MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function sing1(w) {
    if (w.length <= 3) return w;
    if (/oes$/.test(w) || /aes$/.test(w)) return w.slice(0, -3) + 'ao';
    if (/ais$/.test(w)) return w.slice(0, -3) + 'al';
    if (/eis$/.test(w)) return w.slice(0, -3) + 'el';
    if (/ns$/.test(w)) return w.slice(0, -2) + 'm';
    if (/(res|zes|ses)$/.test(w) && w.length > 4 || w === 'meses') return w.slice(0, -2);
    if (/s$/.test(w)) return w.slice(0, -1);
    return w;
  }
  function nz(s) { return norm(s).toLowerCase(); }
  function S(s) { return nz(s).split(' ').filter(Boolean).map(sing1).join(' '); }
  // razão de caracteres iguais (2·casados/total, como o SequenceMatcher); abaixo de 4 letras só vale igual
  function casados(a, b) {
    if (!a.length || !b.length) return 0;
    var bi = 0, bj = 0, bl = 0, i, j, k;
    for (i = 0; i < a.length; i++) for (j = 0; j < b.length; j++) { k = 0; while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k++; if (k > bl) { bl = k; bi = i; bj = j; } }
    return bl ? bl + casados(a.slice(0, bi), b.slice(0, bj)) + casados(a.slice(bi + bl), b.slice(bj + bl)) : 0;
  }
  function sim(a, b) { if (a === b) return 1; if (a.length < 4 || b.length < 4) return 0; if (2 * Math.min(a.length, b.length) / (a.length + b.length) < 0.8) return 0; return 2 * casados(a, b) / (a.length + b.length); }
  function p2n(n) { return (n < 10 ? '0' : '') + n; }
  function entender(frase, ctx) {
    frase = String(frase == null ? '' : frase).slice(0, 300); ctx = ctx || {};
    var campos = (ctx.campos || []).filter(function (k) { return k.t !== 'codigo' && k.t !== 'ignorar'; }), vals = Object.assign(Object.create(null), ctx.valores), sin = ctx.sin || {};
    var out = { medida: null, campo: null, agrupar: null, filtros: [], periodo: null, naoEntendi: [] };
    var H = ctx.hoje && /^\d{4}-\d{2}-\d{2}/.test(ctx.hoje) ? { a: +ctx.hoje.slice(0, 4), m: +ctx.hoje.slice(5, 7), d: +ctx.hoje.slice(8, 10) } : null;
    var tk = [], re = /\S+/g, mm;
    while ((mm = re.exec(frase))) { var raw = mm[0].replace(/^[("'“‘¿¡]+|[)"'”’,.;:!?]+$/g, ''); if (!raw) continue; tk.push({ raw: raw, ini: mm.index, fim: mm.index + mm[0].length, n: raw === '%' ? '%' : sing1(nz(raw)), ok: false, forca: null }); }
    var fld = campos.map(function (k) { return { ref: k, chave: S(k.n) }; });
    var vls = []; Object.keys(vals).forEach(function (c) { (Array.isArray(vals[c]) ? vals[c] : []).forEach(function (v) { var ch = S(v).slice(0, 60); if (ch) vls.push({ campo: c, valor: v, chave: ch }); }); });
    function conhecida(n) { return P_STOP.indexOf(' ' + n + ' ') >= 0 || P_MED.some(function (x) { return x[0] === n; }) || fld.some(function (f) { return f.chave === n; }) || vls.some(function (v) { return v.chave === n; }); }
    // sinônimos (raiox_sin): apelido -> medida ou campo (ou valor)
    var sinL = Object.keys(sin).map(function (a) { return [S(a).split(' '), String(sin[a])]; }).filter(function (p) { return p[0][0]; }).sort(function (a, b) { return b[0].length - a[0].length; });
    sinL.forEach(function (p) {
      for (var i = 0; i + p[0].length <= tk.length; i++) {
        if (tk[i].ok || tk[i].forca || !p[0].every(function (w, j) { return !tk[i + j].ok && !tk[i + j].forca && tk[i + j].n === w; })) continue;
        var al = S(p[1]), f = null, md = P_MED.filter(function (x) { return x[0] === al; })[0];
        if (md) f = { t: 'med', m: md[1] }; else { var fc = fld.filter(function (x) { return x.chave === al; })[0]; if (fc) f = { t: 'campo', ref: fc.ref }; else { var vv = vls.filter(function (x) { return x.chave === al; })[0]; if (vv) f = { t: 'val', campo: vv.campo, valor: vv.valor }; } }
        if (!f) continue;
        tk[i].forca = f; for (var j = 1; j < p[0].length; j++) tk[i + j].ok = true;
      }
    });
    // ---- período (antes do resto: "este mês", "mês passado", datas...) ----
    function validD(a, m, d) { var x = new Date(a, m - 1, d); return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === d; }
    function isoD(a, m, d) { return a + '-' + p2n(m) + '-' + p2n(d); }
    function addDias(iso, n) { var x = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n); return x.getFullYear() + '-' + p2n(x.getMonth() + 1) + '-' + p2n(x.getDate()); }
    function dataDe(raw) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw); if (m) return validD(+m[1], +m[2], +m[3]) ? isoD(+m[1], +m[2], +m[3]) : null;
      m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?$/.exec(raw); if (!m) return null;
      var a = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : (H ? H.a : null); if (a == null) return null;
      return validD(a, +m[2], +m[1]) ? isoD(a, +m[2], +m[1]) : null;
    }
    var hojeISO = H ? isoD(H.a, H.m, H.d) : null;
    function anoDoMes(mes) { var a = null; (ctx.meses || []).forEach(function (k) { if (+k.slice(5, 7) === mes && (a == null || +k.slice(0, 4) > a)) a = +k.slice(0, 4); }); return a != null ? a : (H ? H.a : null); }
    function setP(p, ids) { if (out.periodo || !p) return false; out.periodo = p; ids.forEach(function (j) { tk[j].ok = true; }); return true; }
    function livre(i) { return i < tk.length && !tk[i].ok && !tk[i].forca; }
    for (var i = 0; i < tk.length; i++) {
      if (!livre(i)) continue;
      var r = tk[i].raw, n = tk[i].n, m2, d1 = dataDe(r), prev = i > 0 && !tk[i - 1].ok ? tk[i - 1].n : '', nx = livre(i + 1) ? tk[i + 1].n : '';
      if ((m2 = /^(\d{1,2})\/(\d{4})$/.exec(r))) { if (+m2[1] >= 1 && +m2[1] <= 12) setP({ tipo: 'mes', mes: +m2[1], ano: +m2[2] }, [i]); continue; }
      if (d1) {
        if (livre(i + 2) && /^(a|ate|e|ao|-)$/.test(nx) && dataDe(tk[i + 2].raw)) { var d2 = dataDe(tk[i + 2].raw), de = d1, ate = d2; if (de > ate) { de = d2; ate = d1; } setP({ tipo: 'intervalo', de: de, ate: ate }, [i, i + 1, i + 2]); }
        else setP({ tipo: 'intervalo', de: d1, ate: d1 }, [i]);
        continue;
      }
      if (n === 'hoje' && hojeISO) { setP({ tipo: 'intervalo', de: hojeISO, ate: hojeISO }, [i]); continue; }
      if (n === 'ontem' && hojeISO) { var o = addDias(hojeISO, -1); setP({ tipo: 'intervalo', de: o, ate: o }, [i]); continue; }
      if (/^(19|20)\d\d$/.test(r) && !(i > 0 && P_MESES.indexOf(prev) >= 0)) { setP({ tipo: 'ano', ano: +r }, [i]); continue; }
      if ((n === 'mes' || n === 'ano') && prev !== 'por' && prev !== 'cada') {
        var rel = /^(este|esse|neste|nesse)$/.test(prev) || /^(atual|corrente)$/.test(nx) ? 0 : /^(passado|anterior)$/.test(nx) || prev === 'ultimo' ? -1 : null;
        if (rel != null && H) {
          var ids = [i]; if (/^(este|esse|neste|nesse|ultimo)$/.test(prev)) ids.push(i - 1); if (/^(atual|corrente|passado|anterior)$/.test(nx)) ids.push(i + 1);
          if (ids.every(function (j) { return !tk[j].ok; })) {
            if (n === 'ano') setP({ tipo: 'ano', ano: H.a + rel }, ids);
            else { var mes = H.m + rel, ano = H.a; if (mes < 1) { mes = 12; ano--; } setP({ tipo: 'mes', mes: mes, ano: ano }, ids); }
          }
        }
        continue;
      }
      if (n === 'ultimo' && livre(i + 1) && /^\d+$/.test(tk[i + 1].raw) && livre(i + 2) && tk[i + 2].n === 'dia' && hojeISO) { setP({ tipo: 'intervalo', de: addDias(hojeISO, -(+tk[i + 1].raw)), ate: hojeISO }, [i, i + 1, i + 2]); continue; }
      var im = P_MESES.indexOf(n), simM = 1;
      if (im < 0 && n.length >= 5 && !conhecida(n) && !/\d/.test(n)) {
        var best = 0.8, cnt = 0; P_MESES.forEach(function (x, j) { var s = sim(n, x); if (s > best + 1e-9) { best = s; im = j; cnt = 1; } else if (s >= best - 1e-9 && s >= 0.8 && j !== im) cnt++; }); if (cnt !== 1) im = -1;
      }
      if (im >= 0) {
        var ids2 = [i], ano2 = null;
        if (livre(i + 1) && tk[i + 1].n === 'de' && livre(i + 2) && /^(19|20)\d\d$/.test(tk[i + 2].raw)) { ano2 = +tk[i + 2].raw; ids2.push(i + 1, i + 2); }
        else if (livre(i + 1) && /^(19|20)\d\d$/.test(tk[i + 1].raw)) { ano2 = +tk[i + 1].raw; ids2.push(i + 1); }
        if (ano2 == null) ano2 = anoDoMes(im + 1);
        if (ano2 != null) setP({ tipo: 'mes', mes: im + 1, ano: ano2 }, ids2);
      }
    }
    // ---- medida, campo, agrupar e filtros ----
    function achar(i, lista, getCh, maxw) {
      var best = { s: 0, n: 0, ref: null };
      for (var w = Math.min(maxw, tk.length - i); w >= 1; w--) {
        var ok = true, gs = []; for (var j = 0; j < w; j++) { if (!livre(i + j)) { ok = false; break; } gs.push(tk[i + j].n); } if (!ok) continue;
        var g = gs.join(' ');
        lista.forEach(function (x) { var s = sim(g, getCh(x)); if (s >= 0.8 && s > best.s) best = { s: s, n: w, ref: x }; });
      }
      return best;
    }
    var porProx = false, aposQuant = false, total = false, unk = [];
    function marca(i, w) { for (var j = 0; j < w; j++) tk[i + j].ok = true; }
    function filtra(campo, valor) { if (!out.filtros.some(function (f) { return f.campo === campo && f.valor === valor; })) out.filtros.push({ campo: campo, valor: valor }); }
    function setMed(m) { if (m === 'total') { total = true; return; } if (!out.medida) out.medida = m; }
    for (i = 0; i < tk.length; i++) {
      var t = tk[i]; if (t.ok) continue;
      var cls = null;
      if (t.forca) { cls = t.forca; t.ok = true; }
      else if (t.n === 'por' || t.n === 'cada') { t.ok = true; porProx = true; continue; }
      else if (P_STOP.indexOf(' ' + t.n + ' ') >= 0 && !fld.some(function (f) { return f.chave === t.n; }) && !vls.some(function (v) { return v.chave === t.n; }) && achar(i, vls, function (x) { return x.chave; }, 4).n < 2 && achar(i, fld, function (x) { return x.chave; }, 4).n < 2) { t.ok = true; continue; }
      if (!cls) {
        if (t.n === 'numero' && i + 1 < tk.length && tk[i + 1].n === 'de' && !fld.some(function (f) { return f.chave === 'numero'; })) { marca(i, 2); setMed('quantidade'); aposQuant = true; porProx = false; continue; }
        if ((t.n === 'mes' || /^mensal/.test(t.n)) && (porProx || /^mensal/.test(t.n))) { t.ok = true; if (!out.agrupar) out.agrupar = 'mês'; porProx = false; aposQuant = false; continue; }
        var med = { s: 0, m: null }; P_MED.forEach(function (x) { var s = sim(t.n, x[0]); if (s > med.s && s >= 0.8) med = { s: s, m: x[1] }; });
        var fc = achar(i, fld, function (x) { return x.chave; }, 4);
        if (!fc.n) { // palavra distintiva de um único campo de nome composto
          var hit = fld.filter(function (f) { return f.chave.indexOf(' ') > 0 && f.chave.split(' ').some(function (w) { return w.length >= 4 && w === t.n; }); }); if (hit.length === 1) fc = { s: 0.9, n: 1, ref: hit[0] };
        }
        var vc = achar(i, vls, function (x) { return x.chave; }, 4);
        if (med.m && med.s >= fc.s && med.s >= vc.s) cls = { t: 'med', m: med.m, w: 1 };
        else if (fc.n && fc.s >= vc.s) cls = { t: 'campo', ref: fc.ref.ref, w: fc.n };
        else if (vc.n) cls = { t: 'val', campo: vc.ref.campo, valor: vc.ref.valor, w: vc.n };
        if (cls) marca(i, cls.w); else if (P_SUBST.indexOf(' ' + t.n + ' ') >= 0 || aposQuant) { t.ok = true; aposQuant = false; continue; } else { unk.push(i); porProx = false; continue; }
      }
      var por = porProx; porProx = false; aposQuant = false;
      if (cls.t === 'med') { setMed(cls.m); if (cls.m === 'quantidade') aposQuant = true; }
      else if (cls.t === 'val') filtra(cls.campo, cls.valor);
      else {
        var k = cls.ref, w2 = cls.w || 1;
        var falha = function () { for (var q0 = i; q0 < i + w2; q0++) unk.push(q0); };
        if (por) { if (k.t === 'data') { if (!out.agrupar) out.agrupar = 'mês'; } else if (k.t !== 'numero' && !out.agrupar) out.agrupar = k.n; else falha(); }
        else if (k.t === 'numero') { if (!out.campo) out.campo = k.n; }
        else if (k.t === 'data') { /* menção ao campo de data: nada a fazer */ }
        else {
          var j2 = i + w2; while (j2 < tk.length && !tk[j2].ok && /^(de|do|da|igual|e|=)$/.test(tk[j2].n) && j2 - (i + w2) < 2) j2++;
          var lv = (Array.isArray(vals[k.n]) ? vals[k.n] : []).map(function (v) { return { campo: k.n, valor: v, chave: S(v) }; }), vm = j2 < tk.length ? achar(j2, lv, function (x) { return x.chave; }, 4) : { n: 0 };
          if (vm.n) { for (var q = i + w2; q < j2 + vm.n; q++) tk[q].ok = true; filtra(k.n, vm.ref.valor); }
          else falha();
        }
      }
    }
    if (!out.medida && total) out.medida = out.campo ? 'soma' : 'quantidade';
    if (!out.medida && out.campo) out.medida = 'soma';
    // trechos não entendidos: palavras soltas (e as palavrinhas entre elas) viram um trecho só, com o texto original da frase
    var unkSet = {}; unk.forEach(function (j) { unkSet[j] = 1; });
    var j3 = 0; while (j3 < tk.length) {
      if (!unkSet[j3]) { j3++; continue; }
      var fim = j3, k3 = j3 + 1; while (k3 < tk.length) { if (unkSet[k3]) fim = k3; else if (P_STOP.indexOf(' ' + tk[k3].n + ' ') < 0) break; k3++; }
      out.naoEntendi.push(frase.slice(tk[j3].ini, tk[fim].fim).replace(/[,.;:!?]+$/, '')); j3 = fim + 1;
    }
    if (!out.medida && !out.campo && !out.agrupar && !out.filtros.length && !out.periodo && out.naoEntendi.length) out.naoEntendi = [frase.trim().replace(/[,.;:!?]+$/, '')];   // nada entendido: a frase inteira é o trecho
    return out;
  }

  // ---- etapa 5: contas personalizadas (interpretador próprio; nunca eval/Function) ----
  var FUNC = { quantidade: [0, 0, 1], soma: [1, 1, 1], media: [1, 1, 1], mediana: [1, 1, 1], distintos: [1, 1, 1], dias: [2, 2, 1], diastipico: [2, 2, 1] };   // F-155: diastipico = valor típico (mediana) dos dias entre duas datas   // nome: [mín campos, máx campos, aceita filtro]
  // F-117: troca o nome de uma coluna dentro de uma conta; usa o mesmo corte em pedaços da fórmula. Nome de função (palavra seguida de "(")
  // e valor de filtro (o que vem depois de "=") não mudam.
  function trocaCampoFormula(txt, de, para) {
    txt = String(txt == null ? '' : txt); var s = txt, i = 0, m, out = '', ant = null, alvo = norm(de), pedacos = [];
    while (i < s.length) {
      var c = s[i], ini = i, k, v = null;
      if (/\s/.test(c)) { i++; continue; }
      if ((m = /^\d+(\.\d+)?/.exec(s.slice(i)))) { i += m[0].length; k = 'n'; }
      else if ((m = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(s.slice(i)))) { i += m[0].length; k = 'id'; v = m[0]; }
      else if (c === '"' || c === '“' || c === '”') { var j = s.slice(i + 1).search(/["“”]/); if (j < 0) return txt; v = s.slice(i + 1, i + 1 + j); i += j + 2; k = 'str'; }
      else { i++; k = c; }
      pedacos.push({ k: k, v: v, ini: ini, fim: i });
    }
    var pos = 0;
    pedacos.forEach(function (t, n) {
      out += s.slice(pos, t.ini); pos = t.fim;
      var prox = pedacos[n + 1], ante = pedacos[n - 1];
      var troca = (t.k === 'id' || t.k === 'str') && !(t.k === 'id' && prox && prox.k === '(') && !(ante && ante.k === '=') && norm(t.v) === alvo;
      out += troca ? '"' + para + '"' : s.slice(t.ini, t.fim);
    });
    return out + s.slice(pos);
  }
  function compilaFormula(txt, campos) {
    txt = String(txt == null ? '' : txt);
    if (!txt.trim()) return { ok: false, erro: 'escreva a fórmula' };
    if (txt.length > 300) return { ok: false, erro: 'a fórmula passa de 300 caracteres' };
    var mapa = Object.create(null), nomes = [];
    (campos || []).forEach(function (k) { if (k.t === 'ignorar') return; mapa[norm(k.n)] = k.n; nomes.push(k.n); });
    var tk = [], i = 0, m, s = txt;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if ((m = /^\d+(\.\d+)?/.exec(s.slice(i)))) { tk.push({ k: 'n', v: parseFloat(m[0]), raw: m[0] }); i += m[0].length; continue; }
      if ((m = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(s.slice(i)))) { tk.push({ k: 'id', v: m[0], raw: m[0] }); i += m[0].length; continue; }
      if (c === '"' || c === '“' || c === '”') { var j = s.slice(i + 1).search(/["“”]/); if (j < 0) return { ok: false, erro: 'falta fechar as aspas' }; tk.push({ k: 'str', v: s.slice(i + 1, i + 1 + j), raw: s.slice(i, i + j + 2) }); i += j + 2; continue; }
      if ('+-*/(),='.indexOf(c) >= 0) { tk.push({ k: c, raw: c }); i++; continue; }
      return { ok: false, erro: "não entendi '" + c + "' na fórmula" };
    }
    var p = 0, prof = 0;
    function campo(t) {
      if (!t || (t.k !== 'id' && t.k !== 'str')) throw new Error('esperava o nome de um campo');
      var n = mapa[norm(t.v)]; if (n) return n;
      var best = null, bs = 0.6; nomes.forEach(function (x) { var sm = semelhanca(t.v, x); if (sm >= bs) { bs = sm; best = x; } });
      throw new Error("campo '" + t.v + "' não existe" + (best ? "; você quis dizer '" + best.toLowerCase() + "'?" : ''));
    }
    function filtro(g) {
      if (g.length !== 3 || g[1].k !== '=' || (g[2].k !== 'id' && g[2].k !== 'str' && g[2].k !== 'n')) throw new Error('o filtro deve ser no formato campo = valor');
      return { campo: campo(g[0]), valor: g[2].k === 'n' ? g[2].raw : g[2].v };
    }
    function chamada(nome) {
      var f = FUNC[nome]; p++; var grupos = [[]], dep = 0, fechou = false;
      while (p < tk.length) {
        var t = tk[p];
        if (t.k === '(') dep++;
        if (t.k === ')') { if (!dep) { fechou = true; break; } dep--; }
        if (t.k === ',' && !dep) grupos.push([]); else grupos[grupos.length - 1].push(t);
        p++;
      }
      if (!fechou) throw new Error('falta fechar o parêntese'); p++;
      if (grupos.length === 1 && !grupos[0].length) grupos = [];
      var nf = grupos.length - f[1];
      if (grupos.length < f[0] || grupos.length > f[1] + f[2]) throw new Error("a função '" + nome + "' pede " + (f[1] ? f[1] + ' campo' + (f[1] > 1 ? 's' : '') : 'nenhum campo') + (f[2] ? ' e, se quiser, um filtro' : ''));
      var no = { t: 'f', nome: nome, campos: grupos.slice(0, f[1]).map(function (g) { if (g.length !== 1) throw new Error('esperava o nome de um campo'); return campo(g[0]); }), filtro: null };
      if (nf > 0) no.filtro = filtro(grupos[f[1]]);
      return no;
    }
    function prim() {
      var t = tk[p]; if (!t) throw new Error('a fórmula termina antes da hora');
      if (t.k === 'n') { p++; return { t: 'n', v: t.v }; }
      if (t.k === '(') { if (++prof > 40) throw new Error('fórmula complicada demais'); p++; var e = soma(); if (!tk[p] || tk[p].k !== ')') throw new Error('falta fechar o parêntese'); p++; prof--; return e; }
      if (t.k === 'id' && tk[p + 1] && tk[p + 1].k === '(') {
        var nome = norm(t.v).toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(FUNC, nome)) throw new Error("função '" + t.v + "' não existe");
        p++; return chamada(nome);
      }
      if (t.k === ')') throw new Error('parêntese fechado sem abrir');
      throw new Error("não entendi '" + t.raw + "' na fórmula");
    }
    function un() { var t = tk[p]; if (t && t.k === '-') { if (++prof > 40) throw new Error('fórmula complicada demais'); p++; var a = un(); prof--; return { t: 'neg', a: a }; } return prim(); }
    function prod() { var a = un(); while (tk[p] && (tk[p].k === '*' || tk[p].k === '/')) { var o = tk[p++].k; a = { t: 'op', o: o, a: a, b: un() }; } return a; }
    function soma() { var a = prod(); while (tk[p] && (tk[p].k === '+' || tk[p].k === '-')) { var o = tk[p++].k; a = { t: 'op', o: o, a: a, b: prod() }; } return a; }
    try {
      var ast = soma();
      if (p < tk.length) throw new Error(tk[p].k === ')' ? 'parêntese fechado sem abrir' : "não entendi '" + tk[p].raw + "' na fórmula");
      return { ok: true, ast: ast };
    } catch (e) { return { ok: false, erro: (e instanceof RangeError || /recursion|call stack/i.test(String(e.message))) ? 'fórmula complicada demais' : e.message }; }
  }
  // lista = registros; get(registro, campo) -> texto. Devolve número ou null ("sem dados").
  function avaliaFormula(ast, lista, get) {
    function sel(no) { if (!no.filtro) return lista; var v = norm(no.filtro.valor); return lista.filter(function (r) { return norm(get(r, no.filtro.campo)) === v; }); }
    function ms(v) { var x = msISO(v); if (x != null) return x; var d = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return d ? new Date(+d[1], +d[2] - 1, +d[3]).getTime() : null; }
    function nums(L, f) { return L.map(function (r) { return numero(get(r, f)); }).filter(function (x) { return x != null && isFinite(x); }); }
    function ev(n) {
      if (n.t === 'n') return n.v;
      if (n.t === 'neg') { var a0 = ev(n.a); return a0 == null ? null : -a0; }
      if (n.t === 'op') {
        var a = ev(n.a), b = ev(n.b); if (a == null || b == null) return null;
        var r = n.o === '+' ? a + b : n.o === '-' ? a - b : n.o === '*' ? a * b : (b === 0 ? null : a / b);
        return r != null && isFinite(r) ? r : null;
      }
      var L = sel(n), v;
      if (n.nome === 'quantidade') return L.length;
      if (n.nome === 'distintos') { var u = Object.create(null), q = 0; L.forEach(function (r) { var x = String(get(r, n.campos[0]) || '').trim(); if (x && !u[norm(x)]) { u[norm(x)] = 1; q++; } }); return q; }
      if (n.nome === 'diastipico') { var dt = []; L.forEach(function (r) { var d1 = ms(get(r, n.campos[0])), d2 = ms(get(r, n.campos[1])); if (d1 != null && d2 != null) dt.push((d2 - d1) / 86400000); }); return dt.length ? mediana(dt) : null; }
      if (n.nome === 'dias') { var ds = []; L.forEach(function (r) { var d1 = ms(get(r, n.campos[0])), d2 = ms(get(r, n.campos[1])); if (d1 != null && d2 != null) ds.push((d2 - d1) / 86400000); }); return ds.length ? ds.reduce(function (x, y) { return x + y; }, 0) / ds.length : null; }
      v = nums(L, n.campos[0]); if (!v.length) return null;
      if (n.nome === 'mediana') return mediana(v);
      var sm = v.reduce(function (x, y) { return x + y; }, 0); return n.nome === 'soma' ? sm : sm / v.length;
    }
    var out = ev(ast); return out != null && isFinite(out) ? out : null;
  }

  // PDF com texto (etapa 7b): paginas = [[{x, y, w, h, t}]] (pedaços de texto com posição) -> {rows, baixas:[[linha, coluna]]} ou null (R-124).
  // rows[0] é o cabeçalho; baixas indexa rows (0 = cabeçalho). Linha = mesmo y (± metade do corpo); coluna = x de início (± 6 pt).
  function tabelaPdf(paginas, maxLin) {
    maxLin = maxLin || 20000;
    var cortado = false, linhas = [], totItens = 0; // por página: [[{x, t}]] (células já coladas)
    paginas.forEach(function (itens) {
      if (totItens > 400000) return; totItens += itens.length; itens = itens.length > 100000 ? itens.slice(0, 100000) : itens;   // teto de pedaços de texto
      var its = itens.filter(function (i) { return t(i.t); }).sort(function (a, b) { return b.y - a.y; }), ls = [];
      its.forEach(function (i) { var l = ls[ls.length - 1]; if (l && Math.abs(l.y - i.y) <= (l.h || 10) / 2) l.its.push(i); else ls.push({ y: i.y, h: i.h, its: [i] }); });
      linhas.push(ls.map(function (l) {
        var it = l.its.sort(function (a, b) { return a.x - b.x; }), nc = 0, nw = 0;
        it.forEach(function (i) { nc += t(i.t).length; nw += i.w; });
        var cw = nc ? nw / nc : 5, cel = [];
        it.forEach(function (i) {
          var c = cel[cel.length - 1], gap = c ? i.x - c.fim : 0;
          if (c && gap < 1.5 * cw) { c.t += (gap > 0.15 * cw && !/\s$/.test(c.t) && !/^\s/.test(i.t) ? ' ' : '') + i.t; c.fim = i.x + i.w; }
          else cel.push({ x: i.x, t: i.t, fim: i.x + i.w });
        });
        return cel.map(function (c) { return { x: c.x, t: t(c.t) }; });
      }));
    });
    var tab = [], xs = [];
    linhas.forEach(function (ls) { ls.forEach(function (l) { if (l.length >= 2) { tab.push(l); l.forEach(function (c) { xs.push(c.x); }); } }); });
    if (tab.length < 2) return null;
    xs.sort(function (a, b) { return a - b; });
    var gr = [];
    xs.forEach(function (x) { var g = gr[gr.length - 1]; if (g && x - g.ult <= 6) { g.n++; g.ult = x; g.soma += x; } else gr.push({ n: 1, ult: x, soma: x, ini: x }); });
    var cols = gr.filter(function (g) { return g.n >= Math.max(2, tab.length * 0.25); }).map(function (g) { return g.ini; }).slice(0, 200);   // teto de colunas
    if (cols.length < 2) return null;
    var colDe = function (x) { var lo = 0, hi = cols.length - 1, j = 0; while (lo <= hi) { var md = (lo + hi) >> 1; if (cols[md] <= x + 6) { j = md; lo = md + 1; } else hi = md - 1; } return j; };   // busca binária (cols está em ordem)
    var cabP = linhas[0] || [], hdr = null, hdrT = '', rows = [], baixas = [], lm = [];
    // monta cada linha de tabela: texto por coluna + marcas (colisão de duas células na mesma coluna)
    var monta = function (l) { var r = cols.map(function () { return ''; }), col = {}; l.forEach(function (c) { var j = colDe(c.x); if (r[j]) { r[j] += ' ' + c.t; col[j] = 1; } else r[j] = c.t; }); return { r: r, col: col, n: l.length }; };
    for (var k = 0; k < cabP.length && !hdr; k++) { if (cabP[k].length < 2) continue; var m = monta(cabP[k]); if (m.r.every(function (x) { return x; })) { hdr = m; hdrT = m.r.join('\u0001'); cabP = { desde: k }; } }
    if (!hdr) return null;
    rows.push(hdr.r);
    linhas.forEach(function (ls, p) {
      ls.forEach(function (l, k) {
        if (l.length < 2 || (p === 0 && k <= cabP.desde)) return;
        var m = monta(l); if (m.r.join('\u0001') === hdrT) return;
        if (rows.length > maxLin || rows.length * cols.length > 1000000) { cortado = true; return; }   // teto de linhas e de células
        rows.push(m.r); lm.push(m);
      });
    });
    if (rows.length < 2) return null;
    // baixa confiança: vazia em linha com as demais preenchidas; nº de pedaços diferente do cabeçalho (colisão); foge do padrão número/data da coluna
    var padrao = cols.map(function (c, j) {
      var v = rows.slice(1).map(function (r) { return r[j]; }).filter(Boolean);
      return v.length > 0 && v.filter(function (x) { return numero(x) !== null || dataISO(x) !== ''; }).length >= 0.9 * v.length;
    });
    lm.forEach(function (m, i) {
      m.r.forEach(function (x, j) {
        if ((!x && m.r.some(Boolean)) || m.col[j] || (x && padrao[j] && numero(x) === null && dataISO(x) === '')) baixas.push([i + 1, j]);
      });
    });
    return { rows: rows, baixas: baixas, cortado: cortado };
  }

  // OCR (etapa 7c). words = [{t, x0, y0, x1, y1, c}] de uma página/foto (coordenadas da imagem, y para baixo; c = confiança 0-100).
  // Vira itens {x, y, w, h, t} na escala do PDF (corpo do texto ~10) com y invertido (topo = maior y). Palavra de confiança < 75 leva a marca .
  var MARCA = '';
  function itensOcr(words) {
    var ws = words.filter(function (w) { return t(w.t) && w.x1 > w.x0 && w.y1 > w.y0; });
    if (!ws.length) return [];
    var hs = ws.map(function (w) { return w.y1 - w.y0; }).sort(function (a, b) { return a - b; }), mh = Math.max(1, hs[hs.length >> 1]), k = 10 / mh;
    ws = ws.filter(function (w) { return /[0-9A-Za-zÀ-ÿ]/.test(w.t) || (w.y1 - w.y0) <= 1.25 * mh; });   // traço fantasma (borda, sujeira) bem mais alto que o texto: descarta
    return ws.map(function (w) { return { x: w.x0 * k, y: -(w.y0 + w.y1) / 2 * k, w: (w.x1 - w.x0) * k, h: (w.y1 - w.y0) * k, t: (w.c < 75 ? MARCA : '') + t(w.t) }; });
  }
  // Regra 3: coluna de códigos (letra + dígitos) ou de números/datas (>= 60% das células) tem as confusões O/I/S/B/Z trocadas; só nessas colunas.
  function corrigeOcr(rows, baixas) {
    var ba = {}; baixas.forEach(function (b) { ba[b[0] + ',' + b[1]] = 1; });
    var COD = /^[A-Za-z]\d+$/, NUM = /^[\d,.\/: ]+$/, DEC = /^[\d.]*\d,\d{2}$/;
    var troca = function (s) { return s.replace(/[OoQD]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2'); };
    var cod = function (x) { return /^[A-Za-z]/.test(x) ? x.charAt(0) + troca(x.slice(1)) : ''; };   // no código a letra do começo fica
    for (var j = 0; j < rows[0].length; j++) {
      var cel = rows.slice(1).map(function (r) { return r[j]; }).filter(Boolean); if (!cel.length) continue;
      // o formato vale também depois da troca (um código lido "VOOOO1" ainda é código), desde que a célula tenha ao menos um dígito
      var nc = cel.filter(function (x) { return COD.test(x) || (/\d/.test(x) && COD.test(cod(x))); }).length, nn = cel.filter(function (x) { return NUM.test(x) || (/\d/.test(x) && NUM.test(troca(x))); }).length;
      var modo = nc >= 0.6 * cel.length ? 'cod' : nn >= 0.6 * cel.length ? 'num' : '';
      if (!modo) {   // coluna de texto: nada é alterado; só marca a célula que começa em minúscula quando as demais começam em maiúscula (ex.: "I" lido como "l")
        if (cel.filter(function (x) { return /^[A-ZÀ-Ý]/.test(x); }).length >= 0.8 * cel.length) rows.forEach(function (r, i) { if (i && /^[a-zà-ÿ]/.test(r[j])) ba[i + ',' + j] = 1; });
        continue;
      }
      var dec = modo === 'num' && cel.filter(function (x) { return DEC.test(troca(x)); }).length >= 0.8 * cel.length;   // coluna de valores com 2 casas
      var ln = {}, ml = 0; if (modo === 'cod') { cel.forEach(function (x) { ln[x.length] = (ln[x.length] || 0) + 1; }); Object.keys(ln).forEach(function (k) { if (!ml || ln[k] > ln[ml]) ml = +k; }); }   // tamanho mais comum dos códigos
      for (var i = 1; i < rows.length; i++) {
        var x = rows[i][j]; if (!x || !/\d/.test(x)) continue;   // célula sem nenhum dígito ("Isento", "N/D") nunca é trocada
        var y = modo === 'cod' ? cod(x.replace(/\s+/g, '')) || x : troca(x);   // código não tem espaço
        if (modo === 'cod' && ml && y.length === ml + 1 && y.indexOf('00') > 0) y = y.replace('00', '0');   // um zero a mais (letra O lida em dobro)
        if (dec && !DEC.test(y)) { if (/^\d+ \d{2}$/.test(y)) y = y.replace(' ', ','); else if (/^\d{3,}$/.test(y)) y = y.slice(0, -2) + ',' + y.slice(-2); }   // vírgula lida como espaço ou perdida
        if (y !== x) { rows[i][j] = y; ba[i + ',' + j] = 1; }
      }
    }
    return Object.keys(ba).map(function (k) { var p = k.split(','); return [+p[0], +p[1]]; });
  }
  // paginas = [words]; devolve {rows, baixas} (como tabelaPdf, já com a regra 3) ou null
  function tabelaOcr(paginas) {
    var r = tabelaPdf(paginas.map(itensOcr), 20000); if (!r) return null;
    var baixas = [];
    r.rows = r.rows.map(function (lin, i) { return lin.map(function (x, j) { if (x.indexOf(MARCA) >= 0) { baixas.push([i, j]); return t(x.split(MARCA).join('')); } return x; }); });
    r.baixas.forEach(function (b) { baixas.push(b); });
    return { rows: r.rows, baixas: corrigeOcr(r.rows, baixas) };
  }

  // ---- tela Relatório (9c): contas puras, sem tela ----
  var FAIXAS_IDADE = ['0 a 7 dias', '8 a 15 dias', '16 a 30 dias', 'Mais de 30 dias'];
  // idade em dias inteiros (para baixo) = hoje - data do registro; hojeMs = hoje às 00:00 local (R-164)
  function idadeDias(iso, hojeMs) {
    var ms = msISO(iso), m;
    if (ms == null) { m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return null; ms = new Date(+m[1], +m[2] - 1, +m[3]).getTime(); }
    return Math.floor((hojeMs - ms) / 86400000);
  }

  // ---- "O que o Raio X encontrou" (9c.7, E2): regras fixas, sem IA. Devolve TODOS os achados na ordem de prioridade; o corte (2 por regra, 5 no total) é da tela.
  // o = { regs:[{codigo,v}], campos:[{n,t}], cd, sit, aberto(r), hoje:'aaaa-mm-dd', hojeMs, par:[1ª data, 2ª data]|null, pares:n, fmtN, fmtP }
  function achadosDe(o) {
    var L = o.regs, campos = o.campos, cd = o.cd, sit = o.sit, hoje = o.hoje, out = [], ok = function (s) { return /^\d{4}-\d{2}-\d{2}/.test(s || ''); };
    var d10 = function (s) { return (s || '').slice(0, 10); }, br = function (s) { return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4); }, mmaa = function (m) { return m.slice(5) + '/' + m.slice(0, 4); };
    var dh = function (s) { return s.length >= 16 ? s.slice(0, 16) : d10(s) + 'T00:00'; }, fI = function (n) { return n.toLocaleString('pt-BR'); };
    var fN = o.fmtN || String, fP = o.fmtP || function (n) { return n.toFixed(1).replace('.', ',') + '%'; };
    var datas = campos.filter(function (k) { return k.t === 'data'; }), nums = campos.filter(function (k) { return k.t === 'numero'; });
    var cats = campos.filter(function (k) { return k.t === 'categoria' || k.t === 'situacao'; }), grupos = cats.filter(function (k) { return k.n !== sit; });
    var aberto = sit ? function (r) { return o.aberto(r); } : function () { return false; };
    var dia = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000; };
    var por = function (regra, lista) { lista.sort(function (a, b) { return b.ix.length - a.ix.length; }); lista.forEach(function (a) { a.regra = regra; out.push(a); }); };
    var idx = function (f) { var r = []; L.forEach(function (x, i) { if (f(x, i)) r.push(i); }); return r; };
    var A = [];
    // A1 data no futuro
    datas.forEach(function (k) {
      var ix = idx(function (r) { return ok(r.v[k.n]) && d10(r.v[k.n]) > hoje; }); if (!ix.length) return;
      var mx = ix.map(function (i) { return d10(L[i].v[k.n]); }).sort().pop();
      A.push({ titulo: 'Datas no futuro', frase: fI(ix.length) + ' registros com ' + k.n + ' depois de hoje; a mais distante é ' + br(mx) + '.', porque: 'data maior que a data de hoje', ix: ix });
    }); por('A1', A); A = [];
    // A2 data final antes da inicial
    if (o.par && o.par[0] && o.par[1] && o.par[0] !== o.par[1]) {
      var a = o.par[0], b = o.par[1], ix2 = idx(function (r) { return ok(r.v[a]) && ok(r.v[b]) && dh(r.v[b]) < dh(r.v[a]); });
      if (ix2.length) A.push({ titulo: 'Datas fora de ordem', frase: fI(ix2.length) + ' registros com ' + b + ' antes de ' + a + '.', porque: b + ' anterior a ' + a, ix: ix2 });
    } por('A2', A); A = [];
    // A3 parados há muito tempo
    if (cd && sit) {
      var id3 = {}, ix3 = idx(function (r, i) { if (!aberto(r) || !ok(r.v[cd])) return false; var d = idadeDias(r.v[cd], o.hojeMs); id3[i] = d; return d != null && d > 30; });
      if (ix3.length) A.push({ titulo: 'Parados há muito tempo', frase: fI(ix3.length) + ' registros em aberto há mais de 30 dias; o mais antigo há ' + maxDe(ix3.map(function (i) { return id3[i]; })) + ' dias.', porque: 'em aberto há mais de 30 dias', ix: ix3 });
    } por('A3', A); A = [];
    // A4 fora da curva
    nums.forEach(function (k) {
      var v = []; L.forEach(function (r) { var x = numero(r.v[k.n]); if (x != null) v.push(x); });
      var med = mediana(v); if (med == null || !(med > 0)) return;
      var ix = idx(function (r) { var x = numero(r.v[k.n]); return x != null && x > 3 * med; }); if (!ix.length) return;
      var mi = ix[0]; ix.forEach(function (i) { var x = numero(L[i].v[k.n]), y = numero(L[mi].v[k.n]); if (x > y || (x === y && L[i].codigo < L[mi].codigo)) mi = i; });
      A.push({ titulo: 'Valores fora da curva em ' + k.n, frase: fI(ix.length) + ' registros com ' + k.n + ' acima de 3 vezes a mediana (' + fN(3 * med) + '); o maior é ' + fN(numero(L[mi].v[k.n])) + ' (' + L[mi].codigo + ').', porque: 'mais de 3 vezes a mediana', ix: ix });
    }); por('A4', A); A = [];
    // meses com registros (sem data no futuro), usados por A5 e A6
    var meses = []; if (cd) { var ms = {}; L.forEach(function (r) { if (ok(r.v[cd]) && d10(r.v[cd]) <= hoje) ms[r.v[cd].slice(0, 7)] = 1; }); meses = Object.keys(ms).sort(); }
    // A5 pendências crescendo
    if (cd && sit && meses.length >= 3) {
      var u3 = meses.slice(-3), ln = u3.map(function (m) { return idx(function (r) { return aberto(r) && ok(r.v[cd]) && r.v[cd].slice(0, 7) === m; }); });
      if (ln[0].length < ln[1].length && ln[1].length < ln[2].length)
        A.push({ titulo: 'Pendências crescendo', frase: 'Os registros em aberto que entram a cada mês cresceram 3 meses seguidos: ' + u3.map(function (m, j) { return mmaa(m) + ' ' + ln[j].length; }).join(', ') + '.', porque: '3 meses seguidos de alta', ix: ln[0].concat(ln[1], ln[2]) });
    } por('A5', A); A = [];
    // A6 mudança brusca
    if (cd && meses.length >= 2) {
      var m1 = meses[meses.length - 2], m2 = meses[meses.length - 1];
      var r1 = idx(function (r) { return ok(r.v[cd]) && r.v[cd].slice(0, 7) === m1; }), r2 = idx(function (r) { return ok(r.v[cd]) && r.v[cd].slice(0, 7) === m2; });
      if (r1.length >= 20 && r2.length >= 20) {
        cats.sort(function (x, y) { return (y.n === sit) - (x.n === sit); }).forEach(function (k) {
          var c1 = new Map(), c2 = new Map();
          r1.forEach(function (i) { var x = L[i].v[k.n]; if (x) { if (!c1.has(x)) c1.set(x, []); c1.get(x).push(i); } });
          r2.forEach(function (i) { var x = L[i].v[k.n]; if (x) { if (!c2.has(x)) c2.set(x, []); c2.get(x).push(i); } });
          var vals = Array.from(new Set(Array.from(c1.keys()).concat(Array.from(c2.keys())))).sort();
          vals.forEach(function (val) {
            var i1 = c1.get(val) || [], i2 = c2.get(val) || [];
            var p1 = 100 * i1.length / r1.length, p2 = 100 * i2.length / r2.length;
            if (Math.abs(p2 - p1) >= 15) A.push({ titulo: 'Mudança brusca em ' + k.n, frase: val + ' foi de ' + fP(p1) + ' em ' + mmaa(m1) + ' para ' + fP(p2) + ' em ' + mmaa(m2) + '.', porque: 'mudou 15 pontos ou mais de um mês para o outro', ix: i1.concat(i2) });
          });
        });
      }
    } por('A6', A); A = [];
    // A7 concentração escondida
    if (sit) {
      var porSit = new Map(); L.forEach(function (r, i) { var x = r.v[sit]; if (x) { if (!porSit.has(x)) porSit.set(x, []); porSit.get(x).push(i); } });
      var tot = grupos.map(function (g) { var m = new Map(); L.forEach(function (r) { var x = r.v[g.n]; if (x) m.set(x, (m.get(x) || 0) + 1); }); return m; });
      Array.from(porSit.keys()).sort().forEach(function (val) {
        var base = porSit.get(val); if (base.length < 10) return;
        grupos.forEach(function (g, gi) {
          var m = new Map(); base.forEach(function (i) { var x = L[i].v[g.n]; if (x) { if (!m.has(x)) m.set(x, []); m.get(x).push(i); } });
          Array.from(m.keys()).sort().forEach(function (gval) {
            var ix = m.get(gval), pa = 100 * ix.length / base.length, pt = 100 * tot[gi].get(gval) / L.length;
            if (pa >= 50 && pa >= 2 * pt) A.push({ titulo: 'Concentração em ' + val, frase: g.n + ' ' + gval + ' responde por ' + fP(pa) + ' dos registros ' + val + ', mas só por ' + fP(pt) + ' do total.', porque: 'metade ou mais de uma situação num só grupo', ix: ix });
          });
        });
      });
    } por('A7', A); A = [];
    // A8 buracos: (a) campo vazio, (b) dias sem registro
    var saida = o.par && o.par[1] && sit ? o.par[1] : null;
    campos.forEach(function (k) {
      if (k.t === 'codigo' || k.t === 'hora' || !L.length) return;   // F-133 (⚖️ D-240): a hora é parte da data (D-199); vazio da data já é achado da data
      var ix = idx(function (r) { if (String(r.v[k.n] == null ? '' : r.v[k.n]).trim() !== '') return false; return !(k.n === saida && aberto(r)); });
      var p = 100 * ix.length / L.length;
      if (ix.length && p >= 20) A.push({ titulo: 'Campo vazio: ' + k.n, frase: k.n + ' está vazio em ' + fP(p) + ' dos registros (' + fI(ix.length) + ').', porque: 'vazio em 20% ou mais', ix: ix });
    });
    datas.forEach(function (k) {
      var com = idx(function (r) { return ok(r.v[k.n]) && d10(r.v[k.n]) <= hoje; }); if (com.length < 30) return;
      var ds = {}; com.forEach(function (i) { ds[d10(L[i].v[k.n])] = 1; }); ds = Object.keys(ds).sort();
      var best = null; for (var j = 1; j < ds.length; j++) { var d = dia(ds[j]) - dia(ds[j - 1]) - 1; if (d >= 14 && (!best || d > best.d)) best = { d: d, a: ds[j - 1], b: ds[j] }; }
      if (!best) return;
      var ix = com.filter(function (i) { var x = d10(L[i].v[k.n]); return x === best.a || x === best.b; }), pr = new Date(dia(best.a) * 86400000 + 86400000), nx = new Date(dia(best.b) * 86400000 - 86400000);
      var iso = function (t) { return t.toISOString().slice(0, 10); };
      A.push({ titulo: 'Dias sem registro', frase: 'Nenhum registro de ' + br(iso(pr)) + ' a ' + br(iso(nx)) + ' (' + best.d + ' dias).', porque: '14 dias ou mais sem registro', ix: ix });
    }); por('A8', A); A = [];
    // A9 possíveis repetidos
    if (o.pares > 0) A.push({ titulo: 'Possíveis repetidos', frase: fI(o.pares) + ' pares de registros parecidos; confira se são o mesmo.', porque: 'texto muito parecido entre registros', ix: o.parIx || [] });
    por('A9', A);
    return out;
  }
  function faixaIdade(d) { return d == null || d < 0 ? -1 : d <= 7 ? 0 : d <= 15 ? 1 : d <= 30 ? 2 : 3; }
  // R-165 / D-66: múltiplo de 24 e >= 48 vira dias
  function fmtPrazo(h) { return h >= 48 && h % 24 === 0 ? (h / 24) + ' dias' : h + ' h'; }
  function maxDe(v) { var m = -Infinity; for (var i = 0; i < v.length; i++) if (v[i] > m) m = v[i]; return m; }
  function minDe(v) { var m = Infinity; for (var i = 0; i < v.length; i++) if (v[i] < m) m = v[i]; return m; }
  function estat(v) {
    if (!v.length) return null;
    var s = v.reduce(function (a, b) { return a + b; }, 0);
    return { n: v.length, soma: s, media: s / v.length, mediana: mediana(v), min: minDe(v), max: maxDe(v) };
  }
  // R-167: frases da distribuição (D-70: nada com mediana <= 0)
  function fraseDist(e, fmt) {
    var f = ['Metade dos registros ficou abaixo de ' + fmt(e.mediana) + '.'];
    if (e.mediana > 0 && e.media > 1.2 * e.mediana) f.push('A média está acima da mediana porque alguns valores são bem altos.');
    else if (e.mediana > 0 && e.media < 0.8 * e.mediana) f.push('A média está abaixo da mediana porque alguns valores são bem baixos.');
    return f;
  }
  // itens = [{codigo, valor, grupo}]; maiores/menores com empate pelo código (R-167)
  function extremos(itens, n, maiores) {
    return itens.slice().sort(function (a, b) { return (maiores ? b.valor - a.valor : a.valor - b.valor) || (a.codigo < b.codigo ? -1 : a.codigo > b.codigo ? 1 : 0); }).slice(0, n);
  }
  // R-168: grupos = [[nome, valor]]; devolve linhas (até 10 + Outros), frases e k para 80%
  function concentracao(grupos) {
    var g = grupos.filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1] || (String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0); });
    var tot = g.reduce(function (a, x) { return a + x[1]; }, 0); if (!tot) return null;
    var ac = 0, k80 = 0, acs = g.map(function (x, i) { ac += x[1]; if (!k80 && 100 * ac / tot >= 80 - 1e-9) k80 = i + 1; return ac; });
    var linhas = g.slice(0, 10).map(function (x, i) { return { nome: x[0], valor: x[1], pct: 100 * x[1] / tot, acum: 100 * acs[i] / tot }; });
    if (g.length > 10) { var r = g.slice(10).reduce(function (a, x) { return a + x[1]; }, 0); linhas.push({ nome: 'Outros', valor: r, pct: 100 * r / tot, acum: 100, outros: true }); }   // F-89: o resto é marcado pela posição, não pelo nome
    linhas[linhas.length - 1].acum = 100;
    var nTop = Math.min(3, g.length), topo = acs[nTop - 1];
    return { linhas: linhas, total: tot, n: g.length, nTop: nTop, pctTop: 100 * topo / tot, k80: k80 };
  }
  // R-157 / R-169: sentido e percentual (sem sinal, 1 casa) ou sem base
  function compara(atual, anterior) {
    if (anterior == null || anterior === 0 || atual == null) return { tipo: 'sem' };
    if (atual === anterior) return { tipo: 'eq' };
    return { tipo: atual > anterior ? 'up' : 'down', p: Math.round(Math.abs((atual - anterior) / anterior * 1000)) / 10 };
  }
  function p2s(n) { return (n < 10 ? '0' : '') + n; }
  function mesMenos1(k) { var a = +k.slice(0, 4), m = +k.slice(5, 7) - 1; if (m < 1) { m = 12; a--; } return a + '-' + p2s(m); }
  function fimMes(k) { return k + '-' + p2s(new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate()); }
  function somaDias(iso, n) { var d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) + n * 86400000); return d.getUTCFullYear() + '-' + p2s(d.getUTCMonth() + 1) + '-' + p2s(d.getUTCDate()); }
  function brData(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4); }
  // R-169: períodos atual e anterior ({ini, fim, rot}); null = sem base. ultimoMes = 'aaaa-mm' do último mês com registros (usado com Tudo)
  function periodoAnterior(per, mes, de, ate, ultimoMes) {
    var rm = function (k) { return k.slice(5) + '/' + k.slice(0, 4); }, mm = function (k) { return { ini: k + '-01', fim: fimMes(k), rot: rm(k) }; };
    if (per === 'mes') return /^\d{4}-\d{2}$/.test(mes || '') ? { atual: mm(mes), ant: mm(mesMenos1(mes)) } : null;
    if (per === 'de') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(de || '') || !/^\d{4}-\d{2}-\d{2}$/.test(ate || '') || ate < de) return null;
      var n = Math.round((Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10)) - Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10))) / 86400000) + 1, ai = somaDias(de, -n), af = somaDias(de, -1);
      return { atual: { ini: de, fim: ate, rot: brData(de) + ' a ' + brData(ate) }, ant: { ini: ai, fim: af, rot: brData(ai) + ' a ' + brData(af) } };
    }
    return /^\d{4}-\d{2}$/.test(ultimoMes || '') ? { atual: mm(ultimoMes), ant: mm(mesMenos1(ultimoMes)) } : null;
  }

  /* ===== V2 (F-95): FÓRMULA R1–R23 (os olhos) e o CÉREBRO, passados do protótipo da F-93 (formula.py, cerebro.py).
     Puro e determinístico: só funções, sem rede, sem eval; entra e sai JSON puro. A carga de fora (pesos aprendidos na
     sala de aula) e o livro de conceitos entram embutidos no index.html pelo build.py (marcadores abaixo). ===== */
  var CARGA_TXT = /*CARGA*/null, LIVRO_TXT = /*LIVRO*/null, FAMILIAS_TXT = /*FAMILIAS*/null;   // F-131: recorte do OpenWordNet-PT

  // Contador com a ordem de chegada (como o Counter do Python: empate fica na ordem em que apareceu)
  function Cont() { this.m = new Map(); }
  Cont.prototype.add = function (k, n) { this.m.set(k, (this.m.get(k) || 0) + (n === undefined ? 1 : n)); };
  Cont.prototype.get = function (k) { return this.m.get(k) || 0; };
  Cont.prototype.has = function (k) { return this.m.has(k); };
  Cont.prototype.mais = function (n) {
    var a = Array.from(this.m.entries());
    a.sort(function (x, y) { return y[1] - x[1]; });
    return n == null ? a : a.slice(0, n);
  };
  function maxDe(xs) { var m = -Infinity; for (var i = 0; i < xs.length; i++) if (xs[i] > m) m = xs[i]; return m; }   // sem apply/spread (F-89)
  function minDe(xs) { var m = Infinity; for (var i = 0; i < xs.length; i++) if (xs[i] < m) m = xs[i]; return m; }
  function palavras(t) { return String(t).split(/\s+/).filter(function (x) { return x; }); }
  function tiraDoisPontos(t) { return t.replace(/:+$/, ''); }
  function lenCP(t) { return t.length <= 40 ? t.length : Array.from(t).length; }
  // %.Nf do Python (empate exato vai para o par)
  function fmtN(x, casas) {
    var q = x * Math.pow(2, casas + 1);                         // empate exato só quando x·2^(casas+1) é inteiro ímpar
    if (Number.isInteger(q) && q % 2 !== 0) { var f = Math.pow(10, casas), fl = Math.floor(x * f); return ((fl % 2 === 0 ? fl : fl + 1) / f).toFixed(casas); }
    return x.toFixed(casas);
  }
  // float() do Python para o que interessa aqui (sinal, sublinhado entre dígitos, expoente, inf/nan)
  var R_FLOAT = /^[+-]?(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?$/;
  function pyFloat(t) {
    t = t.trim();
    if (/^[+-]?(inf|infinity)$/i.test(t)) return t[0] === '-' ? -Infinity : Infinity;
    if (/^[+-]?nan$/i.test(t)) return NaN;
    return R_FLOAT.test(t) ? parseFloat(t.replace(/_/g, '')) : null;
  }

  var formula = (function () {
    var R_W = /[\p{L}\p{N}_]/u;
    var R_SEM_CENT = /^R\$ ?-?\d[\d.]*$/, R_ROT_CEL = /^([^:\d]{1,30}?)\s*:\s+(\S.*)$/;
    var R_DATA = /^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})( \d{1,2}:(\d{2}(:\d{2})?)?)?$/;
    var R_TEMPO = /^\d{1,4}:\d{2}(:\d{2})?$/;
    var R_VALOR = /^(?:R\$ ?-?\d{1,3}(\.\d{3})*,\d{2}$|-?\d{1,3}(\.\d{3})+,\d{2}$|R\$ ?-?\d+([.,]\d+)?$)/;
    var R_NUM = /^-?\d+([.,]\d+)?$/, R_LETRA = /[A-Za-zÀ-ú]/, R_DEC = /\d[.,]\d/;
    var cacheTipo = new Map(), cacheData = new Map();

    // ---------- R2 centavos partidos, R3 rótulo dentro da célula ----------
    function preparar(linhas) {
      var out = linhas.map(function (l) {
        var n = [];
        l.forEach(function (c) {
          if (n.length && /^\d{2}$/.test(c) && R_SEM_CENT.test(n[n.length - 1])) { n[n.length - 1] = n[n.length - 1] + ',' + c; return; }
          n.push(c);
        });
        return n;
      });
      var pref = new Cont();
      out.forEach(function (l) { l.forEach(function (c) { var m = R_ROT_CEL.exec(c); if (m) pref.add(m[1].trim()); }); });
      var bons = new Set();
      pref.m.forEach(function (q, p) { if (q >= 3 && palavras(p).length <= 4) bons.add(p); });
      if (bons.size) {
        out = out.map(function (l) {
          var cheias = l.filter(function (c) { return c && R_W.test(c); });
          var todas = cheias.length && cheias.every(function (c) { var m = R_ROT_CEL.exec(c); return m && bons.has(m[1].trim()); });
          var n = [];
          l.forEach(function (c) {
            var m = R_ROT_CEL.exec(c);
            if (todas && m && bons.has(m[1].trim())) n.push(m[1].trim() + ':', m[2].trim());   // só se a LINHA toda é "RÓTULO: valor"
            else n.push(c);
          });
          return n;
        });
      }
      return out;
    }

    // ---------- R4 cara da célula ----------
    function tipo0(t) {
      if (!R_W.test(t)) return null;
      if (R_DATA.test(t)) return 'data';
      if (R_TEMPO.test(t)) return 'tempo';
      if (R_VALOR.test(t)) return 'valor';
      if (R_NUM.test(t)) return 'numero';
      if (t.indexOf(' ') < 0 && /\d/.test(t) && R_LETRA.test(t)) return 'codigo';
      return palavras(t).length >= 6 ? 'frase' : 'termo';
    }
    function tipo(t) {
      if (t == null) return null;
      var r = cacheTipo.get(t);
      if (r === undefined) { r = tipo0(t); cacheTipo.set(t, r); }
      return r;
    }
    function familia(t) { return t === 'frase' || t === 'termo' ? 'texto' : t; }
    // letra (A-Z, a-z, À-ú) vira A e dígito vira 9. F-104 (M-2): laço por unidade UTF-16, 3× mais rápido e igual a
    // t.replace(/[A-Za-zÀ-ú]/g, 'A').replace(/\d/g, '9') em todos os 65.536 códigos (teste em tests/test_f104.py)
    function mascara(t) {
      var o = '';
      for (var i = 0; i < t.length; i++) {
        var c = t.charCodeAt(i);
        o += (c >= 48 && c <= 57) ? '9' : ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 0xC0 && c <= 0xFA)) ? 'A' : t[i];
      }
      return o;
    }
    function caraRot(t) {
      var tp = tipo(t);
      return (tp === 'termo' || tp === 'frase') && lenCP(t) <= 40 && palavras(t).length <= 6 && (t.slice(-1) === ':' || /[a-zà-ú]/.test(t));
    }
    // datetime.strptime nos formatos do protótipo; devolve ms (UTC, sem fuso) ou null
    var P_D = '(3[01]|[12]\\d|0[1-9]|[1-9]| [1-9])', P_M = '(1[0-2]|0[1-9]|[1-9])', P_Y = '(\\d\\d\\d\\d)', P_y = '(\\d\\d)',
      P_H = '(2[0-3]|[0-1]\\d|\\d)', P_MI = '([0-5]\\d|\\d)', P_S = '(6[0-1]|[0-5]\\d|\\d)';
    var FORMATOS = [
      ['dmY HM', '^' + P_D + '/' + P_M + '/' + P_Y + '\\s+' + P_H + ':' + P_MI + '$'],
      ['dmy HM', '^' + P_D + '/' + P_M + '/' + P_y + '\\s+' + P_H + ':' + P_MI + '$'],
      ['dmY', '^' + P_D + '/' + P_M + '/' + P_Y + '$'],
      ['dmy', '^' + P_D + '/' + P_M + '/' + P_y + '$'],
      ['dmY HMS', '^' + P_D + '/' + P_M + '/' + P_Y + '\\s+' + P_H + ':' + P_MI + ':' + P_S + '$'],
      ['Ymd HMS', '^' + P_Y + '-' + P_M + '-' + P_D + '\\s+' + P_H + ':' + P_MI + ':' + P_S + '$'],
      ['Ymd', '^' + P_Y + '-' + P_M + '-' + P_D + '$']
    ].map(function (f) { return [f[0], new RegExp(f[1], 'i')]; });
    function diasNoMes(a, m) { return [31, (a % 4 === 0 && (a % 100 !== 0 || a % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
    function paraData0(t) {
      t = t.replace(/ (\d{1,2}):$/, ' $1:00');                  // hora cortada vira hora cheia
      for (var i = 0; i < FORMATOS.length; i++) {
        var f = FORMATOS[i][0], m = FORMATOS[i][1].exec(t);
        if (!m) continue;
        var a, me, d, H = 0, MI = 0, S = 0;
        if (f[0] === 'Y') { a = +m[1]; me = +m[2]; d = +m[3].trim(); if (m[4] !== undefined) { H = +m[4]; MI = +m[5]; S = +m[6]; } }
        else {
          d = +m[1].trim(); me = +m[2]; a = +m[3];
          if (f.slice(0, 3) === 'dmy') a += a < 69 ? 2000 : 1900;
          if (m[4] !== undefined) { H = +m[4]; MI = +m[5]; if (m[6] !== undefined) S = +m[6]; }
        }
        if (a < 1 || S > 59 || d > diasNoMes(a, me)) continue;          // como o datetime: dia, ano e segundo válidos
        var dt = new Date(0); dt.setUTCFullYear(a, me - 1, d); dt.setUTCHours(H, MI, S, 0);
        return dt.getTime();
      }
      return null;
    }
    function paraData(t) {
      var r = cacheData.get(t);
      if (r === undefined) { r = paraData0(t); cacheData.set(t, r); }
      return r;
    }

    // chaves de desenho de linha: guardadas como lista (ch) e como texto (ck), para comparar e contar
    function poeChave(d, ch) { d.ch = ch; d.ck = ch ? JSON.stringify(ch) : null; }

    // ---------- R5 a R8: o desenho de cada linha ----------
    function analisar(linhas) {
      var cont = new Cont();
      linhas.forEach(function (l) { l.forEach(function (c) { if (c) cont.add(c); }); });
      var candidatos = [];
      cont.m.forEach(function (q, t) { if (caraRot(t)) candidatos.push(t); });
      var repetem = candidatos.some(function (t) { return cont.get(t) >= 2; });
      var rot = new Set(candidatos.filter(function (t) { return cont.get(t) >= 2; }));                 // R5
      var cheias = linhas.map(function (l) { var o = []; l.forEach(function (c, j) { var tp; if (c && (tp = tipo(c)) !== null) o.push([j, c, tp]); }); return o; });   // [coluna, texto, tipo] (F-104: o tipo vai junto)
      var cabecalho = new Set(), i, k;
      // R5c (F-98, olhos): linha "rótulo, valor, rótulo, valor" de ficha não é cabeçalho único: os rótulos (posições pares)
      // repetem no arquivo, os valores (ímpares) aparecem uma vez só
      function rotuloEValor(cel) {
        if (cel.length < 4 || cel.length % 2) return false;
        for (var p = 0; p < cel.length; p++) if (p % 2 ? cont.get(cel[p][1]) !== 1 : cont.get(cel[p][1]) < 2) return false;
        return true;
      }
      for (i = 0; i < Math.min(30, cheias.length); i++) {                                               // R5 cabeçalho único
        var cel = cheias[i], prox = [];
        for (k = i + 1; k < Math.min(i + 4, cheias.length); k++) if (cheias[k].length) { prox = cheias[k]; break; }
        if (cel.length >= 3 && cel.every(function (x) { return caraRot(x[1]); }) && !rotuloEValor(cel) &&
            prox.some(function (x) { var tp = x[2]; return tp === 'numero' || tp === 'data' || tp === 'codigo' || tp === 'valor'; }))
          cel.forEach(function (x) { cabecalho.add(x[1]); });
      }
      cabecalho.forEach(function (c) { rot.add(c); });
      if (cabecalho.size) {                                                                            // R5b: em linha de DADOS, texto repetido é valor
        var l30 = linhas.slice(0, 30).filter(function (l) { return l.some(function (c) { return cabecalho.has(c); }); });
        var ncab = maxDe(l30.map(function (l) { return l.filter(function (c) { return c; }).length; }));
        var colsCab = new Set();
        l30.forEach(function (l) { l.forEach(function (c, j) { if (cabecalho.has(c)) colsCab.add(j); }); });
        var comoValor = new Cont(), totalVez = new Cont();
        cheias.forEach(function (cel) {
          if (!cel.length || cel.every(function (x) { return cabecalho.has(x[1]); })) return;
          var alinhadas = cel.filter(function (x) { var j = x[0]; return colsCab.has(j) || colsCab.has(j - 1) || colsCab.has(j + 1); }).length / cel.length;
          var dados = alinhadas >= 0.7 && cel.length >= Math.max(2, 0.5 * ncab) &&
            cel.some(function (x) { var tp = x[2]; return tp === 'numero' || tp === 'data' || tp === 'valor' || tp === 'codigo' || tp === 'tempo'; });
          cel.forEach(function (x) {
            var c = x[1];
            if (rot.has(c) && !cabecalho.has(c) && c.slice(-1) !== ':') { totalVez.add(c); comoValor.add(c, dados ? 1 : 0); }
          });
        });
        totalVez.m.forEach(function (q, t) { if (comoValor.get(t) >= 0.5 * q) rot.delete(t); });
      }
      if (!repetem && !cabecalho.size) rot = new Set(candidatos);                                       // formulário sem repetição e sem cabeçalho: vale a cara
      // R6 título de bloco
      var sozinho = new Cont(), acompanhado = new Cont(), tituloOk = new Cont(), ant = [];
      cheias.forEach(function (cel) {
        if (!cel.length) { ant = []; return; }                                                         // F-139: linha em branco separa os blocos
        if (cel.length === 1) {
          var t = cel[0][1]; sozinho.add(t);
          if (!(ant.length && ant.every(function (x) { return rot.has(x[1]); }))) tituloOk.add(t);
        } else cel.forEach(function (x) { acompanhado.add(x[1]); });
        ant = cel;
      });
      sozinho.m.forEach(function (q, t) {
        var tp = tipo(t);
        if (q >= 3 && !acompanhado.get(t) && tituloOk.get(t) === q && !rot.has(t) && (tp === 'termo' || tp === 'frase')) rot.add(t);
      });
      // F-111 (D-147): ficha SEM dois-pontos ("Situação | NÃO ATENDIDO | Tipo | Elétrica"). Linhas que começam pelo mesmo
      // rótulo e têm o mesmo número (par) de células formam um grupo; se em 3+ linhas as posições pares (0, 2, ...) trazem
      // o MESMO texto (rótulo) em 90% ou mais delas e alguma posição ímpar varia, a linha alterna rótulo/valor: o que vem
      // logo depois do rótulo é valor, mesmo que se repita ou seja constante (tipo, situação, solicitante)
      var parValor = new Set(), grPar = new Map();
      cheias.forEach(function (cel, i) {
        if (cel.length < 2 || cel.length % 2 || !rot.has(cel[0][1])) return;
        var kg = cel[0][1] + '\u0001' + cel.length;
        if (!grPar.has(kg)) grPar.set(kg, []);
        grPar.get(kg).push(i);
      });
      grPar.forEach(function (ids) {
        if (ids.length < 3) return;
        var L = cheias[ids[0]].length, modas = [], p, varia = false;
        for (p = 0; p < L; p += 2) {
          var cp = new Cont();
          ids.forEach(function (i) { cp.add(cheias[i][p][1]); });
          var top = cp.mais(1)[0];
          if (top[1] < 0.9 * ids.length || !rot.has(top[0])) return;
          modas.push(top[0]);
        }
        for (p = 1; p < L && !varia; p += 2) {
          var vistos = new Set();
          ids.forEach(function (i) { vistos.add(cheias[i][p][1]); });
          varia = vistos.size >= 2;
        }
        if (!varia) return;
        ids.forEach(function (i) {
          for (var q = 0; q < L; q += 2) if (cheias[i][q][1] !== modas[q / 2]) return;
          parValor.add(i);
        });
      });
      var info = cheias.map(function (cel, i) {
        var linhaRot = cel.length > 0 && rot.has(cel[0][1]);                                           // R7
        var r = [], v = [], ehPar = parValor.has(i);
        cel.forEach(function (x, n) {
          // F-110: o que vem logo depois de um rótulo com ":" é o valor dele, mesmo que o texto se repita (tipo "Elétrica" em
          // todas as fichas); senão o 2º par "Tipo: | Elétrica" da linha virava só rótulos e a coluna sumia
          var depoisDoisPontos = n > 0 && cel[n - 1][1].slice(-1) === ':' && x[1].slice(-1) !== ':';
          (linhaRot && rot.has(x[1]) && !depoisDoisPontos && !(ehPar && n % 2) ? r : v).push(x);
        });
        var nums = v.filter(function (x) { var tp = x[2]; return tp === 'numero' || tp === 'valor'; });
        var outros = v.filter(function (x) { var tp = x[2]; return tp !== 'numero' && tp !== 'valor'; });
        var total = nums.length === 1 && outros.length <= 2 && outros.every(function (x) { return caraRot(x[1]) || rot.has(x[1]); });   // R8 candidato
        return { i: i, rot: r, val: v, cand_total: total, ch: null, ck: null };
      });
      var comValor = new Set();
      info.forEach(function (d) {
        if (d.rot.length) { poeChave(d, ['R'].concat(d.rot.map(function (x) { return x[1]; }))); if (d.val.length) comValor.add(d.ck); }
      });
      var gov = null;
      info.forEach(function (d) {
        if (d.rot.length) { if (!d.val.length && !comValor.has(d.ck)) { gov = d; d.soTitulo = true; } }
        else if (d.val.length) { d.gov = gov; poeChave(d, ['V', gov ? gov.ch : ['-'], d.val.length > 1]); }
      });
      // R8c (F-98, olhos): "rótulo + um número inteiro" que se repete 3 ou mais vezes, com números todos diferentes, é o
      // identificador da ficha ("Pedido | 301"), não linha de total (a não ser que o rótulo diga total/soma)
      var porCk = new Map();
      info.forEach(function (d) {
        // F-139: a linha "O.S.: | 3000 | Situação: | Em andamento" tem 2 valores (o número e um texto); o número é o identificador
        var num = d.cand_total && d.rot.length ? d.val.filter(function (x) { return x[2] === 'numero' || x[2] === 'valor'; }) : [];
        if (num.length === 1 && num[0][2] === 'numero' && !R_DEC.test(num[0][1])) {
          d.idNum = num[0][1];
          if (!porCk.has(d.ck)) porCk.set(d.ck, []);
          porCk.get(d.ck).push(d);
        }
      });
      porCk.forEach(function (ds) {
        if (ds.length >= 3 && new Set(ds.map(function (d) { return d.idNum; })).size === ds.length && !/^(sub ?)?tota|^soma/i.test(ds[0].rot[0][1]))
          ds.forEach(function (d) { d.cand_total = false; });
      });
      return { info: info, rot: rot };
    }

    // ---------- R9 identificador ----------
    function acharAncora(info) {
      var cand = new Map();
      info.forEach(function (d) {
        if (!d.ck || !d.val.length || d.cand_total) return;
        d.val.slice(0, 3).forEach(function (x, k) {
          var t = x[1], tp = x[2];
          if ((tp === 'numero' || tp === 'codigo') && !R_DEC.test(t)) {                                // decimal = medida, não identifica
            var key = d.ck + '\u0001' + k;
            if (!cand.has(key)) cand.set(key, { ck: d.ck, k: k, vals: [] });
            cand.get(key).vals.push(t);
          }
        });
      });
      var melhor = null, nota = 0;
      cand.forEach(function (c) {
        var dist = new Set(c.vals).size;
        if (c.vals.length >= 3 && dist / c.vals.length >= 0.85 && dist > nota) { melhor = c; nota = dist; }
      });
      if (melhor) return { ancora: melhor.ck, k: melhor.k, como: 'identificador único (' + nota + ' valores diferentes)' };
      var cont = new Cont();
      info.forEach(function (d) { if (d.ck && !d.cand_total) cont.add(d.ck); });
      var top = cont.mais(1);
      return top.length ? { ancora: top[0][0], k: null, como: 'desenho de linha que mais se repete' } : null;
    }

    // ---------- R12 registro sem número / detalhe ----------
    function alinharTipos(seq, ref) {
      var n = seq.length, m = ref.length, D = [], i, j;
      for (i = 0; i <= n; i++) { D.push(new Array(m + 1).fill(0)); D[i][0] = i * 2; }
      for (j = 0; j <= m; j++) D[0][j] = j;
      var cs = function (a, b) { return familia(seq[a]) === familia(ref[b]) ? 0 : 1.5; };
      for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + cs(i - 1, j - 1), D[i - 1][j] + 2, D[i][j - 1] + 1);
      var res = new Array(n).fill(null); i = n; j = m;
      while (i > 0 && j > 0) {
        if (D[i][j] === D[i - 1][j - 1] + cs(i - 1, j - 1)) { res[i - 1] = j - 1; i--; j--; }
        else if (D[i][j] === D[i - 1][j] + 2) i--;
        else j--;
      }
      return [res, D[n][m]];
    }
    function maisComumLista(listas) {                 // a lista (tupla) que mais se repete
      var c = new Cont(), guard = new Map();
      listas.forEach(function (l) { var k = JSON.stringify(l); c.add(k); if (!guard.has(k)) guard.set(k, l); });
      return guard.get(c.mais(1)[0][0]);
    }
    function reancorar(info, ancora, kId) {
      var linhasId = info.filter(function (d) {
        if (d.ck !== ancora || d.cand_total || d.val.length <= kId) return false;
        var tp = d.val[kId][2]; return tp === 'numero' || tp === 'codigo';
      });
      var ids = linhasId.map(function (d) { return d.val[kId][1]; });
      var mascs = new Cont(), tc = new Cont();
      ids.forEach(function (v) { mascs.add(mascara(v)); tc.add(tipo(v)); });
      var tid = tc.mais(1)[0][0];
      function temId(d, forte) {
        if (d.val.length <= kId) return false;
        var v = d.val[kId][1], tv = d.val[kId][2];
        if (tid === 'numero' && !forte) return tv === 'numero';                                   // R9b: número de identificação cresce com o tempo
        return tv === tid && mascs.get(mascara(v)) >= Math.max(1, 0.05 * ids.length);
      }
      var modelo = linhasId[0], chAncora = modelo.ch;
      var ref = maisComumLista(linhasId.map(function (d) { return d.val.filter(function (x, k) { return k !== kId; }).map(function (x) { return x[2]; }); }));
      info.forEach(function (d) {                                                                    // mesmo identificador sob outro cabeçalho = registro
        if (d.ch && d.ch[0] === 'V' && d.ck !== ancora && !d.cand_total && d.val.length > 1 && temId(d, true)) { d.gov = modelo.gov || null; poeChave(d, chAncora); }
      });
      info.forEach(function (d) {
        if (d.ck !== ancora) return;
        if (d.cand_total) { poeChave(d, ['TOT'].concat(d.ch)); return; }
        if (temId(d)) { d.sem_id = false; return; }
        var seq = d.val.map(function (x) { return x[2]; });
        var custo = alinharTipos(seq, ref)[1];
        if (custo <= 2.0 && seq.length >= 0.6 * ref.length) d.sem_id = true;                         // registro sem número
        else { poeChave(d, ['DET'].concat(d.ch)); d.papel = 'det'; }                                  // detalhe do anterior
      });
    }

    function registros(info, ancora) {
      var cont = new Cont(), chDe = new Map();
      info.forEach(function (d) { if (d.ck) { cont.add(d.ck); chDe.set(d.ck, d.ch); } });
      var n = cont.get(ancora);
      var idx = [];
      info.forEach(function (d, k) { if (d.ck === ancora && !d.cand_total) idx.push(k); });
      if (!idx.length) return null;
      var recuo = 0;                                                                                 // R10
      for (;;) {
        var ant = idx.filter(function (k) { return k - recuo - 1 >= 0; }).map(function (k) { return info[k - recuo - 1]; });
        if (!ant.length) break;
        var ca = new Cont(); ant.forEach(function (d) { ca.add(d.ck); });
        var top = ca.mais(1)[0], ch = top[0], q = top[1];
        if (ch && q >= 0.95 * n && cont.get(ch) <= n * 1.05 && chDe.get(ch)[0] === 'R' &&
            !ant.some(function (d) { return d.ck === ch && d.val.length; })) recuo++;
        else break;
      }
      var inicios = idx.map(function (k) { return Math.max(0, k - recuo); });   // F-112 (I-1): nunca antes da 1ª linha
      var antes = new Set();
      info.slice(0, inicios[0]).forEach(function (d) { if (d.ck) antes.add(d.ck); });
      var contexto = new Set();
      antes.forEach(function (c) { if (cont.get(c) < n) contexto.add(c); });                         // R11
      var blocos = inicios.map(function (a, i) { var b = i + 1 < inicios.length ? inicios[i + 1] : info.length, r = []; for (var k = a; k < b; k++) r.push(k); return r; });
      var notas = [];                                                                                // R15 rodapé
      if (blocos.length > 1) {
        var vistos = new Set();
        blocos.slice(0, -1).forEach(function (b) { b.forEach(function (k) { vistos.add(info[k].ck); }); });
        var ult = [];
        blocos[blocos.length - 1].forEach(function (k) {
          var ch = info[k].ck;
          if (ch === null || vistos.has(ch) || ch === ancora || contexto.has(ch)) ult.push(k); else notas.push(k);
        });
        blocos[blocos.length - 1] = ult;
      }
      return { blocos: blocos, contexto: contexto, recuo: recuo, notas: notas };
    }

    // ---------- R13 / R14 endereço de cada valor ----------
    // alinhamento de n valores com m colunas (programação dinâmica). C = custos em Float64Array (C[a*m + b]).
    // F-104 (M-2): tabelas em Float64Array/Uint8Array (1 = d, 2 = h, 3 = v); mesma recorrência e mesmo desempate.
    // as tabelas são reaproveitadas de uma linha para a outra (soltas no fim de cada montar), para não alocar a cada linha
    var bufC = new Float64Array(0), bufD = new Float64Array(0), bufP = new Uint8Array(0);
    function matrizC(tam) { if (bufC.length < tam) bufC = new Float64Array(Math.max(tam, 2 * bufC.length)); return bufC; }
    function custoDp(n, m, C, falta) {
      if (falta === undefined) falta = 4.0;
      var W = m + 1, tam = (n + 1) * W, i, j;
      if (bufD.length < tam) { bufD = new Float64Array(Math.max(tam, 2 * bufD.length)); bufP = new Uint8Array(bufD.length); }
      var D = bufD, P = bufP;
      for (j = 0; j <= m; j++) D[j] = 0;
      for (i = 1; i <= n; i++) {
        var lin = i * W, ant = lin - W, cl = (i - 1) * m;
        D[lin] = D[ant] + falta; P[lin] = 3;
        for (j = 1; j <= m; j++) {
          var best = D[ant + j - 1] + C[cl + j - 1], bp = 1, h = D[lin + j - 1], v = D[ant + j] + falta;
          if (h < best) { best = h; bp = 2; }                                                         // empate: d < h < v (como o min de tuplas)
          if (v < best) { best = v; bp = 3; }
          D[lin + j] = best; P[lin + j] = bp;
        }
      }
      var res = new Array(n).fill(null); i = n; j = m;
      while (i > 0) {
        var p = P[i * W + j];
        if (p === 1) { res[i - 1] = j - 1; i--; j--; }
        else if (p === 3) i--;
        else j--;
      }
      return res;
    }
    function enderecar(info) {
      var comCab = function (d) { return d.gov && d.gov.rot.length >= 2; };
      var ehVal = function (d) { return d.ch && (d.ch[0] === 'V' || d.ch[0] === 'DET' || d.ch[0] === 'TOT'); };
      var sobCab = info.filter(function (d) { return ehVal(d) && comCab(d); });
      // 1ª passada: só posição, para aprender o tipo e o vocabulário de cada rótulo do cabeçalho
      // F-104 (M-2): stats por cabeçalho (gk) e coluna (b) em dois níveis, sem montar a chave longa a cada consulta
      var stats = new Map(), statsLista = [];
      function st(gk, b) {
        var porB = stats.get(gk);
        if (!porB) { porB = new Map(); stats.set(gk, porB); }
        var s = porB.get(b);
        if (!s) { s = { gk: gk, ob: b, fam: new Cont(), voc: new Cont(), n: 0, top: null }; porB.set(b, s); statsLista.push(s); }
        return s;
      }
      var larg = new Map();                                                                          // R13b: aprender só com linhas completas
      sobCab.forEach(function (d) { if (!larg.has(d.gov.ck)) larg.set(d.gov.ck, new Cont()); larg.get(d.gov.ck).add(d.val.length); });
      var moda = new Map();
      larg.forEach(function (c, ch) { moda.set(ch, c.mais(1)[0][0]); });
      sobCab.forEach(function (d) {
        if (d.val.length !== moda.get(d.gov.ck)) return;
        var hc = d.gov.rot.map(function (x) { return x[0]; });
        var n = d.val.length, m = hc.length, C = matrizC(n * m);
        for (var a = 0; a < n; a++) for (var b = 0; b < m; b++) C[a * m + b] = Math.abs(d.val[a][0] - hc[b]);
        var al = custoDp(n, m, C);
        d.val.forEach(function (x, i) {
          var k = al[i]; if (k === null) return;
          var s = st(d.gov.ck, k); s.fam.add(familia(x[2])); s.voc.add(x[1]); s.n++;
        });
      });
      var donos = new Map();                                                                         // cabeçalho -> texto -> colunas onde foi visto
      statsLista.forEach(function (s) {
        if (s.n >= 5) s.top = s.fam.mais(1)[0];                                                      // a 1ª passada acabou: o topo não muda mais
        var porT = donos.get(s.gk);
        if (!porT) { porT = new Map(); donos.set(s.gk, porT); }
        s.voc.m.forEach(function (q, t) {
          if (!porT.has(t)) porT.set(t, new Set());
          porT.get(t).add(s.ob);
        });
      });
      // custo de pôr o valor a da linha d na coluna b do cabeçalho:
      //   0,5 × distância + 3 (família diferente da que domina a coluna, ≥ 70%) + 2 (valor nunca visto em b, mas visto
      //   em OUTRA coluna do mesmo cabeçalho), os dois últimos só se a coluna tem ≥ 5 valores aprendidos.
      // F-104 (M-2): o que só depende do cabeçalho (por coluna) ou do valor (por linha) é calculado uma vez, e não a
      // cada par (a, b). "nunca visto em b e visto em outra" = donos(t) existe e não tem b. Mesma conta, mesmo resultado.
      var porCab = new Map();
      function colunasDe(gk, m) {
        var c = porCab.get(gk);
        if (c) return c;
        var porB = stats.get(gk) || new Map(), ativo = [], forte = [], famTop = [];
        for (var b = 0; b < m; b++) {
          var s = porB.get(b);
          ativo.push(!!(s && s.n >= 5));
          forte.push(!!(s && s.n >= 5 && s.top[1] >= 0.7 * s.n));                                   // a família do topo pode ser null
          famTop.push(s && s.n >= 5 ? s.top[0] : null);
        }
        c = { ativo: ativo, forte: forte, famTop: famTop, donos: donos.get(gk) || new Map() };
        porCab.set(gk, c);
        return c;
      }
      function custoConteudo(d, hc) {                     // devolve a matriz C (n × m) para o custoDp
        var cc = colunasDe(d.gov.ck, hc.length), ativo = cc.ativo, forte = cc.forte, famTop = cc.famTop;
        var n = d.val.length, m = hc.length, C = matrizC(n * m);
        // as parcelas são múltiplos de 0,5: a soma é exata em qualquer ordem, então o +2 entra para todas as colunas
        // ativas e sai das colunas onde o valor já foi visto (donos), sem consultar o Set a cada par
        for (var a = 0; a < n; a++) {
          var j = d.val[a][0], t = d.val[a][1], fam = familia(d.val[a][2]), o = cc.donos.get(t) || null, base = a * m;
          for (var b = 0; b < m; b++) {
            var c = 0.5 * Math.abs(j - hc[b]);
            if (ativo[b]) {
              if (forte[b] && fam !== famTop[b]) c += 3;
              if (o !== null) c += 2;                                                                // visto em OUTRA coluna...
            }
            C[base + b] = c;
          }
          if (o !== null) o.forEach(function (ob) { if (ob < m && ativo[ob]) C[base + ob] -= 2; });   // ...e nunca nesta
        }
        return C;
      }
      var seqs = new Map();
      info.forEach(function (d) {
        if (ehVal(d) && !comCab(d)) {
          if (!seqs.has(d.ck)) seqs.set(d.ck, { c: new Cont(), l: new Map() });
          var tp = d.val.map(function (x) { return x[2]; }), k = JSON.stringify(tp), e = seqs.get(d.ck);
          e.c.add(k); if (!e.l.has(k)) e.l.set(k, tp);
        }
      });
      var ref = new Map();
      seqs.forEach(function (e, ch) {
        var maxL = 0; e.l.forEach(function (tp) { if (tp.length > maxL) maxL = tp.length; });
        var melhor = null, mq = -1;
        e.c.m.forEach(function (q, k) { if (e.l.get(k).length === maxL && q > mq) { melhor = k; mq = q; } });
        ref.set(ch, e.l.get(melhor));
      });
      // endereço de cada valor: d.end = [[chave, nome, coluna, texto]]. A chave é o JSON do endereço ([tag, lista, resto...],
      // como no protótipo). F-104 (M-2): montada uma vez por (lista, tag, resto) e reaproveitada, em vez de serializar a
      // lista inteira do cabeçalho a cada célula
      var chaves = new Map();
      // F-104 (M-3): rótulos de COLUNA (cabeçalho em cima ou rótulo à esquerda), na ordem em que aparecem. Título de
      // bloco, "Antes de" e "Sem nome" não entram: só daqui sai o vocabulário que a memória pode guardar.
      var rotCol = [], rotColVisto = new Set();
      function rotuloDeColuna(t) { if (!rotColVisto.has(t)) { rotColVisto.add(t); rotCol.push(t); } }
      function chaveEnd(tag, ck, resto) {
        var porCk = chaves.get(ck), sub = resto ? JSON.stringify(resto) : '';
        if (!porCk) { porCk = new Map(); chaves.set(ck, porCk); }
        var k = porCk.get(tag + sub);
        if (k === undefined) { k = '[' + JSON.stringify(tag) + ',' + ck + (resto ? ',' + sub.slice(1) : ']'); porCk.set(tag + sub, k); }
        return k;
      }
      info.forEach(function (d) {
        d.end = [];
        if (!d.ch) return;
        var papel = d.papel || 'reg';
        if (d.ch[0] === 'R') {                                                                       // rótulo à esquerda
          d.val.forEach(function (x) {
            var j = x[0], t = x[1], esq = d.rot.filter(function (r) { return r[0] < j; });
            if (esq.length) {
              var u = esq[esq.length - 1][1], tr = d.trecho ? d.trecho.get(u) : undefined;
              d.end.push([JSON.stringify(tr === undefined ? ['rot', u] : ['rot', u, tr]), tiraDoisPontos(u).trim() + (tr === undefined ? '' : ' (' + tr + ')'), j, t]);
              rotuloDeColuna(tiraDoisPontos(u).trim());
            }
            else d.end.push([chaveEnd('ini', d.ck, null), 'Antes de "' + tiraDoisPontos(d.rot[0][1]) + '"', j, t]);
          });
        } else if (comCab(d)) {                                                                      // cabeçalho em cima
          var g = d.gov, hc = g.rot.map(function (x) { return x[0]; });
          var al = custoDp(d.val.length, hc.length, custoConteudo(d, hc));
          var ultimo = null;
          d.val.forEach(function (x, i) {
            var k = al[i], j = x[0], t = x[1];
            if (k === null) {
              var nome = ultimo ? 'Sem nome (depois de "' + ultimo + '")' : 'Sem nome (antes de "' + tiraDoisPontos(g.rot[0][1]) + '")';
              d.end.push([chaveEnd('cab-sem', g.ck, [ultimo, papel]), nome, j, t]);
            } else {
              var nm = tiraDoisPontos(g.rot[k][1]).trim(); ultimo = nm; rotuloDeColuna(nm);
              var cg = g.chavesCab || (g.chavesCab = {}), cp = cg[papel] || (cg[papel] = []);              // mesma chave, guardada no cabeçalho
              if (cp[k] === undefined) cp[k] = chaveEnd('cab', g.ck, [nm, papel]);
              d.end.push([cp[k], nm + (papel === 'det' ? ' (detalhe)' : ''), j, t]);
            }
          });
        } else {                                                                                     // título em cima ou nada
          var gv = d.gov, titulo = gv ? tiraDoisPontos(gv.rot[0][1]).trim() : null, rf = ref.get(d.ck);
          var al2 = alinharTipos(d.val.map(function (x) { return x[2]; }), rf)[0];
          d.val.forEach(function (x, i) {
            var k = al2[i];
            var nome = titulo ? (rf.length === 1 ? titulo : titulo + ' · ' + ((k || 0) + 1)) : null;   // um valor só: o nome é o título
            d.end.push([chaveEnd('ord', d.ck, [k, papel]), nome, x[0], x[1]]);
          });
        }
      });
      return rotCol;
    }

    function tempoTxt(s) {
      if (s < 3600) return Math.floor(s / 60) + ' min';
      if (s < 86400 * 2) return fmtN(s / 3600, 1) + ' h';
      return fmtN(s / 86400, 0) + ' dias';
    }
    var NOMES_TIPO = { data: 'data', tempo: 'tempo', valor: 'valor (R$)', numero: 'número', codigo: 'código', frase: 'texto longo', termo: 'texto curto' };
    function nomeTipo(t) { return t == null ? 'vazio' : (NOMES_TIPO[t] || t); }
    function mediana(xs) {
      var a = xs.slice().sort(function (x, y) { return x - y; }), n = a.length;
      return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
    }

    // ---------- R21 qual data é: rótulo > vizinhos > linha do tempo ----------
    var SIGNIFICADOS = [   // (significado, raízes de palavras) — vocabulário geral da língua, não de um relatório
      ['Previsão / programada', ['prev', 'program', 'agend', 'prazo', 'venc', 'estimad']],
      ['Nascimento', ['nasc']],
      ['Competência / período', ['compet', 'referen', 'period']],
      ['Encerramento / baixa', ['baixa', 'encerr', 'fech', 'finaliz', 'saida']],
      ['Início do serviço', ['inici', 'comec', 'partida']],
      ['Fim do serviço / executado', ['exec', 'realiz', 'atendid']],
      ['Fim', ['final', 'fim', 'termin', 'conclu']],
      ['Abertura / pedido', ['abert', 'pedid', 'solicit', 'emiss', 'emitid', 'criad', 'criac', 'cadastr', 'registr', 'entrada', 'chamad']],
      ['Compra / nota', ['compra', 'nota', 'fatur', 'venda']]
    ];
    var SERVICO = ['funcion', 'tecnic', 'colabor', 'servic', 'executor', 'operador', 'mao'];
    function tokens(t) {
      t = String(t).normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase();
      return t.split(/[^a-z0-9]+/).filter(function (x) { return x.length >= 3; });
    }
    function bate(tks, raizes) {
      return tks.some(function (tk) { return raizes.some(function (r) { return tk.indexOf(r) === 0 || (tk.length <= 4 && r.indexOf(tk) === 0); }); });   // só abreviação curta
    }
    function significado(texto) {
      var tk = tokens(texto);
      for (var i = 0; i < SIGNIFICADOS.length; i++) if (bate(tk, SIGNIFICADOS[i][1])) return SIGNIFICADOS[i][0];
      return null;
    }
    var ORDEM_NAT = { 'Abertura / pedido': 0, 'Compra / nota': 1, 'Início do serviço': 2, 'Fim do serviço / executado': 3, 'Encerramento / baixa': 4 };
    function inferirDatas(gs, notas) {
      gs.forEach(function (g) {
        var nome = g.nome || '', sig = significado(nome), conf = 'alta', mot = 'o rótulo diz "' + nome + '"';
        if (!sig) {
          var vp = g.vizPerto.mais();
          for (var i = 0; i < vp.length; i++) {
            sig = significado(vp[i][0]);
            if (sig) { conf = 'média'; mot = 'não tem rótulo próprio; o vizinho mais perto é "' + vp[i][0] + '"'; break; }
          }
        }
        if (sig === 'Fim') {
          var serv = false;
          g.vizTodos.m.forEach(function (q, v) { if (bate(tokens(v), SERVICO)) serv = true; });
          sig = serv ? 'Fim do serviço / executado' : 'Encerramento / baixa';
          mot += serv ? ' (perto de quem fez o serviço)' : ' (sem ninguém do serviço por perto: é o fim do registro)';
        }
        if (!sig) {
          var viz = g.vizPerto.mais(1).map(function (x) { return tiraDoisPontos(x[0]).trim(); });
          if (viz.length) { sig = 'Outra'; conf = 'média'; mot = 'nenhuma palavra de data conhecida; está junto de "' + viz[0] + '" → data de ' + viz[0]; }
        }
        g.qual_data = { sig: sig || '?', conf: sig ? conf : 'baixa', mot: sig ? mot : 'sem rótulo e sem vizinho: preciso que você diga' };
      });
      var porNome = new Map(); gs.forEach(function (g) { porNome.set(g.nome, g); });
      notas.forEach(function (n) {                                                                   // confere rótulo contra o tempo
        var a = porNome.get(n.antes), b = porNome.get(n.depois);
        if (!a || !b) return;
        var sa = a.qual_data.sig, sb = b.qual_data.sig;
        if (sa in ORDEM_NAT && sb in ORDEM_NAT && ORDEM_NAT[sa] > ORDEM_NAT[sb])
          [a, b].forEach(function (g) { g.qual_data.conf = 'baixa'; g.qual_data.mot += '; mas a ordem no tempo não bate (' + n.antes + ' vem antes de ' + n.depois + ')'; });
      });
      var sem = gs.filter(function (g) { return g.qual_data.sig === '?'; });
      if (gs.length < 2 || !sem.length) return;
      var ordenaveis = gs.filter(function (g) { var s = g.qual_data.sig; return s !== 'Previsão / programada' && s !== 'Nascimento' && s !== 'Competência / período'; });
      var depoisDe = new Cont();
      notas.forEach(function (n) { if (porNome.has(n.antes) && porNome.has(n.depois)) depoisDe.add(n.depois); });
      var usados = new Set(gs.map(function (g) { return g.qual_data.sig; }));
      function marca(g, sig, conf, mot) { g.qual_data.sig = sig; g.qual_data.conf = conf; g.qual_data.mot = mot; usados.add(sig); }
      // R21c par por proximidade: duas sem rótulo quase sempre a minutos/horas uma da outra = início e fim do serviço
      var pares = notas.filter(function (n) { return sem.indexOf(porNome.get(n.antes)) >= 0 && sem.indexOf(porNome.get(n.depois)) >= 0 && n.seg <= 86400; })
        .map(function (n, i) { return [n, i]; }).sort(function (x, y) { return x[0].seg - y[0].seg || x[1] - y[1]; }).map(function (x) { return x[0]; });
      pares.forEach(function (n) {
        var a = porNome.get(n.antes), b = porNome.get(n.depois);
        if (a.qual_data.sig !== '?' || b.qual_data.sig !== '?' || usados.has('Início do serviço')) return;
        marca(a, 'Início do serviço', 'média', 'sem rótulo; anda junto com "' + b.nome + '" (diferença típica ' + n.tipico + '): é o começo do par');
        marca(b, 'Fim do serviço / executado', 'média', 'sem rótulo; anda junto com "' + a.nome + '" (diferença típica ' + n.tipico + '): é o fim do par');
      });
      // pontas: a mais antiga é a abertura, a mais recente o encerramento
      if (ordenaveis.length) {
        var pos = new Map(); ordenaveis.forEach(function (g) { pos.set(g.nome, depoisDe.get(g.nome)); });
        var vs = Array.from(pos.values()), mn = minDe(vs), mx = maxDe(vs);
        ordenaveis.filter(function (g) { return g.qual_data.sig === '?'; }).forEach(function (g) {
          if (pos.get(g.nome) === mn && !usados.has('Abertura / pedido')) marca(g, 'Abertura / pedido', 'média', 'sem rótulo; é a mais antiga de todas as datas do registro');
          else if (pos.get(g.nome) === mx && !usados.has('Encerramento / baixa')) marca(g, 'Encerramento / baixa', 'média', 'sem rótulo; é a mais recente de todas as datas do registro');
        });
      }
      // meio: entre a abertura e o início do serviço = compra/material; senão, perguntar
      var ini = gs.find(function (g) { return g.qual_data.sig === 'Início do serviço'; }) || null;
      var abe = gs.find(function (g) { return g.qual_data.sig === 'Abertura / pedido'; }) || null;
      ordenaveis.filter(function (g) { return g.qual_data.sig === '?'; }).forEach(function (g) {
        var depAbe = notas.some(function (n) { return abe && n.antes === abe.nome && n.depois === g.nome; });
        var antIni = notas.some(function (n) { return ini && n.antes === g.nome && n.depois === ini.nome; });
        if (depAbe && antIni) marca(g, 'Compra / nota', 'baixa', 'sem rótulo; fica entre a abertura e o início do serviço (compra de material?) — confira');
        else g.qual_data.mot = 'sem rótulo; fica no meio do processo e não deu para saber qual é: preciso que você diga';
      });
    }

    // tipo de campo pelas regras (R4, R9, R23)
    function sugerirTipo(g, total) {
      var t = g.tipo_maioria, vals = g.valores, dist = new Set(vals).size;
      if (g.codigo_de) return 'Categoria';                                                           // R23: código de outra coluna
      if (t === 'numero' && /valor|pre[cç]o|total|custo|r\$/.test((g.nome || '').toLowerCase()) && vals.every(function (v) { return /,\d{2}$/.test(v); })) return 'Valor (R$)';   // rótulo de dinheiro
      if (t === 'numero' && vals.some(function (v) { return R_DEC.test(v); })) return 'Número';         // tem casas decimais: é medida
      if (t === 'termo' && dist === vals.length && vals.length >= 0.9 * total && total >= 3) return 'Categoria';   // um nome por registro: serve para filtrar/agrupar
      if ((t === 'numero' || t === 'codigo') && dist >= 0.95 * vals.length && vals.length >= 0.9 * total) return 'Código (identifica o registro)';
      if (t === 'data') return 'Data';
      if (t === 'tempo') return 'Tempo (duração)';
      if (t === 'valor') return 'Valor (R$)';
      if ((t === 'numero' || t === 'codigo') && vals.length >= 3 && dist >= 0.9 * vals.length) return 'Código';   // ⚖️ cada valor diferente (plaqueta, série): identifica, não se soma
      if (t === 'numero') return 'Número';
      if (t === 'frase') return 'Texto';
      if ((t === 'termo' || t === 'codigo') && dist <= 0.5 * vals.length) return 'Categoria';         // curto e repete
      return 'Texto';
    }

    // ---------- montagem ----------
    function montar(linhas, nomeArq) {
      cacheTipo = new Map(); cacheData = new Map();
      bufC = new Float64Array(0); bufD = new Float64Array(0); bufP = new Uint8Array(0);
      var base = { arquivo: String(nomeArq == null ? '' : nomeArq).split(/[\\/]/).pop(), linhas: linhas.length, recuo: 0, registros: 0, grupos: [], tabela: [],
        datas: [], sem_id: 0, totais: [], notas: 0, colunas_sujeira: [], rotulos_de_coluna: [] };
      var an = analisar(linhas), info = an.info;
      base.rotulos = an.rot.size;
      if (!info.some(function (d) { return d.val.length; })) { base.como = 'só modelo, nenhum valor preenchido'; return base; }
      var aa = acharAncora(info);
      if (!aa) { base.como = 'sem registros'; return base; }
      if (aa.k !== null) reancorar(info, aa.ancora, aa.k);
      var rg = registros(info, aa.ancora);
      if (!rg) { base.como = 'sem registros'; return base; }
      var blocos = rg.blocos, contexto = rg.contexto, recuo = rg.recuo;
      // R14c (F-98): trecho interno. Linha só de título ("Itens relacionados") depois de rótulos com valor, dentro
      // do mesmo registro: rótulo que REPETE depois dela (o 2º "Tipo") leva o título do trecho no nome, em vez de "(2)"
      // B-19 (F-110): só é título de trecho a linha que aparece igual em pelo menos 80% dos registros; um valor que
      // varia (nome do responsável repetido) não é título e não pode virar parte do nome da coluna
      var emBlocos = new Map();
      blocos.forEach(function (bloco) {
        var ja = new Set();
        bloco.forEach(function (k) { var d = info[k]; if (d.ch && d.ch[0] === 'R' && d.soTitulo) ja.add(tiraDoisPontos(d.rot[0][1]).trim()); });
        ja.forEach(function (t) { emBlocos.set(t, (emBlocos.get(t) || 0) + 1); });
      });
      var tituloValido = function (t) { return (emBlocos.get(t) || 0) >= 0.8 * blocos.length; };
      blocos.forEach(function (bloco) {
        var vistos = new Set(), comVal = false, trecho = null, nTre = 1;
        bloco.forEach(function (k) {
          var d = info[k];
          if (!d.ch || d.ch[0] !== 'R') return;
          if (d.soTitulo) { if (comVal) { var tt = tiraDoisPontos(d.rot[0][1]).trim(); trecho = tituloValido(tt) ? tt : String(++nTre) /* linha que varia não é título: só o número, "Tipo (2)" */; } return; }
          if (!d.val.length) return;
          comVal = true;
          d.val.forEach(function (x) {
            var esq = d.rot.filter(function (r) { return r[0] < x[0]; });
            if (!esq.length) return;
            var u = esq[esq.length - 1][1];
            if (trecho && vistos.has(u)) { if (!d.trecho) d.trecho = new Map(); d.trecho.set(u, trecho); }
            vistos.add(u);
          });
        });
      });
      base.rotulos_de_coluna = enderecar(info);

      // os 3 rótulos mais perto da coluna j (empate: o que vem antes na lista). F-104 (M-2): escolha direta dos 3,
      // com o mesmo resultado da ordenação estável inteira, sem ordenar a lista toda a cada célula
      function maisPerto3(viz, j) {
        var top = [];                                                                                // [distância, índice, texto], em ordem
        for (var i = 0; i < viz.length; i++) {
          var dist = Math.abs(viz[i][0] - j), p = top.length;
          while (p > 0 && top[p - 1][0] > dist) p--;                                                 // estável: só passa à frente de quem é maior
          if (p < 3) { top.splice(p, 0, [dist, i, viz[i][1]]); if (top.length > 3) top.pop(); }
        }
        return top.map(function (x) { return x[2]; });
      }
      var grupos = new Map(), ordem = [];
      function grupo(key, nome, ctx) {                    // key = chave do endereço (e[0])
        if (!grupos.has(key)) {
          grupos.set(key, { nome: nome, ctx: ctx, cel: [], porReg: new Cont(), vizTodos: new Cont(), vizPerto: new Cont() }); ordem.push(key);
        }
        return grupos.get(key);
      }
      // R8: confirmar linhas de total (número = registros do trecho ou do arquivo, ou soma da coluna)
      var posReg = blocos.map(function (b) { return b[0]; }), totalReg = blocos.length, totais = [];
      var marcos = [], atual = new Map();                 // R11b: contexto repetido com o mesmo valor é continuação (quebra de página)
      info.forEach(function (d, k) {
        if (d.cand_total) marcos.push(k);
        else if (contexto.has(d.ck) && d.val.length) {
          var vals = JSON.stringify(d.val.map(function (x) { return x[1]; }));
          if (atual.get(d.ck) !== vals) { marcos.push(k); atual.set(d.ck, vals); }
        }
      });
      function valorNum(t) {
        t = t.replace(/[R$\s]/g, '');
        if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(/,/g, '.');
        return pyFloat(t);
      }
      info.forEach(function (d, k) {
        if (!d.cand_total) return;
        var num = d.val.find(function (x) { var tp = x[2]; return tp === 'numero' || tp === 'valor'; })[1];
        var ant = -1; marcos.forEach(function (m) { if (m < k && m > ant) ant = m; });
        var trecho = posReg.filter(function (p) { return ant < p && p < k; }).length;
        var vn = valorNum(num);
        if (vn !== null && (vn === trecho || vn === totalReg)) {
          d.eh_total = true; totais.push({ linha: k + 1, valor: num, conferido: 'igual a ' + (vn === trecho ? trecho : totalReg) + ' registros' });
        } else if (vn !== null) {                                                                    // R8b: igual à SOMA da coluna nos registros do trecho
          var col = d.val.find(function (x) { return x[1] === num; })[0], soma = 0, parcelas = 0;
          posReg.forEach(function (p, ib) {
            if (!(ant < p && p < k)) return;
            blocos[ib].forEach(function (kk) {
              if (kk === k) return;                                                                  // a própria linha não entra na soma
              info[kk].val.forEach(function (x) { var vv; if (x[0] === col && (vv = valorNum(x[1])) !== null) { soma += vv; parcelas++; } });
            });
          });
          if (parcelas >= 2 && Math.abs(soma - vn) < 0.01) { d.eh_total = true; totais.push({ linha: k + 1, valor: num, conferido: 'igual à soma da coluna (' + num + ')' }); }
        }
      });

      var tabela = [], ctxAtual = new Map(), semId = 0;
      info.slice(0, blocos[0][0]).forEach(function (d) {
        if (contexto.has(d.ck) && !d.eh_total) d.end.forEach(function (e) { ctxAtual.set(e[0], e[3]); grupo(e[0], e[1], true); });
      });
      blocos.forEach(function (bloco, r) {
        var lin = new Map(), ctxReg = null;
        var i0 = bloco[0] + recuo < info.length ? bloco[0] + recuo : bloco[0];
        if (info[i0].sem_id) { lin.set('__sem_id__', ['sim']); semId++; }
        bloco.forEach(function (k) {
          var d = info[k];
          if (!d.ck || d.eh_total) return;
          if (contexto.has(d.ck)) {
            if (ctxReg === null && k > bloco[0] + recuo) ctxReg = new Map(ctxAtual);
            d.end.forEach(function (e) { ctxAtual.set(e[0], e[3]); grupo(e[0], e[1], true); });
            return;
          }
          var viz = d.rot.concat(d.gov ? d.gov.rot : []);
          d.end.forEach(function (e) {
            var nome = e[1], j = e[2], t = e[3], key = e[0];
            var g = grupo(key, nome, false); g.cel.push([r, d.i + 1, j + 1, t]); g.porReg.add(r);
            if (g.cel.length <= 50) {
              viz.forEach(function (x) { g.vizTodos.add(x[1]); });
              maisPerto3(viz, j).forEach(function (x) { if (tiraDoisPontos(x).trim() !== (nome || '')) g.vizPerto.add(x); });
            }
            if (!lin.has(key)) lin.set(key, []);
            lin.get(key).push(t);
          });
        });
        (ctxReg !== null ? ctxReg : ctxAtual).forEach(function (t, key) { lin.set(key, [t]); grupos.get(key).cel.push([r, null, null, t]); });
        tabela.push(lin);
      });

      var total = tabela.length, semNome = 0;
      ordem.forEach(function (key) {
        var g = grupos.get(key);
        g.valores = g.cel.map(function (c) { return c[3]; });
        g.tv = g.valores.map(tipo);                                                                   // F-104 (M-2): o tipo de cada valor, uma vez só
        var tipos = new Cont(); g.tv.forEach(function (tp) { tipos.add(tp); });
        var tm = tipos.mais(1); g.tipo_maioria = tm.length ? tm[0][0] : null;
        g.mascaras = new Cont(); g.valores.forEach(function (v, i) { if (g.tv[i] === g.tipo_maioria) g.mascaras.add(mascara(v)); });
        g.vocab = new Cont(); g.valores.forEach(function (v) { g.vocab.add(v); });
        g.preenchido = total ? new Set(g.cel.map(function (c) { return c[0]; })).size / total : 0;
        g.lista = g.porReg.m.size ? maxDe(Array.from(g.porReg.m.values())) : 1;
        if (!g.nome) { semNome++; g.nome = 'Grupo ' + semNome + ' (sem nome)'; }
      });
      var vistosNome = new Cont();                                                                   // nomes repetidos ganham número
      ordem.forEach(function (key) {
        var g = grupos.get(key); vistosNome.add(g.nome);
        if (vistosNome.get(g.nome) > 1) g.nome = g.nome + ' (' + vistosNome.get(g.nome) + ')';
      });
      var gl = ordem.map(function (key) { return grupos.get(key); });

      // R17 não pertence; R18 grupo raro
      gl.forEach(function (g) {
        var fm = familia(g.tipo_maioria);
        g.qFam = g.tv.filter(function (tp) { return familia(tp) === fm; }).length;
        g.mascTop = g.mascaras.mais(1)[0] || null;
        g.mascTot = 0; g.mascaras.m.forEach(function (q) { g.mascTot += q; });
      });
      function estranha(g, v, tp) {
        var fm = familia(g.tipo_maioria);
        if (g.tipo_maioria && familia(tp) !== fm && g.vocab.get(v) <= 2 && g.qFam >= 0.6 * g.cel.length)
          return 'tipo diferente (' + nomeTipo(tp) + ' no meio de ' + nomeTipo(g.tipo_maioria) + ')';
        if ((tp === 'numero' || tp === 'codigo') && tp === g.tipo_maioria && g.mascaras.m.size) {
          var mc = g.mascTop[0], qm = g.mascTop[1];
          if (qm >= 0.8 * g.mascTot && Math.abs(mascara(v).length - mc.length) >= 2) return 'formato diferente (' + mascara(v) + '; a maioria é ' + mc + ')';
        }
        return null;
      }
      function notaEm(g, v) {
        var p = 0;
        if (familia(tipo(v)) === familia(g.tipo_maioria)) p += 3;
        if (g.mascaras.has(mascara(v))) p += 2;
        if (g.vocab.get(v)) p += 3;
        return p;
      }
      gl.forEach(function (g) {
        g.marcadas = [];
        g.cel.forEach(function (c, i) {
          if (c[1] === null) return;
          var motivo = estranha(g, c[3], g.tv[i]);
          if (motivo) {
            var outros = gl.filter(function (h) { return h !== g; }).map(function (h) { return [notaEm(h, c[3]), h.nome]; })
              .sort(function (a, b) { return b[0] - a[0] || (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0); });
            g.marcadas.push({ reg: c[0] + 1, linha: c[1], valor: c[3], motivo: motivo, sugestao: outros.length && outros[0][0] >= 5 ? outros[0][1] : 'grupo novo' });
          }
        });
        if (g.preenchido > 0 && g.preenchido < 0.05 && !g.ctx && total > 20) g.aviso = 'aparece só em ' + g.porReg.m.size + ' de ' + total + ' registros: é mesmo um grupo?';
      });

      // R23 número que é "apelido" de uma categoria (cada número anda sempre com o mesmo texto, e vice-versa)
      var porRegVal = new Map();
      gl.forEach(function (g) { var m = new Map(); g.cel.forEach(function (c) { if (!m.has(c[0])) m.set(c[0], c[3]); }); porRegVal.set(g, m); });
      gl.forEach(function (g) {
        var A = porRegVal.get(g);
        if (g.tipo_maioria !== 'numero' || g.ctx || g.preenchido < 0.5 || Array.from(A.values()).some(function (v) { return R_DEC.test(v); })) return;
        var nd = new Set(A.values()).size;
        if (nd < 3 || nd > 0.5 * A.size) return;
        for (var i = 0; i < gl.length; i++) {
          var h = gl[i];
          if (h === g || familia(h.tipo_maioria) !== 'texto') continue;
          var B = porRegVal.get(h), com = Array.from(A.keys()).filter(function (r) { return B.has(r); });
          if (com.length < 10) continue;
          var ida = new Map(), volta = new Map();
          com.forEach(function (r) {
            var a = A.get(r), b = B.get(r);
            if (!ida.has(a)) ida.set(a, new Cont()); ida.get(a).add(b);
            if (!volta.has(b)) volta.set(b, new Cont()); volta.get(b).add(a);
          });
          var soma = function (M) { var s = 0; M.forEach(function (c) { s += c.mais(1)[0][1]; }); return s; };
          if (soma(ida) / com.length >= 0.95 && soma(volta) / com.length >= 0.95) { g.codigo_de = h.nome; break; }
        }
      });

      // R19 datas: quem vem antes de quem, distância típica, quem fura a ordem
      var datas = gl.filter(function (g) { return g.tipo_maioria === 'data' && !g.ctx; });
      var por = new Map();
      datas.forEach(function (g) {
        g.cel.forEach(function (c) {
          var dt = paraData(c[3]);
          if (dt !== null) { if (!por.has(g.nome)) por.set(g.nome, new Map()); var m = por.get(g.nome); if (!m.has(c[0])) m.set(c[0], dt); }
        });
      });
      var notasDatas = [], vazio = new Map();
      for (var a = 0; a < datas.length; a++) for (var b = a + 1; b < datas.length; b++) {
        var A = por.get(datas[a].nome) || vazio, B = por.get(datas[b].nome) || vazio;
        var com = Array.from(A.keys()).filter(function (r) { return B.has(r); });
        if (com.length < 5) continue;
        var fr = com.filter(function (r) { return A.get(r) <= B.get(r); }).length / com.length;
        if (fr >= 0.9 || fr <= 0.1) {
          var pri = fr >= 0.9 ? datas[a] : datas[b], seg = fr >= 0.9 ? datas[b] : datas[a], X = fr >= 0.9 ? A : B, Y = fr >= 0.9 ? B : A;
          var ok = com.filter(function (r) { return X.get(r) <= Y.get(r); });
          var dif = ok.length ? mediana(ok.map(function (r) { return (Y.get(r) - X.get(r)) / 1000; })) : 0;
          var furam = com.filter(function (r) { return X.get(r) > Y.get(r); }).map(function (r) { return r + 1; });
          notasDatas.push({ antes: pri.nome, depois: seg.nome, tipico: tempoTxt(dif), seg: dif, casos: com.length, furam: furam.slice(0, 8), n_furam: furam.length });
        }
      }
      inferirDatas(gl.filter(function (g) { return g.tipo_maioria === 'data'; }), notasDatas);         // R21

      var sujeira = new Cont(), cheio = new Cont();                                                   // R20 colunas só com vazio/sujeira
      linhas.forEach(function (l) { l.forEach(function (c, j) { if (c) (tipo(c) ? cheio : sujeira).add(j); }); });
      var colSuj = []; sujeira.m.forEach(function (q, j) { if (!cheio.get(j)) colSuj.push(j + 1); });
      colSuj.sort(function (x, y) { return x - y; });

      // saída em JSON puro (tabela por nome de grupo)
      var nomeDe = new Map(); ordem.forEach(function (key) { nomeDe.set(key, grupos.get(key).nome); });
      base.como = aa.como; base.recuo = recuo; base.registros = total; base.datas = notasDatas; base.sem_id = semId; base.totais = totais;
      base.notas = rg.notas.length; base.colunas_sujeira = colSuj;
      // F-98 (E4, registro inteiro): primeira e última linha (0 = 1ª linha do arquivo) do trecho de cada registro, para a miniatura
      base.linhas_do_registro = blocos.map(function (b) { return b.length ? [info[b[0]].i, info[b[b.length - 1]].i] : null; });
      // F-104 (M-1): linha sem protótipo, para uma coluna chamada __proto__ (ou constructor) ser coluna comum
      base.tabela = tabela.map(function (lin) { var o = Object.create(null); lin.forEach(function (v, key) { o[key === '__sem_id__' ? key : nomeDe.get(key)] = v; }); return o; });
      base.grupos = gl.map(function (g) {
        var o = { nome: g.nome, tipo_maioria: g.tipo_maioria, ctx: !!g.ctx, valores: g.valores, cel: g.cel, preenchido: g.preenchido, lista: g.lista,
          marcadas: g.marcadas, viz_perto: g.vizPerto.mais(), viz_todos: Array.from(g.vizTodos.m.keys()) };
        if (g.aviso) o.aviso = g.aviso;
        if (g.codigo_de) o.codigo_de = g.codigo_de;
        if (g.qual_data) o.qual_data = { sig: g.qual_data.sig, conf: g.qual_data.conf, mot: g.qual_data.mot };
        return o;
      });
      cacheTipo = new Map(); cacheData = new Map();
      bufC = new Float64Array(0); bufD = new Float64Array(0); bufP = new Uint8Array(0);
      return base;
    }

    // Core.formula(linhas, nome): linhas = células como saem do leitor (antes do R2/R3)
    function formula(linhas, nome) {
      var ls = (Array.isArray(linhas) ? linhas : []).map(function (l) {
        return (Array.isArray(l) ? l : []).map(function (c) { return (c == null ? '' : String(c)).trim(); });
      });
      return montar(preparar(ls), nome);
    }
    formula.tipo = tipo; formula.paraData = paraData; formula.sugerirTipo = sugerirTipo; formula.tokens = tokens; formula.bate = bate; formula.SERVICO = SERVICO;
    return formula;
  })();

  /* ----- CÉREBRO: neurônios → ligações (carga de fora + uso) → raciocínio → senso crítico → boca ----- */
  var cerebro = (function () {
    var PESO_REGRA = 4.0, PESO_RAIZ = 1.0, PROVISORIO = 0.3, CONF_REGRA = { 'alta': 1.0, 'média': 0.6, 'baixa': 0.3 };
    var SOZINHO = 'Já identifiquei sozinho', AJUDA = 'Preciso da sua ajuda', ID = 'Código (identifica o registro)';
    var F = formula, L = null, memEmbutida, memZero;

    function lerArquivoNode(nome) {   // só fora do navegador (testes em Node, sem build): lê o JSON ao lado do core.js
      try { if (typeof require === 'function' && typeof __dirname === 'string') return require('fs').readFileSync(require('path').join(__dirname, nome), 'utf8'); } catch (e) { /* sem arquivo */ }
      return null;
    }
    function ehObj(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
    function livro() {
      if (L) return L;
      var bruto = LIVRO_TXT != null ? LIVRO_TXT : lerArquivoNode('livro_de_conceitos.json'), lv = null;
      try { lv = typeof bruto === 'string' ? JSON.parse(bruto) : null; } catch (e) { lv = null; }
      if (!ehObj(lv) || !ehObj(lv.tipos_de_campo) || !ehObj(lv.tipos_de_data) || !Array.isArray(lv.ordem_natural_das_datas)) return null;
      var ordem = new Map(); lv.ordem_natural_das_datas.forEach(function (p, i) { ordem.set(p, i); });
      var raizes = [];
      Object.keys(lv.tipos_de_data).forEach(function (p) { (lv.tipos_de_data[p] || []).forEach(function (r) { raizes.push([r, p]); }); });
      L = { TIPOS: Object.keys(lv.tipos_de_campo), PAPEIS: Object.keys(lv.tipos_de_data), ORDEM: ordem, RAIZES: raizes,
        LIMIAR: typeof lv.limiar_de_certeza === 'number' ? lv.limiar_de_certeza : 0.75, VAZIAS: new Set(lv.palavras_vazias || []),
        GENERICOS: new Set(Array.isArray(lv.rotulos_genericos) ? lv.rotulos_genericos.filter(function (x) { return typeof x === 'string'; }) : []), bruto: lv };
      return L;
    }
    function tokens(t) { var lv = livro(); return F.tokens(t || '').filter(function (tk) { return !lv.VAZIAS.has(tk); }); }
    function raizDe(tk) {
      var rs = livro().RAIZES;
      for (var i = 0; i < rs.length; i++) { var r = rs[i][0]; if (tk.indexOf(r) === 0 || (tk.length <= 4 && r.indexOf(tk) === 0)) return rs[i]; }
      return null;
    }
    function semNome(g) { var n = g.nome || ''; return n.indexOf('Grupo ') === 0 && n.indexOf('sem nome') >= 0; }
    function vizPerto(g, n) { var v = Array.isArray(g.viz_perto) ? g.viz_perto : []; return n == null ? v : v.slice(0, n); }

    // ---------------- NEURÔNIOS ----------------
    function neuroniosTipo(g, total) {
      var vals = g.valores, n = vals.length, dist = new Set(vals).size, s = {};
      s['regra:' + F.sugerirTipo(g, total)] = 1.0; s['cara:' + (g.tipo_maioria == null ? 'None' : g.tipo_maioria)] = 1.0;
      var r = n ? dist / n : 0;
      s['repete:' + (r >= 0.95 ? 'nunca' : r >= 0.9 ? 'quase_nunca' : r > 0.5 ? 'pouco' : 'muito')] = 1.0;
      s['preenche:' + (n >= 0.9 * total ? 'sempre' : n >= 0.5 * total ? 'metade' : 'pouco')] = 1.0;
      if (vals.some(function (v) { return /\d[.,]\d/.test(v); })) s.tem_decimal = 1.0;
      if (n && vals.every(function (v) { return /,\d{2}$/.test(v); })) s.centavos = 1.0;
      if (g.codigo_de) s.apelido_de_categoria = 1.0;
      if (!semNome(g)) tokens(g.nome).forEach(function (tk) { s['rot:' + tk] = 1.0; });
      else s.sem_rotulo = 1.0;
      vizPerto(g, 2).forEach(function (x) { tokens(x[0]).forEach(function (tk) { s['viz:' + tk] = Math.max(s['viz:' + tk] || 0, 0.5); }); });
      return s;
    }
    function linhaDoTempo(nome, notas) {
      var antes = notas.filter(function (n) { return n.antes === nome; }), depois = notas.filter(function (n) { return n.depois === nome; }), s = {};
      if (antes.length && !depois.length) s['tempo:a_mais_antiga'] = 1.0;
      if (depois.length && !antes.length) s['tempo:a_mais_recente'] = 1.0;
      if (antes.length && depois.length) s['tempo:no_meio'] = 1.0;
      if (antes.some(function (n) { return n.seg <= 86400; })) s['tempo:comeco_de_par_curto'] = 1.0;
      if (depois.some(function (n) { return n.seg <= 86400; })) s['tempo:fim_de_par_curto'] = 1.0;
      if (!antes.length && !depois.length) s['tempo:sem_par'] = 1.0;
      return s;
    }
    function datasPorRegistro(g) {
      var d = new Map();
      (g.cel || []).forEach(function (c) { var dt = F.paraData(String(c[3])); if (dt !== null && !d.has(c[0])) d.set(c[0], dt); });
      return d;
    }
    function neuroniosTempo(datas, por) {   // décadas antes (nascimento), ordem misturada (previsão/prazo)
      var out = new Map(); datas.forEach(function (g) { out.set(g, {}); });
      datas.forEach(function (a) {
        datas.forEach(function (b) {
          if (a === b) return;
          var A = por.get(a), B = por.get(b), com = Array.from(A.keys()).filter(function (r) { return B.has(r); });
          if (com.length < 5) return;
          var dif = com.map(function (r) { return Math.floor((B.get(r) - A.get(r)) / 86400000); }).sort(function (x, y) { return x - y; });
          var med = dif[Math.floor(dif.length / 2)], fr = dif.filter(function (x) { return x >= 0; }).length / dif.length;
          if (med >= 3650) out.get(a)['tempo:decadas_antes_de_outra'] = 1.0;
          if (fr > 0.1 && fr < 0.9) out.get(a)['tempo:ordem_misturada_com_outra'] = 1.0;
        });
      });
      return out;
    }
    function neuroniosData(g, notas, datasReg, hoje) {
      var q = g.qual_data || { sig: '?', conf: 'baixa' }, s = {};
      s['regra:' + q.sig] = CONF_REGRA.hasOwnProperty(q.conf) ? CONF_REGRA[q.conf] : 0.3;
      if (!semNome(g)) tokens(g.nome).forEach(function (tk) { var r = raizDe(tk); s[r ? 'raiz:' + r[0] : 'rot:' + tk] = 1.0; });
      else s.sem_rotulo = 1.0;
      vizPerto(g, 2).forEach(function (x) {
        tokens(x[0]).forEach(function (tk) { var r = raizDe(tk), f = r ? 'vizraiz:' + r[0] : 'viz:' + tk; s[f] = Math.max(s[f] || 0, 0.5); });
      });
      if ((g.viz_todos || []).some(function (v) { return F.bate(F.tokens(v), F.SERVICO); })) s.servico_perto = 1.0;
      var lt = linhaDoTempo(g.nome, notas); Object.keys(lt).forEach(function (k) { s[k] = lt[k]; });
      var anos = Array.from(datasReg.values()).map(function (ms) { return new Date(ms).getUTCFullYear(); }).sort(function (x, y) { return x - y; });
      if (anos.length) {                                                                              // o ano diz muito (nascimento fica décadas atrás)
        var med = anos[Math.floor(anos.length / 2)];
        s[med <= hoje - 15 ? 'ano:decadas_atras' : 'ano:recente'] = 1.0;
      }
      return s;
    }

    // ---------------- MEMÓRIA (ligações) ----------------
    // F-104 (B-3): versao/aulas inteiros >= 0, conceitos só do livro, teto de tamanho (texto e número de pistas)
    var CARGA_MAX_TEXTO = 20 * 1024 * 1024, CARGA_MAX_PISTAS = 50000;
    function inteiroOk(c, k) { return !(k in c) || (typeof c[k] === 'number' && Number.isInteger(c[k]) && c[k] >= 0); }
    function cargaValida(c) {   // carga de fora: {versao?, aulas?, tipo: {pista: {conceito: força}}, data: {...}}
      if (typeof c === 'string') {
        if (c.length > CARGA_MAX_TEXTO) return null;
        try { c = JSON.parse(c); } catch (e) { return null; }
      }
      if (!ehObj(c) || !inteiroOk(c, 'versao') || !inteiroOk(c, 'aulas')) return null;
      var lv = livro(), pistas = 0;
      if (!lv) return null;
      var ok = ['tipo', 'data'].every(function (parte) {
        var W = c[parte], conhecidos = parte === 'tipo' ? lv.TIPOS : lv.PAPEIS, fs;
        if (!ehObj(W) || !(fs = Object.keys(W)).length) return false;
        pistas += fs.length;
        if (pistas > CARGA_MAX_PISTAS) return false;
        return fs.every(function (f) {
          var cs = W[f], pm = /^(rot|viz):([\s\S]*)$/.exec(f);
          if (pm && !lv.GENERICOS.has(pm[2])) return false;     // F-106 (M-4): rot:/viz: só com palavra da lista permitida
          return ehObj(cs) && Object.keys(cs).every(function (k) {
            return conhecidos.indexOf(k) >= 0 && typeof cs[k] === 'number' && isFinite(cs[k]);
          });
        });
      });
      return ok ? c : null;
    }
    function paraMapa(W) {
      var m = new Map();
      Object.keys(W).forEach(function (f) { var cs = new Map(); Object.keys(W[f]).forEach(function (k) { cs.set(k, W[f][k]); }); m.set(f, cs); });
      return m;
    }
    function novaMemoria(carga) {
      var lv = livro(), mem = { fora: { tipo: new Map(), data: new Map() }, versao: 0, aulas: 0 };
      if (carga) { mem.fora.tipo = paraMapa(carga.tipo); mem.fora.data = paraMapa(carga.data); mem.versao = carga.versao || 0; mem.aulas = carga.aulas || 0; return mem; }
      var poe = function (W, f, c, w) { if (!W.has(f)) W.set(f, new Map()); W.get(f).set(c, w); };
      lv.TIPOS.forEach(function (t) { poe(mem.fora.tipo, 'regra:' + t, t, PESO_REGRA); });
      lv.PAPEIS.forEach(function (p) { poe(mem.fora.data, 'regra:' + p, p, PESO_REGRA); });
      lv.RAIZES.forEach(function (rp) { poe(mem.fora.data, 'raiz:' + rp[0], rp[1], PESO_RAIZ); });
      return mem;
    }
    function memoriaDe(opcoes) {
      if (!('carga' in opcoes) || opcoes.carga === undefined) {
        if (memEmbutida === undefined) {
          var bruto = CARGA_TXT != null ? CARGA_TXT : lerArquivoNode('memoria_carga.json');
          var c = bruto != null ? cargaValida(bruto) : null;
          memEmbutida = c ? novaMemoria(c) : null;
        }
        if (memEmbutida) return memEmbutida;
      } else {
        var cv = opcoes.carga === null ? null : cargaValida(opcoes.carga);
        if (cv) return novaMemoria(cv);
      }
      if (!memZero) memZero = novaMemoria(null);     // sem carga (ou carga ruim): só as regras
      return memZero;
    }
    // B-6 (F-106) + D-112: palavras de rótulo (rot:/viz:, e as da regra criada) que aparecem em célula do arquivo do momento
    // são ignoradas (sem apagar nada do uso: em outro arquivo a palavra pode ser só rótulo). Sem mapa, nada é ignorado.
    var PISTA_PALAVRA = /^(rot|viz):([\s\S]*)$/;
    function palavrasEmCelula(mapa, candidatas) {
      var achadas = new Set();
      if (!candidatas.size || !ehObj(mapa)) return achadas;
      var falta = new Set(candidatas), vistos = new Set();
      (Array.isArray(mapa.grupos) ? mapa.grupos : []).forEach(function (g) {
        if (!falta.size || !ehObj(g)) return;
        var vals = Array.isArray(g.cel) ? g.cel.map(function (c) { return Array.isArray(c) ? c[3] : null; }) : (Array.isArray(g.valores) ? g.valores : []);
        for (var i = 0; i < vals.length && falta.size; i++) {
          var x = vals[i];
          if (x == null) continue;
          x = String(x);
          if (vistos.has(x) || !TEM_LETRA.test(x)) continue;
          if (vistos.size < 200000) vistos.add(x);
          F.tokens(x).forEach(function (tk) { if (falta.has(tk)) { falta.delete(tk); achadas.add(tk); } });
        }
      });
      return achadas;
    }
    var REGRA_TXT = 'regra que aprendi: ';
    function usoValido(u, mapa) {   // memória do uso: {tipo: {pista: {conceito: [força, firme]}}, data: {...}, regras: [...]}
      var r = { tipo: new Map(), data: new Map(), aprendi: new Map() };
      if (!ehObj(u)) return r;
      var regras = Array.isArray(u.regras) ? u.regras : [], cand = new Set();
      ['tipo', 'data'].forEach(function (p) {
        if (ehObj(u[p])) Object.keys(u[p]).forEach(function (f) { var m = PISTA_PALAVRA.exec(f); if (m) cand.add(m[2]); });
      });
      regras.forEach(function (rg) { if (ehObj(rg) && Array.isArray(rg.pistas)) rg.pistas.forEach(function (f) { var m = PISTA_PALAVRA.exec(f); if (m) cand.add(m[2]); }); });
      var proibidas = palavrasEmCelula(mapa, cand);
      var conv = function (W) {
        var m = new Map();
        if (!ehObj(W)) return m;
        Object.keys(W).forEach(function (f) {
          if (!ehObj(W[f])) return;
          var pm = PISTA_PALAVRA.exec(f);
          if (pm && proibidas.has(pm[2])) return;
          var cs = new Map();
          Object.keys(W[f]).forEach(function (k) { var e = W[f][k]; if (Array.isArray(e) && typeof e[0] === 'number' && isFinite(e[0])) cs.set(k, [e[0], !!e[1]]); });
          m.set(f, cs);
        });
        return m;
      };
      r.tipo = conv(u.tipo); r.data = conv(u.data);
      regras.forEach(function (rg) {                  // regra criada pelo app (V2.3): vira uma pista nova com a força do neurônio regra
        if (!regraOk(rg)) return;
        if (rg.pistas.some(function (f) { var m = PISTA_PALAVRA.exec(f); return m && proibidas.has(m[2]); })) return;
        var forca = Math.max(0, 1 - 0.5 * rg.correcoes);
        if (forca > 0) r.aprendi.set(REGRA_TXT + fraseDaRegra(rg), { parte: rg.parte, pistas: rg.pistas, cara: rg.cara, conceito: rg.conceito, w: PESO_REGRA * forca, firme: rg.estado === 'firme' });
      });
      return r;
    }
    function peso(mem, uso, parte, f, c) {
      var ap = uso.aprendi.get(f);
      if (ap) return ap.parte === parte && ap.conceito === c ? ap.w : 0;
      var fs = mem.fora[parte].get(f), w = fs ? (fs.get(c) || 0) : 0;
      var us = uso[parte].get(f), u = us ? us.get(c) : undefined;
      if (u) w += u[0] * (u[1] ? 1.0 : PROVISORIO);
      return w;
    }
    function lembrar(mem, uso, parte, sinais) {   // só o que serve para estas pistas
      var lv = livro(), cands = parte === 'tipo' ? lv.TIPOS : lv.PAPEIS, fs = Object.keys(sinais), placar = new Map();
      cands.forEach(function (c) { var s = 0; fs.forEach(function (f) { s += sinais[f] * peso(mem, uso, parte, f, c); }); placar.set(c, s); });
      return placar;
    }

    // ---------------- RACIOCÍNIO, SENSO CRÍTICO, BOCA ----------------
    function decidir(placar) {
      var ordem = Array.from(placar.entries()).sort(function (a, b) { return b[1] - a[1]; });
      var m = -Infinity; placar.forEach(function (v) { if (v > m) m = v; });
      var ex = new Map(), tot = 0;
      placar.forEach(function (v, c) { var e = Math.exp(v - m); ex.set(c, e); tot += e; });
      var prob = {}; ex.forEach(function (e, c) { prob[c] = e / tot; });
      return { ordem: ordem, prob: prob };
    }
    function prova(mem, uso, parte, sinais, conceito) {
      return Object.keys(sinais).map(function (f) { return [sinais[f] * peso(mem, uso, parte, f, conceito), f]; })
        .sort(function (a, b) {   // regra que o app criou vem primeiro (a tela mostra "regra que aprendi: …"), depois a pista mais forte
          var ra = uso.aprendi.has(a[1]) ? 1 : 0, rb = uso.aprendi.has(b[1]) ? 1 : 0;
          return rb - ra || b[0] - a[0] || (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0);
        })
        .filter(function (x) { return x[0] > 0; }).slice(0, 3).map(function (x) { return x[1]; });
    }
    function sensoCriticoDatas(cd, notas) {
      var ORDEM = livro().ORDEM;
      // 1) um papel da linha do tempo para cada data: a mais forte fica, a outra pensa de novo
      for (var volta = 0; volta < cd.length; volta++) {
        var mudou = false, porPapel = new Map();
        cd.forEach(function (c) { if (ORDEM.has(c.conceito)) { if (!porPapel.has(c.conceito)) porPapel.set(c.conceito, []); porPapel.get(c.conceito).push(c); } });
        porPapel.forEach(function (cs, papel) {
          if (cs.length < 2) return;
          cs = cs.map(function (c, i) { return [c, i]; }).sort(function (a, b) { return b[0].prob[papel] - a[0].prob[papel] || a[1] - b[1]; }).map(function (x) { return x[0]; });
          var usados = new Set(cd.map(function (c) { return c.conceito; }));
          cs.slice(1).forEach(function (c) {
            var alt = null;
            for (var i = 0; i < c.placar.length; i++) { var p = c.placar[i][0]; if (p !== papel && (!ORDEM.has(p) || !usados.has(p))) { alt = p; break; } }
            if (alt) {
              c.senso_critico.push('"' + papel + '" já é de "' + cs[0].grupo + '"; pensei de novo');
              c.conceito = alt; c.certeza = c.prob[alt] * 0.6; usados.add(alt); mudou = true;
            }
          });
        });
        if (!mudou) break;
      }
      // 2) a ordem no tempo tem que bater com a ordem natural
      var por = new Map(); cd.forEach(function (c) { por.set(c.grupo, c); });
      notas.forEach(function (n) {
        var a = por.get(n.antes), b = por.get(n.depois);
        if (!a || !b || !ORDEM.has(a.conceito) || !ORDEM.has(b.conceito)) return;
        if (ORDEM.get(a.conceito) > ORDEM.get(b.conceito)) {
          var msg;
          if (n.n_furam <= 0.1 * n.casos) {                                                         // o tempo é prova forte: troca os papéis
            var x = a.conceito; a.conceito = b.conceito; b.conceito = x;
            msg = 'a ordem no tempo não batia (' + n.antes + ' vem antes de ' + n.depois + '); troquei os papéis';
          } else msg = 'a ordem no tempo não bate (' + n.antes + ' vem antes de ' + n.depois + ')';
          [a, b].forEach(function (c) { c.senso_critico.push(msg); c.certeza *= 0.5; });
        }
      });
    }

    // Core.cerebro.pensar(mapa, opcoes) -> conclusões (uma por grupo para o tipo e uma por data para o papel)
    // opcoes.carga: ausente = a do app; null = sem carga (dia zero); objeto/texto JSON = essa (formato errado = só as regras)
    // opcoes.uso: memória do uso ({tipo, data}: pista -> conceito -> [força, firme]); opcoes.hoje: ano (ou Date) de referência
    function pensar(mapa, opcoes) {
      opcoes = ehObj(opcoes) ? opcoes : {};
      var lv = livro();
      if (!lv || !ehObj(mapa) || !Array.isArray(mapa.grupos)) return [];
      var mem = memoriaDe(opcoes), uso = usoValido(opcoes.uso === undefined ? memoria.uso() : opcoes.uso, mapa);   // uso ausente = o guardado no navegador; null = sem memória
      var hoje = typeof opcoes.hoje === 'number' ? opcoes.hoje : (opcoes.hoje instanceof Date ? opcoes.hoje.getFullYear() : new Date().getFullYear());
      var total = mapa.registros || 0, notas = Array.isArray(mapa.datas) ? mapa.datas : [], out = [];
      var grupos = mapa.grupos.filter(function (g) { return ehObj(g); }).map(function (g) {
        var cel = Array.isArray(g.cel) ? g.cel : (Array.isArray(g.valores) ? g.valores.map(function (v, i) { return [i, null, null, v]; }) : []);
        return { nome: g.nome == null ? '' : String(g.nome), tipo_maioria: g.tipo_maioria == null ? null : g.tipo_maioria, ctx: !!g.ctx, cel: cel,
          valores: cel.map(function (c) { return String(c[3]); }), viz_perto: g.viz_perto, viz_todos: Array.isArray(g.viz_todos) ? g.viz_todos : [],
          codigo_de: g.codigo_de, qual_data: ehObj(g.qual_data) ? g.qual_data : null };
      });
      grupos.forEach(function (g) {
        if (g.ctx || !g.cel.length) return;
        var s = neuroniosTipo(g, total); acendeRegras(s, 'tipo', uso);
        var d = decidir(lembrar(mem, uso, 'tipo', s)), c = d.ordem[0][0];
        out.push({ parte: 'tipo', grupo: g.nome, conceito: c, certeza: d.prob[c], sinais: s, prova: prova(mem, uso, 'tipo', s, c), senso_critico: [] });
      });
      var datas = grupos.filter(function (g) { return g.tipo_maioria === 'data' && !g.ctx && g.qual_data; });
      var por = new Map(); datas.forEach(function (g) { por.set(g, datasPorRegistro(g)); });
      var nt = neuroniosTempo(datas, por), cd = [];
      datas.forEach(function (g) {
        var s = neuroniosData(g, notas, por.get(g), hoje), t = nt.get(g);
        Object.keys(t).forEach(function (k) { s[k] = t[k]; });
        acendeRegras(s, 'data', uso);
        var d = decidir(lembrar(mem, uso, 'data', s)), c = d.ordem[0][0];
        cd.push({ parte: 'data', grupo: g.nome, conceito: c, certeza: d.prob[c], sinais: s, placar: d.ordem, prob: d.prob, senso_critico: [] });
      });
      sensoCriticoDatas(cd, notas);                                                                  // senso crítico
      cd.forEach(function (c) { c.prova = prova(mem, uso, 'data', c.sinais, c.conceito); delete c.placar; delete c.prob; out.push(c); });
      var ids = out.filter(function (c) { return c.parte === 'tipo' && c.conceito === ID; });       // um identificador por registro
      ids.slice(1).forEach(function (c) {
        c.conceito = 'Código'; c.certeza = Math.min(c.certeza, 0.9);
        c.senso_critico.push('"' + ids[0].grupo + '" já identifica o registro; este é outro código');
      });
      out.forEach(function (c) {                                                                     // discorda das regras? pergunta
        var fs = Object.keys(c.sinais), rf = fs.find(function (f) { return f.indexOf('regra:') === 0; }), regra = rf ? rf.slice(6) : '?';
        var confirmado = fs.some(function (f) {                                                      // a pessoa já confirmou este rótulo (ou há regra FIRME criada pelo app)
          var ap = uso.aprendi.get(f);
          if (ap) return ap.firme && ap.conceito === c.conceito;
          if (f.indexOf('rot:') !== 0 && f.indexOf('raiz:') !== 0) return false;
          var us = uso[c.parte].get(f), e = us ? us.get(c.conceito) : undefined;
          return !!(e && e[1] && e[0] > 0);
        });
        if (regra !== '?' && regra !== c.conceito && !(regra === ID && c.conceito === 'Código') && !confirmado) {
          c.senso_critico.push('as regras diriam "' + regra + '"');
          c.certeza = Math.min(c.certeza, lv.LIMIAR - 0.01);
        }
      });
      out.forEach(function (c) { c.boca = c.certeza >= lv.LIMIAR ? SOZINHO : AJUDA; });                 // boca
      return out.map(function (c) {
        return { parte: c.parte, grupo: c.grupo, conceito: c.conceito, certeza: c.certeza, boca: c.boca, prova: c.prova, senso_critico: c.senso_critico, sinais: c.sinais };
      });
    }

    // F-104 (M-3) + F-106 (M-4, B-5): vocabulário que a memória pode guardar = palavras dos RÓTULOS DE COLUNA do arquivo
    // (mapa.rotulos_de_coluna, da fórmula) que estão na LISTA PERMITIDA (livro: rotulos_genericos), menos qualquer palavra que
    // apareça em valor de célula de algum grupo. Título de bloco, valor e nome de pessoa em rótulo de tabela cruzada nunca
    // entram (V2.11). Sem cache: o mapa pode ser alterado depois (B-5); o custo é só varrer as células com letra, e para
    // assim que nenhuma palavra candidata sobra. Sem mapa: vocabulário vazio.
    var TEM_LETRA = /[A-Za-z\u00C0-\u024F]/, PALAVRA_PROPRIA = /^[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F0-9]{1,29}$/;
    function vocabularioGuardavel(mapa, proprios) {   // proprios (D-112): a memória do USO (só no aparelho) também aprende rótulo próprio do cliente
      var v = new Set();
      if (!ehObj(mapa)) return v;
      var ok = livro().GENERICOS;
      (Array.isArray(mapa.rotulos_de_coluna) ? mapa.rotulos_de_coluna : []).forEach(function (r) {
        if (typeof r === 'string') tokens(r).forEach(function (tk) { if (ok.has(tk) || (proprios && PALAVRA_PROPRIA.test(tk))) v.add(tk); });
      });
      var vistos = new Set();
      (Array.isArray(mapa.grupos) ? mapa.grupos : []).forEach(function (g) {
        if (!v.size || !ehObj(g)) return;
        var vals = Array.isArray(g.cel) ? g.cel.map(function (c) { return Array.isArray(c) ? c[3] : null; }) : (Array.isArray(g.valores) ? g.valores : []);
        for (var i = 0; i < vals.length && v.size; i++) {
          var x = vals[i];
          if (x == null) continue;
          x = String(x);
          if (vistos.has(x) || !TEM_LETRA.test(x)) continue;
          if (vistos.size < 200000) vistos.add(x);
          F.tokens(x).forEach(function (tk) { v.delete(tk); });
        }
      });
      // F-109 (B-15, B-16): o arquivo INTEIRO (linhas passadas só pelo app, ao Confirmar): palavra que aparece em qualquer célula sai também
      var L = mapa.linhas_do_arquivo;
      if (Array.isArray(L)) {
        for (var a = 0; a < L.length && v.size; a++) {
          var ln = L[a];
          if (!Array.isArray(ln)) continue;
          for (var b = 0; b < ln.length && v.size; b++) {
            var y = ln[b];
            if (y == null || typeof y === 'object') continue;
            y = String(y);
            if (vistos.has(y) || !TEM_LETRA.test(y)) continue;
            if (vistos.size < 200000) vistos.add(y);
            F.tokens(y).forEach(function (tk) { v.delete(tk); });
          }
        }
      }
      return v;
    }
    // pista que pode ir para a memória: rot:/viz: só com palavra do vocabulário; raiz:/vizraiz: são raízes do livro
    function guardavel(f, vocab, proprios) {
      var m = /^(rot|raiz|viz|vizraiz):(.*)$/.exec(f);
      if (!m) return false;
      return m[1] === 'raiz' || m[1] === 'vizraiz' ? true : vocab.has(m[2]) && (proprios || livro().GENERICOS.has(m[2]));
    }
    // Uso (E2): a pessoa confirmou/corrigiu (firme) ou o app concluiu sozinho (provisório). Guarda só o vocabulário de
    // rótulo de coluna do arquivo (mapa = o de Core.formula; F-104 M-3). Conceito fora do livro ou força que não é número
    // finito: nada muda (F-104 B-4). Devolve o uso novo.
    // B-6 (F-106): o uso recebido é limpo de rot:/viz: fora da lista permitida (modo da lista) antes de guardar de novo.
    // `proprios` (D-112, só a E2 usa, via aprender): aceita rótulo próprio do cliente, nunca palavra que aparece em célula do
    // arquivo; `passo` multiplica a força de cada pista (a correção da pessoa precisa valer já na 1ª vez; guardar público = 1).
    function guardarUso(uso, conclusao, certo, pelaPessoa, mapa, proprios, passo, vocabPronto) {   // vocabPronto (F-109, M-8): aprender calcula o vocabulário uma vez só
      var u = ehObj(uso) ? JSON.parse(JSON.stringify(uso)) : {}, lv = livro();
      if (!lv) return u;
      if (!proprios) {
        ['tipo', 'data'].forEach(function (p) {
          if (!ehObj(u[p])) return;
          Object.keys(u[p]).forEach(function (f) { var m = PISTA_PALAVRA.exec(f); if (m && !lv.GENERICOS.has(m[2])) delete u[p][f]; });
        });
      }
      if (!ehObj(conclusao) || (conclusao.parte !== 'tipo' && conclusao.parte !== 'data')) return u;
      var parte = conclusao.parte, conhecidos = parte === 'tipo' ? lv.TIPOS : lv.PAPEIS;
      if (conhecidos.indexOf(certo) < 0 || conhecidos.indexOf(conclusao.conceito) < 0) return u;
      var vocab = vocabPronto || vocabularioGuardavel(mapa, proprios), sinais = ehObj(conclusao.sinais) ? conclusao.sinais : {};
      var U = ehObj(u[parte]) ? u[parte] : (u[parte] = {});
      Object.keys(sinais).forEach(function (f) {
        var sv = sinais[f];
        if (!guardavel(f, vocab, proprios) || typeof sv !== 'number' || !isFinite(sv)) return;
        sv *= passo;
        if (!ehObj(U[f]) || Object.getPrototypeOf(U[f]) !== Object.prototype) U[f] = {};
        var e = Array.isArray(U[f][certo]) ? U[f][certo] : (U[f][certo] = [0, false]);
        e[0] += sv; e[1] = !!(e[1] || pelaPessoa);
        if (pelaPessoa && conclusao.conceito !== certo) {
          var e2 = Array.isArray(U[f][conclusao.conceito]) ? U[f][conclusao.conceito] : (U[f][conclusao.conceito] = [0, true]);
          e2[0] -= 0.5 * sv; e2[1] = true;
        }
      });
      return u;
    }
    function guardar(uso, conclusao, certo, pelaPessoa, mapa) { return guardarUso(uso, conclusao, certo, pelaPessoa, mapa, false, 1); }

    // ---------------- USO DA E2: formato, regras criadas, aprender ----------------
    // uso = { versao, tipo: {pista: {conceito: [força, firme]}}, data: {...}, regras: [...], candidatas: [...], respostas }
    // regra/candidata = { parte, pistas: ['rot:x'|'raiz:y', ...], cara: 'ano:recente'|'cara:data'..., conceito, arquivos: [marcas], acertos, correcoes, estado }
    // Tudo JSON puro. Marca de arquivo = código curto do nome (o nome do arquivo não é guardado). Entrada de fora (backup) passa por usoLimpo.
    var PASSO_USO = 6, USO_MAX_PISTAS = 5000, USO_MAX_REGRAS = 200, USO_MAX_MARCAS = 200, FIRME_COM = 6, NASCE_COM = 3;
    var PISTA_USO = /^(rot|raiz|viz|vizraiz):[a-z0-9_]{1,60}$/, PISTA_REGRA = /^(rot|raiz):[a-z0-9_]{1,60}$/, CARA_REGRA = /^(ano:(recente|decadas_atras)|cara:[A-Za-z_]{1,20})$/;   // F-107 (B-9): só o formato que o cérebro gera
    var USO_LE_PISTAS = 2 * USO_MAX_PISTAS, USO_LE_CONCEITOS = 50;   // F-108 (B-10): chaves de tipo/data visitadas e chaves internas lidas por pista
    var USO_LE_ITENS = 1000;   // F-107 (M-5): quantos itens de regras/candidatas se lê de um backup (o resto é ignorado antes de qualquer custo)
    function usoVazio() { return { versao: 1, tipo: {}, data: {}, regras: [], candidatas: [], respostas: 0 }; }
    function inteiro(x, max) { return typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max ? x : 0; }
    function conhecidosDe(parte) { var lv = livro(); return parte === 'tipo' ? lv.TIPOS : lv.PAPEIS; }
    function regraOk(r) {
      return ehObj(r) && (r.parte === 'tipo' || r.parte === 'data') && Array.isArray(r.pistas) && r.pistas.length > 0 && r.pistas.length <= 8 &&
        r.pistas.every(function (f) { return typeof f === 'string' && PISTA_REGRA.test(f); }) && typeof r.cara === 'string' && CARA_REGRA.test(r.cara) &&
        conhecidosDe(r.parte).indexOf(r.conceito) >= 0 && typeof r.correcoes === 'number' && r.correcoes >= 0 && (r.estado === 'firme' || r.estado === 'provisória');
    }
    function itemLimpo(r, comEstado) {
      if (!ehObj(r) || (r.parte !== 'tipo' && r.parte !== 'data') || !Array.isArray(r.pistas) || typeof r.cara !== 'string' || !CARA_REGRA.test(r.cara)) return null;
      if (r.pistas.length > 8) return null;   // F-107 (M-5): recusa antes de qualquer filtro (era custo quadrático)
      var vp = new Set(), pistas = r.pistas.filter(function (f) { if (typeof f !== 'string' || !PISTA_REGRA.test(f) || vp.has(f)) return false; vp.add(f); return true; }).sort();
      if (!pistas.length || pistas.length !== r.pistas.length || conhecidosDe(r.parte).indexOf(r.conceito) < 0) return null;
      var vm = new Set(), marcas = Array.isArray(r.arquivos) ? r.arquivos.slice(-USO_MAX_MARCAS).filter(function (m) { if (typeof m !== 'string' || !/^[0-9a-f]{1,16}$/.test(m) || vm.has(m)) return false; vm.add(m); return true; }) : [];
      var o = { parte: r.parte, pistas: pistas, cara: r.cara, conceito: r.conceito, arquivos: marcas };
      if (comEstado) { o.acertos = inteiro(r.acertos, 1e6); o.correcoes = Math.min(inteiro(r.correcoes, 1e6), 2); o.estado = r.estado === 'firme' ? 'firme' : 'provisória'; }
      return o;
    }
    function usoLimpo(u) {      // valida e normaliza (idempotente); formato errado = memória vazia
      var o = usoVazio();
      if (!livro() || !ehObj(u)) return o;
      ['tipo', 'data'].forEach(function (parte) {
        var W = u[parte], conhecidos = conhecidosDe(parte), n = 0;
        if (!ehObj(W)) return;
        var vis = 0, cj = new Set(conhecidos);
        for (var f in W) {   // F-108 (B-10): para de ler cedo (chaves visitadas e chaves internas por pista têm teto)
          if (!Object.prototype.hasOwnProperty.call(W, f)) continue;
          if (n >= USO_MAX_PISTAS || ++vis > USO_LE_PISTAS) break;
          if (!PISTA_USO.test(f) || !ehObj(W[f])) continue;
          var cs = {}, tem = false, wf = W[f], ki = 0;
          for (var k in wf) {
            if (!Object.prototype.hasOwnProperty.call(wf, k) || ++ki > USO_LE_CONCEITOS) break;
            var e = wf[k];
            if (!cj.has(k) || !Array.isArray(e) || typeof e[0] !== 'number' || !isFinite(e[0])) continue;
            cs[k] = [Math.round(Math.max(-100, Math.min(100, e[0])) * 10000) / 10000, !!e[1]]; tem = true;
          }
          if (tem) { o[parte][f] = cs; n++; }
        }
      });
      var vistos = {};
      (Array.isArray(u.regras) ? u.regras.slice(0, USO_LE_ITENS) : []).forEach(function (r) {
        var x = itemLimpo(r, true);
        if (!x || o.regras.length >= USO_MAX_REGRAS || vistos[idRegra(x)]) return;
        vistos[idRegra(x)] = 1; o.regras.push(x);
      });
      (Array.isArray(u.candidatas) ? u.candidatas.slice(-USO_LE_ITENS) : []).forEach(function (r) {
        var x = itemLimpo(r, false);
        if (!x || vistos[idRegra(x)]) return;
        vistos[idRegra(x)] = 1; o.candidatas.push(x);
      });
      o.candidatas = o.candidatas.slice(-USO_MAX_REGRAS);
      o.respostas = inteiro(u.respostas, 1e9);
      var it = intervalosLimpos(u.intervalos); if (it) o.intervalos = it;   // V2.18b (F-125): só existe quando há intervalo aprendido
      var pp = papeisLimpos(u.papeis); if (pp) o.papeis = pp;                 // V2.19 E19b (F-129): só existe quando há papel respondido
      var rr = rotulosLimpos(u.rotulos); if (rr) o.rotulos = rr;              // F-127: só existe quando a pessoa desfez uma correção
      return o;
    }
    /* V2.18b (F-125, ⚖️ D-205): intervalo aprendido (Sim / Renomear) na memória do cérebro do cliente. Chave = os dois nomes de
       coluna normalizados ("DATA ABERTURA→DATA ENCERRAMENTO"); até 100 (o mais antigo sai); nome até 200 letras, sem aspas nem invisíveis */
    var INT_MAX = 100, INT_CHAVE = /^[A-Z0-9 ]{1,300}\u2192[A-Z0-9 ]{1,300}$/;
    var INT_NOME_RUIM = /["\u201c\u201d]|[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2028\u2029\u2060-\u2069\u061c\ufeff]|[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/;
    function nomeIntOk(n) { return typeof n === 'string' && !!n.trim() && n.length <= 200 && !INT_NOME_RUIM.test(n); }
    function chaveInt(de, ate) { return norm(String(de == null ? '' : de)) + '\u2192' + norm(String(ate == null ? '' : ate)); }
    function intervalosLimpos(W) {
      if (!ehObj(W)) return null; var o = {}, ks = [], vis = 0;
      for (var k in W) { if (!Object.prototype.hasOwnProperty.call(W, k)) continue; if (++vis > 4 * INT_MAX) break; if (INT_CHAVE.test(k) && ehObj(W[k])) ks.push(k); }
      ks.slice(-INT_MAX).forEach(function (k) { var y = { ok: 1 }; if (nomeIntOk(W[k].nome)) y.nome = W[k].nome.trim(); o[k] = y; });
      return ks.length ? o : null;
    }
    function aprendeIntervalo(uso, de, ate, nome) {
      var u = usoLimpo(uso), k = chaveInt(de, ate); if (!INT_CHAVE.test(k)) return u;
      if (nome && !nomeIntOk(nome)) return u;   // nome null = "Sim" (fica o nome que já tinha); '' = volta ao nome automático
      var W = u.intervalos || {}, ant = W[k], y = { ok: 1 }; if (nome) y.nome = nome.trim(); else if (nome == null && ant && ant.nome) y.nome = ant.nome;
      delete W[k]; W[k] = y; var ks = Object.keys(W); while (ks.length > INT_MAX) delete W[ks.shift()];
      u.intervalos = W; return u;
    }
    function intervaloAprendido(uso, de, ate) {
      var W = uso && ehObj(uso.intervalos) ? uso.intervalos : null, k = chaveInt(de, ate);
      if (!W || !Object.prototype.hasOwnProperty.call(W, k) || !ehObj(W[k])) return null;
      return nomeIntOk(W[k].nome) ? { ok: 1, nome: W[k].nome.trim() } : { ok: 1 };
    }
    /* V2.19 E19b (F-129): papel de uma categoria respondido pela pessoa ("Vendedor é quem vende ou quem compra?"), na memória do
       cérebro do cliente (entra no backup). Chave = rótulo normalizado; valor { c: cena, p: papel | 'nenhum' }; até 200 (o mais antigo sai) */
    var PAP_MAX = 200, PAP_CHAVE = /^[A-Z0-9 ]{1,200}$/;
    function papelOk(c, p) { var cs = livro() && ehObj(livro().bruto.cenas) ? livro().bruto.cenas : {}; return typeof c === 'string' && Object.prototype.hasOwnProperty.call(cs, c) && ehObj(cs[c]) && ehObj(cs[c].papeis) && (p === 'nenhum' || (typeof p === 'string' && Object.prototype.hasOwnProperty.call(cs[c].papeis, p))); }
    function papeisLimpos(W) {
      if (!ehObj(W)) return null; var o = {}, ks = [], vis = 0;
      for (var k in W) { if (!Object.prototype.hasOwnProperty.call(W, k)) continue; if (++vis > 4 * PAP_MAX) break; if (PAP_CHAVE.test(k) && ehObj(W[k]) && papelOk(W[k].c, W[k].p)) ks.push(k); }
      ks.slice(-PAP_MAX).forEach(function (k) { o[k] = { c: W[k].c, p: W[k].p }; });
      return ks.length ? o : null;
    }
    function aprendePapel(uso, rotulo, cena, papel) {
      var u = usoLimpo(uso), k = norm(String(rotulo == null ? '' : rotulo)); if (!PAP_CHAVE.test(k) || !papelOk(cena, papel)) return u;
      var W = u.papeis || {}; delete W[k]; W[k] = { c: cena, p: papel }; var ks = Object.keys(W); while (ks.length > PAP_MAX) delete W[ks.shift()];
      u.papeis = W; return u;
    }
    function papelAprendido(uso, rotulo) {
      var W = uso && ehObj(uso.papeis) ? uso.papeis : null, k = norm(String(rotulo == null ? '' : rotulo));
      return W && Object.prototype.hasOwnProperty.call(W, k) && ehObj(W[k]) && papelOk(W[k].c, W[k].p) ? { c: W[k].c, p: W[k].p } : null;
    }
    /* F-127 (V2.18c item 13, ⚖️ D-233): "Corrigi sozinho" desfeito na tela de colunas. Chave = texto normalizado; 'v' = o texto é
       VALOR (não é nome de coluna), 'n' = é NOME de coluna. Só guarda o que a pessoa respondeu; até 200 (o mais antigo sai). */
    var ROT_MAX = 200;
    function rotulosLimpos(W) {
      if (!ehObj(W)) return null; var o = {}, ks = [], vis = 0;
      for (var k in W) { if (!Object.prototype.hasOwnProperty.call(W, k)) continue; if (++vis > 4 * ROT_MAX) break; if (PAP_CHAVE.test(k) && (W[k] === 'v' || W[k] === 'n')) ks.push(k); }
      ks.slice(-ROT_MAX).forEach(function (k) { o[k] = W[k]; });
      return ks.length ? o : null;
    }
    function aprendeRotulo(uso, texto, comoE) {
      var u = usoLimpo(uso), k = norm(String(texto == null ? '' : texto)), x = comoE === 'valor' ? 'v' : comoE === 'nome' ? 'n' : null;
      if (!PAP_CHAVE.test(k) || !x) return u;
      var W = u.rotulos || {}; delete W[k]; W[k] = x; var ks = Object.keys(W); while (ks.length > ROT_MAX) delete W[ks.shift()];
      u.rotulos = W; return u;
    }
    function rotuloAprendido(uso, texto) {
      var W = uso && ehObj(uso.rotulos) ? uso.rotulos : null, k = norm(String(texto == null ? '' : texto));
      if (!W || !Object.prototype.hasOwnProperty.call(W, k)) return null;
      return W[k] === 'v' ? 'valor' : W[k] === 'n' ? 'nome' : null;
    }
    function idRegra(r) { return r.parte + '|' + r.pistas.join(',') + '|' + r.cara + '|' + r.conceito; }
    var CARAS = { 'ano:recente': 'datas recentes', 'ano:decadas_atras': 'datas de décadas atrás', 'cara:data': 'valores de data', 'cara:termo': 'valores de texto', 'cara:codigo': 'valores de código', 'cara:numero': 'valores numéricos', 'cara:moeda': 'valores em dinheiro' };
    function fraseDaRegra(r) {
      var pal = r.pistas.map(function (f) { var m = /^(rot|raiz):(.*)$/.exec(f); return m[1] === 'raiz' ? 'palavra começada por "' + m[2] + '"' : '"' + m[2] + '"'; });
      return 'rótulo com ' + pal.join(' e ') + ' + ' + (CARAS[r.cara] || r.cara.replace(/^(ano|cara):/, '').replace(/_/g, ' ')) + ' → ' + r.conceito;
    }
    function regrasCriadas(uso) {
      return usoLimpo(uso).regras.map(function (r) { return { frase: fraseDaRegra(r), estado: r.estado, acertos: r.acertos, correcoes: r.correcoes, id: idRegra(r) }; });
    }
    function apagarRegra(uso, id) {
      var u = usoLimpo(uso); u.regras = u.regras.filter(function (r) { return idRegra(r) !== id; }); return u;
    }
    function resumoDoUso(uso) {
      var u = usoLimpo(uso), p = 0;
      ['tipo', 'data'].forEach(function (parte) { p += Object.keys(u[parte]).length; });
      return { pistas: p, regras: u.regras.length, respostas: u.respostas };
    }
    function acendeRegras(sinais, parte, uso) {   // cada regra criada que bate com este grupo vira uma pista nova (peso do neurônio regra)
      uso.aprendi.forEach(function (ap, f) {
        if (ap.parte !== parte || !(ap.cara in sinais) || !ap.pistas.every(function (p) { return p in sinais; })) return;
        sinais[f] = 1.0;
      });
    }
    function marcaDe(arquivo) {   // FNV-1a 32 bits do nome normalizado: serve só para não contar o mesmo arquivo duas vezes
      var t = String(arquivo == null ? '' : arquivo).toLowerCase(), h = 0x811c9dc5;
      for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
      return h.toString(16);
    }
    function caraDe(parte, sinais) {
      var ks = Object.keys(sinais);
      for (var i = 0; i < ks.length; i++) { if (parte === 'data' ? /^ano:/.test(ks[i]) : /^cara:/.test(ks[i])) return ks[i]; }
      return null;
    }
    function acharItem(lista, x) { for (var i = 0; i < lista.length; i++) { if (idRegra(lista[i]) === idRegra(x)) return lista[i]; } return null; }
    // A pessoa confirmou (mesma conclusão) ou corrigiu (`antes` diferente de `conceito`) esta resposta, neste arquivo.
    function aprendeRegra(u, parte, sinais, r, marca, vocab) {
      var pistas = Object.keys(sinais).filter(function (f) {
        var m = /^(rot|raiz):(.*)$/.exec(f); return m && (m[1] === 'raiz' || vocab.has(m[2]));
      }).sort().slice(0, 8), cara = caraDe(parte, sinais), conhecidos = conhecidosDe(parte);
      if (!pistas.length || !cara) return;
      var base = { parte: parte, pistas: pistas, cara: cara };
      var corrigiu = typeof r.antes === 'string' && r.antes !== r.conceito && conhecidos.indexOf(r.antes) >= 0;
      if (corrigiu) {                                              // correção: a regra (ou o começo de regra) que dizia o contrário perde força
        var velho = Object.assign({}, base, { conceito: r.antes });
        u.candidatas = u.candidatas.filter(function (c) { return idRegra(c) !== idRegra(velho); });
        u.regras = u.regras.filter(function (g) {
          if (g.parte !== parte || g.cara !== cara || g.conceito !== r.antes || !g.pistas.every(function (p) { return pistas.indexOf(p) >= 0; })) return true;
          g.correcoes += 1;
          if (g.correcoes >= 2) return false;                      // 2 correções: sai da lista
          if (g.estado === 'firme') { g.estado = 'provisória'; g.acertos = NASCE_COM; }
          return true;
        });
        return;
      }
      var novo = Object.assign({}, base, { conceito: r.conceito, arquivos: [] }), g = acharItem(u.regras, novo);
      if (g) {
        if (g.arquivos.indexOf(marca) < 0) {
          g.arquivos = g.arquivos.concat([marca]).slice(-USO_MAX_MARCAS); g.acertos += 1;
          if (g.estado === 'provisória' && g.acertos >= FIRME_COM) g.estado = 'firme';
        }
        return;
      }
      var c = acharItem(u.candidatas, novo);
      if (!c) { c = novo; u.candidatas.push(c); }
      if (c.arquivos.indexOf(marca) < 0) c.arquivos.push(marca);
      if (c.arquivos.length >= NASCE_COM && u.regras.length < USO_MAX_REGRAS) {   // 3 arquivos diferentes, sem correção: nasce provisória
        u.candidatas = u.candidatas.filter(function (x) { return x !== c; });
        u.regras.push({ parte: parte, pistas: pistas, cara: cara, conceito: r.conceito, arquivos: c.arquivos.slice(), acertos: c.arquivos.length, correcoes: 0, estado: 'provisória' });
      }
      if (u.candidatas.length > USO_MAX_REGRAS) u.candidatas = u.candidatas.slice(-USO_MAX_REGRAS);
    }
    // Core.cerebro.aprender(uso, mapa, respostas, arquivo) -> uso NOVO (o de entrada não muda).
    // respostas = [{parte, grupo, conceito, origem: 'pessoa'|'app', antes?}]; 'pessoa' = confirmou ou corrigiu (firme), 'app' = concluiu sozinho (provisório).
    function aprender(uso, mapa, respostas, arquivo, linhas) {   // linhas (F-109, opcional): todas as linhas do arquivo, para o filtro de palavra de célula
      var u = usoLimpo(uso);
      if (!livro() || !ehObj(mapa) || !Array.isArray(mapa.grupos) || !Array.isArray(respostas)) return u;
      var cs = pensar(mapa, { uso: u }), mapaV = Array.isArray(linhas) ? Object.assign({}, mapa, { linhas_do_arquivo: linhas }) : mapa, vocab = vocabularioGuardavel(mapaV, true), marca = marcaDe(arquivo);
      respostas.slice(0, 500).forEach(function (r) {
        if (!ehObj(r) || (r.parte !== 'tipo' && r.parte !== 'data') || (r.origem !== 'pessoa' && r.origem !== 'app')) return;
        var conhecidos = conhecidosDe(r.parte), conc = cs.filter(function (c) { return c.parte === r.parte && c.grupo === r.grupo; })[0];
        if (!conc || conhecidos.indexOf(r.conceito) < 0) return;
        var pessoa = r.origem === 'pessoa', antes = typeof r.antes === 'string' && conhecidos.indexOf(r.antes) >= 0 ? r.antes : conc.conceito;
        u = guardarUso(u, { parte: r.parte, conceito: antes, sinais: conc.sinais }, r.conceito, pessoa, mapaV, true, PASSO_USO, vocab);
        u.respostas = (u.respostas || 0) + 1;
        if (pessoa) aprendeRegra(u, r.parte, conc.sinais, r, marca, vocab);
      });
      return usoLimpo(u);
    }
    function neuronios(grupo, mapa, opcoes) {
      var cs = pensar({ registros: mapa && mapa.registros, datas: mapa && mapa.datas, grupos: [grupo] }, opcoes);
      var o = { tipo: null, data: null };
      cs.forEach(function (c) { o[c.parte] = c.sinais; });
      return o;
    }
    function carga() { var m = memoriaDe({}); return { versao: m.versao, aulas: m.aulas, embutida: m !== memZero }; }
    return { pensar: pensar, guardar: guardar, aprender: aprender, aprendeIntervalo: aprendeIntervalo, intervaloAprendido: intervaloAprendido, aprendePapel: aprendePapel, papelAprendido: papelAprendido, aprendeRotulo: aprendeRotulo, rotuloAprendido: rotuloAprendido, regrasCriadas: regrasCriadas, apagarRegra: apagarRegra, resumo: resumoDoUso, usoVazio: usoVazio, usoLimpo: usoLimpo,
      vocabulario: function (m, proprios) { return Array.from(vocabularioGuardavel(m, !!proprios)); }, neuronios: neuronios, carga: carga, cargaValida: function (c) { return !!cargaValida(c); },
      livro: function () { var lv = livro(); return lv ? JSON.parse(JSON.stringify(lv.bruto)) : null; },
      // V2.16 (F-115): papel de uma data pelo nome da coluna (raízes do livro) e a posição dele na ordem natural do tempo
      papelDoNome: function (nome) { if (!livro()) return null; var ts = tokens(nome); for (var i = 0; i < ts.length; i++) { var r = raizDe(ts[i]); if (r) return r[1]; } return null; },
      ordemDoPapel: function (p) { var lv = livro(); return lv && p != null && lv.ORDEM.has(p) ? lv.ORDEM.get(p) : 999; } };
  })();

  /* ===== V2.18 (F-119): 2ª VOLTA DO CÉREBRO, o registro inteiro. Papel de cada data (momento) pelas pistas do registro:
     rótulo (livro: momentos_do_registro), ordem das datas no registro, andamento (só existe quando concluído = Fim) e senso
     crítico (abertura não vem depois do fim). datas = [{ n }]; registros = [{ v }] (ou objetos de valores); opcoes.aberto(r)
     = true (em aberto) / false (concluído) / null; opcoes.unidade = nome do registro. Devolve na ordem do tempo:
     [{ n, papel: 'Abertura'|'Início'|'Fim'|'Previsão'|'Outra', certeza, pistas: [texto], aviso? }] ===== */
  var RANK_M = { 'Abertura': 0, 'Início': 1, 'Fim': 2 }, ARTIGO_M = { 'Abertura': 'a abertura', 'Início': 'o início', 'Fim': 'o fim', 'Previsão': 'uma previsão', 'Outra': 'outra data' };
  function livroM() { var lv = cerebro.livro() || {}; return { voc: ehObjM(lv.momentos_do_registro) ? lv.momentos_do_registro : {}, ints: Array.isArray(lv.intervalos) ? lv.intervalos : [] }; }
  function ehObjM(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function momentoDoNome(nome, voc) {
    var ts = String(nome || '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(function (x) { return x.length >= 3; });
    var ps = Object.keys(voc);
    for (var i = 0; i < ts.length; i++) for (var j = 0; j < ps.length; j++) {
      var rs = Array.isArray(voc[ps[j]]) ? voc[ps[j]] : [];
      for (var k = 0; k < rs.length; k++) if (typeof rs[k] === 'string' && (ts[i].indexOf(rs[k]) === 0 || (ts[i].length <= 4 && rs[k].indexOf(ts[i]) === 0))) return ps[j];
    }
    return null;
  }
  function pctM(x) { return Math.round(100 * x) + '%'; }
  function momentos(datas, registros, opcoes) {
    opcoes = opcoes || {}; var voc = livroM().voc, uni = opcoes.unidade || 'registro';
    var D = (datas || []).slice(0, 12).map(function (d, i) { var n = String(d && d.n != null ? d.n : d); return { n: n, i: i, nome: momentoDoNome(n, voc) }; });
    var k = D.length, antes = D.map(function () { return D.map(function () { return 0; }); });
    var abN = 0, coN = 0, abCh = D.map(function () { return 0; }), coCh = D.map(function () { return 0; }), ab = typeof opcoes.aberto === 'function' ? opcoes.aberto : null;
    (registros || []).forEach(function (r) {
      var v = r && r.v ? r.v : (r || {}), tm = D.map(function (d) { return msISO(v[d.n]); });
      for (var a = 0; a < k; a++) if (tm[a] != null) for (var b = 0; b < k; b++) if (a !== b && tm[b] != null && tm[a] < tm[b]) antes[a][b]++;
      if (ab) { var s = ab(r); if (s === true || s === false) { if (s) abN++; else coN++; tm.forEach(function (x, a) { if (x != null) { if (s) abCh[a]++; else coCh[a]++; } }); } }
    });
    var prec = function (a, b) { var t = antes[a][b] + antes[b][a]; return t ? antes[a][b] / t : null; };
    var fora = D.filter(function (d) { return d.nome === 'Previsão' || d.nome === 'Outra'; }), R = D.filter(function (d) { return fora.indexOf(d) < 0; });
    R.forEach(function (d) { d.s = 0; R.forEach(function (e) { if (e !== d) { var p = prec(d.i, e.i); d.s += p == null ? 0.5 : p; } }); });
    R.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    var m = R.length, firme = true;
    for (var q = 0; q + 1 < m; q++) { var p0 = prec(R[q].i, R[q + 1].i); if (p0 == null || p0 < 0.8) firme = false; }   // ⚖️ D-200
    R.forEach(function (d) { d.fimAnd = !!ab && abN >= 3 && coN > 0 && coCh[d.i] / coN >= 0.5 && abCh[d.i] / abN <= 0.1; });   // ⚖️ D-201
    var posP = function (p) { return m < 2 ? null : p === 0 ? 'Abertura' : p === m - 1 ? 'Fim' : p === 1 ? 'Início' : 'Outra'; };
    // senso crítico: um rótulo que vem firme antes de outro de papel anterior desmente a ordem
    var briga = [];
    R.forEach(function (a) { R.forEach(function (b) { if (a !== b && a.nome && b.nome && RANK_M[a.nome] > RANK_M[b.nome] && (prec(a.i, b.i) || 0) >= 0.8) briga.push([a, b]); }); });
    var temN = function (p) { return R.some(function (d) { return d.nome === p; }); }, iniUsado = temN('Início');
    var ordTxt = function (d, p) {
      var out = []; if (p > 0) { var pa = prec(R[p - 1].i, d.i); if (pa != null) out.push('vem depois de "' + R[p - 1].n + '" em ' + pctM(pa) + ' dos registros que têm as duas'); }
      if (p + 1 < m) { var pb = prec(d.i, R[p + 1].i); if (pb != null) out.push('vem antes de "' + R[p + 1].n + '" em ' + pctM(pb) + ' dos registros que têm as duas'); }
      return out.length ? 'ordem: ' + out.join('; ') : null;
    };
    var res = R.map(function (d, p) {
      var o = { n: d.n, papel: null, certeza: 0, pistas: [] }, op = posP(p), ot = ordTxt(d, p);
      var andTxt = d.fimAnd ? 'andamento: só existe quando o registro está concluído (preenchida em ' + pctM(coCh[d.i] / coN) + ' dos ' + uni + ' concluídos e em ' + pctM(abCh[d.i] / abN) + ' dos em aberto)' : null;
      if (briga.length) {
        o.papel = op || 'Outra'; o.certeza = 0.4; if (ot) o.pistas.push(ot);
        var b = briga.filter(function (x) { return x[0] === d || x[1] === d; })[0];
        if (d.nome) o.pistas.push('rótulo: "' + d.n + '" tem nome de ' + ARTIGO_M[d.nome].replace(/^(a|o) /, ''));
        if (b) o.aviso = '"' + b[0].n + '" tem nome de ' + ARTIGO_M[b[0].nome].replace(/^(a|o) /, '') + ', mas vem antes de "' + b[1].n + '" (' + ARTIGO_M[b[1].nome].replace(/^(a|o) /, '') + ') em ' + pctM(prec(b[0].i, b[1].i)) + ' dos registros: pensei de novo pela ordem';
        return o;
      }
      if (d.nome) {
        o.papel = d.nome; o.pistas.push('rótulo: "' + d.n + '" é nome de ' + ARTIGO_M[d.nome].replace(/^(a|o) /, ''));
        if (ot) o.pistas.push(ot); if (andTxt && d.nome === 'Fim') o.pistas.push(andTxt);
        o.certeza = op === d.nome && firme ? 0.9 : 0.8;   // ⚖️ D-202
        return o;
      }
      if (d.fimAnd && !temN('Fim')) { o.papel = 'Fim'; o.pistas.push(andTxt); if (ot) o.pistas.push(ot); o.certeza = 0.85; return o; }
      var pp = p === 0 && !temN('Abertura') ? 'Abertura' : p === m - 1 && m >= 2 && !temN('Fim') && !R.some(function (e) { return e.fimAnd && e !== d; }) ? 'Fim' : !iniUsado && p > 0 && p < m - 1 ? 'Início' : 'Outra';
      if (pp === 'Início') iniUsado = true;
      o.papel = pp; if (ot) o.pistas.push(ot); o.certeza = firme && pp !== 'Outra' ? 0.65 : 0.5;
      return o;
    });
    fora.forEach(function (d) { res.push({ n: d.n, papel: d.nome, fora: true, certeza: 0.8, pistas: ['rótulo: "' + d.n + '" é ' + ARTIGO_M[d.nome] + ' (fica fora das contas de tempo)'] }); });
    return res;
  }
  // intervalos entre os momentos (ordem do tempo): pares seguidos e o primeiro → último; o nome é do INTERVALO (livro: intervalos)
  function intervalos(ms) {
    var ints = livroM().ints, M = (ms || []).filter(function (x) { return x && !x.fora && x.papel !== 'Previsão'; });
    var pares = [];
    for (var i = 0; i + 1 < M.length; i++) pares.push([M[i], M[i + 1]]);
    if (M.length >= 3) pares.push([M[0], M[M.length - 1]]);
    var out = pares.map(function (pr) {
      var a = pr[0], b = pr[1], def = ints.filter(function (x) { return x && x.de === a.papel && x.ate === b.papel && typeof x.nome === 'string'; })[0];
      var nome = def ? def.nome : 'Tempo de ' + a.n + ' até ' + b.n;
      var porque = '"' + a.n + '" é ' + (ARTIGO_M[a.papel] || 'uma data') + ' (' + a.pistas.join('; ') + ') e "' + b.n + '" é ' + (ARTIGO_M[b.papel] || 'uma data') + ' (' + b.pistas.join('; ') + ')' +
        (def ? ': de ' + ARTIGO_M[a.papel].replace(/^(a|o) /, '') + ' até ' + ARTIGO_M[b.papel].replace(/^(a|o) /, '') + ' é "' + def.nome + '"' + (def.o_que_e ? ' (' + def.o_que_e + ')' : '') : '');
      return { de: a.n, ate: b.n, chave: a.n + '→' + b.n, nome: nome, certeza: Math.min(a.certeza, b.certeza), porque: porque, kpi: def && typeof def.kpi === 'string' ? def.kpi : null, aviso: a.aviso || b.aviso || null };
    });
    var vistos = {}; out.forEach(function (x) { vistos[x.nome] = (vistos[x.nome] || 0) + 1; });
    out.forEach(function (x) { if (vistos[x.nome] > 1) x.nome += ' (até ' + x.ate + ')'; });   // ⚖️ D-203
    return out;
  }
  // o que dá para tirar do registro inteiro, com nome (livro: relatorios_do_registro)
  function relatoriosDoRegistro(o) {
    o = o || {}; var out = [], add = function (n, p) { if (out.every(function (x) { return x.nome !== n; })) out.push({ nome: n, porque: p }); };
    (o.intervalos || []).forEach(function (x) { add(x.nome, 'de ' + x.de + ' até ' + x.ate); if (x.kpi) add(x.kpi, 'média de ' + x.nome.toLowerCase()); });
    (o.intervalos || []).forEach(function (x) { (o.relacoes || []).forEach(function (c) { add(x.nome + ' por ' + c, 'cada ' + c + ' com média, mediana e maior'); }); });
    if (o.situacao && o.abertura) add('Em aberto há mais tempo', 'pela situação e pela ' + o.abertura);
    if (o.abertura) add('Entrada por mês', 'pela ' + o.abertura);
    (o.incompletas || []).forEach(function (c) { add('Sem valor em ' + c, 'coluna preenchida só em parte'); });
    return out;
  }

  /* ===== V2.18c (F-126): LINHAS DO REGISTRO e CABEÇALHO × VALOR (2ª volta corrigindo a 1ª). Recebe o mapa da fórmula (grupos com
     cel = [registro, linha do arquivo, coluna, valor]) e devolve, sem mudar o mapa:
     - correcoes: rótulo lido como valor (texto constante na linha logo acima e na mesma coluna de outra coluna) → nome da coluna (⚖️ D-211,
       tipo 'nome'); e o contrário, valor da linha lido como nome de coluna → volta a ser valor (F-127, ⚖️ D-232, tipo 'valor');
     - cabecalho: colunas com um valor por registro; tabelas: colunas da linha (⚖️ D-209), agrupadas pelas linhas do arquivo que dividem;
     - registros: [{ cabecalho: {coluna: valor}, linhas: [[{coluna: valor}] por tabela] }], alinhadas pela linha do arquivo;
     - trabalho de cada tabela: datas da linha = Início/Fim do trabalho, "Tempo trabalhado", pessoa (⚖️ D-212).
     opcoes (F-127): desfeitas = chaves de correção que a pessoa desfez; uso = memória do cérebro do cliente (rótulo respondido).
     F-127 (B-2, B-3 da revisão F-126): registro só inteiro e dentro da tabela (ou até 200 mil sem tabela); objetos sem protótipo. ===== */
  var LR_TETO = 200000;
  var NOME_GERADO = /^(Sem nome|Antes de |Grupo \d)|\(\d+\)$|\(detalhe\)$| · \d+$/;
  function fichaCorrigida(mapa, opcoes) {
    mapa = mapa && typeof mapa === 'object' ? mapa : {}; opcoes = opcoes && typeof opcoes === 'object' ? opcoes : {};
    var desf = new Set((Array.isArray(opcoes.desfeitas) ? opcoes.desfeitas : []).filter(function (x) { return typeof x === 'string'; }));
    var uso = opcoes.uso || null, aprendido = function (txt) { try { return cerebro.rotuloAprendido(uso, txt); } catch (e) { return null; } };
    var gs = (Array.isArray(mapa.grupos) ? mapa.grupos : []).filter(function (g) { return g && !g.ctx && Array.isArray(g.cel) && g.cel.length && typeof g.nome === 'string'; });
    var ntab = Array.isArray(mapa.tabela) ? mapa.tabela.length : 0, lim = ntab ? Math.min(ntab, LR_TETO) : LR_TETO, nreg = ntab;
    // por grupo: registro -> [{ l, c, v }] (células válidas)
    var G = gs.map(function (g, gi) {
      var por = new Map();
      g.cel.forEach(function (x) {
        if (!Array.isArray(x) || x.length < 4) return;
        var r = +x[0], l = +x[1], c = +x[2], v = t(x[3]);
        if (!Number.isInteger(r) || r < 0 || r >= lim || !isFinite(l) || !isFinite(c) || !v) return;   // ⚖️ B-2
        if (r + 1 > nreg) nreg = r + 1;
        if (!por.has(r)) por.set(r, []);
        por.get(r).push({ l: l, c: c, v: v });
      });
      return { gi: gi, nome: g.nome, por: por, forca: g.linha_do_registro === true };   // F-127: coluna da linha marcada pela correção
    }).filter(function (g) { return g.por.size; });
    // ---- cabeçalho × valor (⚖️ D-211): R traz sempre o mesmo texto com cara de rótulo, na linha logo acima e na mesma coluna de T
    var correcoes = [], descartadas = new Set(), novoNome = new Map(), usados = new Set();
    var caraRotulo = function (v) { var tp = null; try { tp = formula.tipo(v); } catch (e) { tp = null; } return (tp === 'termo' || tp === 'frase') && !/\d/.test(v); };
    G.forEach(function (R) {
      if (!NOME_GERADO.test(R.nome)) return;   // F-127 (⚖️ D-239): só coluna sem nome de verdade (nome que a 1ª volta inventou) pode ser rótulo
      var cont = new Map(), n = 0;
      R.por.forEach(function (cs) { if (cs.length !== 1) return; n++; cont.set(cs[0].v, (cont.get(cs[0].v) || 0) + 1); });
      if (n < 3 || n < 0.9 * R.por.size) return;
      var txt = null, q = 0; cont.forEach(function (k, v) { if (k > q) { q = k; txt = v; } });
      if (q < 0.9 * R.por.size || !caraRotulo(txt) || txt.length > 120) return;
      // o rótulo pode cair no registro de cima (a ficha seguinte começa no valor): a ligação é pela linha do arquivo, não pelo registro
      var onde = new Set(); R.por.forEach(function (cs) { cs.forEach(function (x) { if (x.v === txt) onde.add(x.l + ':' + x.c); }); });
      var melhor = null;
      G.forEach(function (T) {
        if (T === R || melhor || usados.has(T) || descartadas.has(T.nome) || T.por.size < 3 || !NOME_GERADO.test(T.nome)) return;   // ⚖️ D-239
        var ok = 0, temTxt = false;
        T.por.forEach(function (cs) {
          cs.forEach(function (x) { if (x.v === txt) temTxt = true; if (onde.has((x.l - 1) + ':' + x.c)) ok++; });
        });
        if (!temTxt && ok >= 0.9 * q && ok >= 0.5 * T.por.size) melhor = T;
      });
      if (!melhor || G.some(function (x) { return x !== melhor && x !== R && (novoNome.get(x) || x.nome) === txt; })) return;
      if (desf.has(melhor.nome) || aprendido(txt) === 'valor') return;   // F-127: a pessoa desfez (agora ou antes, pela memória)
      usados.add(melhor); descartadas.add(R.nome); novoNome.set(melhor, txt);
      correcoes.push({ tipo: 'nome', chave: melhor.nome, grupo: melhor.nome, nome: txt, rotulo: R.nome, certeza: 85,
        porque: '"' + txt + '" aparece em ' + Math.round(100 * q / R.por.size) + '% dos registros sempre igual, na linha logo acima e na mesma coluna dos valores de "' + melhor.nome + '": é o nome da coluna, não um valor' });
    });
    G = G.filter(function (g) { return !descartadas.has(g.nome); });
    G.forEach(function (g) { g.n = novoNome.get(g) || g.nome; });
    var multi = function (g) { var k = 0; g.por.forEach(function (cs) { if (new Set(cs.map(function (x) { return x.l; })).size >= 2) k++; }); return k; };
    var ehLinha = function (g) { var k = multi(g); return k >= 2 || (k === 1 && nreg === 1); };
    var modaC = function (g) { var ct = new Map(), b = null, q = 0; g.por.forEach(function (cs) { cs.forEach(function (x) { var k = (ct.get(x.c) || 0) + 1; ct.set(x.c, k); if (k > q) { q = k; b = x.c; } }); }); return b; };
    function chaveValor(x) { var h = 5381, s = String(x); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'v:' + (h >>> 0).toString(36); }   // revisão F-127 (B-1): o texto (nome de pessoa) não vai ao formato guardado
  // ---- valor × cabeçalho (F-127, ⚖️ D-232): o grupo "T" da 1ª volta, quando T é valor de uma coluna da linha em 2+ registros, é valor
    if (G.length <= 80) G.slice().forEach(function (GT) {   // revisão F-127 (B-2, ⚖️ D-241): G×G×registros; com mais de 80 grupos a correção fica de fora
      var T = GT.n;
      if (GT.n !== GT.nome || NOME_GERADO.test(T) || !caraRotulo(T) || desf.has(chaveValor(GT.nome)) || desf.has(GT.nome) || aprendido(T) === 'nome') return;
      var L = null, qL = 0;
      G.forEach(function (g) {
        if (g === GT || g.forca) return; var q = 0;
        g.por.forEach(function (cs) { if (cs.some(function (x) { return x.v === T; })) q++; });
        if (q >= 2 && q > qL && ehLinha(g)) { L = g; qL = q; }
      });
      if (!L) return;
      var lin = new Set(); L.por.forEach(function (cs, r) { cs.forEach(function (x) { lin.add(r + ':' + x.l); }); });
      var S = G.filter(function (g) { if (g === L || g === GT || !ehLinha(g)) return false; var ok = false; g.por.forEach(function (cs, r) { if (!ok) ok = cs.some(function (x) { return lin.has(r + ':' + x.l); }); }); return ok; });
      var porC = new Map(); S.forEach(function (g) { var c = modaC(g); if (c != null && !porC.has(c)) porC.set(c, g); });
      var cL = modaC(L), resto = new Map(), linhas = new Map(), tocados = new Set([L]), n = 0;
      GT.por.forEach(function (cs, r) {
        cs.forEach(function (x) {
          var alvo = porC.get(x.c);
          if (!linhas.has(r)) linhas.set(r, new Set()); linhas.get(r).add(x.l);
          if (alvo) { if (!alvo.por.has(r)) alvo.por.set(r, []); alvo.por.get(r).push({ l: x.l, c: x.c, v: x.v }); tocados.add(alvo); }
          else { if (!resto.has(r)) resto.set(r, []); resto.get(r).push(x); }
        });
      });
      linhas.forEach(function (ls, r) { ls.forEach(function (l) { if (!L.por.has(r)) L.por.set(r, []); L.por.get(r).push({ l: l, c: cL, v: T }); n++; }); });
      tocados.forEach(function (g) { g.movido = true; g.por.forEach(function (cs) { cs.sort(function (a, b) { return a.l - b.l || a.c - b.c; }); }); });
      if (resto.size) { GT.por = resto; GT.n = 'Sem nome (depois de "' + L.n + '")'; GT.forca = true; GT.movido = true; }
      else descartadas.add(GT.nome);
      correcoes.push({ tipo: 'valor', chave: chaveValor(GT.nome), grupo: GT.nome, nome: L.n, rotulo: T, certeza: 85,
        porque: '"' + T + '" aparece como valor de "' + L.n + '" em ' + qL + ' registros (na linha do serviço): é valor, não nome de coluna; as ' + n + (n === 1 ? ' linha' : ' linhas') + ' em que vinha como nome ' + (n === 1 ? 'voltou' : 'voltaram') + ' para "' + L.n + '"' });
    });
    G = G.filter(function (g) { return !descartadas.has(g.nome); });
    G.forEach(function (g) { g.linha = !!g.forca || ehLinha(g); });
    return { G: G, correcoes: correcoes, descartadas: descartadas, nreg: nreg };
  }
  function linhasDoRegistro(mapa, opcoes) {
    var fc = fichaCorrigida(mapa, opcoes), G = fc.G, nreg = fc.nreg;
    // tabelas: colunas da linha que dividem alguma linha do arquivo (união)
    var L = G.filter(function (g) { return g.linha; }), pai = L.map(function (_, i) { return i; });
    var raiz = function (i) { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; };
    var dono = new Map();
    L.forEach(function (g, i) { g.por.forEach(function (cs, r) { cs.forEach(function (x) { var k = r + ':' + x.l; if (dono.has(k)) { var a = raiz(dono.get(k)), b = raiz(i); if (a !== b) pai[Math.max(a, b)] = Math.min(a, b); } else dono.set(k, i); }); }); });
    var porRaiz = new Map();
    L.forEach(function (g, i) { var k = raiz(i); if (!porRaiz.has(k)) porRaiz.set(k, []); porRaiz.get(k).push(g); });
    var tabs = []; porRaiz.forEach(function (cols) { tabs.push(cols); });
    tabs.sort(function (a, b) { return a[0].gi - b[0].gi; });
    var cab = G.filter(function (g) { return !g.linha; });
    var registros = [];
    for (var r = 0; r < nreg; r++) {
      var o = { cabecalho: Object.create(null), linhas: [] };   // ⚖️ B-3: coluna "__proto__" ou "constructor" é coluna como outra
      cab.forEach(function (g) { var cs = g.por.get(r); if (cs && cs.length) o.cabecalho[g.n] = cs.map(function (x) { return x.v; }).join('; '); });
      tabs.forEach(function (cols) {
        var ls = new Map();
        cols.forEach(function (g) { (g.por.get(r) || []).forEach(function (x) { if (!ls.has(x.l)) ls.set(x.l, Object.create(null)); var lin = ls.get(x.l); lin[g.n] = lin[g.n] ? lin[g.n] + '; ' + x.v : x.v; }); });
        o.linhas.push(Array.from(ls.keys()).sort(function (a, b) { return a - b; }).map(function (k) { return ls.get(k); }));
      });
      registros.push(o);
    }
    var tabelas = tabs.map(function (cols, k) {
      var nomes = cols.map(function (g) { return g.n; }), todas = [];
      registros.forEach(function (x) { x.linhas[k].forEach(function (l) { todas.push(l); }); });
      return { colunas: nomes, trabalho: trabalhoDaLinha(nomes, todas) };
    });
    return { correcoes: fc.correcoes, descartadas: Array.from(fc.descartadas), cabecalho: cab.map(function (g) { return g.n; }), tabelas: tabelas, registros: registros };
  }
  /* F-127: o mapa da fórmula com as correções da 2ª volta aplicadas (nomes, colunas de rótulo fora, valor da linha de volta à coluna),
     para a tela de colunas e para a gravação. Não muda o mapa de entrada; sem correção devolve o próprio mapa. */
  function corrigirMapa(mapa, opcoes) {
    if (!mapa || typeof mapa !== 'object' || !Array.isArray(mapa.grupos)) return { mapa: mapa, correcoes: [] };
    var fc = fichaCorrigida(mapa, opcoes);
    if (!fc.correcoes.length) return { mapa: mapa, correcoes: [] };
    var porNome = new Map(); fc.G.forEach(function (g) { porNome.set(g.nome, g); });
    var mexidos = new Set(fc.G.filter(function (g) { return g.movido; }));
    var nomeNovo = function (n) { if (fc.descartadas.has(n)) return null; var g = porNome.get(n); return g ? g.n : n; };
    var ntab = Array.isArray(mapa.tabela) ? mapa.tabela.length : 0;
    var celDe = function (g) { var out = []; Array.from(g.por.keys()).sort(function (a, b) { return a - b; }).forEach(function (r) { g.por.get(r).forEach(function (x) { out.push([r, x.l, x.c, x.v]); }); }); return out; };
    var grupos = [];
    mapa.grupos.forEach(function (g) {
      if (!g || g.ctx || typeof g.nome !== 'string') { grupos.push(g); return; }
      if (fc.descartadas.has(g.nome)) return;
      var G = porNome.get(g.nome); if (!G) { grupos.push(g); return; }
      var o = Object.assign({}, g, { nome: G.n }); if (G.forca) o.linha_do_registro = true;
      if (mexidos.has(G)) {
        o.cel = celDe(G); o.valores = o.cel.map(function (x) { return x[3]; });
        if (ntab) o.preenchido = G.por.size / ntab;
        var mx = 1; G.por.forEach(function (cs) { if (cs.length > mx) mx = cs.length; }); o.lista = mx;
      }
      if (Array.isArray(g.viz_perto)) o.viz_perto = g.viz_perto.filter(function (v) { return Array.isArray(v) && nomeNovo(v[0]) !== null; }).map(function (v) { return [nomeNovo(v[0])].concat(v.slice(1)); });
      if (Array.isArray(g.viz_todos)) o.viz_todos = g.viz_todos.map(nomeNovo).filter(function (v) { return v !== null; });
      grupos.push(o);
    });
    var tabela = (Array.isArray(mapa.tabela) ? mapa.tabela : []).map(function (rec, r) {
      var o = {}; Object.keys(rec || {}).forEach(function (k) { var nk = nomeNovo(k); if (nk !== null && !porNome.has(k)) o[k] = rec[k]; });
      fc.G.forEach(function (g) { var cs = g.por.get(r); if (cs && cs.length) o[g.n] = cs.map(function (x) { return x.v; }); });
      return o;
    });
    var datas = (Array.isArray(mapa.datas) ? mapa.datas : []).filter(function (d) { return d && nomeNovo(d.antes) !== null && nomeNovo(d.depois) !== null; })
      .map(function (d) { return Object.assign({}, d, { antes: nomeNovo(d.antes), depois: nomeNovo(d.depois) }); });
    var comoValor = new Set(fc.correcoes.filter(function (c) { return c.tipo === 'valor'; }).map(function (c) { return c.rotulo; }));
    var rotCol = (Array.isArray(mapa.rotulos_de_coluna) ? mapa.rotulos_de_coluna : []).filter(function (x) { return !comoValor.has(x); });   // nome de pessoa não vira vocabulário
    fc.correcoes.forEach(function (c) { if (c.tipo === 'nome' && rotCol.indexOf(c.nome) < 0) rotCol.push(c.nome); });
    return { mapa: Object.assign({}, mapa, { grupos: grupos, tabela: tabela, datas: datas, rotulos_de_coluna: rotCol, corrigido: true }), correcoes: fc.correcoes };
  }
  // ⚖️ D-212: datas da linha = trabalho de cada um (ordem; o rótulo desempata); pessoa = 1ª coluna de texto que repete valores
  function trabalhoDaLinha(nomes, linhas) {
    var datas = nomes.filter(function (n) { var c = 0, d = 0; linhas.forEach(function (l) { if (l[n]) { c++; if (dataISO(l[n])) d++; } }); return c > 0 && d >= 0.8 * c; });
    var pessoa = null;
    nomes.forEach(function (n) {
      if (pessoa || datas.indexOf(n) >= 0) return;
      var vs = linhas.map(function (l) { return l[n]; }).filter(Boolean);
      if (vs.length >= 2 && vs.every(function (v) { return numero(v) === null; }) && new Set(vs).size < vs.length) pessoa = n;
    });
    if (!datas.length) return null;
    var lin = 'são datas da linha de serviço (o trabalho de cada um), não do registro';
    if (datas.length === 1) return { data: datas[0], pessoa: pessoa, porque: '"' + datas[0] + '" ' + lin };
    var ms = linhas.map(function (l) { var o = {}; datas.forEach(function (n) { o[n] = msISO(dataISO(l[n])); }); return o; });
    var antes = function (a, b) { var x = 0, y = 0; ms.forEach(function (m) { if (m[a] != null && m[b] != null) { if (m[a] < m[b]) x++; else if (m[a] > m[b]) y++; } }); return x + y ? x / (x + y) : null; };
    var voc = livroM().voc, rk = function (n) { var p = momentoDoNome(n, voc); return p in RANK_M ? RANK_M[p] : 1; };
    var sc = datas.map(function (n, i) { var s = 0; datas.forEach(function (e) { if (e !== n) { var p = antes(n, e); s += p == null ? (rk(n) < rk(e) ? 0.6 : rk(n) > rk(e) ? 0.4 : 0.5) : p; } }); return { n: n, i: i, s: s }; });
    sc.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    var ini = sc[0].n, fim = sc[sc.length - 1].n, p = antes(ini, fim);
    return { inicio: ini, fim: fim, nome: 'Tempo trabalhado', pessoa: pessoa,
      porque: '"' + ini + '" e "' + fim + '" ' + lin + (p != null ? '; "' + ini + '" vem antes de "' + fim + '" em ' + Math.round(100 * p) + '% das linhas que têm as duas' : '') };
  }

  /* ===== V2.16 (F-115): ORDEM AUTOMÁTICA DAS COLUNAS. cols = [{ n, t, papel?, cheio (0..1 preenchido) }]; devolve os índices na ordem:
     1º o código; depois as datas (abertura/pedido primeiro, as outras na ordem natural do tempo, as sem papel conhecido no fim delas);
     depois o resto na ordem do arquivo; por último as mais vazias (⚖️ D-182: mais de 50% sem valor), da mais cheia para a mais vazia. ===== */
  function ordemColunas(cols) {
    var info = (cols || []).map(function (k, i) {
      var cheio = typeof k.cheio === 'number' && isFinite(k.cheio) ? k.cheio : 1, cod = k.t === 'codigo', vazia = !cod && cheio < 0.5;
      var data = k.t === 'data', papel = data ? (k.papel || cerebro.papelDoNome(k.n)) : null;
      return { i: i, g: cod ? 0 : vazia ? 3 : data ? 1 : 2, r: data ? cerebro.ordemDoPapel(papel) : 0, cheio: cheio };
    });
    info.sort(function (a, b) { return a.g - b.g || (a.g === 1 ? a.r - b.r : 0) || (a.g === 3 ? b.cheio - a.cheio : 0) || a.i - b.i; });
    return info.map(function (x) { return x.i; });
  }

  /* ===== V2 (F-96, E2): MEMÓRIA DO USO no aparelho. Um objeto só (o `uso` do cérebro). Quem guarda no IndexedDB, por cliente, é o app
     (liga() recebe a função que grava); no Node e nos testes de núcleo fica só em memória. Nada sai do aparelho. ===== */
  var memoria = (function () {
    var atual = null, ponte = null, geracao = 0;   // F-126 (B-2 da F-125): a geração muda a cada definir (troca de cliente)
    function vazio() { return cerebro.usoVazio(); }
    atual = vazio();
    return {
      vazio: vazio,
      uso: function () { return atual; },                                   // o uso em vigor (síncrono)
      definir: function (u) { geracao++; atual = cerebro.usoLimpo(u); return atual; },   // troca sem gravar (carga inicial, troca de cliente)
      // F-126 (B-2): se o cliente mudou enquanto gravava, a gravação vale só para o cliente antigo (a ponte já escolheu a chave dele) e a memória em uso não troca
      salvar: async function (u) { var novo = cerebro.usoLimpo(u), g = geracao; if (ponte) await ponte(novo); if (g === geracao) atual = novo; return novo; },   // F-107 (B-9): só troca depois de gravar; falhou = erro e a memória em uso fica como estava
      liga: function (gravar) { ponte = typeof gravar === 'function' ? gravar : null; }
    };
  })();

  /* ===== V2.19 E19b (F-129): CENA, PAPÉIS E FRASES-MODELO (livro: cenas, medidas). A cena é o que cada linha é (venda, chamado,
     O.S....), somando as pistas: nome do relatório e rótulos com raiz da cena (+2), categoria com rótulo de algum papel da cena
     (+0,5 dividido entre as cenas que batem), número em dinheiro (+0,5 dividido entre as cenas de dinheiro) e o que a pessoa já
     respondeu (+3). certeza = s1/(s1+s2) × min(1, s1/2,5). ⚖️ D-213: ≥ 75% = "Já identifiquei sozinho"; abaixo, título neutro +
     pergunta; nenhuma acima de 50% = cena "registro" (genérica, sem verbo). ===== */
  var LIM_CENA = 0.75, LC = null;
  function livroC() {
    if (LC) return LC; var lv = cerebro.livro() || {}, cs = ehObjM(lv.cenas) ? lv.cenas : {}, o = {};
    Object.keys(cs).forEach(function (k) { var c = cs[k]; if (ehObjM(c) && typeof c.nome === 'string' && typeof c.plural === 'string' && ehObjM(c.papeis)) o[k] = c; });
    var lista = function (x) { return Array.isArray(x) ? x.filter(function (w) { return typeof w === 'string' && w.length <= 40; }).map(sa).filter(function (w) { return w.length >= 2; }).slice(0, 80) : null; };   // revisão F-132 (M-1): já normalizada, sem item vazio ou de 1 letra   // F-132: capítulos do livro
    var js = ehObjM(lv.jeito_de_somar) ? lv.jeito_de_somar : {}, ci = ehObjM(lv.ciclo_de_situacao) ? lv.ciclo_de_situacao : {};
    LC = { cs: o, din: ehObjM(lv.medidas) && Array.isArray(lv.medidas.dinheiro) ? lv.medidas.dinheiro : [], nunca: lista(js.nunca), media: lista(js.media), cancel: lista(ci.cancelado) }; return LC;
  }
  function tokC(x) { return sa(x).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(function (w) { return w.length >= 3; }); }
  function bateC(ts, rs) { return Array.isArray(rs) && ts.some(function (w) { return rs.some(function (r) { return typeof r === 'string' && r.length >= 3 && w.indexOf(r) === 0; }); }); }
  function ehDinheiro(rotulo) { return /r\$/i.test(t(rotulo)) || bateC(tokC(rotulo), livroC().din); }
  function papelDe(c, p) { var C = livroC().cs; return C[c] && ehObjM(C[c].papeis[p]) ? C[c].papeis[p] : null; }
  function perguntaDe(c, p) { var x = papelDe(c, p); return x && typeof x.pergunta === 'string' ? x.pergunta : p; }
  // resposta da pessoa: primeiro a do relatório (opcoes.respostas, chave = Core.norm do rótulo), depois a memória do cérebro do cliente
  function respostaDe(rot, opcoes) {
    var R = opcoes && ehObjM(opcoes.respostas) ? opcoes.respostas : null, k = norm(String(rot));
    if (R && Object.prototype.hasOwnProperty.call(R, k) && ehObjM(R[k]) && (R[k].p === 'nenhum' || papelDe(R[k].c, R[k].p))) return { c: R[k].c, p: R[k].p };
    var m = opcoes && opcoes.uso ? cerebro.papelAprendido(opcoes.uso, rot) : null; if (m) m.daMemoria = true; return m;
  }
  function colsC(colunas) { return (colunas || []).slice(0, 200).map(function (k) { return { n: String(k && typeof k === 'object' ? k.n : k), t: k && typeof k === 'object' ? k.t : null }; }); }
  // F-131 (V2.19 E19d): a coluna "duvidosa" tem a raiz de uma cena no rótulo e, ao mesmo tempo, papel em OUTRA cena (pelo rótulo ou
  // pela família de palavras): "Comprador" numa venda, "Vendedor" numa compra. Quem decide é o TEMA (a tabela inteira sem as
  // duvidosas, base: Sato): se o tema tem papel para ela, ela soma +0,5 ao tema em vez de +2 à cena do rótulo. ⚖️ D-228
  function papeisQueCabem(c, ts) { var C = livroC().cs; return C[c] ? Object.keys(C[c].papeis).filter(function (p) { return bateC(ts, (C[c].papeis[p] || {}).rotulos); }) : []; }
  function cabeEm(c, col) { return papeisQueCabem(c, tokC(col.n)).length > 0 || papeisQueCabem(c, tokC(familia(col.n).join(' '))).length > 0; }
  function placarC(cols, opcoes, nomes, duv, fase, tema) {
    var C = livroC().cs, sc = {}, pis = {};
    nomes.forEach(function (k) { sc[k] = 0; pis[k] = []; });
    var tn = tokC(opcoes.nome);
    nomes.forEach(function (k) { if (bateC(tn, C[k].pistas)) { sc[k] += 2; pis[k].push('nome do relatório: "' + opcoes.nome + '"'); } });
    cols.forEach(function (col, i) {
      var ts = tokC(col.n), r = respostaDe(col.n, opcoes);
      if (r && sc[r.c] != null && r.p !== 'nenhum') { sc[r.c] += 3; pis[r.c].push('"' + col.n + '": ' + perguntaDe(r.c, r.p) + ' (resposta sua)'); return; }
      if (duv[i]) {
        if (fase === 1) return;
        if (col.t === 'data' || col.t === 'hora') { if (tema && duv[i].indexOf(tema) < 0) return; }   // F-143: data com raiz de outra cena ("Data de entrega" numa compra) fica fora
        else if (tema && duv[i].indexOf(tema) < 0 && cabeEm(tema, col)) { sc[tema] += 0.5; pis[tema].push('tema da tabela: "' + col.n + '" tem papel n' + C[tema].artigo + ' ' + C[tema].nome); return; }
      }
      nomes.forEach(function (k) { if (bateC(ts, C[k].pistas)) { sc[k] += 2; pis[k].push('rótulo: "' + col.n + '"'); } });
      var ms = [];
      if (col.t === 'categoria' || col.t === 'texto' || col.t == null) ms = nomes.filter(function (k) { return Object.keys(C[k].papeis).some(function (p) { return bateC(ts, (C[k].papeis[p] || {}).rotulos); }); });
      else if (col.t === 'numero' && ehDinheiro(col.n)) ms = nomes.filter(function (k) { return C[k].dinheiro === true; });
      ms.forEach(function (k) { sc[k] += 0.5 / ms.length; pis[k].push('"' + col.n + '" ' + (col.t === 'numero' ? 'é dinheiro' : 'tem papel n' + C[k].artigo + ' ' + C[k].nome)); });
    });
    var pl = nomes.map(function (k, i) { return [k, Math.round(100 * sc[k]) / 100, i]; }).sort(function (a, b) { return b[1] - a[1] || a[2] - b[2]; });
    return { pl: pl, pis: pis };
  }
  function cena(colunas, opcoes) {
    opcoes = opcoes || {}; var C = livroC().cs, nomes = Object.keys(C).filter(function (k) { return k !== 'registro'; }), cols = colsC(colunas);
    var duv = cols.map(function (col) {
      if (col.t === 'numero' || respostaDe(col.n, opcoes)) return null;
      var ts = tokC(col.n), ks = nomes.filter(function (k) { return bateC(ts, C[k].pistas); });
      // F-143 (⚖️ D-254): a data com raiz de uma cena ("Data de entrega", "Data do pagamento") (e a sua Hora) é um momento da linha, não o assunto:
      // também é duvidosa e só conta se o tema (a tabela sem as duvidosas) for a mesma cena ou não houver tema
      if (col.t === 'data' || col.t === 'hora') return ks.length ? ks : null;
      return ks.length && nomes.some(function (j) { return ks.indexOf(j) < 0 && cabeEm(j, col); }) ? ks : null;
    });
    var tema = null;
    if (duv.some(Boolean)) { var p1 = placarC(cols, opcoes, nomes, duv, 1).pl; if (p1.length && p1[0][1] > 0 && (p1.length < 2 || p1[0][1] > p1[1][1])) tema = p1[0][0]; }
    var pc = placarC(cols, opcoes, nomes, duv, 2, tema), pl = pc.pl, pis = pc.pis;
    var s1 = pl.length ? pl[0][1] : 0, s2 = pl.length > 1 ? pl[1][1] : 0, cert = s1 > 0 ? Math.round(100 * (s1 / (s1 + s2)) * Math.min(1, s1 / 2.5)) / 100 : 0;
    var k = cert > 0.5 ? pl[0][0] : 'registro', cn = C[k] || { nome: 'registro', plural: 'registros', artigo: 'o' };
    return { cena: k, nome: cn.nome, plural: cn.plural, artigo: cn.artigo || 'o', certeza: cert, firme: k !== 'registro' && cert >= LIM_CENA, tema: tema,
      pistas: k !== 'registro' ? pis[k].slice(0, 12) : [], placar: pl.filter(function (x) { return x[1] > 0; }).map(function (x) { return [x[0], x[1]]; }) };
  }
  // papel de cada categoria na cena: [{ n, cena, papel|null, certeza, pistas, confirmado, daMemoria?, pergunta?, opcoes?: [{ c, p, rot }] }]
  function papeis(colunas, cr, opcoes) {
    var C = livroC().cs, cn = cr && C[cr.cena] ? cr.cena : 'registro', firme = !!(cr && cr.firme && cn !== 'registro');
    var todas = []; Object.keys(C).forEach(function (k) { if (k === 'registro') return; ['quem_faz', 'quem_recebe'].forEach(function (p) { if (papelDe(k, p)) todas.push({ c: k, p: p, rot: perguntaDe(k, p) + ' (' + C[k].nome + ')' }); }); });
    if (C.registro) ['onde', 'o_que'].forEach(function (p) { if (papelDe('registro', p)) todas.push({ c: 'registro', p: p, rot: perguntaDe('registro', p) }); });
    return colsC(colunas).filter(function (k) { return k.t === 'categoria' || k.t == null; }).map(function (col) {
      var o = { n: col.n, cena: cn, papel: null, certeza: 0, pistas: [], confirmado: false }, r = respostaDe(col.n, opcoes);
      if (r) { o.confirmado = true; o.certeza = 1; o.cena = r.c; o.papel = r.p === 'nenhum' ? null : r.p; if (r.daMemoria) o.daMemoria = true; o.pistas.push(r.p === 'nenhum' ? 'você disse que não tem papel' : 'você disse que é ' + perguntaDe(r.c, r.p)); return o; }
      var ops;
      if (firme) {
        var ts = tokC(col.n), ps = Object.keys(C[cn].papeis).filter(function (p) { return bateC(ts, (C[cn].papeis[p] || {}).rotulos); });
        if (ps.length) { o.papel = ps[0]; o.certeza = ps.length === 1 ? 0.8 : 0.5; o.pistas.push('rótulo: "' + col.n + '" é ' + ps.map(function (p) { return perguntaDe(cn, p); }).join(' ou ') + ' n' + C[cn].artigo + ' ' + C[cn].nome); }
        else {   // F-131 (⚖️ D-217): sem rótulo conhecido, a família de palavras (OpenWordNet-PT) dá uma lembrança provisória
          var fw = familia(col.n), pf = papeisQueCabem(cn, tokC(fw.join(' ')));
          if (pf.length) {
            var viz = fw.filter(function (w) { return bateC(tokC(w), (C[cn].papeis[pf[0]] || {}).rotulos); })[0] || fw[0];
            o.papel = pf[0]; o.certeza = pf.length === 1 ? LEMBRANCA : LEMBRANCA / 2; o.dicionario = true; o.parente = viz.charAt(0).toUpperCase() + viz.slice(1);
            o.pistas.push('dicionário OpenWordNet-PT: "' + col.n + '" ≈ ' + o.parente + ', que é ' + perguntaDe(cn, pf[0]) + ' n' + C[cn].artigo + ' ' + C[cn].nome + ' (lembrança provisória)');
            ps = pf.concat(Object.keys(C[cn].papeis).filter(function (p) { return pf.indexOf(p) < 0; }));
          }
        }
        ops = (ps.length > 1 ? ps : Object.keys(C[cn].papeis)).map(function (p) { return { c: cn, p: p, rot: perguntaDe(cn, p) }; });
      } else ops = todas.slice();
      if (o.certeza < LIM_CENA) {
        o.opcoes = ops.concat([{ c: cn, p: 'nenhum', rot: 'nenhum destes' }]);
        o.pergunta = o.dicionario ? '“' + col.n + '” é ' + perguntaDe(cn, o.papel) + '? Lembrei pelo dicionário: ' + col.n + ' ≈ ' + o.parente + ' (certeza ' + Math.round(100 * o.certeza) + '%).'
          : firme ? '“' + col.n + '” é ' + ops.map(function (x) { return x.rot; }).join(', ').replace(/, ([^,]*)$/, ' ou $1') + '?' : 'Nestes registros, “' + col.n + '” é quem, onde ou o quê?';
      }
      return o;
    });
  }
  function dosPl(pl) { return /as$/.test(pl) || pl === 'O.S.' ? 'das ' : 'dos '; }
  function usaPapel(info) { return !!(info && info.papel && papelDe(info.cena, info.papel) && (info.confirmado || info.certeza >= LIM_CENA)); }
  // frase-modelo do título de um quadro por categoria; medida = { tipo: 'dinheiro'|'soma'|'contagem', nome (da coluna), plural (da linha) }
  function frase(info, medida) {
    var m = medida || { tipo: 'contagem' }, n = String(info && info.n != null ? info.n : ''), C = livroC().cs, cn = info && info.cena !== 'registro' ? C[info.cena] : null;
    var pl = m.plural || (cn ? cn.plural : 'registros');
    if (!usaPapel(info)) return 'Total de ' + (m.tipo === 'contagem' ? pl : m.nome) + ' por ' + n;   // sem papel: neutro, nunca verbo
    var pp = papelDe(info.cena, info.papel), v = Array.isArray(pp.verbo) && typeof pp.verbo[0] === 'string' ? pp.verbo[0] : null;
    if (m.tipo === 'contagem') return n + ' ' + (typeof pp.frase_contagem === 'string' ? pp.frase_contagem : 'com mais ' + (pp.plural || pl));
    if (!v) return n + ' com maior soma de ' + m.nome;
    return n + ' que mais ' + v + (m.tipo === 'dinheiro' ? '' : ' (soma de ' + m.nome + ')');
  }
  // frase dos primeiros: "Os 3 que mais compraram (Cliente) fazem 35,2% da soma de Valor."
  function fraseTop(info, medida, k, pct) {
    var m = medida || { tipo: 'contagem' }, n = String(info && info.n != null ? info.n : ''), C = livroC().cs, cn = info && info.cena !== 'registro' ? C[info.cena] : null;
    var pl = m.plural || (cn ? cn.plural : 'registros'), pp = usaPapel(info) ? papelDe(info.cena, info.papel) : null, v = pp && Array.isArray(pp.verbo) && typeof pp.verbo[1] === 'string' ? pp.verbo[1] : null;
    var de = m.tipo === 'contagem' ? dosPl(pl) + pl : 'da soma de ' + m.nome;
    return (v && m.tipo !== 'contagem' ? 'Os ' + k + ' que mais ' + v + ' (' + n + ')' : 'Os ' + k + ' primeiros de ' + n) + ' fazem ' + pct + ' ' + de + '.';
  }
  // título do quadro por mês: "Vendas por mês (pela data da venda)"; com saída: "(entrada pela …, saída pela …)"
  function porMes(cr, data, plural, saida) {
    var C = livroC().cs, cn = cr && cr.firme && C[cr.cena] ? C[cr.cena] : null, pl = cn ? cn.plural : (plural || 'registros');
    var pela = function (d) { d = String(d); var ts = tokC(d); if (ts.every(function (w) { return /^(data|dia)$/.test(w); })) return cn ? 'pela data d' + (cn.artigo || 'o') + ' ' + cn.nome : 'pela coluna ' + d; return /^data\b/.test(sa(d)) ? 'pela ' + t(d).toLowerCase() : 'pela data de ' + d.toLowerCase(); };
    if (saida && !cn) return 'Entrou e saiu por mês';
    return pl.charAt(0).toUpperCase() + pl.slice(1) + ' por mês (' + (saida ? 'entrada ' + pela(data) + ', saída ' + pela(saida) : pela(data)) + ')';
  }

  /* ===== V2.20 (F-138): ESCRITA DO RELATÓRIO. Cada parte do relatório ganha um parágrafo em linguagem simples, montado por
     frases-modelo (livro: frases_do_relatorio; sem o capítulo, os modelos daqui). Só afirma o que vem nos fatos (o app passa os
     números já contados e formatados); fato que falta = frase que não sai. Verbo só pelo título do quadro, que já vem do papel
     (frase(), CA-423): sem papel, nada de verbo. parte: abertura | numeros | comparacao | meses | distribuicao | destaque |
     pendencias | atencao | fechamento. Devolve '' quando não há o que dizer. ===== */
  var MODELOS_TXT = {
    abertura: 'Este relatório reúne {qtd} do arquivo “{nome}”{periodo}{filtro}.',
    cada_linha: 'Cada linha é {um_art}.',
    mostra: 'A seguir: {lista}.',
    sem_periodo: ' (o arquivo não tem coluna de data, por isso não há período)',
    total: 'Ao todo são {qtd}.',
    abertos: '{qtd_ab} ainda {estao} em aberto ({pct} do total){atraso}.',
    nenhum_aberto: 'Nenhum{a} está em aberto: tudo o que entrou já saiu da fila.',
    soma: 'A soma de {nome} é {total}{canc}. O valor típico de {um_art} é {mediana} (a mediana: metade ficou abaixo, metade acima) e a média é {media}.',
    puxa_cima: 'Como a média ficou bem acima da mediana, poucos valores altos puxam a média para cima.',
    puxa_baixo: 'Como a média ficou bem abaixo da mediana, poucos valores baixos puxam a média para baixo.',
    nao_puxa: 'Média e mediana estão perto uma da outra: nenhum grupo pequeno de valores puxa a média.',
    nunca: '{nome} não se soma (é um número como preço, porcentagem ou nota): a média é {media}, do menor {min} ao maior {max}.',
    comp_qtd: 'Comparando {rotA} com {rotP}: entraram {qtdA}, {var} ({qtdP} em {rotP}).',
    comp_zero: 'Comparando {rotA} com {rotP}: entraram {qtdA}; em {rotP} não entrou nenhum{a}, então não há variação em % para mostrar.',
    comp_med: 'A soma de {nome} passou de {fp} para {fa} ({var}).',
    sem_data: 'O arquivo não tem coluna de data, por isso o relatório não compara com um período anterior.',
    sem_base: 'Não há um período anterior com dados para comparar.',
    meses: 'O mês em que entraram mais {plural} foi {mMax} ({nMax}); o com menos foi {mMin} ({nMin}). Em média, entraram {media} por mês, em {k} meses.',
    dist: 'Em linguagem simples: {um_art} típic{o} tem {nome} perto de {mediana}; do menor ao maior, os valores vão de {min} a {max}.',
    destaque: 'Primeiro lugar em “{titulo}”: {lider}, com {valor} ({pct} do total).',
    concentrado: 'O total está concentrado: {k80} de {n} já {fazem} 80% dele.',
    espalhado: 'O total está espalhado: são precisos {k80} de {n} para chegar a 80% dele.',
    pendencias: '{de} {qtd_ab} em aberto, {atr} {passou} do prazo de {prazo} (prazo da Config). {O} mais antig{o} espera há {dias}.',
    atencao: 'Pontos de atenção: o Raio X separou {n} {coisa} fora do comum, a começar por “{titulo}”. Antes de tirar conclusões, vale abrir os registros de cada um e conferir.',
    sem_atencao: 'Nenhum ponto de atenção: as regras do Raio X não acharam nada fora do comum.',
    fecho: 'Para fechar: {qtd}{periodo}.',
    fecho_fonte: 'Todos os números vêm só dos registros do arquivo; cada parte diz de onde vem a conta.'
  };
  function modeloTxt(k, v) {
    var lv = cerebro.livro() || {}, fr = ehObjM(lv.frases_do_relatorio) ? lv.frases_do_relatorio : {}, m = typeof fr[k] === 'string' && fr[k].length <= 400 ? fr[k] : MODELOS_TXT[k];
    return String(m || '').replace(/\{(\w+)\}/g, function (_, x) { return v && v[x] != null ? String(v[x]) : ''; });
  }
  function escrita(parte, f) {
    f = ehObjM(f) ? f : {}; var cr = ehObjM(f.cena) ? f.cena : {}, firme = !!cr.firme, pl = typeof f.plural === 'string' && f.plural ? f.plural : 'registros';
    var um = typeof f.um === 'string' && f.um ? f.um : 'registro', fem = firme ? cr.artigo === 'a' : /as$/.test(pl);
    var umArt = (fem ? 'uma ' : 'um ') + um, aFem = fem ? 'a' : '';
    var qtd = function (n) { return fmtBR(n) + ' ' + (n === 1 ? um : pl); }, num = function (x) { return typeof x === 'number' && isFinite(x); };
    var pc = function (p) { return String(p.toFixed(1)).replace('.', ',') + '%'; };
    var varTxt = function (a, b) { var c = compara(a, b); return c.tipo === 'eq' ? 'o mesmo' : c.tipo === 'up' ? pc(c.p) + ' a mais' : c.tipo === 'down' ? pc(c.p) + ' a menos' : ''; };
    var out = [], diga = function (k, v) { out.push(modeloTxt(k, v)); };
    var periodo = typeof f.periodo === 'string' && f.periodo ? ', ' + f.periodo : '';
    var filtro = typeof f.filtro === 'string' && f.filtro && f.filtro !== 'sem filtros' ? ', com o filtro: ' + f.filtro : '';
    if (parte === 'abertura') {
      if (!num(f.n) || typeof f.nome !== 'string') return '';
      diga('abertura', { qtd: qtd(f.n), nome: f.nome, periodo: periodo || (f.semData ? modeloTxt('sem_periodo') : ''), filtro: filtro });
      if (firme) diga('cada_linha', { um_art: umArt });
      var ls = (Array.isArray(f.partes) ? f.partes : []).filter(function (x) { return typeof x === 'string' && x; }).slice(0, 12);
      if (ls.length) diga('mostra', { lista: ls.join(', ').replace(/, ([^,]*)$/, ' e $1') });
    } else if (parte === 'numeros') {
      if (!num(f.n)) return '';
      diga('total', { qtd: qtd(f.n) });
      var ab = ehObjM(f.abertos) ? f.abertos : null;
      if (ab && num(ab.n) && f.n) {
        if (ab.n === 0) diga('nenhum_aberto', { a: aFem });
        else diga('abertos', { qtd_ab: fmtBR(ab.n), estao: ab.n === 1 ? 'está' : 'estão', pct: pc(100 * ab.n / f.n),
          atraso: num(ab.atrasados) && typeof ab.prazo === 'string' ? '; ' + (ab.atrasados === 0 ? 'nenhum' + aFem : fmtBR(ab.atrasados)) + (ab.atrasados > 1 ? ' passaram' : ' passou') + ' do prazo de ' + ab.prazo : '' });
      }
      (Array.isArray(f.medidas) ? f.medidas : []).slice(0, 3).forEach(function (m) {
        if (!ehObjM(m) || typeof m.nome !== 'string') return;
        if (m.jeito === 'nunca') { if (m.media != null) diga('nunca', { nome: m.nome, media: m.media, min: m.min, max: m.max }); return; }
        if (m.total == null || m.mediana == null) return;
        diga('soma', { nome: m.nome, total: m.total, canc: num(m.cancN) && m.cancN ? ' (sem ' + (m.cancN === 1 ? 'o cancelado' : 'os ' + fmtBR(m.cancN) + ' cancelados') + ')' : '', um_art: umArt, mediana: m.mediana, media: m.media });
        if (num(m.mediaN) && num(m.medianaN) && m.medianaN > 0) diga(m.mediaN > 1.2 * m.medianaN ? 'puxa_cima' : m.mediaN < 0.8 * m.medianaN ? 'puxa_baixo' : 'nao_puxa');
      });
    } else if (parte === 'comparacao') {
      if (f.sem === 'data') diga('sem_data'); else if (f.sem === 'base' || !num(f.nA) || !num(f.nP)) diga('sem_base');
      else {
        if (f.nP === 0) diga('comp_zero', { rotA: f.rotA, rotP: f.rotP, qtdA: qtd(f.nA), a: aFem });
        else diga('comp_qtd', { rotA: f.rotA, rotP: f.rotP, qtdA: qtd(f.nA), qtdP: qtd(f.nP), var: varTxt(f.nA, f.nP) + (f.nA === f.nP ? ' número' : '') });
        (Array.isArray(f.medidas) ? f.medidas : []).slice(0, 3).forEach(function (m) { if (ehObjM(m) && num(m.a) && num(m.p) && m.p !== 0) diga('comp_med', { nome: m.nome, fa: m.fa, fp: m.fp, var: m.a === m.p ? 'igual' : (m.a > m.p ? '+' : '−') + pc(compara(m.a, m.p).p) }); });
      }
    } else if (parte === 'meses') {
      var ms = (Array.isArray(f.meses) ? f.meses : []).filter(function (x) { return ehObjM(x) && num(x.n) && typeof x.rot === 'string'; });
      if (ms.length < 2) return '';
      var mx = ms[0], mn = ms[0], tot = 0; ms.forEach(function (x) { if (x.n > mx.n) mx = x; if (x.n < mn.n) mn = x; tot += x.n; });
      if (mx.n === mn.n) return 'Em cada um dos ' + ms.length + ' meses entraram ' + qtd(mx.n) + '.';
      diga('meses', { plural: pl, mMax: mx.rot, nMax: fmtBR(mx.n), mMin: mn.rot, nMin: fmtBR(mn.n), media: String((Math.round(10 * tot / ms.length) / 10).toFixed(1)).replace('.', ',').replace(/,0$/, ''), k: ms.length });
    } else if (parte === 'distribuicao') {
      if (typeof f.nome !== 'string' || f.mediana == null) return '';
      diga('dist', { um_art: umArt, o: fem ? 'a' : 'o', nome: f.nome, mediana: f.mediana, min: f.min, max: f.max });
    } else if (parte === 'destaque') {
      if (typeof f.titulo !== 'string' || f.lider == null || !f.pct) return '';
      diga('destaque', { titulo: f.titulo, lider: f.lider, valor: f.valor, pct: f.pct });
      if (num(f.k80) && num(f.n) && f.n >= 5) { if (f.k80 / f.n <= 0.2) diga('concentrado', { k80: f.k80, n: f.n, fazem: f.k80 === 1 ? 'faz' : 'fazem' }); else if (f.k80 / f.n >= 0.6) diga('espalhado', { k80: f.k80, n: f.n }); }
    } else if (parte === 'pendencias') {
      if (!num(f.abertos) || !f.abertos || !num(f.atrasados) || typeof f.prazo !== 'string' || !num(f.dias)) return '';
      diga('pendencias', { de: f.abertos === 1 ? (fem ? 'Da' : 'Do') : (fem ? 'Das' : 'Dos'), qtd_ab: qtd(f.abertos), atr: f.atrasados === 0 ? 'nenhum' + aFem : fmtBR(f.atrasados),
        passou: f.atrasados > 1 ? 'passaram' : 'passou', prazo: f.prazo, O: fem ? 'A' : 'O', o: fem ? 'a' : 'o', dias: f.dias === 1 ? '1 dia' : fmtBR(f.dias) + ' dias' });
    } else if (parte === 'atencao') {
      var ac = (Array.isArray(f.achados) ? f.achados : []).filter(function (a) { return ehObjM(a) && typeof a.titulo === 'string'; });
      if (!ac.length) diga('sem_atencao'); else diga('atencao', { n: fmtBR(ac.length), coisa: ac.length === 1 ? 'coisa' : 'coisas', titulo: ac[0].titulo });
    } else if (parte === 'fechamento') {
      if (!num(f.n)) return '';
      diga('fecho', { qtd: qtd(f.n), periodo: periodo });
      ['comparacao', 'destaque', 'atencao'].forEach(function (k) { if (typeof f[k] === 'string' && f[k]) out.push(f[k].replace(/\s+$/, '')); });
      diga('fecho_fonte');
    } else return '';
    return out.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }
  function fmtBR(n) { return num0(n) ? String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(n); }
  function num0(x) { return typeof x === 'number' && isFinite(x); }
  /* ===== V2.19 E19d (F-131): FAMÍLIA DE PALAVRAS. Recorte do OpenWordNet-PT (CC BY-SA 3.0, atribuição no "Sobre"), embutido pelo
     build.py (marcador FAMILIAS): cada família é um synset com palavras de planilha. O que vem daqui é lembrança provisória: certeza 60%
     (⚖️ D-217) e pergunta, até a pessoa confirmar. ===== */
  var LEMBRANCA = 0.6, FAM = null;
  function familias() {
    if (FAM) return FAM;
    var bruto = FAMILIAS_TXT, d = null, fs = [], idx = new Map(), todas = new Set();
    if (bruto == null) { try { if (typeof require === 'function' && typeof __dirname === 'string') bruto = require('fs').readFileSync(require('path').join(__dirname, 'familias_de_palavras.json'), 'utf8'); } catch (e) { bruto = null; } }
    try { d = typeof bruto === 'string' ? JSON.parse(bruto) : null; } catch (e) { d = null; }
    if (ehObjM(d) && Array.isArray(d.familias)) d.familias.slice(0, 300).forEach(function (f) {
      var ws = Array.isArray(f) ? f.filter(function (w) { return typeof w === 'string' && w.length >= 3 && w.length <= 40; }).slice(0, 20) : [];
      if (ws.length < 2) return; var i = fs.length; fs.push(ws);
      ws.forEach(function (w) { var k = sa(w); todas.add(k); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(i); });
    });
    var txt = function (k) { return ehObjM(d) && typeof d[k] === 'string' ? d[k] : ''; };
    FAM = { fs: fs, idx: idx, total: todas.size, fonte: txt('fonte'), licenca: txt('licenca'), url: txt('url'), licencaUrl: txt('licenca_url') };
    return FAM;
  }
  // palavras da família de um rótulo, sem as do próprio rótulo, na ordem do recorte: familia('Comprador') -> ['cliente', 'consumidor', …]
  function familia(rotulo) {
    if (rotulo == null) return [];
    var Fm = familias(), ts = tokC(rotulo), out = [], vistos = new Set(ts);
    ts.forEach(function (w) {
      var ks = Fm.idx.get(w) || (w.length > 4 && /s$/.test(w) ? Fm.idx.get(w.slice(0, -1)) : null);
      (ks || []).forEach(function (i) { Fm.fs[i].forEach(function (x) { var k = sa(x); if (!vistos.has(k)) { vistos.add(k); out.push(x); } }); });
    });
    return out;
  }
  function sobreFamilias() { var Fm = familias(); return { palavras: Fm.total, familias: Fm.fs.length, fonte: Fm.fonte, licenca: Fm.licenca, url: Fm.url, licencaUrl: Fm.licencaUrl }; }

  /* ===== V2.19 E19d (F-131): HIERARQUIA (base: TANE, dependência funcional aproximada). A está DENTRO de B quando cada valor de A
     cai quase sempre no mesmo valor de B: fiel = Σ (linhas na B da maioria de cada A) ÷ linhas com A e B preenchidos ≥ 95% e A tem
     mais valores distintos que B (⚖️ D-216). Para não achar hierarquia à toa: B com 2 valores ou mais, 10 linhas ou mais com os
     dois e cada valor de A repetido em média (A com no máximo metade das linhas em valores distintos) (⚖️ D-227). As linhas fora
     da maioria viram achado se forem até 5% do total. Devolve até 3, as mais fiéis primeiro. ===== */
  var HIER_FIEL = 0.95, HIER_FOGE = 0.05;
  function hierarquia(regs, colunas) {
    if (!Array.isArray(regs) || !Array.isArray(colunas)) return [];
    var R = regs.slice(0, 20000), cs = colunas.slice(0, 30).map(String), tot = R.length, out = [];
    var val = function (r, k) { var v = r && typeof r === 'object' && Object.prototype.hasOwnProperty.call(r, k) ? r[k] : null; return v == null ? '' : t(v).trim(); };
    var dist = cs.map(function (k) { var st = new Set(); R.forEach(function (r) { var v = val(r, k); if (v) st.add(v); }); return st.size; });
    cs.forEach(function (a, i) { cs.forEach(function (b, j) {
      if (i === j || dist[j] < 2 || dist[i] <= dist[j]) return;
      var por = new Map(), n = 0;
      R.forEach(function (r, ix) { var x = val(r, a), y = val(r, b); if (!x || !y) return; n++; var m = por.get(x); if (!m) por.set(x, m = new Map()); var l = m.get(y); if (!l) m.set(y, l = []); l.push(ix); });
      if (n < 10 || por.size * 2 > n) return;
      var fiel = 0, fogem = [], tab = [];
      por.forEach(function (m, x) {
        var best = null; m.forEach(function (l, y) { if (!best || l.length > best[1].length) best = [y, l]; });
        fiel += best[1].length;
        m.forEach(function (l, y) { tab.push([y, x, l.length]); if (y !== best[0]) l.forEach(function (ix) { fogem.push(ix); }); });
      });
      var f = fiel / n; if (f < HIER_FIEL) return;
      fogem.sort(function (p, q) { return p - q; });
      var achado = fogem.length > 0 && fogem.length <= HIER_FOGE * tot;
      tab.sort(function (p, q) { return p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : q[2] - p[2] || (p[1] < q[1] ? -1 : 1); });
      out.push({ a: a, b: b, fiel: f, n: n, nA: por.size, nB: dist[j], fogem: fogem.length, achado: achado, linhas: achado ? fogem : [],
        abrir: 'Abrir ' + b + ' por ' + a, tabela: tab.slice(0, 500),
        frase: (fogem.length === 1 ? '1 registro' : fogem.length + ' registros') + ' com ' + a + ' na ' + b + ' diferente da maioria' });
    }); });
    return out.sort(function (p, q) { return q.fiel - p.fiel || p.nB - q.nB; }).slice(0, 3);
  }
  cerebro.familia = familia; cerebro.familias = sobreFamilias; cerebro.hierarquia = hierarquia; cerebro.LEMBRANCA = LEMBRANCA;
  cerebro.escrita = escrita; cerebro.MODELOS_TXT = MODELOS_TXT;
  cerebro.cena = cena; cerebro.papeis = papeis; cerebro.frase = frase; cerebro.fraseTop = fraseTop; cerebro.porMes = porMes; cerebro.ehDinheiro = ehDinheiro; cerebro.LIMIAR_CENA = LIM_CENA;

  // V2.19 E19a (⚖️ D-214): valor do ciclo "cancelado/desfeito" pelo vocabulário; `marcados` = outros valores que a pessoa marcou
  function sa(x) { return t(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function cancelado(v, marcados) {
    var n = sa(v); if (!n) return false;
    var vc = livroC().cancel; if (vc && vc.length ? vc.some(function (w) { return n.indexOf(w) >= 0; }) : /(cancel|desfeit|estorn|anulad|devolv)/.test(n)) return true;   // F-132: vocabulário do livro (ciclo_de_situacao)
    return !!marcados && marcados.some(function (m) { return sa(m) === n; });
  }
  // V2.19 E19a (⚖️ D-215): jeito de somar de uma coluna numérica: 'soma' | 'media' (saldo, estoque) | 'nunca' (preço, %, nota)
  function jeitoSomar(rotulo, valores) {
    var r = sa(rotulo);
    var L = livroC(), tem_ = function (ws, rx) { return ws && ws.length ? ws.some(function (w) { return r.indexOf(w) >= 0; }) : rx.test(r); };   // F-132: vocabulário do livro (jeito_de_somar)
    if (tem_(L.nunca, /(preco|unit|%|taxa|media|nota|temperatura|desconto|percent|indice)/)) return 'nunca';
    if (tem_(L.media, /(saldo|estoque)/)) return 'media';
    var tem = (valores || []).filter(function (x) { return /%/.test(t(x)); }), v = tem.map(function (x) { return numero(t(x).replace('%', '')); }).filter(function (x) { return x !== null; });
    if (v.length >= 3 && v.length === tem.length && v.every(function (x) { return x >= 0 && x <= 100; })) return 'nunca';
    return 'soma';
  }
  /* V2 E7 (F-101, V2.7, ⚖️ D-105): "Compartilhar aprendizado com a GSI". Monta o arquivo SÓ com o que o cérebro aprendeu (pistas,
     conclusões, forças, regras) e os formatos lembrados (nomes e tipos de colunas), sem registros, valores, cliente ou logo.
     Peneira final (CA-360): todo texto que contém um valor de célula dos dados (3+ letras, que não seja nome de coluna) sai. */
  function aprendizadoGSI(o) {
    o = o || {};
    var semAc = function (x) { return String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%$]+/g, ' ').trim(); };
    // revisão F-101 (A-1, M-2): valores viram um conjunto; o texto é conferido pelas suas sequências de 1 a 6 palavras (sem isenção de coluna)
    var vals = new Set();
    (o.valores || []).forEach(function (v) { var x = semAc(v); if (x.length >= 3 && (/[a-z]/.test(x) || x.replace(/\D/g, '').length >= 4)) vals.add(x); });
    // revisão F-101 (M-3): também sem separadores ("AuroraSul", "ID99887766X", valor de 7+ palavras), por janelas do tamanho de cada valor
    var compacto = new Set(), tams = new Set(); vals.forEach(function (v) { var c = v.replace(/ /g, ''); if (c.length >= 5) { compacto.add(c); tams.add(c.length); } });
    var tamL = Array.from(tams).sort(function (a, b) { return a - b; }).slice(0, 200);
    var suja = function (x) {
      var c = semAc(x).replace(/ /g, '');
      for (var t = 0; t < tamL.length && tamL[t] <= c.length; t++) for (var i = 0; i + tamL[t] <= c.length; i++) if (compacto.has(c.substr(i, tamL[t]))) return true;
      var ws = semAc(x).split(' ').filter(Boolean); if (!ws.length) return false;
      for (var i = 0; i < ws.length; i++) for (var k = 1; k <= 6 && i + k <= ws.length; k++) if (vals.has(ws.slice(i, i + k).join(' '))) return true;
      return /\d{4,}/.test(String(x)) && ws.some(function (w) { return /\d{4,}/.test(w) && vals.has(w); });
    };
    // F-134 (pendências da F-101, B-4/B-5): lista branca. O nome da coluna só vai se TODAS as palavras são do livro (rótulos genéricos,
    // palavras vazias, raízes das cenas e das datas); senão vai só o tipo. Assim "Li", "Silva, Maria" ou nome em outro alfabeto não saem.
    var lv = cerebro.livro() || {}, okP = new Set([].concat(lv.rotulos_genericos || [], lv.palavras_vazias || [], ['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'por', 'para', 'a', 'o']).filter(function (w) { return typeof w === 'string'; }).map(semAc)), raizes = [];
    Object.keys(lv.cenas || {}).forEach(function (k) { var c = lv.cenas[k] || {}; raizes = raizes.concat(c.pistas || []); Object.keys(c.papeis || {}).forEach(function (pp) { raizes = raizes.concat((c.papeis[pp] || {}).rotulos || []); }); });
    Object.keys(lv.tipos_de_data || {}).forEach(function (k) { raizes = raizes.concat(lv.tipos_de_data[k] || []); });
    raizes = raizes.filter(function (r) { return typeof r === 'string' && r.length >= 3; }).map(semAc);
    var conhecido = function (n) { var ws = semAc(n).split(' ').filter(Boolean); return ws.length > 0 && ws.every(function (w) { return okP.has(w) || /^\d{1,2}$/.test(w) || raizes.some(function (r) { return w.indexOf(r) === 0; }); }); };
    var fm = [];
    Object.keys(o.fmts || {}).slice(0, 500).forEach(function (k) { var f = o.fmts[k]; if (!f || !Array.isArray(f.cols)) return;
      var cs = f.cols.filter(function (c) { return c && typeof c.n === 'string'; }).slice(0, 200).map(function (c) { var t = typeof c.t === 'string' ? c.t : ''; return c.n.length <= 60 && !suja(c.n) && conhecido(c.n) ? { n: c.n, t: t } : { t: t }; });   // M-1: até 60 letras
      if (cs.length) fm.push({ cols: cs, modo: f.modo === 'formula' ? 'formula' : 'tabela' }); });
    var limpa = function (x, nivel) {
      if (nivel > 12) return null;
      if (typeof x === 'string') return suja(x) ? null : x;
      if (typeof x === 'number' || typeof x === 'boolean' || x === null) return x;
      if (Array.isArray(x)) return x.map(function (y) { return limpa(y, nivel + 1); }).filter(function (y) { return y !== null && y !== undefined; });
      if (typeof x === 'object') { var r = {}; Object.keys(x).forEach(function (k) { if (k === '__proto__' || k === 'constructor' || suja(k)) return; var y = limpa(x[k], nivel + 1); if (y !== null && y !== undefined) r[k] = y; }); return r; }
      return null;
    };
    // A-1: da memória só vão as partes de PISTAS (tipo, data, regras, candidatas, respostas); rótulos, papéis e intervalos
    // aprendidos têm como chave o texto do arquivo (pode ser valor ou nome de pessoa) e ficam no aparelho.
    var u = o.uso ? cerebro.usoLimpo(JSON.parse(JSON.stringify(o.uso))) : cerebro.usoVazio(), mem = {};
    ['versao', 'tipo', 'data', 'regras', 'candidatas', 'respostas'].forEach(function (k) { if (u[k] !== undefined) mem[k] = u[k]; });
    return limpa({ tipo: 'aprendizado_RaioX', versao: 1, app: String(o.versao || ''), data: String(o.hoje || '').slice(0, 10),
      memoria: mem, regras: (o.regras || []).filter(function (r) { return r && typeof r.frase === 'string' && !suja(r.frase); }).map(function (r) { return { frase: r.frase, estado: r.estado, acertos: r.acertos, correcoes: r.correcoes }; }), formatos: fm }, 0);
  }

  return { entender: entender, decode: decode, parseCSV: parseCSV, csvLeitor: csvLeitor, acharCabecalho: acharCabecalho, norm: norm, assinatura: assinatura, iso: iso, dataISO: dataISO, numero: numero, cancelado: cancelado, aprendizadoGSI: aprendizadoGSI, jeitoSomar: jeitoSomar, palpites: palpites,
    juntar: juntar, FAIXAS: FAIXAS, faixa: faixa, hm: hm, mediana: mediana, pctDentro: pctDentro, msISO: msISO, meta: meta, lev: lev, semelhanca: semelhanca, parecido: parecido,
    compilaFormula: compilaFormula, trocaCampoFormula: trocaCampoFormula, avaliaFormula: avaliaFormula, lerSinonimos: lerSinonimos, aplicaSinonimos: aplicaSinonimos, repetidos: repetidos, FAIXAS_IDADE: FAIXAS_IDADE, idadeDias: idadeDias, achadosDe: achadosDe, faixaIdade: faixaIdade, fmtPrazo: fmtPrazo, estat: estat, fraseDist: fraseDist, extremos: extremos, concentracao: concentracao, compara: compara, periodoAnterior: periodoAnterior, somaDias: somaDias, tabelaPdf: tabelaPdf, tabelaOcr: tabelaOcr, corrigeOcr: corrigeOcr, itensOcr: itensOcr, t: t,
    formula: formula, cerebro: cerebro, memoria: memoria, ordemColunas: ordemColunas, momentos: momentos, intervalos: intervalos, relatoriosDoRegistro: relatoriosDoRegistro, linhasDoRegistro: linhasDoRegistro, corrigirMapa: corrigirMapa };
})();
if (typeof module !== 'undefined') module.exports = Core;
