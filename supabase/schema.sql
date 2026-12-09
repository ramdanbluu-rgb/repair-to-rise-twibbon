-- Skema tabel daftar partisipan Twibbon LDKS "Repair To Rise" (18-20 Desember).
-- Tidak menyimpan foto/gambar sama sekali, hanya metadata teks partisipan.

create table if not exists public.twibbon_participants (
  id uuid primary key default gen_random_uuid(),
  dedup_key text not null unique,
  role text not null check (role in ('peserta', 'panitia')),
  nama text not null check (char_length(nama) between 2 and 80),
  kelas text not null check (char_length(kelas) between 1 and 40),
  organisasi text not null check (char_length(organisasi) between 1 and 60),
  kelompok text not null check (char_length(kelompok) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_twibbon_participants_updated_at
  on public.twibbon_participants (updated_at desc);

create index if not exists idx_twibbon_participants_role
  on public.twibbon_participants (role);

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update on table public.twibbon_participants to anon, authenticated;
grant select, insert, update, delete on table public.twibbon_participants to service_role;

alter table public.twibbon_participants enable row level security;

drop policy if exists "Allow public read twibbon participants" on public.twibbon_participants;
create policy "Allow public read twibbon participants"
  on public.twibbon_participants
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert twibbon participants" on public.twibbon_participants;
create policy "Allow public insert twibbon participants"
  on public.twibbon_participants
  for insert
  to anon, authenticated
  with check (role in ('peserta', 'panitia'));

drop policy if exists "Allow public update twibbon participants" on public.twibbon_participants;
create policy "Allow public update twibbon participants"
  on public.twibbon_participants
  for update
  to anon, authenticated
  using (role in ('peserta', 'panitia'))
  with check (role in ('peserta', 'panitia'));
