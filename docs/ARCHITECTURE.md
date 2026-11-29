# Papur — Architecture

**Status:** Approved initial architecture (Post-EGM Review v2)  
**Scope:** P0 MVP  
**Architecture style:** Static SPA + Stateless Serverless AI Relay + Client-Side WASM Compiler  
**Primary constraint:** Keep Papur infrastructure and operating costs at **₹0**. Vercel Free hosts the frontend and stateless AI relay; Supabase Free provides auth, metadata, and source storage; LaTeX compiles in the user's browser via WebAssembly; AI usage is paid directly by each user through their own session key.

---

## 1. Problem Statement & Goals

### Problem Statement

Papur needs to deliver a multi-file LaTeX editor, on-demand PDF compilation, cloud project persistence, and a project-aware AI assistant that supports Gemini, OpenAI, and third-party OpenAI-compatible APIs—without incurring server or AI inference costs for Papur.

### Architectural Goals

1. **Zero-cost hosted operation:** Run the P0 stack on free tiers (Vercel Free + Supabase Free) without a separate compiler host.
2. **Full third-party AI compatibility:** Route AI requests through a stateless serverless relay so OpenAI-compatible endpoints work without browser CORS failures, while never storing or logging user API keys.
3. **Client-side compilation with zero unnecessary storage:** Compile LaTeX in the browser via WebAssembly (WASM) and render/download the resulting PDF from browser memory.
4. **Strict data isolation:** Enforce per-user ownership in PostgreSQL and Storage using Supabase Row Level Security (RLS), with no `service_role` key in browser or normal API paths.

---

## 2. Approved technology stack

| Area | Choice | Why |
|---|---|---|
| Frontend | React + TypeScript + Vite | Fast development of a browser-based workspace and static bundle deployment on Vercel Free. |
| Styling | Tailwind CSS | Build and adjust the interface quickly. |
| LaTeX editor | CodeMirror 6 | Modular editor with LaTeX syntax highlighting and a smaller bundle footprint than Monaco. |
| PDF preview | PDF.js | Render compiled PDFs directly from browser memory (`Blob` URL). |
| LaTeX compiler | SwiftLaTeX PDFTeX Web Worker | Compiles projects in the browser using a TeX Live 2020 package mirror aligned with its bundled format. |
| Authentication | Supabase Auth | Email/password and Google sign-in without running a custom auth service. |
| Database | Supabase PostgreSQL + RLS | Store users' project and file metadata with row-level ownership enforcement. |
| File storage | Supabase Storage (private bucket) | Store `.tex` source files and image assets; does not store compiled PDFs in P0. |
| AI relay | Vercel Serverless Function (`POST /api/ai`) | Single stateless HTTPS endpoint using Gemini SDK + OpenAI SDK so third-party OpenAI-compatible APIs work without browser CORS errors. |

### Architecture principle

Keep P0 to **one static React app + one stateless `/api/ai` serverless function on Vercel + one Supabase Free project**. LaTeX compiles in the browser without a separate server or billing account.

---

## 3. System overview

```mermaid
flowchart LR
    U[User's browser]

    subgraph Browser[React SPA on Vercel]
        UI[Workspace UI]
        ED[CodeMirror 6 editor]
        AI[AI assistant & diff review]
        WASM[SwiftLaTeX WASM\nWeb Worker]
        PDF[PDF.js preview]
    end

    subgraph VercelAPI[Vercel Serverless]
        RELAY["POST /api/ai\n(Stateless AI relay + SSRF guard)"]
    end

    subgraph Supabase[Supabase Free project]
        AUTH[Supabase Auth]
        DB[(PostgreSQL + RLS\nproject & file metadata)]
        STORE[(Private Storage\n.tex & image assets)]
    end

    PROVIDERS[Gemini / OpenAI /\nOpenAI-compatible APIs]

    U --> UI
    UI --> ED
    UI --> AI
    UI --> WASM
    WASM -->|In-memory PDF Blob + log| PDF
    WASM -->|Build errors| AI

    UI <-->|Auth session| AUTH
    UI <-->|Direct CRUD via RLS| DB
    UI <-->|Direct file upload/download via RLS| STORE

    AI -->|HTTPS: prompt, bounded context, session key| RELAY
    RELAY -->|HTTPS: normalized request| PROVIDERS
```

**What lives where**

- **Browser (React SPA):** editor state, autosave, file tree, AI chat & diff review, SHA-256 hash conflict check, WASM LaTeX compilation in a Web Worker, and in-memory PDF rendering/download.
- **Vercel Serverless (`POST /api/ai`):** stateless request normalization for Gemini, OpenAI, and OpenAI-compatible APIs, SSRF validation on custom base URLs, and request timeout enforcement. Never touches Supabase, never persists keys, and never logs payloads.
- **Supabase Auth:** sign-in, sign-up, password reset, and JWT session management.
- **Supabase PostgreSQL:** `projects` and `project_files` metadata tables protected by RLS (`owner_id = auth.uid()`).
- **Supabase Storage:** canonical copies of `.tex` source files and uploaded image assets in one private bucket (`papur-projects`). Compiled PDFs are **not** stored in Storage in P0.

---

## 4. Repository structure

```text
papur/
├── api/
│   └── ai.ts                         # Stateless Vercel Serverless Function (AI relay + SSRF guard)
├── src/
│   ├── app/                          # App entry, routes, providers
│   ├── components/                   # Shared UI components
│   ├── features/
│   │   ├── auth/                     # Sign-in, sign-up, password recovery
│   │   ├── projects/                 # Project list, quotas, and file explorer
│   │   ├── editor/                   # CodeMirror 6, autosave, SHA-256 conflict check
│   │   ├── ai-assistant/             # Context loader, chat, diff review, error-fix flow
│   │   ├── compile/                  # WASM LaTeX Web Worker and build log parser
│   │   └── pdf-preview/              # PDF.js in-memory viewer and Download PDF
│   ├── hooks/                        # Shared React hooks
│   ├── lib/                          # Supabase client, AI relay client, hash/graph utils
│   └── styles/                       # Global styles
├── supabase/
│   ├── migrations/                   # SQL schema and RLS policies
│   └── seed.sql                      # Optional local development data
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   └── (other .md files)
├── .env.example
├── vercel.json
└── README.md
```

### Folder rules

- `features/` contains UI and client state for one user-facing feature.
- `api/ai.ts` is the only server-side code in P0 and must remain completely stateless (no database credentials, no file I/O, no secret persistence).
- `supabase/migrations/` is the source of truth for database schema and Row Level Security (RLS) policies.

---

## 5. Data and storage model

### PostgreSQL stores metadata

P0 requires only two core tables (plus Supabase's built-in `auth.users`):

| Table | Main fields | Purpose |
|---|---|---|
| `projects` | `id`, `owner_id`, `name`, `root_file_path`, `created_at`, `updated_at` | One record per user's project (max 10 per user in P0). |
| `project_files` | `id`, `project_id`, `owner_id`, `path`, `name`, `kind`, `mime_type`, `size_bytes`, `content_sha256`, `updated_at` | File/folder tree, metadata, and SHA-256 hash for optimistic concurrency. |

> **Note on `builds` table:** Compiled PDFs are returned to browser memory and are not persisted to Storage, so a `builds` table is not required for P0.

### Supabase Storage stores source files and images

Use one private bucket (`papur-projects`) with object paths following:

```text
{user_id}/{project_id}/source/main.tex
{user_id}/{project_id}/source/sections/introduction.tex
{user_id}/{project_id}/source/assets/diagram.png
```

### Write ordering & consistency (Storage vs. PostgreSQL)

To prevent orphaned database records pointing to missing Storage objects:

1. **Create / Update file:** Upload the file bytes to Supabase Storage **first**. Only after Storage upload succeeds, upsert the `project_files` row in PostgreSQL (including `size_bytes` and `content_sha256`). If the DB upsert fails, perform a best-effort delete of the newly uploaded Storage object.
2. **Delete file / folder:** Delete the `project_files` row(s) in PostgreSQL first (authoritative), then delete the corresponding Storage object(s) (best-effort; any orphaned objects can be cleaned up safely).

### Ownership, RLS & P0 Quotas

- Every `projects` and `project_files` row has `owner_id = auth.uid()` enforced by RLS on `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
- Storage policies verify that the first path segment matches `auth.uid()::text`.
- **Never** include the Supabase `service_role` key in frontend code or `api/ai.ts`.
- **P0 Quotas (enforced in UI and DB constraints/checks where applicable):**
  - Max single file size: **5 MB**
  - Max total project size: **25 MB**
  - Max projects per user: **10**

---

## 6. Important request flow: AI proposes an edit

```mermaid
sequenceDiagram
    actor User
    participant Web as React SPA
    participant SB as Supabase DB/Storage
    participant Relay as POST /api/ai (Vercel)
    participant AI as Selected AI provider

    User->>Web: Ask for a change (or click "Ask AI to fix" on build error)
    Web->>Web: Pause autosave for target file; compute base SHA-256
    Web->>Web: Gather active file + \input/\include/\bibliography (<= 100 KB, <= 10 files)
    Web->>Relay: HTTPS POST (provider, baseUrl, model, sessionKey, prompt, context)
    Relay->>Relay: Validate URL (HTTPS, no private/loopback IPs) & timeout
    Relay->>AI: Normalized provider request
    AI-->>Relay: Proposed edit(s)
    Relay-->>Web: Suggestion payload (no key/content logged)
    Web-->>User: Show per-file diff; original file untouched
    User->>Web: Accept or Reject
    alt Accept
        Web->>SB: Check current content_sha256 == base_hash
        alt Hash matches
            Web->>SB: Upload updated file to Storage, then update project_files row
            SB-->>Web: Save successful
            Web-->>User: Update editor & resume autosave
        else File changed since suggestion
            Web-->>User: Conflict warning; prompt user to re-generate
        end
    else Reject
        Web-->>User: Discard diff; resume autosave; file unchanged
    end
```

### Rules for AI edits and context

1. **AI never silently edits saved files.** It returns a proposal.
2. **Context discovery:** Start with the active `.tex` file, parse `\input{...}`, `\include{...}`, and `\bibliography{...}` directives to include referenced text files, and optionally include user-selected files. Cap total context at **100 KB** (`MAX_PROJECT_CONTEXT_BYTES = 102400`) and **10 files**. Warn the user if truncated.
3. **Autosave & conflict detection:** Autosave (2s debounce) pauses on a file while an AI diff is open for it. Before applying, the client compares the file's current **SHA-256 hash** against `base_hash`. If they differ, the apply is blocked so newer manual edits are never overwritten.
4. **Multi-file atomicity:** Multi-file proposals list every affected file before applying. If any file write fails, prior writes in that batch are rolled back and the assistant does not report success.
5. **Session-only API keys:** Kept in React memory only. Sent over HTTPS to `/api/ai` per request; never persisted in Postgres, Storage, `localStorage`, or logs.

---

## 7. Important request flow: browser WASM compilation

1. User clicks **Compile** (compilation never runs automatically on keystroke).
2. The frontend loads current project files and image assets into the WASM engine's in-memory filesystem in a Web Worker.
3. The bundled SwiftLaTeX PDFTeX engine compiles the configured root file using the TeX Live 2020 package mirror, keeping package versions compatible with its bundled format.
4. **On success:** The worker returns PDF bytes to the browser for preview and download. Nothing is uploaded to Supabase Storage.
5. **On failure:** The worker returns compiler diagnostics to the Build Output panel; the previous in-memory PDF preview remains available.

---

## 8. API surface for P0

There is only **one** custom backend endpoint in P0; all project, file, and auth operations use the Supabase JS client directly under RLS.

| Path | Operations | Auth / Enforcement |
|---|---|---|
| **Supabase Auth & Client** | Sign up, sign in, sign out, `projects` CRUD, `project_files` CRUD, Storage upload/download | Supabase JWT + PostgreSQL RLS + Storage bucket policies (`owner_id = auth.uid()`). |
| **`POST /api/ai`** | Stateless relay to Gemini, OpenAI, or OpenAI-compatible HTTPS endpoints (plus `test-connection` mode) | Validates Supabase JWT (to prevent unauthenticated proxy abuse), validates target `baseUrl` (SSRF guard), forwards user's session API key, enforces 60s timeout. |

---

## 9. Alternatives Considered

| Area | Chosen | Rejected Alternative & Rationale |
|---|---|---|
| **AI Invocation** | Stateless Vercel `/api/ai` relay | **Direct browser-to-AI calls:** Many third-party OpenAI-compatible endpoints do not send CORS headers, which breaks third-party provider support. **Full Express server:** Unnecessary server maintenance and cost when only one stateless endpoint is needed. |
| **LaTeX Compilation** | Browser WASM Web Worker | **Dockerized TeX Live:** Rejected because it requires a multi-gigabyte download and separate compute resources. **Third-party compile API:** Rejected because project source would be sent to another provider and may incur per-compile cost. |
| **Compiled PDF Persistence** | Browser memory (`Blob` URL) only | **Uploading `latest.pdf` to Supabase Storage:** Consumes Storage/egress quotas unnecessarily on every compile and adds DB-vs-Storage sync complexity. |
| **Auth, DB & Storage** | Supabase Free | **Firebase Spark:** Blocks outbound Cloud Function networking and lacks SQL RLS. **Self-hosted Postgres:** Violates ₹0 hosting goal. |
| **API Key Storage** | Session memory only | **Encrypted `localStorage` / DB storage:** Adds key-management and passphrase UX complexity for P0; session memory keeps zero persistent secret footprint. |

---

## 10. Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| **SSRF on `/api/ai` custom `baseUrl`** | High | Require `https://`, resolve/check target IP before connecting, block loopback (`127.0.0.0/8`, `::1`), private (`10/8`, `172.16/12`, `192.168/16`, `fc00::/7`), and link-local/metadata (`169.254.0.0/16`) ranges, and disable redirects. |
| **Unauthenticated abuse of `/api/ai`** | Medium | Require a valid Supabase user JWT on `POST /api/ai` and apply per-user/IP rate limiting at the edge. |
| **WASM package incompatibility or tab OOM** | High | Keep the bundled format and TeX package mirror on the same release; enforce the 25 MB project size cap and show compiler errors and timeouts clearly. |
| **Vercel Serverless timeout on slow AI responses** | Medium | Enforce a 60s timeout (or use streaming responses from `/api/ai` to keep connections alive within Vercel Free limits). |
| **Supabase Free inactivity pause** | Low | Document in README/settings; Free tier pauses after 7 days of inactivity and wakes on request. |

---

## 11. Configuration and secrets

Frontend (`VITE_` — public, bundled into browser):

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Vercel Serverless (`api/ai.ts` — server-side only, never exposed to browser):

```text
SUPABASE_URL=
SUPABASE_ANON_KEY=
AI_REQUEST_TIMEOUT_MS=60000
```

Rules:

- Never put AI provider keys, database passwords, or Supabase `service_role` keys in environment variables or frontend code.
- `api/ai.ts` must never log `Authorization` headers, user API keys, document contents, or AI responses.

---

## 12. Boundaries: what may call what

| From | May call | Must not do |
|---|---|---|
| React UI | Supabase Auth; RLS-protected DB/Storage; `POST /api/ai`; WASM Web Worker | Use `service_role` key or bypass RLS. |
| WASM Web Worker | In-memory project files; static TeX package mirror | Access AI keys or persist project files/PDFs. |
| `POST /api/ai` | External Gemini / OpenAI / validated HTTPS OpenAI-compatible APIs | Access Supabase Storage/DB, persist API keys, or connect to private/internal IP ranges. |
| Supabase RLS | Enforces `owner_id = auth.uid()` | Rely on frontend checks for authorization. |

---

## 13. Explicitly out of scope for P0

- Server-side LaTeX compilation infrastructure.
- Persisting compiled PDFs in Supabase Storage or maintaining a `builds` history table.
- Real-time collaboration, version history, ZIP import/export, `.bib` bibliography compilation (P1), SVG compilation (P1), and persistent encrypted AI key storage.

---

## 14. First implementation order

1. Validate the browser WASM compiler with multi-file projects, images, and common packages.
2. Set up React + Vite + Tailwind + CodeMirror 6 + PDF.js + Vercel `api/ai.ts` scaffold.
3. Create Supabase schema (`projects`, `project_files`), migrations, private Storage bucket, and RLS policies.
4. Implement Supabase Auth (email/password + Google) and projects dashboard (with 10-project cap).
5. Implement file explorer, CodeMirror 6 editor, image upload (5 MB/file, 25 MB/project), and 2s debounced autosave with `content_sha256`.
6. Connect the WASM compiler, PDF.js in-memory preview, **Download PDF**, and structured error output.
7. Implement `POST /api/ai` (with SSRF guard, JWT check, Gemini + OpenAI + OpenAI-compatible support) and AI settings with **Test connection**.
8. Implement bounded project-context loader, **Ask AI to fix** error flow, per-file diff review, and SHA-256 conflict-checked apply.
