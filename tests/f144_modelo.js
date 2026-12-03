// F-144: faz o modelo (docs/04_design/*.dc.html) aparecer sem o support.js: roda o renderVals() do desenho e expande
// <sc-for list="{{ x }}" as="v"> e <sc-if> (virados em <template data-sc=...> antes, para não saírem de dentro de <table>)
// e os {{ expr }} (só o que o modelo usa). Usado só para tirar o print do modelo (tests/test_f144.py).
(() => {
  const src = document.querySelector('script[data-dc-script]').textContent;
  const C = new Function('class DCLogic{}; ' + src + '; return Component;')();
  const vals = new C().renderVals();
  const ev = (e, sc) => new Function(...Object.keys(sc), 'return (' + e + ')')(...Object.values(sc));
  const sub = (s, sc) => s.replace(/\{\{\s*([\s\S]+?)\s*\}\}/g, (_, e) => ev(e, sc));
  const lim = (v) => v.replace(/[{}]/g, '').trim();
  function fix(n, sc) {
    if (n.nodeType === 3) { if (n.nodeValue.includes('{{')) n.nodeValue = sub(n.nodeValue, sc); return; }
    if (n.nodeType !== 1) return;
    for (const a of [...n.attributes]) if (a.value.includes('{{')) n.setAttribute(a.name, sub(a.value, sc));
    for (const c of [...n.childNodes]) fix(c, sc);
  }
  function expand(n, sc) {
    for (const c of [...n.childNodes]) {
      const sct = c.nodeType === 1 && c.tagName.toLowerCase() === 'template' && c.dataset.sc;
      const kids = (t) => t.content ? t.content.childNodes : t.childNodes;   // <template> dentro de <svg> não é HTML: sem .content
      if (sct === 'for') {
        const lista = ev(lim(c.getAttribute('list')), sc), as = c.getAttribute('as'), frag = document.createDocumentFragment();
        for (const it of lista) {
          const sc2 = Object.assign({}, sc, { [as]: it }), w = document.createElement('div');
          for (const k of kids(c)) w.appendChild(k.cloneNode(true));
          expand(w, sc2);
          for (const m of [...w.childNodes]) { fix(m, sc2); frag.appendChild(m); }
        }
        c.replaceWith(frag);
      } else if (sct === 'if') {
        if (ev(lim(c.getAttribute('value')), sc)) { const w = document.createElement('div'); for (const k of kids(c)) w.appendChild(k.cloneNode(true)); expand(w, sc); c.replaceWith(...w.childNodes); } else c.remove();
      } else if (c.nodeType === 1) expand(c, sc);
    }
  }
  const x = document.querySelector('x-dc');
  expand(x, vals); fix(x, vals);
  document.querySelectorAll('helmet').forEach(h => { h.style.display = 'none'; });
})();
