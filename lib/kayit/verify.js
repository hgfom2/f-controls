/* Kayıt belgesi kontrolü: belgedeki oda no + isim, PMS giriş listesiyle doğrulanır. Saf fonksiyonlar (React/Supabase yok), Node'da test edilir.
   Sonuçlar: 'uyumlu' (yeşil, onaylanabilir) | 'benzer' (sarı, bilinçli onay gerekir) | 'farkli' (kırmızı, onaylanamaz) | 'listede_yok' (istisna kaydı). */
import { key, nameKey, ratio } from '../checkin/text.js';

const guestList = r => String(r.guests || '').split('/').map(x => x.trim()).filter(Boolean);
const roomKey = s => key(s);

/* seviye 3: birebir (unvan / sıra / Türkçe karakter farkı yok sayılır); 2: kısmi veya çok benzer; 1: farklı */
function score(inputKey, guestKey) {
  if (!inputKey || !guestKey) return { level: 1, ratio: 0 };
  if (inputKey === guestKey) return { level: 3, ratio: 1 };
  const it = inputKey.split(' '), gt = guestKey.split(' ');
  const part = it.every(t => gt.includes(t)) || gt.every(t => it.includes(t));
  const r = ratio(inputKey, guestKey);
  return { level: part || r >= 0.8 ? 2 : 1, ratio: r };
}

const everyGuest = (pms, skipRoom) => pms.filter(r => roomKey(r.room_no) !== skipRoom).flatMap(r => guestList(r).map(g => ({ room_no: r.room_no, name: g })));

export function verifyEntry({ room, name }, pms) {
  const rk = roomKey(room), nk = nameKey(name);
  if (!rk) return { sonuc: 'hata', message: 'Oda numarasını girin.' };
  if (!nk) return { sonuc: 'hata', message: 'Belgedeki ismi girin.' };
  const others = everyGuest(pms, rk).map(g => ({ ...g, ...score(nk, nameKey(g.name)) }));
  const exactElsewhere = others.filter(g => g.level === 3).map(({ room_no, name: n }) => ({ room_no, name: n }));
  const similarElsewhere = others.filter(g => g.level === 2).sort((a, b) => b.ratio - a.ratio).slice(0, 3).map(({ room_no, name: n }) => ({ room_no, name: n }));
  const rows = pms.filter(r => roomKey(r.room_no) === rk);
  if (!rows.length) return { sonuc: 'listede_yok', pmsRow: null, pmsNames: [], matched: null, ratio: 0, suggestions: [...exactElsewhere, ...similarElsewhere].slice(0, 4), message: 'Bu oda PMS giriş listesinde yok.' };

  let best = { level: 0, ratio: -1, name: null, row: rows[0] };
  for (const r of rows) for (const g of guestList(r)) {
    const s = score(nk, nameKey(g));
    if (s.level > best.level || (s.level === best.level && s.ratio > best.ratio)) best = { ...s, name: g, row: r };
  }
  const base = { pmsRow: best.row, pmsNames: rows.flatMap(guestList), matched: best.name, ratio: best.ratio };
  if (best.level === 3) return { ...base, sonuc: 'uyumlu', suggestions: [], message: 'Oda ve isim PMS ile birebir uyuyor.' };
  if (exactElsewhere.length) return { ...base, sonuc: 'farkli', suggestions: exactElsewhere, message: `Bu isim PMS'te ${exactElsewhere.map(x => x.room_no).join(', ')} odasında birebir eşleşiyor, girilen odada değil. Oda numarasını kontrol edin.` };
  if (best.level === 2) return { ...base, sonuc: 'benzer', suggestions: [], message: 'İsim PMS ile birebir aynı değil (kısmi veya benzer). İki ismi karşılaştırıp aynı kişi olduğundan emin olun.' };
  return { ...base, sonuc: 'farkli', suggestions: similarElsewhere, message: 'Bu odadaki misafir belgedeki isimle uyuşmuyor. Onaylanamaz.' };
}

/* Vardiya mutabakatı: pms giriş satırları + kayıt girdileri (kb_entries) */
export function reconcile(pms, entries) {
  const rooms = new Map(); // oda anahtarı -> ilk satır
  for (const r of pms) if (!rooms.has(roomKey(r.room_no))) rooms.set(roomKey(r.room_no), r);
  const confirmed = new Set(entries.filter(e => e.tur === 'onay').map(e => roomKey(e.oda_no)));
  const missing = [...rooms].filter(([k]) => !confirmed.has(k)).map(([, r]) => r);
  const exceptions = entries.filter(e => e.tur === 'istisna');
  return {
    total: rooms.size,
    confirmed: [...rooms.keys()].filter(k => confirmed.has(k)).length,
    missing,
    openExceptions: exceptions.filter(e => e.durum === 'acik'),
    closedExceptions: exceptions.filter(e => e.durum === 'kapandi')
  };
}
