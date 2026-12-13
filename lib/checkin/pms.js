/* PMS (Elektraweb) Excel raporu okuyucu. Sütunlar adına göre okunur (sıraya göre değil); ilk sayfa kullanılır. */
import { norm } from './text.js';
const normName = s => norm(s).replace(/\s+/g, ' ');
const addIso = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const text = v => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim());
const int = v => Math.trunc(Number(v) || 0);

function isoDate(v) {
  if (typeof v === 'number') return addIso('1899-12-30', Math.floor(v));
  const s = text(v);
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}

const COLS = {
  room: 'Oda No', agency: 'Acenta / Firma', guests: 'Misafirler', arrival: 'Geliş', departure: 'Ayrılış', roomType: 'Oda Tipi',
  givenRoomType: 'V.Oda Tipi', board: 'Pan Tipi', nights: 'Gece', adults: 'Yetişkin', chd1: 'Çck1', chd2: 'Çck2', infants: 'Bebek',
  price: 'Fiyat', currency: 'Döviz', total: 'Toplam Fiyat', voucher: 'Voucher No'
};

/* sheets: readWorkbook() çıktısı. Dönen: { rows } (toplam satırları atlanır) */
export function parsePms(sheets) {
  const sheet = sheets[0];
  if (!sheet) throw new Error('Excel dosyasında sayfa bulunamadı.');
  const header = new Map(); // satır -> { başlık: sütun }
  for (const [k, v] of sheet.cells) {
    const [r, c] = k.split(':').map(Number);
    if (r <= 15) header.set(r, { ...header.get(r), [normName(v)]: c });
  }
  const need = ['room', 'guests', 'arrival', 'departure'];
  const hit = [...header].sort((a, b) => a[0] - b[0]).find(([, col]) => need.every(n => col[normName(COLS[n])]));
  if (!hit) throw new Error(`Başlık satırı bulunamadı. Gerekli sütunlar: ${need.map(n => COLS[n]).join(', ')}.`);
  const [hr, col] = hit;
  const last = Math.max(...[...sheet.cells.keys()].map(k => Number(k.split(':')[0])));
  const g = (r, n) => (col[normName(COLS[n])] ? sheet.cells.get(`${r}:${col[normName(COLS[n])]}`) : undefined);
  const rows = [];
  for (let r = hr + 1; r <= last; r++) {
    if (!text(g(r, 'room')) || !text(g(r, 'guests'))) continue; // rapor sonundaki toplam satırları
    rows.push({
      line: r, room_no: text(g(r, 'room')), agency: text(g(r, 'agency')), guests: text(g(r, 'guests')),
      arrival: isoDate(g(r, 'arrival')), departure: isoDate(g(r, 'departure')),
      room_type: text(g(r, 'roomType')), given_room_type: text(g(r, 'givenRoomType')), board: text(g(r, 'board')),
      nights: int(g(r, 'nights')), adults: int(g(r, 'adults')), chd1: int(g(r, 'chd1')), chd2: int(g(r, 'chd2')), infants: int(g(r, 'infants')),
      price: Number(g(r, 'price')) || 0, currency: text(g(r, 'currency')), total: Number(g(r, 'total')) || 0,
      voucher: text(g(r, 'voucher')).replace(/\.0$/, '')
    });
  }
  if (!rows.length) throw new Error('Excel dosyasında rezervasyon satırı bulunamadı.');
  return { rows };
}
