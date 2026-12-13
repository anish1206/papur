# Papur Performance & Load Testing (v1)

This document explains how **Papur** performs under load, how our architecture scales, and what our **v1** stress-test numbers look like. It is written so anyone joining the project can quickly understand where the system's limits are and how to re-run benchmarks.

---

## 1. Why Papur Scales Differently

Unlike traditional Overleaf-style editors that compile LaTeX on backend servers, **Papur compiles LaTeX in the user's browser** using a Web Worker ([`src/features/compile/latexWorker.ts`](../src/features/compile/latexWorker.ts)) running SwiftLaTeX WASM.

That means:
* **LaTeX compilation** scales horizontally with each user's own CPU/RAM—more users do **not** add server-side compile load.
* **Server-side capacity** only depends on three things:
  1. **Vercel CDN:** Serving static assets and caching TeX Live packages (`/swiftlatex/texlive/*` and `/api/texlive2020/*`).
  2. **Vercel Edge Function ([`api/ai.js`](../api/ai.js)):** Authenticating users via Supabase JWT, decrypting per-user AI keys, and proxying prompts to Gemini/OpenAI.
  3. **Supabase (Postgres + Storage):** Storing project metadata and source/image files.

---

## 2. v1 Load Test Results (Grafana Cloud k6)

We ran a **100-second** steady-state load test from `amazon:us:columbus` (up to **100 VUs**, ramping to **30 iterations/s** = ~60+ RPS target) against the live deployment.

* **Raw CSV exports:** [`docs/performace_matrices_v1/`](./performace_matrices_v1/)

### Summary Metrics

| Metric | Value | Notes |
| :--- | :--- | :--- |
| **Total Requests** | **9,704** | ~4,852 CDN (`GetLatexFmt`) + ~4,852 AI (`PostAiTestConnection`) |
| **Throughput (Mean / Peak)** | **80.2 RPS / 119.7 RPS** | Load generator CPU & memory stayed healthy (score `1.0`) |
| **Latency (Median / Mean)** | **138.6 ms / 142.6 ms** | Overall across all requests |
| **Latency (P95 / P99 / Max)** | **401.5 ms / 618.3 ms / 1,961 ms** | Max reflects occasional Vercel Edge cold starts |
| **Thresholds Passed** | **3 / 3** | All defined latency and CDN error thresholds passed |

### Per-Endpoint Breakdown

1. **Vercel CDN (`GET /swiftlatex/texlive/swiftlatexpdftex.fmt`)**
   * **Failure Rate:** `< 1%` (passed `http_req_failed{name:GetLatexFmt} < 0.01`)
   * **P95 Latency:** `< 1000 ms` (passed)
   * **Takeaway:** Vercel's CDN comfortably serves cached TeX Live assets at **80–120 RPS** with zero bottlenecks.

2. **AI Edge Proxy (`POST /api/ai`)**
   * **Failure Rate:** **~50%** (`2,426` of `4,852` requests)
   * **P95 Latency:** `< 2000 ms` (passed)
   * **Why ~50% failed:** [`api/ai.js`](../api/ai.js) enforces an intentional **15 requests/minute** per-user rate limit (`RATE_LIMIT_MAX_REQ = 15`). When a single test user hammers `/api/ai` at ~30 req/s, the rate limiter returns `429 Too Many Requests` to protect upstream LLM keys. *(Note: failed/429 responses return faster than real LLM calls, which also pulls overall average latency down.)*

---

## 3. Recent Performance Optimizations (v1)

* **Fixed TeX Live CDN Cache Header ([`vercel.json`](../vercel.json)):** Updated the `Cache-Control` rule from `/api/texlive/(.*)` to `/api/texlive2020/(.*)` so TeX Live package fetches actually hit Vercel's edge cache (`s-maxage=86400`).
* **Lightweight Project Count Query ([`src/features/projects/projectApi.ts`](../src/features/projects/projectApi.ts)):** Replaced `listProjects()` in `createProject()` with a `select('*', { count: 'exact', head: true })` query so creating a project doesn't fetch every project row.

---

## 4. Known Gaps & Next Steps

* **In-memory rate limiting in `api/ai.js`:** `rateBuckets` is currently an in-memory `Map` per edge isolate, so limits reset on cold starts and aren't shared across regions. Move to Upstash Redis / Vercel KV if strict global enforcement is needed.
* **Client-side file caching:** `ProjectFileRecord` already stores `content_sha256`; caching downloaded file bytes in IndexedDB/OPFS keyed by hash would eliminate redundant Supabase Storage downloads on reload.

---

## 5. How to Re-run This Test

1. Open **Grafana Cloud → Testing & synthetics → Performance (k6)**.
2. Store a valid Supabase user `access_token` in **Settings → Secrets** as `high-entropy-secret`.
   *(Grab it from Chrome DevTools → Application → Local Storage → `sb-...-auth-token` → `access_token`.)*
3. Run the `k6` script targeting `GET /swiftlatex/texlive/swiftlatexpdftex.fmt` and `POST /api/ai` with `Bearer ${cachedToken}`.
