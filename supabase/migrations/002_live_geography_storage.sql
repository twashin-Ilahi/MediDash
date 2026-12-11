create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
alter table desk.branch add column if not exists service_area extensions.geometry(MultiPolygon,4326);
create index if not exists branch_service_area_idx on desk.branch using gist(service_area);
create index if not exists branch_geo_idx on desk.branch using gist((extensions.st_setsrid(extensions.st_makepoint(lng,lat),4326)::extensions.geography));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('prescriptions','prescriptions',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
revoke all on all tables in schema desk from anon,authenticated;
