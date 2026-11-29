# Papur — Database Design

**Status:** Proposed P0 schema (Post-EGM Review v2)  
**Database:** Supabase PostgreSQL  
**File storage:** Supabase Storage  
**Related specs:** [PRD.md](./PRD.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [initial_schema.sql](./initial_schema.sql)  
**Scope:** Only the tables required for the five P0 features in [PRD.md](./PRD.md).

## 1. Design decisions

1. **Supabase Auth owns user identity.** Do not create a second `users` table or duplicate email/password data.
2. **PostgreSQL stores metadata; Storage stores source bytes.** Project `.tex` files and image assets live in Supabase Storage.
3. **No `builds` table or stored PDFs in P0.** Compilation runs in the user's browser via WebAssembly ([ARCHITECTURE.md](./ARCHITECTURE.md)), and compiled PDFs stay in browser memory (`Blob` URL) rather than consuming Storage or database rows.
4. **Every project belongs to one user.** Collaboration and shared ownership are not part of P0.
5. **Every application table is protected by RLS.** The frontend uses the user's Supabase session; it never receives a `service_role` key.
6. **AI provider keys and chat history are not persisted.** Keys stay in browser memory for the active session, and AI suggestions are transient until accepted into a project file.

This keeps the P0 schema to **two application tables** (`projects`, `project_files`) plus Supabase's `auth.users` and `storage.objects`.

## 2. Entities and relationships

```mermaid
erDiagram
    AUTH_USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ PROJECT_FILES : contains

    AUTH_USERS {
        uuid id PK
    }
    PROJECTS {
        uuid id PK
        uuid owner_id FK
        text name
        text root_file_path
    }
    PROJECT_FILES {
        uuid id PK
        uuid project_id FK
        uuid owner_id FK
        text path
        text name
        text kind
        text storage_path
        text content_sha256
    }
```

### Relationship rules

- `auth.users (1) → projects (many)`: one account can own up to 10 projects in P0.
- `projects (1) → project_files (many)`: a project contains file and optional folder entries.
- Deleting a project cascades to its `project_files` metadata rows.
- Deleting an Auth user cascades to their `projects` and, through them, `project_files`.

`owner_id` is intentionally repeated on `project_files` and paired with a composite foreign key `(project_id, owner_id) REFERENCES projects(id, owner_id)` so RLS policies evaluate `owner_id = auth.uid()` directly without a join. `projects.owner_id` is treated as immutable after creation.

## 3. Naming conventions

| Item | Convention | Example |
|---|---|---|
| Tables | Plural, `snake_case` | `project_files` |
| Columns | `snake_case` | `owner_id`, `updated_at` |
| Primary keys | `id` | `projects.id` |
| Foreign keys | `<referenced_entity>_id` | `project_id`, `owner_id` |
| Timestamps | `_at`, UTC `timestamptz` | `created_at` |
| Indexes | `<table>_<purpose>_idx` | `projects_owner_updated_idx` |
| Constraints | `<table>_<rule>` | `project_files_path_safe` |
| RLS policies | `<table>_<operation>_own` | `projects_select_own` |
| Storage bucket | lowercase kebab-case | `papur-projects` |
| Storage object keys | `{user_id}/{project_id}/source/{path}` | `uid/project-id/source/main.tex` |

## 4. Tables

`auth.users` and `storage.objects` are Supabase-managed tables.

### 4.1 `projects`

One row per user-created LaTeX project.

| Column | PostgreSQL type | Nullable? | Default / constraint | Notes |
|---|---|---:|---|---|
| `id` | `uuid` | No | `gen_random_uuid()`, PK | Project identifier. |
| `owner_id` | `uuid` | No | FK → `auth.users.id`, `ON DELETE CASCADE` | Immutable owning user. |
| `name` | `text` | No | Trimmed length 1–100 | Project display name. |
| `root_file_path` | `text` | No | `'main.tex'`, max 240 chars | Relative path of the root `.tex` file. |
| `created_at` | `timestamptz` | No | `now()` | Creation time. |
| `updated_at` | `timestamptz` | No | `now()`; update trigger | Updated on metadata changes. |

**Root file behavior:** If the file referenced by `root_file_path` is renamed or deleted, the UI clears or flags the stale path and prompts the user to select a valid `.tex` file before compiling.

### 4.2 `project_files`

One row per file (or optional empty folder) in a project. File bytes live in Supabase Storage.

| Column | PostgreSQL type | Nullable? | Default / constraint | Notes |
|---|---|---:|---|---|
| `id` | `uuid` | No | `gen_random_uuid()`, PK | Entry identifier. |
| `project_id` | `uuid` | No | FK → `projects(id, owner_id)` cascade | Parent project. |
| `owner_id` | `uuid` | No | Must match project owner | Denormalized for direct RLS. |
| `path` | `text` | No | Unique per project; max 240 chars | Project-relative POSIX path, e.g. `sections/methods.tex`. |
| `name` | `text` | No | `GENERATED ALWAYS AS (regexp_replace(path, '^.*/', '')) STORED` | Derived final path segment; cannot drift from `path`. |
| `kind` | `text` | No | Check: `'file'` or `'folder'` | Distinguishes files from optional folder markers. |
| `mime_type` | `text` | Yes (folder) / No (file) | — | Validated MIME type (`text/plain`, `image/png`, `image/jpeg`). |
| `size_bytes` | `bigint` | Yes (folder) / No (file) | `0 <= size_bytes <= 5242880` | 5 MB max single file in P0. |
| `storage_path` | `text` | Yes (folder) / No (file) | `{owner_id}/{project_id}/source/{path}` | Exact private-bucket object key. |
| `content_sha256` | `text` | Yes (folder) / No (file) | `^[0-9a-f]{64}$` | Lowercase SHA-256 hex digest of stored bytes. |
| `created_at` | `timestamptz` | No | `now()` | Creation time. |
| `updated_at` | `timestamptz` | No | `now()`; update trigger | Last update time. |

**Folder row rule:** `kind = 'folder'` rows are **optional** and used only to represent empty folders created by the user. Nested file paths (e.g. `sections/intro.tex`) do not require parent folder rows to exist; the UI constructs the file tree from all `project_files` paths.

## 5. Concurrency & Storage-vs-PostgreSQL Consistency

Because Supabase Storage is outside PostgreSQL transactions, all mutations follow synchronous, deterministic ordering:

1. **Create / Update file (and AI diff apply):**
   - **Optimistic concurrency:** Updates pass the expected prior hash (`WHERE id = $id AND content_sha256 = $expected_sha256`). If 0 rows update, the client aborts and warns the user of a conflicting edit.
   - **Ordering:** Upload new bytes to Storage **first**, then upsert/update `project_files` in PostgreSQL. If the PostgreSQL write fails on a new file, perform a best-effort delete of the uploaded Storage object.
2. **Rename / Move file or folder:**
   - For a file: copy to the new Storage key, update `project_files.path` and `storage_path`, then delete the old Storage key.
   - For a folder prefix: update matching `project_files` rows with `path LIKE prefix || '/%'` and migrate their Storage keys.
3. **Delete file / folder:**
   - Delete `project_files` row(s) in PostgreSQL **first** (authoritative), then delete the corresponding Storage object(s) (best-effort).

## 6. Supabase Storage layout

One **private** bucket named `papur-projects`:

```text
papur-projects/
└── {user_id}/
    └── {project_id}/
        └── source/
            ├── main.tex
            ├── sections/
            │   └── introduction.tex
            └── assets/
                └── figure-1.png
```

## 7. Indexes and access rules

| Index | Definition | Query served |
|---|---|---|
| `projects_owner_updated_idx` | `(owner_id, updated_at DESC)` | Dashboard project list, newest first. |
| `project_files_project_path_unique` | Unique `(project_id, path)` | Load a project's file tree and prevent duplicate paths. |
| `project_files_owner_project_idx` | `(owner_id, project_id)` | Owner-scoped listing and RLS filtering. |

RLS is enabled on `projects` and `project_files` for the `authenticated` role (`anon` has all privileges revoked):
- **Projects:** `owner_id = auth.uid()` on `SELECT`, `INSERT` (enforcing `< 10` projects per user), `UPDATE`, and `DELETE`.
- **Project files:** `owner_id = auth.uid()` on `SELECT`, `INSERT` (enforcing `<= 25 MB` total project size), `UPDATE`, and `DELETE`.
- **Storage (`papur-projects`):** Object path segment 1 must match `auth.uid()::text` and segment 2 must match a `projects.id` owned by `auth.uid()`.

## 8. Alternatives Considered

| Decision | Chosen (P0) | Rejected Alternative & Rationale |
|---|---|---|
| **Source file content storage** | **Supabase Storage** (`project_files` holds metadata) | **Storing `.tex` text in PostgreSQL:** Keeps all project assets (`.tex` + images) in one uniform Storage model and avoids bloating the 500 MB Supabase Free Postgres database. |
| **`owner_id` on `project_files`** | **Denormalized `owner_id` + composite FK** | **Normalizing out `owner_id` and joining `projects` in RLS:** Direct `owner_id = auth.uid()` RLS avoids a join on every file read/write while the composite FK guarantees ownership consistency. |
| **`project_files.name`** | **`GENERATED ALWAYS` stored column** | **Application-supplied `name` + `CHECK`:** Eliminates redundant client writes and path/name sync bugs. |
| **Build state / PDF storage** | **Browser memory only (no `builds` table)** | **Single `builds` row + `latest.pdf` in Storage:** Unnecessary once compilation moved to browser WASM; saves Storage/egress quotas and removes DB-vs-Storage PDF sync failure modes. |

## 9. Risks & Limits

| Risk / Limit | Bound / Mitigation |
|---|---|
| **P0 Quotas** | Max **10 projects/user**, max **5 MB/file**, max **25 MB/project**, max **240 chars** for `path`/`root_file_path`. Enforced in UI, SQL `CHECK` constraints, and RLS `WITH CHECK` policies. |
| **Storage / Postgres split-brain** | Mitigated via Storage-first upload + DB-second upsert, optimistic `content_sha256` compare-and-swap, and DB-first delete. |
| **`projects.owner_id` immutability** | `owner_id` must never be updated after project creation; UI/API never expose `owner_id` mutations. |
| **Account deletion & Storage cleanup** | PostgreSQL `ON DELETE CASCADE` does not delete Storage objects. Deleting a project or account must delete Storage objects under `{user_id}/{project_id}/` via the Storage API first; account deletion (`auth.admin.deleteUser()`) requires an isolated server-side admin context and is not exposed to the browser. |

## 10. Migration process

The SQL source of truth lives in `supabase/migrations/` using timestamp-prefixed filenames (e.g., `20261128000000_initial_schema.sql`, seeded from [initial_schema.sql](./initial_schema.sql)).

- Apply and test migrations locally with two distinct authenticated users before pushing to the remote Supabase project.
- Treat production migrations as forward-only: never edit an already-applied migration; create a new timestamped migration for changes.
