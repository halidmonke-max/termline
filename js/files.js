/* Attachments for Sources, read in the browser with no outside library.
   PDF: a small reader for text PDFs (Flate streams, object streams, ToUnicode maps).
   Word .docx and PowerPoint .pptx: a zip reader plus their XML text.
   Images and scanned PDFs: read by Claude when a key is set. */
(function (TL) {
  const MAX_TEXT = 400000;

  /* ---------- Bytes ---------- */
  function bin(bytes) { // one char per byte, exact (TextDecoder 'latin1' is really cp1252)
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return s;
  }
  const toBytes = (s) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
  const MAX_OUT = 48e6; // a zip bomb must not take the tab down
  let budget = MAX_OUT; // shared by every stream of the file being read; read() resets it
  async function inflate(bytes, raw) {
    const ds = new DecompressionStream(raw ? 'deflate-raw' : 'deflate');
    const w = ds.writable.getWriter();
    w.write(bytes).catch(() => {}); w.close().catch(() => {});
    const chunks = [], rd = ds.readable.getReader();
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        chunks.push(value); total += value.length; budget -= value.length;
        if (budget < 0) { rd.cancel().catch(() => {}); throw new Error('That file unpacks to far more than it should. It may be damaged'); }
      }
    } catch (e) { if (!total || budget < 0) throw e; } // keep what came out before a bad tail
    const out = new Uint8Array(total); let o = 0;
    chunks.forEach(c => { out.set(c, o); o += c.length; });
    return out;
  }

  /* ---------- PDF ---------- */
  function parseCMap(text) {
    const map = new Map(); let width = 1;
    const cs = text.match(/begincodespacerange\s*<([0-9a-fA-F]+)>/); if (cs) width = Math.max(1, cs[1].length / 2);
    const u16 = (hex) => { let s = ''; for (let i = 0; i + 3 < hex.length + 0; i += 4) s += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16)); return s; };
    const dst = (hex) => (hex.length <= 2 ? String.fromCharCode(parseInt(hex, 16)) : u16(hex.length % 4 ? hex.padStart(Math.ceil(hex.length / 4) * 4, '0') : hex));
    (text.match(/beginbfchar([\s\S]*?)endbfchar/g) || []).forEach(block => {
      for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) { map.set(parseInt(m[1], 16), dst(m[2])); width = Math.max(width, m[1].length / 2); }
    });
    (text.match(/beginbfrange([\s\S]*?)endbfrange/g) || []).forEach(block => {
      for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
        const a = parseInt(m[1], 16), b = parseInt(m[2], 16); width = Math.max(width, m[1].length / 2);
        if (b - a > 65535 || map.size + (b - a) > 200000) continue; // a hostile CMap must not freeze the tab
        if (m[3][0] === '[') { const list = [...m[3].matchAll(/<([0-9a-fA-F]*)>/g)].map(x => x[1]); for (let i = a; i <= b && i - a < list.length; i++) map.set(i, dst(list[i - a])); }
        else { const base = m[3].slice(1, -1); const start = parseInt(base.slice(-4) || '0', 16), pre = base.length > 4 ? u16(base.slice(0, -4)) : '';
          for (let i = a; i <= b; i++) map.set(i, pre + String.fromCharCode(start + (i - a))); }
      }
    });
    return { map, width: Math.min(2, width) };
  }

  // Splits a content stream into operands and operators.
  function* lex(s) {
    let i = 0; const n = s.length;
    const ws = (c) => c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0';
    while (i < n) {
      const c = s[i];
      if (ws(c)) { i++; continue; }
      if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
      if (c === '(') { // literal string with nesting and escapes
        let depth = 1, out = ''; i++;
        while (i < n && depth) {
          const d = s[i];
          if (d === '\\') {
            const e = s[i + 1]; i += 2;
            if (e === undefined) break;
            if (e === 'n') out += '\n'; else if (e === 'r') out += '\r'; else if (e === 't') out += '\t'; else if (e === 'b') out += '\b'; else if (e === 'f') out += '\f';
            else if (e >= '0' && e <= '7') { let o = e; while (o.length < 3 && s[i] >= '0' && s[i] <= '7') o += s[i++]; out += String.fromCharCode(parseInt(o, 8) & 255); }
            else if (e === '\r') { if (s[i] === '\n') i++; } else if (e === '\n') { /* line continuation */ } else out += e;
            continue;
          }
          if (d === '(') depth++; else if (d === ')') { depth--; if (!depth) { i++; break; } }
          out += d; i++;
        }
        yield { t: 's', v: out }; continue;
      }
      if (c === '<' && s[i + 1] === '<') { i += 2; yield { t: 'op', v: '<<' }; continue; }
      if (c === '>' && s[i + 1] === '>') { i += 2; yield { t: 'op', v: '>>' }; continue; }
      if (c === '<') { const j = s.indexOf('>', i); const hex = s.slice(i + 1, j < 0 ? n : j).replace(/\s+/g, ''); i = j < 0 ? n : j + 1;
        let out = ''; const h = hex.length % 2 ? hex + '0' : hex; for (let k = 0; k < h.length; k += 2) out += String.fromCharCode(parseInt(h.slice(k, k + 2), 16)); yield { t: 's', v: out }; continue; }
      if (c === '[' || c === ']') { i++; yield { t: c }; continue; }
      if (c === '/') { let j = i + 1; while (j < n && !ws(s[j]) && !'/[]()<>{}%'.includes(s[j])) j++; yield { t: 'n', v: s.slice(i + 1, j) }; i = j; continue; }
      let j = i; while (j < n && !ws(s[j]) && !'/[]()<>{}%'.includes(s[j])) j++;
      if (j === i) { i++; continue; }
      const w = s.slice(i, j); i = j;
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) yield { t: 'num', v: +w }; else yield { t: 'op', v: w };
    }
  }

  function showText(raw, font) {
    if (font && font.map.size) {
      let out = ''; const w = font.width;
      for (let i = 0; i + w - 1 < raw.length; i += w) {
        const code = w === 2 ? (raw.charCodeAt(i) << 8) | raw.charCodeAt(i + 1) : raw.charCodeAt(i);
        const u = font.map.get(code); out += u != null ? u : (w === 1 ? raw[i] : '');
      }
      return out;
    }
    return raw.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
  }

  // Rough glyph widths (in em) so we can tell a word gap from a letter gap
  // when a PDF places every letter on its own (Chrome and Google Docs do this for some text).
  function glyphW(c) {
    if (/[ijlIft.,:;'!|()[\]]/.test(c)) return 0.3;
    if (/[mwMW@%]/.test(c)) return 0.85;
    if (/[A-Z]/.test(c)) return 0.68;
    return 0.53;
  }
  function joinLine(runs) {
    const shown = runs.filter(r => r.s);
    const placed = shown.filter(r => r.x != null);
    const singles = placed.filter(r => r.s.trim().length === 1).length;
    if (placed.length >= 4 && placed.length === shown.length && singles / placed.length >= 0.6) {
      // Letter-by-letter line: add a space only where the gap is wider than the letter itself
      const ratios = [];
      for (let i = 0; i + 1 < placed.length; i++) {
        const d = placed[i + 1].x - placed[i].x, t = placed[i].s.trim();
        if (d > 0 && t) ratios.push(d / (glyphW(t.slice(-1)) * t.length));
      }
      ratios.sort((p, q) => p - q);
      const unit = ratios[Math.floor(ratios.length / 2)] || 1;
      let out = placed[0].s;
      for (let i = 1; i < placed.length; i++) {
        const prev = placed[i - 1], d = placed[i].x - prev.x, t = prev.s.trim() || 'n';
        const gap = d - glyphW(t.slice(-1)) * t.length * unit;
        const space = (d < 0 || gap > 0.17 * unit) && !/\s$/.test(out) && !/^\s/.test(placed[i].s);
        out += (space ? ' ' : '') + placed[i].s;
      }
      return out;
    }
    let out = '';
    runs.forEach((r, i) => { if (i && r.x != null && out && !/\s$/.test(out) && !/^[\s.,;:!?)\]]/.test(r.s)) out += ' '; out += r.s; });
    return out;
  }

  function pageText(content, fonts) {
    const lines = []; let runs = [], font = null, stack = [], arr = null;
    let lastY = null, lineX = 0, curX = null, sx = 1;
    const flush = () => { const t = joinLine(runs).trim(); if (t) lines.push(t); runs = []; };
    const show = (txt) => {
      if (!txt) return;
      if (curX == null && runs.length) runs[runs.length - 1].s += txt; else runs.push({ x: curX, s: txt });
      curX = null;
    };
    for (const tok of lex(content)) {
      if (tok.t === '[') { arr = []; continue; }
      if (tok.t === ']') { stack.push({ t: 'arr', v: arr || [] }); arr = null; continue; }
      if (arr) { arr.push(tok); continue; }
      if (tok.t !== 'op') { stack.push(tok); continue; }
      const op = tok.v, a = stack; stack = [];
      if (op === 'Tf') { const nm = a.find(x => x.t === 'n'); font = nm && fonts.has(nm.v) ? fonts.get(nm.v) : null; }
      else if (op === 'Tj') { const s = a.find(x => x.t === 's'); if (s) show(showText(s.v, font)); }
      else if (op === "'" || op === '"') { flush(); const s = a.filter(x => x.t === 's').pop(); if (s) show(showText(s.v, font)); }
      else if (op === 'TJ') {
        const ar = a.find(x => x.t === 'arr'); if (!ar) continue;
        let t = '';
        ar.v.forEach(x => { if (x.t === 's') t += showText(x.v, font); else if (x.t === 'num' && x.v < -180 && t && !/\s$/.test(t)) t += ' '; });
        show(t);
      }
      else if (op === 'Td' || op === 'TD') {
        const tx = (a[0] && a[0].v) || 0, ty = (a[1] && a[1].v) || 0;
        if (Math.abs(ty) > 0.01) flush();
        lineX += tx * sx; curX = lineX;
      }
      else if (op === 'T*') { flush(); curX = lineX; }
      else if (op === 'Tm') {
        const y = a[5] && a[5].v; sx = (a[0] && a[0].v) || 1;
        if (lastY != null && y != null && Math.abs(y - lastY) > 1) flush();
        lastY = y; lineX = (a[4] && a[4].v) || 0; curX = lineX;
      }
    }
    flush();
    return lines.join('\n');
  }

  // Drop page furniture: page numbers, print dates, file paths, and short lines repeated on most pages
  function dropFurniture(pages) {
    const key = (l) => l.replace(/\d+/g, '#').trim();
    const seen = new Map();
    pages.forEach(p => new Set(p.split('\n').map(key)).forEach(k => seen.set(k, (seen.get(k) || 0) + 1)));
    const repeated = (l) => pages.length >= 3 && l.length < 90 && seen.get(key(l)) >= Math.max(2, pages.length * 0.6);
    const junk = (l) => {
      const t = l.trim().replace(/\s+/g, ' ');
      return /^(page ?)?\d+ ?((\/|of) ?\d+)?$/i.test(t) || /^(file|https?):\/\//i.test(t) || /^\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}/.test(t);
    };
    return pages.map(p => p.split('\n').filter(l => !junk(l) && !repeated(l)).join('\n'));
  }

  async function pdfText(bytes) {
    budget = MAX_OUT;
    const s = bin(bytes);
    if (!/^%PDF-/.test(s.slice(0, 1024).trimStart())) throw new Error('That file is not a PDF');
    if (/\/Encrypt\s/.test(s)) throw new Error('That PDF is password protected. Save an unlocked copy first');
    const objs = new Map(); // num -> {dict, stream (raw bin string) | null}
    const re = /(\d+)\s+\d+\s+obj\b/g; let m;
    while ((m = re.exec(s))) {
      const start = m.index + m[0].length, end = s.indexOf('endobj', start);
      if (end < 0) break;
      const body = s.slice(start, end), si = body.search(/\bstream\r?\n/);
      if (si >= 0) {
        const dataStart = si + body.slice(si).match(/^stream\r?\n/)[0].length;
        let dataEnd = body.lastIndexOf('endstream'); if (dataEnd < dataStart) dataEnd = body.length;
        objs.set(+m[1], { dict: body.slice(0, si), raw: body.slice(dataStart, dataEnd).replace(/\r?\n$/, '') });
      } else objs.set(+m[1], { dict: body, raw: null });
      re.lastIndex = end;
    }
    const decoded = new Map();
    async function data(num) {
      if (decoded.has(num)) return decoded.get(num);
      const o = objs.get(num); let out = '';
      if (o && o.raw != null) {
        const filt = (o.dict.match(/\/Filter\s*(\[[^\]]*\]|\/\w+)/) || [])[1] || '';
        if (!filt) out = o.raw;
        else if (/^\/FlateDecode$|^\[\s*\/FlateDecode\s*\]$/.test(filt)) { try { out = bin(await inflate(toBytes(o.raw))); } catch (e) { out = ''; } }
      }
      decoded.set(num, out); return out;
    }
    // Object streams hold the dictionaries of most modern PDFs
    for (const [num, o] of [...objs]) {
      if (!/\/Type\s*\/ObjStm/.test(o.dict)) continue;
      const txt = await data(num), first = +((o.dict.match(/\/First\s+(\d+)/) || [])[1] || 0), cnt = +((o.dict.match(/\/N\s+(\d+)/) || [])[1] || 0);
      const head = txt.slice(0, first).trim().split(/\s+/).map(Number);
      for (let i = 0; i < cnt && i * 2 + 1 < head.length; i++) {
        const on = head[i * 2], off = first + head[i * 2 + 1], next = i + 1 < cnt ? first + head[i * 2 + 3] : txt.length;
        if (!objs.has(on)) objs.set(on, { dict: txt.slice(off, next), raw: null });
      }
    }
    const dictOf = (num) => (objs.get(num) || {}).dict || '';
    const refAfter = (dict, key) => { const r = dict.match(new RegExp('/' + key + '\\s+(\\d+)\\s+\\d+\\s+R')); return r ? +r[1] : null; };
    // Fonts with a ToUnicode map
    const fontCache = new Map();
    async function fontFor(num) {
      if (fontCache.has(num)) return fontCache.get(num);
      let f = null; const tu = refAfter(dictOf(num), 'ToUnicode');
      if (tu != null) { const cm = await data(tu); if (cm) f = parseCMap(cm); }
      fontCache.set(num, f); return f;
    }
    function inlineDict(dict, key) { // the << ... >> after /key, or the dict of the referenced object
      const ref = refAfter(dict, key); if (ref != null) return dictOf(ref);
      const at = dict.search(new RegExp('/' + key + '\\s*<<')); if (at < 0) return '';
      let i = dict.indexOf('<<', at), depth = 0, j = i;
      for (; j < dict.length; j++) { if (dict.startsWith('<<', j)) { depth++; j++; } else if (dict.startsWith('>>', j)) { depth--; j++; if (!depth) break; } }
      return dict.slice(i, j + 1);
    }
    async function fontsOf(pageDict) {
      let res = inlineDict(pageDict, 'Resources'), parent = refAfter(pageDict, 'Parent'), hops = 0;
      while (!/\/Font/.test(res) && parent != null && hops++ < 20) { res = inlineDict(dictOf(parent), 'Resources'); parent = refAfter(dictOf(parent), 'Parent'); }
      const fd = inlineDict(res, 'Font'), out = new Map();
      for (const fm of fd.matchAll(/\/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R/g)) out.set(fm[1], await fontFor(+fm[2]));
      return out;
    }
    // Pages in reading order: walk the page tree from the root /Pages
    const pageNums = [];
    const isPages = (d) => /\/Type\s*\/Pages\b/.test(d), isPage = (d) => /\/Type\s*\/Page\b(?!s)/.test(d);
    const rootNum = [...objs.keys()].find(k => isPages(dictOf(k)) && refAfter(dictOf(k), 'Parent') == null);
    const visited = new Set();
    (function walk(num, depth) {
      if (depth > 40 || visited.has(num)) return; // a page tree that loops must not hang the reader
      visited.add(num);
      const d = dictOf(num);
      if (isPage(d)) { pageNums.push(num); return; }
      const kids = (d.match(/\/Kids\s*\[([^\]]*)\]/) || [])[1] || '';
      for (const k of kids.matchAll(/(\d+)\s+\d+\s+R/g)) walk(+k[1], depth + 1);
    })(rootNum, 0);
    if (!pageNums.length) for (const k of objs.keys()) if (isPage(dictOf(k))) pageNums.push(k);

    const pages = [];
    for (const pn of pageNums.slice(0, 2000)) {
      const d = dictOf(pn), fonts = await fontsOf(d);
      let refs = [];
      const one = refAfter(d, 'Contents');
      if (one != null) { const od = dictOf(one); refs = objs.get(one) && objs.get(one).raw != null ? [one] : [...od.matchAll(/(\d+)\s+\d+\s+R/g)].map(x => +x[1]); }
      else { const arr = (d.match(/\/Contents\s*\[([^\]]*)\]/) || [])[1] || ''; refs = [...arr.matchAll(/(\d+)\s+\d+\s+R/g)].map(x => +x[1]); }
      let content = ''; for (const r of refs) content += (await data(r)) + '\n';
      pages.push(pageText(content, fonts));
      if (pages.join('').length > MAX_TEXT) break;
    }
    return tidy(dropFurniture(pages).join('\n\n'));
  }

  function tidy(t) {
    return t.replace(/\r/g, '').replace(/(\w)-\n(\w)/g, '$1$2').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------- Zip (docx, pptx) ---------- */
  async function unzip(bytes, want) {
    budget = MAX_OUT;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('That file is damaged or not an Office file');
    const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const out = {}, dec = new TextDecoder();
    for (let k = 0; k < count && p + 46 <= bytes.length; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), local = dv.getUint32(p + 42, true);
      const name = dec.decode(bytes.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + elen + clen;
      if (!want(name)) continue;
      if (local + 30 > bytes.length) throw new Error('That file is damaged or not an Office file');
      const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const chunk = bytes.subarray(start, start + csize);
      if (method === 0) out[name] = dec.decode(chunk);
      else if (method === 8) out[name] = dec.decode(await inflate(chunk, true));
    }
    return out;
  }
  const xmlText = (x) => x.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (m, d) => cp(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => cp(parseInt(h, 16))).replace(/&amp;/g, '&');
  const cp = (n) => (n > 0 && n <= 0x10FFFF ? String.fromCodePoint(n) : ''); // a bad entity must not throw
  async function docxText(bytes) {
    const f = await unzip(bytes, n => n === 'word/document.xml');
    const x = f['word/document.xml']; if (!x) throw new Error('That Word file has no document text');
    return tidy(xmlText(x.replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<w:t(?:\s[^>]*)?>/g, '').replace(/<\/w:t>/g, '')));
  }
  async function pptxText(bytes) {
    const f = await unzip(bytes, n => /^ppt\/slides\/slide\d+\.xml$/.test(n));
    const names = Object.keys(f).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
    if (!names.length) throw new Error('That PowerPoint file has no slides');
    return tidy(names.map((n, i) => 'Slide ' + (i + 1) + '\n' + xmlText(f[n].replace(/<\/a:p>/g, '\n'))).join('\n\n'));
  }

  /* ---------- Claude for images and scans ---------- */
  function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
  const READ_PROMPT = 'Transcribe all readable text in this study material faithfully, in reading order. Describe diagrams and charts in one or two plain sentences each, marked [Figure]. No commentary.';
  async function viaClaude(bytes, mediaType) {
    if (!TL.ai.sees() || mediaType === 'application/pdf') throw new Error(mediaType === 'application/pdf' ? 'This PDF is a scan with no text inside. Take photos of the pages and use Scan instead' : 'No text found in that picture. Try a closer, brighter photo');
    if (bytes.length > 9e6) throw new Error('That file is too large to send. Keep it under 9 MB');
    const block = mediaType === 'application/pdf' ? { type: 'document', source: { type: 'base64', media_type: mediaType, data: b64(bytes) } }
      : { type: 'image', source: { type: 'base64', media_type: mediaType, data: b64(bytes) } };
    return tidy(await TL.ai.ask(READ_PROMPT, [block, { type: 'text', text: 'Transcribe this.' }], { maxTokens: 16000 }));
  }

  /* ---------- Entry point ---------- */
  const IMG = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
  const ACCEPT = '.pdf,.docx,.pptx,.txt,.md,.markdown,.html,.htm,.csv,.json,.rtf,.png,.jpg,.jpeg,.webp,.gif,text/plain';
  async function read(file) {
    const ext = (file.name.match(/\.(\w+)$/) || [])[1] || '';
    const lower = ext.toLowerCase(), title = file.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 80) || 'Attachment';
    if (file.size > 40e6) throw new Error('That file is over 40 MB');
    budget = MAX_OUT;
    const bytes = new Uint8Array(await file.arrayBuffer());
    let text = '', kind = 'text';
    if (lower === 'pdf') {
      kind = 'pdf';
      text = await pdfText(bytes); if (TL.notecraft) text = TL.notecraft.fixOCR(text); // scanned books carry misread letters
      if (text.replace(/\s/g, '').length < 40) text = await viaClaude(bytes, 'application/pdf');
    } else if (lower === 'docx') { kind = 'docx'; text = await docxText(bytes); }
    else if (lower === 'pptx') { kind = 'pptx'; text = await pptxText(bytes); }
    else if (IMG[lower]) { // offline text reader first; Claude only when it finds nothing and a key is set
      kind = 'image';
      const r = await TL.scan.ocr(new Blob([bytes], { type: IMG[lower] }));
      text = r.text.replace(/\s/g, '').length >= 20 || !TL.ai.sees() ? r.text : await viaClaude(bytes, IMG[lower]);
    }
    else if (lower === 'html' || lower === 'htm') {
      const doc = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'text/html');
      doc.querySelectorAll('script,style,noscript').forEach(n => n.remove());
      text = tidy(doc.body ? doc.body.innerText || doc.body.textContent : '');
    } else if (lower === 'rtf') text = tidy(new TextDecoder().decode(bytes).replace(/\\par[d]?/g, '\n').replace(/\{\\\*[^}]*\}|\\[a-z]+-?\d* ?|[{}]/g, ''));
    else if (['doc', 'ppt', 'xls'].includes(lower)) throw new Error('Old .' + lower + ' files are not supported. Save as .' + lower + 'x and try again');
    else text = tidy(new TextDecoder().decode(bytes));
    if (!text.trim()) throw new Error('No text found in that file');
    const cut = text.length > MAX_TEXT;
    return { title, text: text.slice(0, MAX_TEXT), kind, file: file.name.slice(0, 120), cut };
  }

  TL.files = { read, pageText, dropFurniture, pdfText, docxText, pptxText, parseCMap, unzip, ACCEPT, inflate };
})(window.TL = window.TL || {});
