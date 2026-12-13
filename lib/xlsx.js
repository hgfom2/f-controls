/* .xlsx okuyucu. Ek bağımlılık yok: .xlsx bir zip'tir, tarayıcının DecompressionStream'i ile açılır (Node 18+ ile de çalışır). */
// "RESEPSİYON" -> "Resepsiyon", "REZIDANS" -> "Rezidans" (noktalı İ varsa Türkçe, yoksa İngilizce küçük harf kuralı: REZIDANS "rezıdans" olmasın)
const titleTr = s => {
  const t = String(s).trim().replace(/\s+/g, ' '); const loc = /[İı]/.test(t) ? 'tr' : 'en';
  return t.toLocaleLowerCase(loc).replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toLocaleUpperCase(loc));
};

/* ---------- Zip / XML ---------- */
const dec = new TextDecoder('utf-8');
const xmlText = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()];
});
const attrsOf = tag => { const o = {}; for (const m of tag.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) o[m[1]] = xmlText(m[2]); return o; };

async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function openZip(buf) {
  const u8 = new Uint8Array(buf); const dv = new DataView(buf);
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Bu bir .xlsx dosyası gibi görünmüyor.');
  const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  const entries = {};
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Dosya bozuk görünüyor (zip dizini okunamadı).');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    entries[dec.decode(u8.subarray(p + 46, p + 46 + nlen))] = { method, csize, lho };
    p += 46 + nlen + elen + clen;
  }
  return async name => {
    const en = entries[name]; if (!en) return null;
    const start = en.lho + 30 + dv.getUint16(en.lho + 26, true) + dv.getUint16(en.lho + 28, true);
    const raw = u8.subarray(start, start + en.csize);
    if (en.method === 0) return dec.decode(raw);
    if (en.method === 8) return dec.decode(await inflateRaw(raw));
    throw new Error('Desteklenmeyen sıkıştırma türü.');
  };
}

const colNum = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n; };

function readSheet(xml, shared) {
  const cells = new Map(); // "satır:sütun" -> değer
  for (const m of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const a = attrsOf(m[1]); const body = m[2] || '';
    if (!a.r || !body) continue;
    const v = /<v>([\s\S]*?)<\/v>/.exec(body);
    let val = null;
    if (a.t === 's') val = v && v[1] !== '' ? shared[Number(v[1])] : null;
    else if (a.t === 'd') val = v ? v[1] : null; // ISO tarih
    else if (a.t === 'inlineStr') val = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => xmlText(x[1])).join('');
    else if (a.t === 'str') val = v ? xmlText(v[1]) : null;
    else if (a.t === 'b') val = v ? v[1] === '1' : null;
    else if (a.t === 'e') val = null;
    else val = v && v[1] !== '' ? Number(v[1]) : null;
    if (val === null || val === '') continue;
    cells.set(`${Number(a.r.replace(/\D+/g, ''))}:${colNum(a.r)}`, val);
  }
  return cells;
}

/* Dosyadaki tüm sayfaları okur: [{ name, cells }] */
export async function readWorkbook(arrayBuffer) {
  const read = await openZip(arrayBuffer);
  const wb = await read('xl/workbook.xml');
  if (!wb) throw new Error('Bu bir Excel (.xlsx) çalışma kitabı değil.');
  const rels = await read('xl/_rels/workbook.xml.rels') || '';
  const target = {};
  for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) { const a = attrsOf(m[1]); if (a.Id) target[a.Id] = a.Target; }
  const ssXml = await read('xl/sharedStrings.xml');
  const shared = ssXml ? [...ssXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m =>
    [...m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => xmlText(x[1])).join('')) : [];
  const out = [];
  for (const m of wb.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const a = attrsOf(m[1]); const t = target[a['r:id']];
    if (!t) continue;
    const path = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    const xml = await read(path);
    if (xml) out.push({ name: a.name, cells: readSheet(xml, shared) });
  }
  return out;
}

