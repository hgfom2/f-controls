-- Kayıt Belgesi Kontrol (vardiya oturumları, onaylar, istisnalar). Mevcut projede SQL Editor'de bir kez çalıştırın.
-- PMS giriş listesi (oda, misafir adı) oturumla birlikte saklanır; saklama süresi dolunca silinir.
begin;

create table kb_sessions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_by_email text not null default '',
  kontrol_tarihi date,
  pms jsonb not null default '[]',          -- [{ room_no, guests, agency, arrival, departure }]
  status text not null default 'acik' check (status in ('acik','kapali')),
  closed_at timestamptz,
  closed_by_email text
);
create index on kb_sessions (created_at);

create table kb_entries (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references kb_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_by_email text not null default '',
  tur text not null check (tur in ('onay','istisna')),
  oda_no text not null,
  girilen_isim text not null,
  pms_isim text,
  sonuc text not null check (sonuc in ('uyumlu','benzer','farkli','listede_yok')),
  anahtar_verildi boolean,
  note text not null default '',
  durum text check (durum in ('acik','kapandi')),   -- yalnızca istisnalar için
  closed_by uuid references auth.users(id) on delete set null,
  closed_by_email text,
  closed_at timestamptz,
  kapatma_notu text
);
create index on kb_entries (session_id, created_at);

alter table kb_sessions enable row level security;
alter table kb_entries enable row level security;
create policy kbs_read on kb_sessions for select to authenticated using (true);
create policy kbs_add on kb_sessions for insert to authenticated with check (created_by = auth.uid());
create policy kbs_upd on kb_sessions for update to authenticated using (true) with check (true);
create policy kbs_del on kb_sessions for delete to authenticated using (created_by = auth.uid());
create policy kbe_read on kb_entries for select to authenticated using (true);
create policy kbe_add on kb_entries for insert to authenticated
  with check (created_by = auth.uid() and exists (select 1 from kb_sessions s where s.id = session_id and s.status = 'acik'));
create policy kbe_upd on kb_entries for update to authenticated using (tur = 'istisna') with check (tur = 'istisna');

revoke all on kb_sessions, kb_entries from anon, authenticated;
grant select, insert, delete on kb_sessions to authenticated;
grant update (status, closed_at, closed_by_email) on kb_sessions to authenticated;
grant select, insert on kb_entries to authenticated;
grant update (durum, closed_by, closed_by_email, closed_at, kapatma_notu) on kb_entries to authenticated;

-- İstisnayı, onu açan kişiden farklı biri kapatsın (kapatılabilir: ayarlardan)
insert into checkin_settings (key, value) values ('istisna_iki_kisi', 'true') on conflict (key) do nothing;

-- Saklama süresi dolunca vardiya oturumları da silinir
create or replace function purge_checkin_reports() returns int language plpgsql security definer set search_path = public as $$
declare days int; n int; m int;
begin
  select coalesce((select (value #>> '{}')::int from checkin_settings where key = 'retention_days'), 30) into days;
  delete from checkin_reports where created_at < now() - make_interval(days => greatest(days, 1));
  get diagnostics n = row_count;
  delete from kb_sessions where created_at < now() - make_interval(days => greatest(days, 1));
  get diagnostics m = row_count;
  return n + m;
end $$;

commit;
