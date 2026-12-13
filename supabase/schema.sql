-- Check-in Kontrol pilotu: yeni bir Supabase projesinde SQL Editor'de bir kez çalıştırın.
-- Kullanıcılar Authentication > Users bölümünden (e-posta + parola) elle eklenir.
-- Ham PDF / Excel dosyaları saklanmaz; yalnızca sonuç satırları tutulur.
begin;

create table checkin_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_by_email text not null default '',
  kontrol_tarihi date,
  ozet jsonb not null default '{}'
);
create index on checkin_reports (created_at);

create table checkin_report_rows (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references checkin_reports(id) on delete cascade,
  sira int not null default 0,
  durum text not null check (durum in ('ok','warn','err')),
  kind text not null default 'match' check (kind in ('match','unmatched')),
  oda_no text not null default '',
  acenta text not null default '',
  voucher_no text not null default '',
  misafirler text not null default '',
  farklar jsonb not null default '[]',
  detay jsonb not null default '{}',
  takip_durumu text check (takip_durumu in ('bildirildi','duzeltildi','onaylandi')),
  note text not null default ''
);
create index on checkin_report_rows (report_id, sira);

create table concept_map (
  id uuid primary key default gen_random_uuid(),
  voucher_key text not null unique,
  pms_code text not null,
  sort_order int not null default 0          -- küçük olan önce denenir; ilk eşleşen kazanır
);
create table room_alias (voucher_key text primary key, pms_key text not null);
create table checkin_settings (key text primary key, value jsonb not null);

insert into concept_map (voucher_key, pms_code, sort_order) values
  ('ULTRAHERSEYDAHIL','UHD',10), ('ULTRAALLINCLUSIVE','UHD',20), ('ALLINCLUSIVE','AI',30), ('HERSEYDAHIL','AI',40);
insert into room_alias (voucher_key, pms_key) values
  ('RESIDENCE11','RESIDENCEDELUXE11'), ('RESIDENCE10','RESIDENCESTUDIO10');   -- tahmin: PMS oda adlarıyla doğrulayın
insert into checkin_settings (key, value) values
  ('excluded_agencies','["INDIVIDUAL","BOOKING.COM"]'), ('retention_days','30');

alter table checkin_reports enable row level security;
alter table checkin_report_rows enable row level security;
alter table concept_map enable row level security;
alter table room_alias enable row level security;
alter table checkin_settings enable row level security;

-- Pilot: giriş yapmış herkes tüm raporları okur ve takip notu girer; yalnızca kendi raporunu siler; ayarları herkes düzenler.
create policy rep_read on checkin_reports for select to authenticated using (true);
create policy rep_add on checkin_reports for insert to authenticated with check (created_by = auth.uid());
create policy rep_del on checkin_reports for delete to authenticated using (created_by = auth.uid());
create policy row_read on checkin_report_rows for select to authenticated using (true);
create policy row_add on checkin_report_rows for insert to authenticated
  with check (exists (select 1 from checkin_reports r where r.id = report_id and r.created_by = auth.uid()));
create policy row_upd on checkin_report_rows for update to authenticated using (true) with check (true);
create policy cm_all on concept_map for all to authenticated using (true) with check (true);
create policy ra_all on room_alias for all to authenticated using (true) with check (true);
create policy st_all on checkin_settings for all to authenticated using (true) with check (true);

-- Otomatik yetki yok: grantler açıkça yazılır
revoke all on checkin_reports, checkin_report_rows, concept_map, room_alias, checkin_settings from anon, authenticated;
grant select, insert, delete on checkin_reports to authenticated;
grant select, insert on checkin_report_rows to authenticated;
grant update (takip_durumu, note) on checkin_report_rows to authenticated;
grant select, insert, update, delete on concept_map, room_alias, checkin_settings to authenticated;

-- Saklama süresi (varsayılan 30 gün) dolan raporları siler; uygulama her rapor kaydında çağırır
create function purge_checkin_reports() returns int language plpgsql security definer set search_path = public as $$
declare days int; n int;
begin
  select coalesce((select (value #>> '{}')::int from checkin_settings where key = 'retention_days'), 30) into days;
  delete from checkin_reports where created_at < now() - make_interval(days => greatest(days, 1));
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function purge_checkin_reports() from public, anon;
grant execute on function purge_checkin_reports() to authenticated;

commit;
