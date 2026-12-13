/* Tarayıcıda PDF'ten metin çıkarır; dosya hiçbir yere yüklenmez. */
let pdfjs;
async function lib() {
  if (!pdfjs) {
    pdfjs = await import('pdfjs-dist/legacy/build/pdf.min.mjs');
    globalThis.pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs');
  }
  return pdfjs;
}

/* PDF metin parçalarını satırlara dizer (yukarıdan aşağı, soldan sağa) */
export function toLines(items) {
  const rows = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const x = it.transform[4], y = it.transform[5];
    let row = rows.find(r => Math.abs(r.y - y) < 3);
    if (!row) rows.push(row = { y, parts: [] });
    row.parts.push({ x, end: x + it.width, str: it.str });
  }
  return rows.sort((a, b) => b.y - a.y).map(r => r.parts.sort((a, b) => a.x - b.x)
    .reduce((s, p, i, all) => s + (i && p.x - all[i - 1].end > 1 ? ' ' : '') + p.str, '').replace(/\s+/g, ' ').trim());
}

export async function readPdfText(file) {
  const { getDocument } = await lib();
  const doc = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  try {
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) pages.push(toLines((await (await doc.getPage(n)).getTextContent()).items).join('\n'));
    const text = pages.join('\n');
    if (!text.trim()) throw new Error('metin katmanı yok (taranmış belge desteklenmiyor)');
    return text;
  } finally { await doc.destroy(); }
}
