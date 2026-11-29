-- Papur P0 initial schema (v2 — aligned with Browser WASM compile + Vercel /api/ai + Supabase Free)
-- Apply with Supabase CLI. All user-owned records are scoped to auth.uid().
-- Project source files (.tex, images) live in the private Storage bucket, not in PostgreSQL.
-- Compiled PDFs live in browser memory only in P0 (no builds table or PDF Storage objects).

create table public.projects (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null references auth.users(id) on delete cascade,
    name text not null,
    root_file_path text not null default 'main.tex',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint projects_name_nonempty
        check (char_length(btrim(name)) between 1 and 100),
    constraint projects_root_path_safe
        check (
            root_file_path <> ''
            and char_length(root_file_path) <= 240
            and root_file_path !~ '(^/|//|(^|/)\.\.?(/|$))'
            and position(E'\\' in root_file_path) = 0
        ),
    constraint projects_id_owner_unique unique (id, owner_id)
);

create table public.project_files (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null,
    owner_id uuid not null,
    path text not null,
    name text generated always as (regexp_replace(path, '^.*/', '')) stored,
    kind text not null,
    mime_type text,
    size_bytes bigint,
    storage_path text,
    content_sha256 text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint project_files_project_owner_fk
        foreign key (project_id, owner_id)
        references public.projects (id, owner_id)
        on delete cascade,

    constraint project_files_kind_valid
        check (kind in ('file', 'folder')),

    constraint project_files_path_safe
        check (
            path <> ''
            and char_length(path) <= 240
            and path !~ '(^/|//|(^|/)\.\.?(/|$))'
            and position(E'\\' in path) = 0
        ),

    constraint project_files_name_valid
        check (
            name <> ''
            and name !~ '[/\\]'
        ),

    constraint project_files_kind_fields_valid
        check (
            (
                kind = 'folder'
                and mime_type is null
                and size_bytes is null
                and storage_path is null
                and content_sha256 is null
            )
            or
            (
                kind = 'file'
                and mime_type is not null
                and size_bytes is not null
                and size_bytes >= 0
                and size_bytes <= 5242880 -- 5 MB max single file in P0
                and storage_path is not null
                and content_sha256 is not null
                and content_sha256 ~ '^[0-9a-f]{64}$'
                and storage_path =
                    owner_id::text || '/' || project_id::text || '/source/' || path
            )
        ),

    constraint project_files_project_path_unique unique (project_id, path),
    constraint project_files_project_id_unique unique (project_id, id)
);

-- Indexes for P0 access patterns.
create index projects_owner_updated_idx
    on public.projects (owner_id, updated_at desc);

create index project_files_owner_project_idx
    on public.project_files (owner_id, project_id);

-- Keep updated_at consistent for metadata updates.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create trigger project_files_set_updated_at
before update on public.project_files
for each row execute function public.set_updated_at();

-- Enable RLS on every application table.
alter table public.projects enable row level security;
alter table public.project_files enable row level security;

-- Do not expose these tables to unauthenticated users.
revoke all on public.projects from anon;
revoke all on public.project_files from anon;

grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.project_files to authenticated;

-- PROJECTS: a user can access only projects they own.
-- P0 quota: max 10 projects per user enforced on insert.
create policy "projects_select_own"
on public.projects
for select
to authenticated
using (owner_id = (select auth.uid()));

-- Security definer helper avoids RLS infinite recursion: the INSERT policy
-- subquery would otherwise re-enter the SELECT policy on the same table.
create or replace function public.count_own_projects()
returns bigint
language sql
security definer
stable
set search_path = ''
as $$
  select count(*) from public.projects where owner_id = (select auth.uid());
$$;

create policy "projects_insert_own"
on public.projects
for insert
to authenticated
with check (
    owner_id = (select auth.uid())
    and public.count_own_projects() < 10
);

create policy "projects_update_own"
on public.projects
for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "projects_delete_own"
on public.projects
for delete
to authenticated
using (owner_id = (select auth.uid()));

-- PROJECT_FILES: ownership is also enforced by the composite FK to projects.
-- P0 quota: max 25 MB (26214400 bytes) total file size per project.
create policy "project_files_select_own"
on public.project_files
for select
to authenticated
using (owner_id = (select auth.uid()));

-- Security definer helper for per-project size quota check.
create or replace function public.sum_project_files_bytes(p_project_id uuid)
returns bigint
language sql
security definer
stable
set search_path = ''
as $$
  select coalesce(sum(size_bytes), 0)
  from public.project_files
  where project_id = p_project_id
    and kind = 'file';
$$;

create policy "project_files_insert_own"
on public.project_files
for insert
to authenticated
with check (
    owner_id = (select auth.uid())
    and (
        kind = 'folder'
        or public.sum_project_files_bytes(project_id) + size_bytes <= 26214400
    )
);

create policy "project_files_update_own"
on public.project_files
for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "project_files_delete_own"
on public.project_files
for delete
to authenticated
using (owner_id = (select auth.uid()));

-- Private object bucket. The object key convention is:
-- {user_id}/{project_id}/source/{relative_path}
insert into storage.buckets (id, name, public)
values ('papur-projects', 'papur-projects', false)
on conflict (id) do update
set public = false;

-- Storage RLS checks both the user prefix and actual project ownership.
create policy "papur_storage_select_own"
on storage.objects
for select
to authenticated
using (
    bucket_id = 'papur-projects'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[2]
          and p.owner_id = (select auth.uid())
    )
);

create policy "papur_storage_insert_own"
on storage.objects
for insert
to authenticated
with check (
    bucket_id = 'papur-projects'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[2]
          and p.owner_id = (select auth.uid())
    )
);

create policy "papur_storage_update_own"
on storage.objects
for update
to authenticated
using (
    bucket_id = 'papur-projects'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[2]
          and p.owner_id = (select auth.uid())
    )
)
with check (
    bucket_id = 'papur-projects'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[2]
          and p.owner_id = (select auth.uid())
    )
);

create policy "papur_storage_delete_own"
on storage.objects
for delete
to authenticated
using (
    bucket_id = 'papur-projects'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[2]
          and p.owner_id = (select auth.uid())
    )
);
