begin;
create table public.mockfacet_projects (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 80),
 settings jsonb not null check (jsonb_typeof(settings)='object' and octet_length(settings::text)<=8192),
 thumbnail text check (thumbnail like 'data:image/jpeg;base64,%' and octet_length(thumbnail)<=65536),
 media_id uuid,
 updated_at timestamptz not null default now(),
 unique(owner_id,media_id)
);
create index mockfacet_projects_owner_time on public.mockfacet_projects(owner_id,updated_at desc);
alter table public.mockfacet_projects enable row level security;
revoke all on public.mockfacet_projects from public,anon,authenticated;
grant select,insert,delete,update(title,settings,thumbnail,media_id) on public.mockfacet_projects to authenticated;
create policy own_projects on public.mockfacet_projects for all to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

create function public.mockfacet_project_time() returns trigger language plpgsql set search_path='' as $$
begin
 new.updated_at=clock_timestamp();
 return new;
end $$;
revoke execute on function public.mockfacet_project_time() from public,anon,authenticated;
create trigger mockfacet_project_time before insert or update on public.mockfacet_projects
 for each row execute function public.mockfacet_project_time();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('mockfacet-projects','mockfacet-projects',false,52428800,
 array['image/png','image/jpeg','image/webp','video/mp4','video/webm','video/quicktime','video/x-m4v','video/ogg','video/3gpp']);
create policy project_media_read on storage.objects for select to authenticated
 using (bucket_id='mockfacet-projects' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy project_media_create on storage.objects for insert to authenticated
 with check (bucket_id='mockfacet-projects' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy project_media_delete on storage.objects for delete to authenticated
 using (bucket_id='mockfacet-projects' and (storage.foldername(name))[1]=(select auth.uid()::text));
commit;
