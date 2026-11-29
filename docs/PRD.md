# Papur — Product Requirements Document (PRD)

**Status:** Draft v2 (Post-EGM Review)  
**Date:** 28 November 2026  
**Product:** Papur  
**Category:** AI-native LaTeX writing workspace

---

## 1. Product Overview

Papur is a web-based, AI-assisted LaTeX writing workspace for anyone who works with LaTeX. It combines a multi-file project workspace, a code editor, an integrated PDF preview, and a project-aware AI assistant.

Papur follows an editor-native AI workflow inspired by OpenAI Prism: users work on their paper in a LaTeX-native environment, ask an assistant for help from the same workspace, review proposed diffs, and choose whether to keep or reject them. Users supply their own AI provider API keys rather than Papur funding model inference.

**Product principle:** AI works on the user's actual project files through reviewable change proposals—not by returning disconnected snippets in a separate chat window.

### Product positioning

> Papur helps LaTeX users write, improve, and compile research documents faster by bringing project-aware AI directly into the writing workspace.

---

## 2. Problem

Writing research papers and other long-form documents in LaTeX can be time-consuming, particularly for users who are not highly experienced with LaTeX.

Common sources of friction include:

- Writing and maintaining LaTeX syntax manually.
- Creating equations, tables, figures, captions, and document structures.
- Finding and fixing compilation errors.
- Making consistent edits across a multi-file document.
- Switching between a LaTeX editor, a PDF viewer, file storage, and a separate AI chat.
- Giving an AI assistant enough context about the project's files and structure without manual copy-pasting.

Papur addresses this by combining editing, browser-based compilation, PDF preview, cloud file management, and AI-assisted change proposals in one workspace.

---

## 3. Target Users

### Primary audience

**Anyone who works with LaTeX**, including:

- Students preparing assignments, reports, dissertations, and theses.
- Researchers preparing academic papers and technical documents.
- Engineers, mathematicians, and other technical users writing documents with equations.
- LaTeX users who want AI assistance without moving their project into a separate chat tool.

### Initial user assumptions

- A user has an individual account.
- A user may have multiple projects.
- A project may contain multiple `.tex` files, folders, and image assets.
- A user supplies their own AI provider API key for the active session.
- Collaboration between multiple users is not part of v1.

---

## 4. Goals

1. Let users create and manage multiple LaTeX projects in one cloud-backed account.
2. Provide a practical multi-file LaTeX editor with project file navigation and autosave.
3. Provide an integrated AI assistant that reads relevant project context and proposes reviewable edits.
4. Keep users in control by requiring diff review and explicit approval before any AI change is applied.
5. Let users compile a project on demand in the browser, inspect the resulting PDF, and download it.
6. Allow users to use their own Gemini, OpenAI, or OpenAI-compatible third-party API credentials.
7. Keep Papur hosting free-tier/browser-based; AI inference is paid directly by users through their own session key.

---

## 5. Non-goals (v1)

The following are explicitly outside the first release:

- Real-time multi-user collaboration, shared workspaces, comments, or co-author permissions.
- AI literature search or discovery of papers on the web.
- AI-powered search and question answering over uploaded research PDFs.
- Automatic citation discovery or Zotero integration.
- Git integration.
- Full document version history and restore points.
- Mobile applications or a mobile-first editing experience.
- Voice-based editing.
- A built-in AI model or Papur-funded AI inference.
- Paid plans, subscriptions, or usage-based billing.
- Guaranteed compatibility with every LaTeX package or custom compiler flag; the browser-based engine has a limited TeX Live version and can be affected by package download availability and browser resources.

---

## 6. Product Principles and Interaction Model

Papur reproduces the useful workflow patterns of OpenAI Prism (see Section 13) without copying its proprietary implementation, branding, or internal systems:

1. **One project-aware workspace:** the assistant is embedded in the LaTeX environment and reads relevant project files as context.
2. **Assistant below the active document:** the AI chat panel sits directly below the active `.tex` editor rather than in a detached sidebar or separate window.
3. **Reviewable edits:** the assistant never silently overwrites a document. It returns a structured change proposal identifying the target file and proposed diff. Accepted proposals update the file; rejected proposals leave the original file unchanged.
4. **Targeted assistance:** users can ask for LaTeX generation, writing improvements, or help diagnosing compiler errors.
5. **Compile and verify:** users explicitly trigger compilation and inspect the resulting PDF.

---

## 7. Scope and Feature Priorities

**P0 = required for a usable v1. P1 = valuable next release. P2 = later / optional.**

| Feature | Priority | Description |
|---|---:|---|
| Authentication and user accounts | P0 | Google sign-in and email/password sign-up/sign-in via Supabase Auth. |
| Project and file workspace | P0 | Create multiple projects, navigate folders and files, create/edit multiple `.tex` files, and autosave. |
| LaTeX editor and on-demand PDF compilation | P0 | Edit source, click Compile (browser WASM engine), view the resulting PDF, inspect build errors, and download the PDF. |
| Project-aware AI with reviewable edits | P0 | Configure a user-supplied AI provider (Gemini, OpenAI, or OpenAI-compatible); read bounded project context; propose per-file diffs; accept or reject changes; send compiler errors to AI for suggested fixes. |
| User file and image assets | P0 | Upload and manage PNG/JPG/JPEG images and reference their paths in LaTeX figure markup; include image context when supported by the selected provider. |
| ZIP import/export | P1 | Import an existing LaTeX project archive and export a project with its source and assets. |
| Automated AI log parsing & quick-fixes | P1 | Parse compiler logs automatically into inline editor annotations and one-click fix actions. |
| AI image-to-LaTeX assistance | P1 | Convert an uploaded diagram, equation, or figure into LaTeX/TikZ markup. |
| `.bib` bibliography file support | P1 | Upload, edit, and compile bibliography files with BibTeX/Biber support. |
| SVG asset support | P1 | Sanitize and convert/compile SVG images cleanly in LaTeX builds. |
| More advanced AI writing tools | P1 | Dedicated actions such as proofread, rewrite for academic tone, and improve clarity. |
| Multiple AI provider profiles | P1 | Save multiple provider/model configurations and switch between them. |
| Templates | P2 | Starter templates for common academic formats (IEEE, ACM, Springer, etc.). |
| Version history | P2 | View prior saved states and restore a previous version. |
| Collaboration | P2 | Share projects and support concurrent editing and comments. |
| Literature discovery and PDF RAG | P2 | Search literature and ask questions across uploaded research documents. |

**P0 count: 5.** The five P0 rows above define the v1 release boundary.

---

## 8. Functional Requirements

### 8.1 Authentication

- Users can create an account using email and password.
- Users can sign in with Google.
- Users can sign out and reset forgotten passwords.
- Each user's projects and uploaded assets are private to that account via server-enforced Row Level Security (RLS).
- Authentication uses **Supabase Auth** (Free tier).

### 8.2 Projects and workspace

- A signed-in user can create, rename, open, and delete their own projects (up to **10 projects per user** in P0).
- A user can create multiple `.tex` files and folders within a project, and rename, move, or delete them.
- The editor opens the selected `.tex` file and displays the active project and file name clearly.
- Changes autosave automatically after a short idle debounce (2 seconds) and survive page refreshes.
- Users can upload image assets (**PNG, JPG, JPEG** in P0; max **5 MB per file**, max **25 MB total per project**) and reference them using project-relative paths.

### 8.3 LaTeX editor and compilation

- The editor provides LaTeX syntax highlighting and standard code editing features.
- A project defaults to `main.tex` as its root document, with a project setting to choose a different `.tex` file. If the configured root file is renamed or deleted, the UI clears the stale reference and prompts the user to select a new root `.tex` file before compiling.
- Compilation starts only when the user clicks **Compile** (never automatically on keystroke).
- Compilation runs the current project files in the browser's SwiftLaTeX PDFTeX Web Worker. The bundled engine uses its matching TeX Live 2020 package mirror; source files are not sent to a compiler service.
- The UI displays progress and fails with a clear timeout message after 300 seconds. Browser memory, WASM compatibility, and package download availability can limit successful builds.
- The UI displays compilation progress and success/failure status.
- On success, the generated PDF is rendered in an embedded preview from browser memory and can be downloaded via **Download PDF**. Compiled PDFs are not stored in cloud Storage in P0.
- On failure, the user can inspect structured compiler output (file name, line number, and error/warning message).
- A failed compilation must not erase source files or the last successful in-memory PDF preview for the current session.

### 8.4 AI provider configuration

- Users can configure an API key for:
  - Google Gemini.
  - OpenAI.
  - An OpenAI-compatible third-party provider with a configurable HTTPS base URL and model identifier.
- The UI states clearly that users are responsible for their provider's API usage and charges.
- API keys are kept in **browser memory only** for the active session; they are never persisted to the database, cloud Storage, `localStorage`, project files, prompts, or application logs.
- AI requests are routed through a stateless serverless relay (`POST /api/ai` on Vercel) over HTTPS so third-party and OpenAI-compatible endpoints work without browser CORS failures. The relay forwards the request with the session key and never logs or persists the key or document contents.
- The settings panel provides a **Test connection** action that verifies the provider, model, and key before use.

### 8.5 AI assistant and change review

The assistant must support these v1 tasks:

- Generate LaTeX content from a natural-language request.
- Read bounded project context: the active `.tex` file plus files referenced via `\input`, `\include`, or `\bibliography` (and optional user-selected files), up to **100 KB of text / 10 files per request**. If the project exceeds this cap, the UI warns the user and prioritizes the active file and direct references.
- Edit existing `.tex` content, improve grammar/clarity/academic tone, and generate or modify equations, tables, figures, and captions.
- Diagnose a compilation failure when the user sends compiler error output to the assistant and propose a targeted fix.

**Change proposal requirements:**

- Every proposed edit identifies the target file(s) and displays a readable before/after diff.
- Users accept or reject proposals **per file** for P0.
- Accepting applies the change to the project file and triggers a save; rejecting leaves the file unchanged.
- Autosave pauses on a file while an AI diff for that file is open for review, and the client verifies the file's SHA-256 content hash before applying. If the file changed since the proposal was generated, the stale proposal is rejected with a prompt to re-generate.
- For multi-file proposals, the UI lists all affected files before applying. Changes are applied together; if any file write fails, applied in-memory changes are rolled back and an error is shown. The assistant never claims a change was applied until all writes succeed.

### 8.6 Uploaded image assets

- Users can upload PNG and JPG/JPEG images into their project.
- The file tree displays uploaded assets, and users can preview them in the workspace.
- When the selected AI provider supports vision/image input, the assistant can inspect user-selected image assets to generate LaTeX figure markup with valid project-relative paths.
- The assistant must not silently replace or delete an uploaded image.

---

## 9. Main User Flows

### Flow A — First-time user onboarding

1. User opens Papur.
2. User signs up with Google or email/password.
3. User lands on the projects dashboard and creates a new project.
4. User enters AI provider credentials (and tests connection) when ready to use AI features.
5. User opens the project workspace.

### Flow B — Create and write a LaTeX project

1. User clicks **New Project** and enters a project name.
2. Papur creates a project with an initial `main.tex` file.
3. User edits files in the central editor; changes autosave after 2 seconds of inactivity.
4. User creates additional `.tex` files/folders and uploads images to reference from LaTeX source.

### Flow C — Ask AI to create or improve content

1. User opens a `.tex` file and types a request in the AI panel below the editor.
2. Papur gathers the active file and bounded referenced context (up to 100 KB / 10 files).
3. The selected AI provider returns a proposed change via the stateless AI relay.
4. Papur displays the target file(s) and a before/after diff.
5. User accepts or rejects the proposal. If accepted (and the file hash still matches), Papur updates the file and saves.

### Flow D — Compile and download

1. User clicks **Compile**.
2. Papur sends the root `.tex` file and project assets to the browser-based WASM engine.
3. The UI shows build progress.
4. On success, the PDF preview refreshes from browser memory and the user can click **Download PDF**.

### Flow E — Fix a LaTeX error with AI

1. User clicks **Compile** and compilation fails.
2. User inspects the build output (file, line, error message) and clicks **Ask AI to fix** (or sends the error to the assistant).
3. Papur sends the compiler error output and bounded project context to the assistant.
4. AI proposes a targeted source diff.
5. User reviews, accepts, and recompiles to verify.

---

## 10. Screens and Major UI Areas

### 10.1 Authentication screens

- Sign in, Sign up, Google sign-in, and Password recovery.

### 10.2 Projects dashboard

- Papur branding and account menu.
- List/grid of the user's projects (showing count against the 10-project P0 limit).
- Create, rename, and delete project actions, plus empty state for new users.

### 10.3 Project workspace

| Area | Purpose |
|---|---|
| Top toolbar | Project name, save status, Compile button, Download PDF button, and AI/account settings access. |
| Left sidebar | Project file tree, folders, `.tex` files, and uploaded image assets. |
| Main editor | Active `.tex` file with syntax highlighting. |
| PDF preview | Compiled PDF displayed beside the editor. |
| AI panel | Chat panel directly below the active `.tex` editor for prompts, error diagnosis, and diff review. |
| Build output | Collapsible panel showing compilation status, errors (file/line/message), and warnings. |

### 10.4 AI settings

- Provider selection (Gemini, OpenAI, OpenAI-compatible).
- Session-only API key input, optional HTTPS base URL, and model identifier field.
- Test connection action and short notice explaining session-only key handling and user-billed API usage.

### 10.5 Compile/error state

- Build progress indicator, success/failure status, structured error/warning list, and **Ask AI to fix** action.
- Last successful in-memory PDF remains viewable if a later build fails.

---

## 11. Alternatives Considered

| Decision Area | Chosen Option (P0) | Alternatives Considered & Rejection Rationale |
|---|---|---|
| **Auth, DB & Storage** | **Supabase Free** (Auth + Postgres + Storage) | **Firebase (Spark plan):** Rejected because Firebase Spark blocks outbound network calls from Cloud Functions and splits data across Firestore/Storage without SQL Row Level Security. **Self-hosted Postgres:** Rejected due to ₹0 hosting requirement. |
| **Deployment & AI Proxy** | **Vercel Free** (static SPA + stateless `/api/ai` serverless relay) | **Browser-direct AI calls only:** Rejected because many third-party OpenAI-compatible endpoints block browser CORS, breaking the requirement for full third-party API support. **Dedicated Express + Docker VPS:** Rejected because reliable public hosting cannot be guaranteed at ₹0. |
| **LaTeX Compiler** | **Browser WASM Web Worker** | **Dockerized TeX Live:** Rejected because it requires a multi-gigabyte download and separate compute resources. **Third-party compile API:** Rejected because project source would be sent to another provider and may incur per-compile cost. |
| **Code Editor** | **CodeMirror 6** | **Monaco Editor:** Rejected due to larger bundle footprint and heavier mobile/layout overhead compared to CodeMirror 6's modular LaTeX setup. |
| **API Key Storage** | **Browser memory only (per session)** | **Encrypted server storage:** Rejected to avoid holding user AI credentials or encryption key management in P0. **`localStorage` persistence:** Rejected to avoid leaving plaintext API keys on shared/compromised browsers. |

---

## 12. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **WASM package incompatibility or tab OOM** | A document may use unavailable packages or exceed browser memory/time limits. | Keep the bundled format and TeX package mirror on the same release; enforce the project size cap and show compiler errors and timeouts clearly. |
| **AI edit vs. autosave race condition** | Autosave overwrites an accepted AI diff, or a stale AI diff overwrites newer manual edits. | Pause autosave on a file while its diff is open; verify SHA-256 content hash before applying; reject stale proposals with a clear re-generate prompt. |
| **Partial failure on multi-file AI edits** | Some files update while others fail, leaving the project inconsistent. | Apply multi-file edits sequentially with rollback of prior in-memory/storage writes if any file fails; never report success until all files commit. |
| **SSRF via custom OpenAI-compatible base URL** | A malicious base URL tricks the `/api/ai` relay into querying internal/metadata IPs. | Enforce HTTPS-only URLs, block private/loopback/link-local IP ranges, and enforce a strict outbound request timeout. |
| **Supabase Free tier quota exhaustion** | Exceeding 1 GB Storage or 5 GB/month egress locks project reads/writes. | Enforce hard P0 caps (5 MB/file, 25 MB/project, 10 projects/user) and keep compiled PDFs in browser memory rather than cloud Storage. |
| **Context window overflow on large projects** | Sending an entire large project fails AI requests or wastes user tokens. | Restrict default context to the active file + `\input`/`\include`/`\bibliography` graph, capped at 100 KB / 10 files with explicit user warning. |

---

## 13. User Stories and Acceptance Criteria

### P0 — Authentication and accounts

**As a user, I want to sign in so that my projects are private and available under my account.**

- [ ] I can sign up using email and password.
- [ ] I can sign in using Google.
- [ ] I can sign out and reset my password.
- [ ] I cannot access another user's projects by changing a project ID or URL.

### P0 — Project and file workspace

**As a user, I want to organize my LaTeX files in projects so that I can work on multiple documents.**

- [ ] I can create, rename, open, and delete a project (up to 10 projects).
- [ ] I can create multiple `.tex` files and folders in a project, and rename, move, or delete them.
- [ ] Selecting a `.tex` file opens it in the editor.
- [ ] My edits autosave and survive a page refresh.
- [ ] I can upload PNG/JPG/JPEG image assets (up to 5 MB/file, 25 MB/project) and see them in the file tree.
- [ ] Project files are private to their owner.

### P0 — LaTeX editor and PDF compilation

**As a user, I want to edit and compile my LaTeX project so that I can inspect the final document.**

- [ ] The editor supports LaTeX syntax highlighting.
- [ ] The project defaults to `main.tex` and lets me configure another root `.tex` file (prompting if deleted/renamed).
- [ ] Compilation starts only when I click Compile and runs in the browser's WASM Web Worker.
- [ ] I can see whether compilation is running, succeeded, or failed.
- [ ] A successful build displays the generated PDF and lets me download it.
- [ ] A failed build displays file, line, and error/warning output without erasing source files or the last successful in-memory PDF.

### P0 — Project-aware AI with approval

**As a user, I want AI to understand my project and propose edits so that I can improve my paper without manually transferring content between tools.**

- [ ] I can configure and test Gemini, OpenAI, or an OpenAI-compatible provider for my session.
- [ ] The assistant uses the active `.tex` file and bounded referenced files (up to 100 KB / 10 files) as context.
- [ ] I can ask it to generate/edit LaTeX, improve writing, or diagnose a compiler error.
- [ ] A proposed edit identifies the target file(s) and displays a before/after diff.
- [ ] I can accept or reject each file's proposal; rejecting leaves the file unchanged.
- [ ] Stale proposals (where the file changed since generation) are blocked rather than overwriting newer edits.

### P0 — Image and asset handling

**As a user, I want to upload images and use them in my LaTeX project so that I can include figures in my paper.**

- [ ] I can upload supported image files into my project and preview them.
- [ ] I can ask AI to write LaTeX that includes an uploaded image using a valid project-relative path.
- [ ] AI does not silently replace or delete uploaded image assets.

---

## 14. Release Definition

### v1 is ready when

- All P0 acceptance criteria in Section 13 pass.
- Representative multi-file projects with common math and figure packages compile using the browser WASM engine.
- User data is isolated by account via Supabase RLS.
- The Vercel + Supabase frontend/data stack operates within documented free-tier limits (10 projects/user, 25 MB/project, 5 MB/file, 100 KB AI context cap); browser compilation remains subject to WASM and package availability limits.

### Explicit v1 exclusions

No collaboration, version history, literature search, uploaded-PDF RAG, citation discovery, ZIP import/export, mobile app, or paid subscription system.

---

## 15. Product Reference

The primary product reference is OpenAI Prism:

- OpenAI, **Introducing Prism** — https://openai.com/index/introducing-prism/
- OpenAI Help Center, **Troubleshooting Prism** — https://help.openai.com/ (Prism troubleshooting & Keep/Undo workflow reference)

Papur uses these references to understand the user experience while maintaining its own implementation, visual identity, and product decisions.
