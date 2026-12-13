# Check-in Kontrol (pilot)

Acenta voucher PDF'lerini PMS (Elektraweb) Excel raporuyla karşılaştırır; uyuşmazlıkları listeler, "PDF Rapor" (tarayıcıdan PDF olarak kaydet) üretir, sonuçları kaydeder.
Dosyalar yalnızca tarayıcıda okunur, sunucuya yüklenmez; saklanan tek şey sonuç satırlarıdır (varsayılan 30 gün).

Tanınan voucher şablonları: Cyprus Royal Tourism, MTS Tur, TourPlus, Peninsula, CB Travel.

## Kurulum

1. **Supabase:** yeni proje aç → SQL Editor'de `supabase/schema.sql` dosyasını çalıştır → Authentication > Users'tan kullanıcıları (e-posta + parola) ekle. Pilot için e-posta onayını kapatabilirsin (Authentication > Providers > Email > "Confirm email").
2. **Ortam değişkenleri:** `.env.example` → `.env.local` olarak kopyala; Project Settings > API'den `URL` ve `anon` anahtarını yaz.
3. **Yerel çalıştırma:** `npm install && npm run dev`
4. **Test:** `npm test` (birim + gerçek .xlsx/.pdf okuma testleri)
5. **Vercel:** repoyu GitHub'a it → Vercel'de içe aktar → aynı iki ortam değişkenini Project Settings > Environment Variables'a ekle → Deploy.

## Kayıt belgesi kontrolü (vardiya)

Resepsiyonist kayıt belgesindeki **oda no + ad soyad**ı girer; sistem PMS giriş listesiyle doğrular: yeşil (birebir) onaylanır, sarı (kısmi/benzer) bilinçli onay ister, kırmızı (farklı kişi) onaylanamaz ve isim başka odada birebir eşleşiyorsa doğru odayı önerir. Listede olmayan oda **istisna** olarak kaydedilir ve başka bir kullanıcı kapatana kadar açık kalır. Mutabakat sekmesi belgesi onaylanmamış PMS odalarını ve açık istisnaları gösterir; açık istisna varken vardiya kapatılamaz.

Mevcut kurulum için `supabase/migration_002_kayit.sql` dosyasını SQL Editor'de bir kez çalıştırın (sıfırdan kurulumda `schema.sql` zaten içerir).

## Notlar

- **Ayarlar** sekmesinde konsept eşleme (sıra önemli) ve oda tipi alias tabloları düzenlenir. Örnek alias'lar tahmindir; PMS'teki oda adlarıyla doğrula.
- **PDF Rapor** tarayıcının yazdır penceresini açar; "PDF olarak kaydet" seç. Sayfa numarası yeni Chrome/Edge sürümlerinde görünür. Açılır pencere engelleyicisine izin ver.
- Pilot güvenlik modeli: giriş yapan herkes tüm raporları okur ve ayarları düzenler; yalnızca kendi raporunu siler. Gerçek kullanıma geçerken roller eklenmeli.
- Taranmış (metin katmanı olmayan) PDF'ler desteklenmez; satır "PDF okunamadı" olarak işaretlenir.
- Testlerdeki fixture'lar sentetiktir. Gerçek PDF'lerle doğrula; format farklıysa `lib/checkin/vouchers.js` içindeki regex'ler ayarlanır.
