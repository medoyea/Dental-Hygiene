-- Run in Supabase Dashboard → SQL Editor to enable the bilingual video library.
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title_en text not null,
  title_ar text not null,
  description_en text not null default '',
  description_ar text not null default '',
  category_en text not null default '',
  category_ar text not null default '',
  video_url text not null,
  thumbnail_url text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists videos_published_created_at_idx on public.videos (status, created_at desc);
alter table public.videos enable row level security;
grant select on public.videos to anon, authenticated;
grant insert, update, delete on public.videos to authenticated;

drop policy if exists "Public can read published videos" on public.videos;
create policy "Public can read published videos"
on public.videos for select to anon
using (status = 'published');

drop policy if exists "Staff can read all videos" on public.videos;
create policy "Staff can read all videos"
on public.videos for select to authenticated
using (true);

drop policy if exists "Staff can add videos" on public.videos;
create policy "Staff can add videos"
on public.videos for insert to authenticated
with check (true);

drop policy if exists "Staff can edit videos" on public.videos;
create policy "Staff can edit videos"
on public.videos for update to authenticated
using (true) with check (true);

drop policy if exists "Staff can delete videos" on public.videos;
create policy "Staff can delete videos"
on public.videos for delete to authenticated
using (true);
