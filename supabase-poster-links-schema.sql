-- Run in Supabase Dashboard → SQL Editor for poster uploads and university footer links.

create table if not exists public.posters (
  id uuid primary key default gen_random_uuid(),
  title_en text not null,
  title_ar text not null,
  description_en text not null default '',
  description_ar text not null default '',
  group_id uuid,
  image_url text not null,
  image_path text not null,
  display_order integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.posters add column if not exists group_id uuid;

create table if not exists public.university_links (
  id uuid primary key default gen_random_uuid(),
  label_en text not null,
  label_ar text not null,
  url text not null,
  display_order integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posters_published_order_idx on public.posters (status, display_order, created_at desc);
create index if not exists posters_group_id_idx on public.posters (group_id) where group_id is not null;
create index if not exists university_links_published_order_idx on public.university_links (status, display_order, created_at);

alter table public.posters enable row level security;
alter table public.university_links enable row level security;
grant select on public.posters, public.university_links to anon, authenticated;
grant insert, update, delete on public.posters, public.university_links to authenticated;

drop policy if exists "Public can read published posters" on public.posters;
create policy "Public can read published posters" on public.posters for select to anon using (status = 'published');
drop policy if exists "Staff can read all posters" on public.posters;
create policy "Staff can read all posters" on public.posters for select to authenticated using (true);
drop policy if exists "Staff can add posters" on public.posters;
create policy "Staff can add posters" on public.posters for insert to authenticated with check (true);
drop policy if exists "Staff can edit posters" on public.posters;
create policy "Staff can edit posters" on public.posters for update to authenticated using (true) with check (true);
drop policy if exists "Staff can delete posters" on public.posters;
create policy "Staff can delete posters" on public.posters for delete to authenticated using (true);

drop policy if exists "Public can read published university links" on public.university_links;
create policy "Public can read published university links" on public.university_links for select to anon using (status = 'published');
drop policy if exists "Staff can read all university links" on public.university_links;
create policy "Staff can read all university links" on public.university_links for select to authenticated using (true);
drop policy if exists "Staff can add university links" on public.university_links;
create policy "Staff can add university links" on public.university_links for insert to authenticated with check (true);
drop policy if exists "Staff can edit university links" on public.university_links;
create policy "Staff can edit university links" on public.university_links for update to authenticated using (true) with check (true);
drop policy if exists "Staff can delete university links" on public.university_links;
create policy "Staff can delete university links" on public.university_links for delete to authenticated using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posters', 'posters', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']::text[])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view poster images" on storage.objects;
create policy "Public can view poster images" on storage.objects for select to anon, authenticated using (bucket_id = 'posters');
drop policy if exists "Staff can upload own poster images" on storage.objects;
create policy "Staff can upload own poster images" on storage.objects for insert to authenticated with check (bucket_id = 'posters' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Staff can update own poster images" on storage.objects;
create policy "Staff can update own poster images" on storage.objects for update to authenticated using (bucket_id = 'posters' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'posters' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Staff can delete own poster images" on storage.objects;
create policy "Staff can delete own poster images" on storage.objects for delete to authenticated using (bucket_id = 'posters' and (storage.foldername(name))[1] = auth.uid()::text);
