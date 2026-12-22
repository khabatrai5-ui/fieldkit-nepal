/*
# FIELDKIT initial schema: teams, surveys, problems and sync machinery

1. New Tables
- `profiles` — one row per account, mirroring auth users.
- `workspaces` — a team's shared space; every record belongs to one workspace.
- `workspace_members` — membership with role (admin, manager, researcher, viewer).
- `villages` — optional village registry keyed to a workspace.
- `surveys` — household survey submissions, with optimistic-concurrency fields
  (server_version, change_seq) used by offline sync.
- `survey_needs` — the "needs" checkboxes attached to a survey.
- `devices` — devices seen by the sync system.
- `sync_logs` — one row per sync operation applied (idempotency + audit).
- `audit_logs` — workspace-level audit trail.
- `problems` — community problem reports with status (open/solved), urgency
  (low/medium/high), and a deleted flag for sync-friendly deletion.

2. Security
- RLS enabled on every table.
- Membership-based policies via `role_in(workspace_id)`; researchers may only
  edit their own surveys; all survey writes flow through the `sync_apply`
  function, so surveys have SELECT-only policies.
- Grants to `authenticated` for exactly the operations the app performs;
  `service_role` gets full access plus the change sequence.
- `sync_apply`, `sync_pull`, `create_workspace`, `role_in` are SECURITY DEFINER,
  revoked from public/anon, granted to authenticated.

3. Functions
- `role_in(ws)` — caller's role in a workspace (used by policies).
- `create_workspace(p_name)` — find or create the caller's workspace.
- `sync_apply(op)` — apply one queued offline operation (CREATE/UPDATE/DELETE),
  with conflict detection and idempotency through sync_logs.
- `sync_pull(ws, since)` — return changed surveys since a change sequence.
*/

create table if not exists public.profiles(id uuid primary key, full_name text, email text, created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists public.workspaces(id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles, name text not null, organization_name text, created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists public.workspace_members(id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade, user_id uuid not null references public.profiles on delete cascade, role text not null check(role in('admin','manager','researcher','viewer')), created_at timestamptz default now(), unique(workspace_id,user_id));
create table if not exists public.villages(id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces, village_name text not null, municipality text not null, ward_number int not null check(ward_number>0), district text, created_at timestamptz default now(), updated_at timestamptz default now(), deleted_at timestamptz, unique(id,workspace_id));
create sequence if not exists public.survey_change_seq;
create table if not exists public.surveys(
 id uuid primary key, workspace_id uuid not null references public.workspaces, village_id uuid, created_by uuid not null references public.profiles,
 household_code text not null, municipality text not null check(trim(municipality)<>''), village_name text not null check(trim(village_name)<>''),
 ward_number int not null check(ward_number>0), household_size int not null check(household_size>0),
 drinking_water_source text not null check(drinking_water_source in('Piped tap','Public tap','Well','Spring','River')),
 electricity_available text not null check(electricity_available in('Reliable','Intermittent','None')),
 toilet_available boolean not null, internet_available text not null check(internet_available in('Good','Limited','Poor')),
 road_accessibility text not null check(road_accessibility in('Good','Limited','Poor')),
 school_accessibility text not null check(school_accessibility in('Good','Limited','Poor')),
 school_age_children int not null check(school_age_children>=0 and school_age_children<=household_size),
 healthcare_accessibility text not null check(healthcare_accessibility in('Good','Limited','Poor')),
 nearest_healthcare_type text not null, primary_occupation text not null, agriculture_available boolean not null, livestock_available boolean not null,
 income_category text not null, additional_notes text, status text not null check(status='submitted'), consent_confirmed boolean not null check(consent_confirmed),
 client_updated_at timestamptz not null, server_version int not null default 1, change_seq bigint not null default nextval('public.survey_change_seq'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
 medical_accessibility text check(medical_accessibility in('Good','Limited','Poor')),
 unique(workspace_id,household_code), foreign key(village_id,workspace_id) references public.villages(id,workspace_id));
create table if not exists public.survey_needs(id uuid primary key default gen_random_uuid(), survey_id uuid not null references public.surveys on delete cascade, need_category text not null check(need_category in('Drinking Water','Road Infrastructure','Healthcare','Education','Electricity','Sanitation','Employment','Other')), created_at timestamptz default now(), unique(survey_id,need_category));
create table if not exists public.devices(id uuid primary key, user_id uuid not null references public.profiles, device_name text, last_seen_at timestamptz default now(), created_at timestamptz default now());
create table if not exists public.sync_logs(id uuid primary key, workspace_id uuid not null references public.workspaces, user_id uuid not null, record_id uuid not null, device_id uuid references public.devices, operation text not null, status text not null, server_version int, error_message text, synced_at timestamptz default now(), created_at timestamptz default now());
create table if not exists public.audit_logs(id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces, user_id uuid not null, entity_type text not null, entity_id uuid not null, action text not null, created_at timestamptz default now());
create table if not exists public.problems(id uuid primary key, workspace_id uuid not null references public.workspaces, created_by uuid not null references public.profiles,
 village text not null check(trim(village)<>''), category text not null, description text not null check(trim(description)<>''),
 urgency text not null default 'medium' check(urgency in('low','medium','high')),
 status text not null check(status in('open','solved')), deleted boolean not null default false, created_at timestamptz not null);

create index if not exists surveys_ws_change on public.surveys(workspace_id,change_seq);
create index if not exists surveys_village on public.surveys(village_id);
create index if not exists surveys_creator on public.surveys(created_by);
create index if not exists workspaces_owner on public.workspaces(owner_id);
create index if not exists members_user_ws on public.workspace_members(user_id,workspace_id);
create index if not exists villages_ws on public.villages(workspace_id);
create index if not exists devices_user on public.devices(user_id);
create index if not exists sync_logs_ws on public.sync_logs(workspace_id);
create index if not exists sync_logs_user on public.sync_logs(user_id);
create index if not exists sync_logs_record on public.sync_logs(record_id);
create index if not exists audit_logs_ws on public.audit_logs(workspace_id);
create index if not exists problems_ws on public.problems(workspace_id);
create index if not exists problems_creator on public.problems(created_by);

grant select, update on public.profiles to authenticated;
grant select, update on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update on public.villages to authenticated;
grant select on public.surveys, public.survey_needs, public.devices, public.sync_logs, public.audit_logs to authenticated;
grant select, insert, update on public.problems to authenticated;
grant all on public.profiles, public.workspaces, public.workspace_members, public.villages, public.surveys, public.survey_needs, public.devices, public.sync_logs, public.audit_logs, public.problems to service_role;
grant usage on sequence public.survey_change_seq to service_role;

create or replace function public.role_in(ws uuid) returns text language sql stable security definer set search_path=public as
$$ select role from workspace_members where workspace_id=ws and user_id=auth.uid() $$;

create or replace function public.create_workspace(p_name text) returns uuid language plpgsql security definer set search_path=public as $$
declare w uuid; uid uuid:=auth.uid(); begin
 if uid is null then raise exception 'unauthorized'; end if;
 insert into profiles(id,email,full_name) values(uid,auth.jwt()->>'email',auth.jwt()->>'name') on conflict(id) do nothing;
 select workspace_id into w from workspace_members where user_id=uid order by created_at limit 1;
 if w is not null then return w; end if;
 insert into workspaces(owner_id,name) values(uid,coalesce(nullif(trim(p_name),''),'My workspace')) returning id into w;
 insert into workspace_members(workspace_id,user_id,role) values(w,uid,'admin'); return w; end $$;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.villages enable row level security;
alter table public.surveys enable row level security;
alter table public.survey_needs enable row level security;
alter table public.devices enable row level security;
alter table public.sync_logs enable row level security;
alter table public.audit_logs enable row level security;
alter table public.problems enable row level security;

drop policy if exists own on public.profiles;
create policy own on public.profiles for select to authenticated using(id=(select auth.uid()));
drop policy if exists own_update on public.profiles;
create policy own_update on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
drop policy if exists r on public.workspaces;
create policy r on public.workspaces for select to authenticated using(public.role_in(id) is not null);
drop policy if exists u on public.workspaces;
create policy u on public.workspaces for update to authenticated using(public.role_in(id)='admin') with check(public.role_in(id)='admin');
drop policy if exists r on public.workspace_members;
create policy r on public.workspace_members for select to authenticated using(public.role_in(workspace_id) is not null);
drop policy if exists i on public.workspace_members;
create policy i on public.workspace_members for insert to authenticated with check(public.role_in(workspace_id)='admin');
drop policy if exists u on public.workspace_members;
create policy u on public.workspace_members for update to authenticated using(public.role_in(workspace_id)='admin') with check(public.role_in(workspace_id)='admin');
drop policy if exists d on public.workspace_members;
create policy d on public.workspace_members for delete to authenticated using(public.role_in(workspace_id)='admin');
drop policy if exists r on public.villages;
create policy r on public.villages for select to authenticated using(public.role_in(workspace_id) is not null);
drop policy if exists i on public.villages;
create policy i on public.villages for insert to authenticated with check(public.role_in(workspace_id) in('admin','manager'));
drop policy if exists u on public.villages;
create policy u on public.villages for update to authenticated using(public.role_in(workspace_id) in('admin','manager')) with check(public.role_in(workspace_id) in('admin','manager'));
-- surveys have no write policies: all writes go through sync_apply
drop policy if exists r on public.surveys;
create policy r on public.surveys for select to authenticated using(public.role_in(workspace_id) is not null);
drop policy if exists r on public.survey_needs;
create policy r on public.survey_needs for select to authenticated using(exists(select 1 from public.surveys s where s.id=survey_id));
drop policy if exists r on public.devices;
create policy r on public.devices for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists r on public.sync_logs;
create policy r on public.sync_logs for select to authenticated using(user_id=(select auth.uid()) or public.role_in(workspace_id)='admin');
drop policy if exists r on public.audit_logs;
create policy r on public.audit_logs for select to authenticated using(public.role_in(workspace_id)='admin');
drop policy if exists r on public.problems;
create policy r on public.problems for select to authenticated using(public.role_in(workspace_id) is not null);
drop policy if exists i on public.problems;
create policy i on public.problems for insert to authenticated with check(public.role_in(workspace_id) in('admin','manager','researcher') and created_by=(select auth.uid()));
drop policy if exists u on public.problems;
create policy u on public.problems for update to authenticated using(public.role_in(workspace_id) in('admin','manager','researcher')) with check(public.role_in(workspace_id) in('admin','manager','researcher'));

create or replace function public.sync_apply(op jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid:=auth.uid(); oid uuid; ws uuid; rec uuid; dev uuid; kind text; base int; d jsonb; cur surveys; r surveys; seen sync_logs; ro text; ver int;
begin
 oid:=(op->>'operation_id')::uuid; ws:=(op->>'workspace_id')::uuid; rec:=(op->>'record_id')::uuid; dev:=(op->>'device_id')::uuid;
 kind:=op->>'operation_type'; base:=(op->>'base_server_version')::int; d:=op->'payload'; ro:=role_in(ws);
 if uid is null or ro is null or ro='viewer' then return '{"status":"unauthorized"}'; end if;
 if kind is null or kind not in('CREATE','UPDATE','DELETE') then return '{"status":"validation_error","message":"bad operation"}'; end if;
 perform pg_advisory_xact_lock(hashtextextended(ws::text,0)); -- serialises writes so the pull cursor cannot skip rows
 select * into seen from sync_logs where id=oid;
 if found then
  if seen.user_id<>uid or seen.record_id<>rec then return '{"status":"unauthorized"}'; end if;
  return jsonb_build_object('status','duplicate_already_processed','server_version',seen.server_version);
 end if;
 insert into devices(id,user_id) values(dev,uid) on conflict(id) do update set last_seen_at=now() where devices.user_id=uid;
 if not exists(select 1 from devices where id=dev and user_id=uid) then return '{"status":"unauthorized"}'; end if;
 select * into cur from surveys where id=rec for update;
 if found then
  if cur.workspace_id<>ws or (ro='researcher' and cur.created_by<>uid) then return '{"status":"unauthorized"}'; end if;
  if kind='CREATE' or base is distinct from cur.server_version then
   return jsonb_build_object('status','conflict','remote',to_jsonb(cur)||jsonb_build_object('needs',(select coalesce(jsonb_agg(need_category),'[]') from survey_needs where survey_id=rec)));
  end if;
 elsif kind<>'CREATE' then return '{"status":"validation_error","message":"record not found"}';
 end if;
 if kind='DELETE' then
  update surveys set deleted_at=now(),updated_at=now(),server_version=server_version+1,change_seq=nextval('survey_change_seq') where id=rec returning server_version into ver;
 else
  r:=jsonb_populate_record(cur,d);
  r.id:=rec; r.workspace_id:=ws; r.created_by:=coalesce(cur.created_by,uid); r.server_version:=coalesce(cur.server_version,0)+1;
  r.change_seq:=nextval('survey_change_seq'); r.created_at:=coalesce(cur.created_at,now()); r.updated_at:=now(); r.deleted_at:=null;
  if coalesce(jsonb_array_length(d->'needs'),0)=0 then return '{"status":"validation_error","message":"needs required"}'; end if;
  -- delete and reinsert is atomic here; needs are rewritten below
  delete from surveys where id=rec;
  insert into surveys select (r).*;
  insert into survey_needs(survey_id,need_category) select rec,jsonb_array_elements_text(d->'needs');
  ver:=r.server_version;
 end if;
 insert into sync_logs(id,workspace_id,user_id,record_id,device_id,operation,status,server_version) values(oid,ws,uid,rec,dev,kind,'success',ver);
 insert into audit_logs(workspace_id,user_id,entity_type,entity_id,action) values(ws,uid,'survey',rec,kind);
 return jsonb_build_object('status','success','server_version',ver);
exception
 when integrity_constraint_violation or data_exception then return jsonb_build_object('status','validation_error','message',sqlerrm);
end $$;

create or replace function public.sync_pull(ws uuid, since bigint) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if role_in(ws) is null then raise exception 'unauthorized'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(s)||jsonb_build_object('needs',(select coalesce(jsonb_agg(need_category),'[]') from survey_needs n where n.survey_id=s.id)) order by s.change_seq),'[]')
  from (select * from surveys where workspace_id=ws and change_seq>since order by change_seq limit 200) s);
end $$;
revoke execute on function public.sync_apply(jsonb), public.sync_pull(uuid,bigint), public.create_workspace(text), public.role_in(uuid) from public, anon;
grant execute on function public.sync_apply(jsonb), public.sync_pull(uuid,bigint), public.create_workspace(text), public.role_in(uuid) to authenticated, service_role;