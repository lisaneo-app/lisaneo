// Lisaneo : construit data/words/ à partir de STEPBible-Data (CC BY 4.0, STEPBible.org / Tyndale House)
// et du dictionnaire de Strong en JSON d'OpenScriptures (CC BY-SA). Utilisable dans Node et dans un navigateur.
// v0.9.1 : les définitions hébraïques de TBESH (abrégé du BDB d'Online Bible, permission requise) ne sont pas reprises ;
// pour l'hébreu, on garde la glose de Tyndale House et le dictionnaire de Strong. Les définitions grecques (Abbott-Smith) restent.
async function wbuild(get) {
  const ACC = /[֑-ֽ֯׀׃]/g;
  const key = s => { const m = /^([HG])0*(\d+)([A-Za-z]?)$/.exec(String(s).trim()); return m ? m[1] + m[2].padStart(4, '0') + m[3].toUpperCase() : null; };
  const lex = new Map(), d2e = new Map();
  for (const f of ['tbesh', 'tbesg']) {
    for (const line of (await get(f)).split('\n')) {
      const p = line.replace(/\r$/, '').split('\t');
      if (p.length < 8 || !/^[HG]\d/.test(p[0])) continue;
      const ek = key(p[0]); if (!ek) continue;
      const dk = p[1].split('=')[0].trim();
      d2e.set(dk, ek);
      if (!lex.has(ek)) lex.set(ek, []);
      lex.get(ek).push({ dk, desc: p[1].includes('=') ? p[1].slice(p[1].indexOf('=') + 1).trim() : '', lemma: p[3], x: p[4], m: p[5], g: p[6], def: p[7] });
    }
  }
  const cleanDef = s => {
    s = s.replace(/<ref='[^']*'>(.*?)<\/ref>/g, '$1').replace(/<br\s*\/?>/gi, '\n')
      .replace(/<(\/?)(b|i)>/gi, (m, a, t) => '<' + a + t.toLowerCase() + '>').replace(/<(?!\/?(b|i)>)[^>]*>/g, '')
      .split('__').join('').split('&nbsp;').join(' ').replace(/[ \t]+/g, ' ').replace(/\n\s*/g, '\n').trim();
    if (s.length > 1400) {
      const cut = s.lastIndexOf('\n', 1399);
      s = s.slice(0, cut > 600 ? cut : 1400).trimEnd() + ' …';
      for (const t of ['b', 'i']) if (s.split('<' + t + '>').length > s.split('</' + t + '>').length) s += '</' + t + '>';
    }
    return s;
  };
  const strong = new Map();
  for (const f of ['strongh', 'strongg']) {
    const txt = await get(f);
    const j = JSON.parse(txt.slice(txt.indexOf('{', txt.indexOf('=')), txt.lastIndexOf('}') + 1));
    for (const [k, v] of Object.entries(j)) strong.set(key(k), v);
  }
  const books = [], bookcode = new Map(), words = new Map(), occ = new Map(), count = new Map();
  const hmap = new Map(), e2h = {}; // numérotation hébraïque (Psaumes avec titres, etc.) quand elle diffère de l'anglaise
  let missing = 0;
  const REF = /^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)(?:\((\d+)\.(\d+)\))?/;
  const addbook = c => { if (!bookcode.has(c)) { books.push(c); bookcode.set(c, books.length); } return bookcode.get(c); };
  const add = (b, c, v, w) => {
    if (!words.has(b)) words.set(b, {});
    const o = words.get(b), k = c + '.' + v; (o[k] || (o[k] = [])).push(w);
    const ek = w[3]; if (!ek) return;
    const vid = b * 1000000 + c * 1000 + v;
    count.set(ek, (count.get(ek) || 0) + 1);
    if (!occ.has(ek)) occ.set(ek, []);
    const a = occ.get(ek); if (a[a.length - 1] !== vid) a.push(vid);
  };
  const resolve = dk => d2e.get(dk) || (lex.has(key(dk.slice(0, 5))) ? key(dk.slice(0, 5)) : null);
  for (const f of ['hot1', 'hot2', 'hot3', 'hot4']) {
    for (const line of (await get(f)).split('\n')) {
      const p = line.replace(/\r$/, '').split('\t');
      if (p.length < 5 || !p[0].includes('#') || !REF.test(p[0])) continue;
      const ty = p[0].split('=').pop();
      if (!(ty.startsWith('L') || ty.startsWith('Q'))) continue;
      const m = REF.exec(p[0]); const b = addbook(m[1]);
      const mains = [...p[4].matchAll(/\{([^}]*)\}/g)].map(x => x[1]);
      const dk = (mains.length ? mains[0] : p[4].split('/').pop()).split('«')[0].trim();
      const ek = resolve(dk); if (!ek) missing++;
      const surf = p[1].replace(ACC, '').split('/').join('').split('\\').join('').normalize('NFC');
      if (m[4]) {
        const ek = m[2] + '.' + m[3], hk = m[4] + '.' + m[5], idx = (words.get(b) || {})[ek] ? words.get(b)[ek].length : 0;
        if (!hmap.has(b)) hmap.set(b, {});
        const hm = hmap.get(b); if (!hm[hk]) hm[hk] = [ek, idx, idx + 1]; else hm[hk][2] = idx + 1;
        if (!e2h[b]) e2h[b] = {}; if (!e2h[b][ek]) e2h[b][ek] = hk;
      }
      add(b, +m[2], +m[3], [surf, p[2].split('/').join('').split('.').join('').toLowerCase(), p[3].split('/').join(' ').replace(/\s+/g, ' ').trim(), ek || '']);
    }
  }
  for (const f of ['gnt1', 'gnt2']) {
    for (const line of (await get(f)).split('\n')) {
      const p = line.replace(/\r$/, '').split('\t');
      if (p.length < 5 || !p[0].includes('#') || !REF.test(p[0])) continue;
      if (!p[0].split('=').pop().includes('N')) continue;
      const m = REF.exec(p[0]); const b = addbook(m[1]);
      const mm = /^(.*?)\s*\((.*)\)\s*$/.exec(p[1]);
      const ek = resolve(p[3].split('=')[0].trim()); if (!ek) missing++;
      add(b, +m[2], +m[3], [mm ? mm[1] : p[1], mm ? mm[2] : '', p[2].replace(/[\[\]]/g, '').trim(), ek || '']);
    }
  }
  if (books.length !== 66) throw new Error('livres : ' + books.length);
  const out = {};
  for (const [b, vs] of words) out['b/' + b + '.json'] = JSON.stringify(hmap.has(b) ? { ...vs, _h: hmap.get(b) } : vs);
  out['vmap.json'] = JSON.stringify(e2h);
  const base2key = new Map();
  for (const ek of [...lex.keys()].sort()) if (!base2key.has(ek.slice(0, 5))) base2key.set(ek.slice(0, 5), ek);
  const fam = new Map(), deriv = new Map();
  for (const ek of lex.keys()) {
    const s = strong.get(ek.slice(0, 5)) || strong.get(ek); if (!s) continue;
    const d = String(s.derivation || '').trim(); if (!d) continue;
    deriv.set(ek, d);
    for (const r of d.match(/\b[HG]\d+\b/g) || []) {
      const rk = key(r) && base2key.get(key(r).slice(0, 5));
      if (rk && rk !== ek) { if (!fam.has(rk)) fam.set(rk, new Set()); fam.get(rk).add(ek); }
    }
  }
  const enc = a => { let prev = 0; return a.map(x => { const s = (x - prev).toString(16); prev = x; return s; }).join('.'); };
  const shards = new Map(), idx = { H: [], G: [] };
  for (const [ek, rows] of lex) {
    const n = count.get(ek) || 0; if (!n) continue;
    const r0 = rows[0], s = strong.get(ek.slice(0, 5)) || {};
    const e = { l: r0.lemma.normalize('NFC'), x: r0.x, g: r0.g, m: r0.m, v: rows.map(r => [r.dk, r.desc, r.g, ek[0] === 'G' ? cleanDef(r.def) : '']), n, o: enc(occ.get(ek)) };
    if (deriv.has(ek)) e.dr = deriv.get(ek);
    if (s.strongs_def) e.sd = String(s.strongs_def).trim();
    if (s.kjv_def) e.kj = String(s.kjv_def).trim();
    const f = [...(fam.get(ek) || [])].filter(k => count.get(k)).sort(); if (f.length) e.f = f;
    const sh = ek[0] + Math.floor(+ek.slice(1, 5) / 250);
    if (!shards.has(sh)) shards.set(sh, {});
    shards.get(sh)[ek] = e;
    idx[ek[0]].push([ek, e.l, e.x, e.g, n, e.m]);
  }
  // Septante : « [in LXX for אַהֲבָה …] » dans le lexique grec → liens grec ↔ hébreu (indicatifs).
  const all = new Map(); for (const d of shards.values()) for (const [k, e] of Object.entries(d)) all.set(k, e);
  const cons = s => String(s).normalize('NFD').replace(/[^\u05D0-\u05EA]/g, '');
  const pointed = s => String(s).normalize('NFC').replace(/[\u0591-\u05AF\u05BD\u05C0\u05C3]/g, '');
  const byCons = new Map();
  for (const r of idx.H) { const c = cons(r[1]); if (!c) continue; if (!byCons.has(c)) byCons.set(c, []); byCons.get(c).push(r); }
  const back = new Map();
  for (const r of idx.G) {
    const e = all.get(r[0]); const lx = [];
    for (const v of e.v) for (const m of v[3].matchAll(/in LXX(?: chiefly)? for ([^\]]*)/g)) {
      for (const w of m[1].match(/[\u05D0-\u05EA][\u0591-\u05C7\u05D0-\u05EA]*/g) || []) {
        const cands = byCons.get(cons(w)) || [];
        const hit = cands.find(c => pointed(c[1]) === pointed(w)) || cands[0];
        if (hit && !lx.includes(hit[0]) && lx.length < 4) lx.push(hit[0]);
      }
    }
    if (lx.length) { e.lx = lx; for (const hk of lx) { if (!back.has(hk)) back.set(hk, []); back.get(hk).push(r[0]); } }
  }
  for (const [hk, gs] of back) { const e = all.get(hk); if (e) e.gk = gs.sort((a, b) => all.get(b).n - all.get(a).n).slice(0, 6); }
  for (const [sh, d] of shards) out['e/' + sh + '.json'] = JSON.stringify(d);
  for (const L of ['H', 'G']) out['index-' + L + '.json'] = JSON.stringify(idx[L].sort((a, b) => b[4] - a[4] || (a[0] < b[0] ? -1 : 1)));
  out['books.json'] = JSON.stringify(books);
  return { out, missing };
}
if (typeof module !== 'undefined') module.exports = wbuild;
