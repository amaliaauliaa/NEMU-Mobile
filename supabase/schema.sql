-- =====================================================
-- NEMU - Modul 4 + Modul 5: tabel laporan + RLS + Storage
-- Jalankan di Supabase Dashboard -> SQL Editor -> New query -> Run
-- Aman dijalankan ulang (idempotent).
-- =====================================================

-- 1. Tabel laporan barang (hilang / ditemukan)
create table if not exists public.laporan (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
              references auth.users(id) on delete cascade,
  nama        text not null,
  deskripsi   text default '',
  kategori    text not null,
  lokasi      text not null,
  status      text not null default 'Hilang'
              check (status in ('Hilang', 'Ditemukan', 'Sudah Kembali')),
  kontak      text not null,
  pelapor     text not null,
  created_at  timestamptz not null default now()
);

-- MODUL 5: kolom baru untuk device access (GPS, foto, dokumen)
alter table public.laporan add column if not exists latitude     double precision;
alter table public.laporan add column if not exists longitude    double precision;
alter table public.laporan add column if not exists akurasi      double precision;
alter table public.laporan add column if not exists foto_url     text;
alter table public.laporan add column if not exists dokumen_url  text;
alter table public.laporan add column if not exists dokumen_nama text;

create index if not exists laporan_user_id_idx    on public.laporan (user_id);
create index if not exists laporan_created_at_idx on public.laporan (created_at desc);

-- 2. Aktifkan Row Level Security
alter table public.laporan enable row level security;

-- 3. Bersihkan policy lama (supaya script aman dijalankan ulang)
drop policy if exists "laporan_select_authenticated" on public.laporan;
drop policy if exists "laporan_insert_own"           on public.laporan;
drop policy if exists "laporan_update_own"           on public.laporan;
drop policy if exists "laporan_delete_own"           on public.laporan;

-- 4. Policy
-- BACA: semua user yang sudah login boleh melihat semua laporan
--       (tujuan app lost & found: orang lain harus bisa melihat laporan kita)
create policy "laporan_select_authenticated"
  on public.laporan for select
  to authenticated
  using (true);

-- TULIS: hanya boleh membuat laporan atas nama dirinya sendiri
create policy "laporan_insert_own"
  on public.laporan for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- UBAH & HAPUS: hanya pemilik laporan
create policy "laporan_update_own"
  on public.laporan for update
  to authenticated
  using      ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "laporan_delete_own"
  on public.laporan for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------
-- OPSIONAL (versi "private" seperti contoh modul):
-- kalau dosen/asisten minta tiap user hanya melihat data miliknya,
-- ganti policy SELECT dengan ini:
--
--   drop policy "laporan_select_authenticated" on public.laporan;
--   create policy "laporan_select_own"
--     on public.laporan for select
--     to authenticated
--     using ((select auth.uid()) = user_id);
-- -----------------------------------------------------

-- =====================================================
-- MODUL 5: Storage bucket untuk foto & dokumen laporan
-- Bucket publik (URL bisa dibuka siapa saja yang punya link),
-- tapi upload/hapus hanya ke folder milik user sendiri: <user_id>/...
-- =====================================================
insert into storage.buckets (id, name, public)
values ('laporan-media', 'laporan-media', true)
on conflict (id) do nothing;

drop policy if exists "media_select_public" on storage.objects;
drop policy if exists "media_insert_own"    on storage.objects;
drop policy if exists "media_delete_own"    on storage.objects;

create policy "media_select_public"
  on storage.objects for select
  using (bucket_id = 'laporan-media');

create policy "media_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'laporan-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "media_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'laporan-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- =====================================================
-- MODUL 6: token push tiap perangkat + siaran laporan baru
-- Jalankan ulang script ini di SQL Editor supaya notifikasi
-- ke pengguna lain bisa terkirim.
-- =====================================================

create table if not exists public.push_tokens (
  token      text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  updated_at timestamptz not null default now()
);

create index if not exists push_tokens_user_id_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

drop policy if exists "push_tokens_select_authenticated" on public.push_tokens;
create policy "push_tokens_select_authenticated"
  on public.push_tokens for select
  to authenticated
  using (true);

create or replace function public.register_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_token is null or length(trim(p_token)) < 10 then
    raise exception 'invalid token';
  end if;

  insert into public.push_tokens (token, user_id, updated_at)
  values (trim(p_token), auth.uid(), now())
  on conflict (token) do update
    set user_id = excluded.user_id,
        updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.register_push_token(text) from public;
grant execute on function public.register_push_token(text) to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'laporan'
  ) then
    alter publication supabase_realtime add table public.laporan;
  end if;
end $$;
