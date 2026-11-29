# Papur — Security Requirements and Review

**Status:** Security baseline for P0 (Post-EGM Review v2)  
**Review date:** 28 November 2026  
**Related specs:** [PRD.md](./PRD.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE.md](./DATABASE.md)  
**Scope:** Papur React SPA, browser-based TeX Live WASM compiler, stateless `POST /api/ai` serverless relay (Vercel Free), Supabase Auth/Postgres/Storage, and external AI providers.

> **Security gate:** Security is a P0 implementation requirement. Server-side authorization (RLS + JWT validation), secret handling, upload validation, SSRF protection, and failure handling must be implemented and tested alongside each feature.

---

## 1. Goals, Non-Goals & Threat Model

### Security Goals & Non-Goals

- **Goals:** Isolate every user's projects and assets via Supabase RLS; keep user AI keys out of persistent storage and logs; prevent SSRF on `POST /api/ai`; prevent XSS/injection from untrusted `.tex`, filenames, and AI responses.
- **Non-Goals (P0):** Multi-user sharing/ACLs, encrypted server-side AI key vaults, and SVG active-XML rendering (deferred to P1).

### Primary Threats & Trust Boundaries

Papur stores users' unpublished research and processes untrusted user/AI text.

1. **Browser (React SPA and WASM worker):** User-controlled and inspectable. Client-side checks are for UX only. The Web Worker compiles project files locally in browser memory; no compiler server receives project files or the Supabase access token.
2. **Static TeX package mirror:** The browser engine downloads required packages from the configured TeX Live 2020 mirror. The mirror is an external dependency, and package availability or download failures can prevent compilation.
3. **Vercel Serverless (`POST /api/ai`):** Stateless relay boundary. Validates the user's Supabase JWT, enforces HTTPS/SSRF rules on custom `baseUrl` targets, forwards the session API key, and logs nothing sensitive.
4. **Supabase (Auth, Postgres RLS, Private Storage):** Authoritative data isolation boundary. RLS and Storage policies enforce `owner_id = auth.uid()` on every request; no compiler service or service-role key is involved.
5. **AI provider:** External processor. Project context sent to it leaves Papur's infrastructure; provider responses are untrusted input.

---

## 2. Data held and sensitivity classification

| Data | Examples | Sensitivity | Required controls |
|---|---|---|---|
| Account identity | Supabase user ID, email, OAuth identity | High | Supabase Auth; no public profile enumeration; UUID-based ownership. |
| Session credentials | Access/refresh tokens | Critical | Supabase-managed session handling; TLS; no custom `localStorage` copies or logging. |
| Research content | `.tex` drafts, equations, text | Critical / confidential | Private Storage; RLS; no public URLs; bounded context sent to AI. |
| Uploaded assets | PNG, JPG/JPEG images | High / confidential | Private Storage; magic-byte/MIME validation; 5 MB/file limit. |
| Compiled output | PDFs and compiler logs | High / confidential | Held in browser memory only in P0; logs escaped on render. |
| AI credentials | Gemini/OpenAI/custom API keys | Critical | Browser memory only in P0; HTTPS to `/api/ai`; never persisted or logged. |
| AI prompts/responses | User prompts, bounded context, diffs | High / confidential | 100 KB / 10-file cap; never logged; responses treated as untrusted text. |

---

## 3. Roles and permissions

P0 has one application role: **authenticated project owner**. Supabase's `anon` role has all table privileges revoked.

| Actor | Allowed | Forbidden |
|---|---|---|
| Unauthenticated visitor | Load public app shell, sign up, sign in, password recovery | Read/write `projects`, `project_files`, or Storage objects; call `POST /api/ai`. |
| Authenticated user | CRUD own `projects` (max 10) and `project_files` (max 25 MB/project); call `POST /api/ai` with own session key; compile current project files locally in the browser | Access another user's IDs or Storage prefixes; bypass AI diff approval. |
| WASM worker | Compile browser-provided source and assets in memory; fetch TeX packages from the configured static mirror | Access AI keys; persist source or PDFs; receive Supabase credentials. |
| AI provider | Receive bounded context for one request; return proposed diff | Direct DB/Storage access; silent file modification. |

---

## 4. Authentication and session rules

- Use Supabase Auth for email/password and Google OAuth; never implement custom password storage or token issuance.
- Derive actor identity exclusively from the verified Supabase JWT (`auth.uid()`), never from a request-supplied `owner_id`.
- Use HTTPS for all deployed traffic and configure exact production OAuth redirect URLs (no wildcards).
- On sign-out, clear in-memory AI keys and transient AI proposals immediately.
- **Destructive account actions:** Require recent re-authentication (JWT `iat` within **15 minutes**) before account deletion. Because `auth.admin.deleteUser()` requires privileged credentials, account deletion must run in a dedicated, isolated server-side admin function that verifies the caller's JWT and freshness window and deletes Storage objects before deleting the Auth user. Neither the React SPA nor `POST /api/ai` holds a `service_role` key.

---

## 5. Secrets handling

1. AI keys remain in **browser memory only** for the active session and are sent over HTTPS to `POST /api/ai` per request.
2. `POST /api/ai` must never persist or log `Authorization` headers, API keys, prompts, `.tex` contents, or AI responses, and must redact keys from error responses.
3. Never put a `service_role` key, database password, or OAuth secret in `VITE_` variables, frontend code, or `api/ai.ts`.
4. Commit `.env.example` with placeholders only; ignore `.env` and `.env.*` in Git.
5. The WASM compiler receives only source files and assets in browser memory; it has no Supabase credentials or AI keys.

---

## 6. Input validation, SSRF & AI safeguards

Validate all inputs on `POST /api/ai` (using Zod or equivalent strict schema) and enforce DB/Storage constraints on all project mutations:

| Input | Required validation |
|---|---|
| Relative file path | POSIX path, max 240 chars; reject `/`, `..`, `.`, empty segments, NUL, and `\` (enforced in SQL `CHECK` constraints). |
| Browser compilation | Run the compiler in a Web Worker; validate safe project-relative file paths and project size before writing files into the in-memory filesystem; enforce a 300-second client timeout. |
| Image uploads | Allow-list **PNG and JPG/JPEG** only in P0 (reject SVG until P1 sanitization); verify file magic bytes, not just extension/browser MIME. |
| AI provider | Allow-list: `gemini`, `openai`, `openai-compatible`. |
| Custom `baseUrl` (`openai-compatible`) | **SSRF guard:** Require `https://`; resolve DNS and verify the target IP before connecting; reject loopback (`127.0.0.0/8`, `::1`), private (`10/8`, `172.16/12`, `192.168/16`, `fc00::/7`), link-local/metadata (`169.254.0.0/16`, `fe80::/10`), and IPv4-mapped IPv6 (`::ffff:0:0/96`) addresses; disable HTTP redirects. |
| AI prompt & context | Prompt max 20,000 chars; project context max **100 KB / 10 files**; treat project text as untrusted data (prompt-injection defense). |
| AI proposal apply | Display per-file diff; require explicit user approval; enforce **atomic compare-and-swap** (`WHERE content_sha256 = $expected_sha256`) so stale proposals cannot overwrite newer edits. |
| Compiler output / logs | Escape control sequences and HTML before rendering in the Build Output panel. |

---

## 7. P0 Limits & Rate Controls

Aligned across [PRD.md](./PRD.md), [ARCHITECTURE.md](./ARCHITECTURE.md), and [DATABASE.md](./DATABASE.md):

| Resource / Operation | P0 Limit |
|---|---|
| Max projects per user | 10 (enforced in RLS `INSERT` policy) |
| Max single file upload | 5 MB (enforced in UI + SQL `CHECK`) |
| Max total project size | 25 MB (enforced in UI + RLS `INSERT` policy) |
| Max file path length | 240 characters |
| AI context per request | 100 KB / 10 files |
| `POST /api/ai` timeout | 60 seconds |
| `POST /api/ai` rate limit | Best-effort per-edge-instance limit (e.g., 10 req/min/user); accepted P0 trade-off for stateless Vercel Free hosting (upgrade to shared Postgres/KV limiter before scaling). |

---

## 8. Alternatives Considered

| Security Area | Chosen (P0) | Rejected Alternative & Rationale |
|---|---|---|
| **AI key storage** | **Browser memory only** | **Server-side encrypted vault:** Avoids key-management complexity and holding user secrets on Papur infrastructure in P0. |
| **Custom OpenAI-compatible URLs** | **Supported via `/api/ai` with strict SSRF guard** | **Restricting P0 to Gemini/OpenAI only:** Rejected because full third-party OpenAI-compatible API support is a core P0 goal. |
| **LaTeX compilation** | **Browser WASM Web Worker** | **Dockerized TeX Live:** Rejected because it requires a multi-gigabyte download and separate compute resources. |
| **Rate limiting** | **Best-effort edge/serverless limiting** | **Postgres-backed rate-limit table:** Avoids extra DB writes on every AI call in P0; accepted trade-off on Vercel Free. |

---

## 9. Dependency, build & pre-merge checklist

- Use lockfiles (`package-lock.json` / `pnpm-lock.yaml`) with deterministic CI installs (`npm ci`), dependency vulnerability scanning on PRs, and SHA-pinned GitHub Actions.
- **Pre-merge gate (enforced via PR checklist & CI):**
  - [ ] RLS and Storage policies pass two-user isolation tests (User A cannot read/write/delete User B's rows or objects).
  - [ ] No `service_role` key, AI key, or secret appears in `VITE_` vars, `api/ai.ts`, or logs.
  - [ ] `POST /api/ai` validates Supabase JWT and enforces HTTPS + private/loopback/link-local IP blocking with redirects disabled.
  - [ ] File uploads validate magic bytes, 5 MB/file, and 25 MB/project limits; SVG is rejected in P0.
  - [ ] AI edits require diff approval and `content_sha256` compare-and-swap before saving.

---

## 10. References

- [OWASP Top 10:2025](https://top10.owasp.org/2025/)
- [OWASP Top 10:2025 Categories](https://top10.owasp.org/2025/0x00_2025-Introduction/)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
