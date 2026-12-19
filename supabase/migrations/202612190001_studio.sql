create schema if not exists private;
create table private.studio_admins(email text primary key);
alter table private.studio_admins enable row level security;
create function private.studio_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u join private.studio_admins a on lower(u.email)=a.email where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null)
$$;
grant usage on schema private to authenticated;
create table public.photos(
 id text primary key check(id ~ '^([0-9]|[0-9a-f]{64})$'), title text not null, alt text not null default '', category text not null, story text not null default '', status text not null default 'Draft' check(status in ('Draft','Private','Archived','Published')),rank int not null default 0,featured int not null default 0,details text not null default '',created_at timestamptz not null default now(),
 check(status!='Published' or length(trim(alt))>0));
create index photo_order on public.photos(status,rank,created_at desc);
create table public.settings(k text primary key,v text not null);
create table private.likes(photo text references public.photos(id),visitor uuid,created_at timestamptz default now(), primary key(photo,visitor));
alter table private.likes enable row level security;
alter table public.photos enable row level security;
alter table public.settings enable row level security;
revoke all on public.photos,public.settings from public,anon,authenticated;
grant select on public.photos,public.settings to anon,authenticated;
grant insert,update on public.photos,public.settings to authenticated;
create policy published on public.photos for select using(status='Published');
create policy read_settings on public.settings for select using(true);
create policy manage_photos on public.photos for all to authenticated using((select private.studio_admin())) with check((select private.studio_admin()));
create policy manage_settings on public.settings for all to authenticated using((select private.studio_admin())) with check((select private.studio_admin()));
create function public.has_studio_access() returns boolean language sql stable security invoker set search_path='' as $$select private.studio_admin()$$;
revoke all on function public.has_studio_access() from public,anon;
grant execute on function public.has_studio_access() to authenticated;
create policy studio_create_bucket on storage.buckets for insert to authenticated with check(id='studio' and not public and (select private.studio_admin()));
create policy studio_bucket on storage.buckets for select to authenticated using(id='studio' and (select private.studio_admin()));
create policy studio_insert on storage.objects for insert to authenticated with check(bucket_id='studio' and (select private.studio_admin()));
create policy studio_view on storage.objects for select to authenticated using(bucket_id='studio' and (select private.studio_admin()));
create policy public_derivatives on storage.objects for select to anon,authenticated using(bucket_id='studio' and name ~ '^[a-f0-9]{64}\.webp$' and exists(select 1 from public.photos p where p.id=split_part(name,'.',1) and p.status='Published'));
create function public.rename_collection(old_name text,expected text,replacement text,updated text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not private.studio_admin() then raise exception 'Forbidden'; end if;
 update public.settings set v=updated where k='categories' and v=expected;
 if not found then raise exception 'Collections changed'; end if;
 if old_name<>'' then
 if replacement='' and exists(select 1 from public.photos where category=old_name) then raise exception 'Not empty'; end if;
 update public.photos set category=replacement where category=old_name;
 end if;
end $$;
revoke all on function public.rename_collection from public,anon;
grant execute on function public.rename_collection to authenticated;
create function public.like_stats(visitor_id uuid) returns table(id text,total bigint,liked int) language sql stable security definer set search_path='' as $$
 select p.id,count(l.photo),coalesce(bool_or(l.visitor=visitor_id),false)::int from public.photos p left join private.likes l on l.photo=p.id where p.status='Published' group by p.id
$$;
create function public.set_like(photo_id text, visitor_id uuid, remove_like boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if visitor_id is null or not exists(select 1 from public.photos where id=photo_id and status='Published') or exists(select 1 from public.settings where k='likes' and v!='on') then raise exception 'Unavailable'; end if;
 if remove_like then delete from private.likes where photo=photo_id and visitor=visitor_id;
 else insert into private.likes(photo,visitor) values(photo_id,visitor_id) on conflict do nothing; end if;
end $$;
revoke all on function public.like_stats,public.set_like from public;
grant execute on function public.like_stats,public.set_like to anon,authenticated;
insert into public.settings values ('categories','Nature & Landscapes,Street Photography,Architecture,Travel Photography,Macro Photography,Mixed Photography');
insert into public.photos(id,title,alt,category,rank,featured,status) values
('0','Still Waters','A cabin reflected in an alpine lake beneath misty peaks','Nature & Landscapes',0,1,'Published'),
('1','First Light','Sunlight over a foggy field','Nature & Landscapes',7,0,'Published'),
('2','Glacial Blue','Glacier between mountain ranges','Nature & Landscapes',3,0,'Published'),
('3','Rush Hour','Traffic between skyscrapers at dusk','Street Photography',4,1,'Published'),
('4','White Space','Angular white building against pale sky','Architecture',8,0,'Published'),
('5','Salt Air','Waves on a pink beach','Travel Photography',5,1,'Published'),
('6','In Bloom','Orange flowers against blue sky','Macro Photography',2,0,'Published'),
('7','Highlands','Clouds rolling over green hills','Nature & Landscapes',1,1,'Published'),
('8','Red Passage','Road through red cliffs','Travel Photography',6,1,'Published'),
('9','Neon Haze','Empty street lit by neon','Mixed Photography',9,0,'Published');
