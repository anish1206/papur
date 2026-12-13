<div align="center">
  <img src="public/favicon.svg" alt="Papur Logo" width="72" height="72" />
  <h1>Papur</h1>
  <p>A fast, browser-based LaTeX editor with inbuild AI writing assistant.</p>

  <p>
    <a href="#demo">Demo</a> •
    <a href="#about">About</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#performance">Performance</a> •
    <a href="docs/performance.md">Docs</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" /> <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" /> <img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" /> <img src="https://img.shields.io/badge/Supabase-Auth%20%26%20Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" /> <img src="https://img.shields.io/badge/Vercel-CDN%20%26%20Edge-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" />
  </p>
</div>

---

## Demo

<div align="center">
  <video src="public/artifacts/Papur_demo.mp4" controls width="100%"></video>
</div>

---

## About

**Papur** lets you write and compile LaTeX documents right in your browser, no need to jump around copy pasting LaTeX codes with different AIs, just to make small updates.

* **Browser-side LaTeX compiler:** Uses SwiftLaTeX (WebAssembly) inside a Web Worker so your document compiles on your own device.
* **Live PDF preview:** Instant side-by-side preview powered by PDF.js.
* **Cloud projects:** Projects, folders, and images are saved securely with Supabase.
* **AI assistant:** Built-in chat and diff review powered by your own Gemini or OpenAI API key (BYOK), encrypted and proxied through a Vercel Edge Function.

---

## Architecture

<div align="center">
  <img src="docs/mermaid-diagram2.svg" alt="Papur System Architecture" width="100%" />
</div>

---

## Performance

Because LaTeX compiles inside your own browser instead of on a shared server, Papur stays fast.

v1 stress test (**9,704 requests** over 100 seconds at up to **119.7 requests/sec**):
* **Fast loading:** Static files and LaTeX packages are cached on Vercel's global CDN, with 95% of requests finishing in **~400 ms** and **< 1% errors**.
* **Protected AI:** The AI endpoint limits each user to **15 requests per minute** so nobody can accidentally burn through API credits.

For the full technical breakdown, see [docs/performance.md](docs/performance.md).
