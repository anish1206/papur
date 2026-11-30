import { useEffect, useRef, useState, type ReactNode } from 'react'

// Hook to trigger an animation beat once when tile scrolls into view
function useInView<T extends HTMLElement = HTMLDivElement>(delayMs = 0) {
  const ref = useRef<T>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    // Check reduced motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setActive(true)
      return
    }

    let timer = 0
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect()
          timer = window.setTimeout(() => setActive(true), delayMs)
        }
      },
      { threshold: 0.25 }
    )

    observer.observe(el)
    return () => {
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [delayMs])

  return [ref, active] as const
}

// ─── Tile Container with Dither Effect on top 1/4 ─────────────────────────────
function BentoTile({
  area,
  title,
  children,
  picture,
  className = '',
}: {
  area: 'hero' | 'chat' | 'ai' | 'byok' | 'templates'
  title?: ReactNode
  children?: ReactNode
  picture?: ReactNode
  className?: string
}) {
  return (
    <div
      className={`bento-tile bento-tile--${area} relative overflow-hidden rounded-[24px] flex flex-col justify-between ${className}`}
      style={{
        background: 'linear-gradient(180deg, #111113 0%, #080809 100%)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '0 20px 48px -12px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
      }}
    >
      {/* ── Top 1/4 Dither Pattern Overlay ─────────────────────────────────── */}
      <div
        className="absolute top-0 inset-x-0 h-1/4 pointer-events-none select-none z-0"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 4 4' width='4' height='4' xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='1' height='1' x='0' y='0' fill='%2360a5fa' fill-opacity='0.22'/%3E%3Crect width='1' height='1' x='2' y='2' fill='%2360a5fa' fill-opacity='0.22'/%3E%3Crect width='1' height='1' x='1' y='3' fill='%233b82f6' fill-opacity='0.12'/%3E%3Crect width='1' height='1' x='3' y='1' fill='%233b82f6' fill-opacity='0.12'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'repeat',
          maskImage: 'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)',
        }}
        aria-hidden="true"
      />

      {title ? (
        <div className="relative p-6 pb-2 z-10 select-none">
          <p className="text-[17px] leading-[24px] text-white/60 tracking-[-0.012em]">
            {title} {children}
          </p>
        </div>
      ) : (
        <div className="relative z-10">{children}</div>
      )}
      <div className="relative z-10">{picture}</div>
    </div>
  )
}

// ─── Tile 1: Hero UI (Live LaTeX Editor & PDF Sync) ───────────────────────────
function HeroEditorTile() {
  const [ref, active] = useInView(100)

  return (
    <BentoTile
      area="hero"
      title={<b className="text-white font-semibold">Live TeX compilation.</b>}
      children="Write standard LaTeX with real-time feedback; the PDF typesets in your browser as you type."
      picture={
        <div ref={ref} className="relative w-full h-[250px] sm:h-[270px] overflow-hidden mt-2">
          {/* Faux Editor Window with authentic window chrome — only window in the grid */}
          <div
            className="absolute left-6 right-6 top-1 h-[340px] rounded-t-xl overflow-hidden flex flex-col"
            style={{
              background: '#0a0a0c',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderBottom: 'none',
              boxShadow: '0 24px 48px rgba(0,0,0,0.8)',
            }}
          >
            {/* Window titlebar */}
            <div
              className="h-9 px-3.5 flex items-center justify-between shrink-0 select-none border-b"
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                borderColor: 'rgba(255, 255, 255, 0.07)',
              }}
            >
              {/* Neutral traffic dots */}
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
              </div>

              {/* Tab name */}
              <div className="flex items-center gap-2 text-xs font-mono text-white/70">
                <span className="text-violet-400">§</span>
                <span>main.tex</span>
              </div>

              {/* Live sync status pill */}
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-medium text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Synced</span>
              </div>
            </div>

            {/* Window Body: Split Editor & PDF Preview */}
            <div className="flex-1 flex overflow-hidden relative">
              {/* Left Column: CodeMirror-style TeX code */}
              <div
                className="w-full sm:w-1/2 p-4 font-mono text-xs leading-relaxed select-none sm:border-r border-white/5 overflow-hidden"
                style={{
                  background: 'rgba(0, 0, 0, 0.4)',
                }}
              >
                <div className="flex gap-3">
                  <div className="text-white/20 select-none text-right w-4 shrink-0 space-y-1">
                    <div>1</div>
                    <div>2</div>
                    <div>3</div>
                    <div>4</div>
                    <div>5</div>
                    <div>6</div>
                  </div>
                  <div className="space-y-1 text-white/80 overflow-hidden text-ellipsis whitespace-nowrap">
                    <div>
                      <span className="text-violet-400">\documentclass</span>
                      <span className="text-white/40">{'{'}</span>
                      <span className="text-amber-300">article</span>
                      <span className="text-white/40">{'}'}</span>
                    </div>
                    <div>
                      <span className="text-violet-400">\begin</span>
                      <span className="text-white/40">{'{'}</span>
                      <span className="text-sky-300">equation</span>
                      <span className="text-white/40">{'}'}</span>
                    </div>
                    <div className="pl-3 flex items-center">
                      <span className="text-pink-300">\int</span>
                      <span className="text-white/50">_{'{-\\infty}'}^</span>
                      <span className="text-white/50">{'{+\\infty}'}</span>
                      <span className="text-white"> e^{'{ -x^2 }'} dx = </span>
                      <span className="text-pink-300">\sqrt</span>
                      <span className="text-white/50">{'{'}</span>
                      <span className="text-pink-300">\pi</span>
                      <span className="text-white/50">{'}'}</span>
                      {active && (
                        <span className="w-1.5 h-3.5 bg-violet-400 ml-0.5 inline-block animate-pulse" />
                      )}
                    </div>
                    <div>
                      <span className="text-violet-400">\end</span>
                      <span className="text-white/40">{'{'}</span>
                      <span className="text-sky-300">equation</span>
                      <span className="text-white/40">{'}'}</span>
                    </div>
                    <div className="text-white/30">% Auto-compiled in 1.4s</div>
                    <div className="flex items-center gap-2 pt-1 opacity-50">
                      <span className="w-12 h-2 rounded bg-white/10" />
                      <span className="w-20 h-2 rounded bg-white/10" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Typeset PDF Sheet Satellite (Desktop / Tablet) */}
              <div className="hidden sm:flex sm:w-1/2 p-3.5 justify-center bg-[#0d0d0f] overflow-hidden relative">
                {/* PDF Paper Sheet */}
                <div
                  className="w-[92%] h-[260px] rounded shadow-2xl p-4 flex flex-col justify-start select-none transition-transform duration-500 ease-out"
                  style={{
                    background: '#ffffff',
                    color: '#111111',
                    transform: active ? 'translateY(0)' : 'translateY(8px)',
                    fontFamily: '"Times New Roman", Times, "Computer Modern", serif',
                  }}
                >
                  {/* Paper Header / Title skeleton */}
                  <div className="text-center pb-2 border-b border-black/10">
                    <div className="font-bold text-[13px] tracking-tight text-neutral-900 leading-tight">
                      On Continuous Integrals and Quantum State
                    </div>
                    <div className="text-[9px] text-neutral-500 italic mt-0.5">
                      Papur Research Group · Cambridge
                    </div>
                  </div>

                  {/* Abstract skeleton lines */}
                  <div className="py-2 space-y-1">
                    <div className="h-1.5 w-full bg-neutral-200 rounded-sm" />
                    <div className="h-1.5 w-[85%] bg-neutral-200 rounded-sm" />
                  </div>

                  {/* The Typeset Equation Callout */}
                  <div className="my-2 py-2 px-3 rounded bg-neutral-50 border border-neutral-200/80 text-center">
                    <div className="text-[13px] sm:text-[14px] text-neutral-900 tracking-wide font-serif italic inline-flex items-center justify-center gap-1">
                      <span>∫</span>
                      <span className="text-[9px] -ml-1 -mt-2">∞</span>
                      <span className="text-[9px] -ml-1.5 mt-2">-∞</span>
                      <span className="ml-1">e</span>
                      <span className="text-[10px] -mt-2">-x²</span>
                      <span className="ml-1">dx</span>
                      <span className="mx-1.5">=</span>
                      <span className="text-base">√</span>
                      <span className="overline -ml-0.5">π</span>
                      <span className="text-[10px] text-neutral-400 ml-4 font-mono not-italic">(1)</span>
                    </div>
                  </div>

                  {/* Body paragraphs skeleton */}
                  <div className="space-y-1 pt-1 opacity-70">
                    <div className="h-1.5 w-full bg-neutral-200 rounded-sm" />
                    <div className="h-1.5 w-[90%] bg-neutral-200 rounded-sm" />
                    <div className="h-1.5 w-[75%] bg-neutral-200 rounded-sm" />
                  </div>
                </div>

                {/* Satellite Magnifier Badge on bottom edge */}
                <div
                  className="absolute bottom-3 right-5 px-2.5 py-1 rounded-md text-[10px] font-mono font-medium flex items-center gap-1.5 shadow-lg select-none"
                  style={{
                    background: 'rgba(18, 18, 20, 0.9)',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    backdropFilter: 'blur(8px)',
                    color: 'rgba(255, 255, 255, 0.9)',
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                  <span>300 DPI Vector</span>
                </div>
              </div>

              {/* Mobile Satellite Sheet (Compact view <640px) */}
              <div
                className="sm:hidden absolute right-3 bottom-2 w-[170px] rounded-lg shadow-2xl p-2.5 select-none transition-transform duration-500"
                style={{
                  background: '#ffffff',
                  color: '#111111',
                  border: '1px solid rgba(0,0,0,0.1)',
                  transform: active ? 'translateY(0)' : 'translateY(6px)',
                  fontFamily: '"Times New Roman", Times, "Computer Modern", serif',
                }}
              >
                <div className="text-[10px] font-bold text-center border-b border-black/10 pb-1">
                  Typeset Output
                </div>
                <div className="py-2 text-center text-xs italic tracking-wide">
                  ∫ e<sup>-x²</sup> dx = √π
                </div>
                <div className="flex items-center justify-between text-[8px] font-mono text-neutral-500 pt-0.5 border-t border-black/5">
                  <span>Synced</span>
                  <span className="font-semibold text-emerald-600">300 DPI</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    />
  )
}

// ─── Tile 2: Chat Alongside Your Code with AI ────────────────────────────────
function ChatAssistantTile() {
  const [ref, active] = useInView(200)

  return (
    <BentoTile
      area="chat"
      title={<b className="text-white font-semibold">Chat alongside your code.</b>}
      children="Ask the assistant to derive equations, explain proofs, or debug syntax with full TeX context."
      picture={
        <div ref={ref} className="p-4 pt-1 flex flex-col gap-2.5 select-none overflow-hidden">
          {/* Thread header / context pill */}
          <div className="flex items-center justify-between text-[11px] font-mono text-white/40 pb-1 border-b border-white/5">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
              <span>main.tex:24 · Equation Scope</span>
            </div>
            <span className="bg-white/5 px-2 py-0.5 rounded text-[10px] text-white/50">
              In-context
            </span>
          </div>

          {/* User message bubble */}
          <div className="flex justify-end">
            <div
              className="max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2 text-xs leading-relaxed text-white/90"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              {'Why does the Gaussian integral evaluate to \\sqrt{\\pi}?'}
            </div>
          </div>

          {/* Assistant response card */}
          <div className="flex items-start gap-2">
            <div className="w-5 h-5 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-mono text-violet-300">
              AI
            </div>
            <div
              className="flex-1 rounded-2xl rounded-tl-sm p-3 text-xs leading-relaxed text-white/80 transition-all duration-500"
              style={{
                background: 'rgba(18, 18, 22, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
              }}
            >
              <div className="font-mono text-[11px] text-white/90">
                Switch to polar coordinates in ℝ²:
              </div>
              <div className="my-1.5 py-1 px-2 rounded bg-black/40 text-[11px] font-mono text-emerald-300/95 border border-white/5">
                I² = ∫₀²ᵖ ｄθ ∫₀^∞ r e^-r² dr = π
              </div>
              <div className="text-[11px] text-white/60">
                Taking the square root yields <span className="text-white font-mono">I = √π</span>.
              </div>
            </div>
          </div>

          {/* Prompt input pill mockup */}
          <div
            className="flex items-center justify-between px-3 py-1.5 rounded-full text-xs font-mono text-white/40 border transition-colors mt-0.5"
            style={{
              background: 'rgba(255, 255, 255, 0.04)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <span className="flex items-center gap-1.5">
              <span>Ask Papur AI...</span>
              {active && <span className="w-1.5 h-3 bg-violet-400 inline-block animate-pulse" />}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-white/40 border border-white/5">
              ⌘K
            </span>
          </div>
        </div>
      }
    />
  )
}

// ─── Tile 3: AI Component (Inline Diff Review) ────────────────────────────────
function AiDiffTile() {
  const [ref, active] = useInView(300)

  return (
    <BentoTile
      area="ai"
      title={<b className="text-white font-semibold">Inline equation review.</b>}
      children="Approve formula updates, notation changes, or syntax fixes with one-click diffs."
      picture={
        <div ref={ref} className="p-5 pt-1 overflow-hidden select-none">
          {/* A single floating Diff Review Component — no window chrome */}
          <div
            className="rounded-xl p-3.5 flex flex-col gap-2.5 transition-all duration-300"
            style={{
              background: 'rgba(14, 14, 16, 0.85)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            }}
          >
            {/* Diff Header */}
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-white/40 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                Equation Correction
              </span>
              <span className="text-white/50 bg-white/5 px-2 py-0.5 rounded text-[10px]">
                L24-L26
              </span>
            </div>

            {/* Diff Lines */}
            <div className="font-mono text-[11px] space-y-1.5 rounded-lg p-2.5 bg-black/50 border border-white/5">
              {/* Deleted line */}
              <div className="flex items-start gap-2 text-rose-300/80 line-through decoration-rose-400/50">
                <span className="text-rose-400/90 font-bold select-none">-</span>
                <span className="truncate">\int e^(-x^2) = sqrt(pi)</span>
              </div>
              {/* Added line */}
              <div className="flex items-start gap-2 text-emerald-300 font-medium">
                <span className="text-emerald-400 font-bold select-none">+</span>
                <span className="truncate">{`\\int_{-\\infty}^{+\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}`}</span>
              </div>
            </div>

            {/* Actions: Button morphs to 'Applied' on beat */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-white/40">Diff review</span>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2.5 py-1 text-white/40 hover:text-white/70 transition-colors">
                  Discard
                </span>
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all duration-300 ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-white/10 text-white border border-white/20'
                  }`}
                >
                  {active ? (
                    <>
                      <svg viewBox="0 0 12 12" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="2 6 5 9 10 3" />
                      </svg>
                      <span>Applied</span>
                    </>
                  ) : (
                    <span>Accept</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    />
  )
}

// ─── Tile 4: Object (Zero-Knowledge BYOK Card) ────────────────────────────────
function ByokObjectTile() {
  const [ref, active] = useInView(400)

  return (
    <BentoTile
      area="byok"
      title={<b className="text-white font-semibold">Zero-knowledge BYOK.</b>}
      children="Your API keys stay in browser storage, encrypted with AES-GCM. Never logged."
      picture={
        <div ref={ref} className="p-5 pt-0 overflow-hidden select-none flex justify-center">
          {/* Physical Cryptographic Security Card */}
          <div
            className="w-full max-w-[280px] rounded-xl p-4 flex flex-col justify-between transition-transform duration-500"
            style={{
              height: '142px',
              background: 'linear-gradient(135deg, #161618 0%, #0c0c0e 100%)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              boxShadow: '0 12px 32px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.12)',
              transform: active ? 'translateY(0)' : 'translateY(4px)',
            }}
          >
            {/* Top row: Chip & lock */}
            <div className="flex items-center justify-between">
              {/* Metallic Smart-card Chip SVG */}
              <svg className="w-8 h-6 rounded" viewBox="0 0 32 24" fill="none">
                <rect width="32" height="24" rx="3" fill="url(#goldChip)" stroke="#8f733a" strokeWidth="0.8" />
                <defs>
                  <linearGradient id="goldChip" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#f4e5bf" />
                    <stop offset="50%" stopColor="#d4b472" />
                    <stop offset="100%" stopColor="#9a7c3e" />
                  </linearGradient>
                </defs>
                <path d="M0 8h10M0 16h10M22 8h10M22 16h10M10 4v16M22 4v16" stroke="#6d5423" strokeWidth="0.8" />
                <rect x="10" y="7" width="12" height="10" rx="1.5" stroke="#6d5423" strokeWidth="0.8" fill="none" />
              </svg>

              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>AES-256</span>
              </div>
            </div>

            {/* Key Masked String */}
            <div className="my-auto font-mono text-xs tracking-wider text-white/90">
              <span className="text-violet-300">sk-ant-</span>
              <span className="text-white/40">••••••••••</span>
              <span className="text-white/90">7921</span>
            </div>

            {/* Providers Footer */}
            <div className="flex items-center justify-between text-[10px] text-white/40 font-mono pt-1 border-t border-white/5">
              <span>Claude · OpenAI · DeepSeek</span>
              <span className="text-white/60">Local Only</span>
            </div>
          </div>
        </div>
      }
    />
  )
}

// ─── Tile 5: Collection (Academic Publications & Packages) ───────────────────
function TemplatesCollectionTile() {
  const [ref, active] = useInView(500)

  return (
    <BentoTile
      area="templates"
      title={<b className="text-white font-semibold">Publisher ready.</b>}
      children="Pre-configured packages and class templates for top journals and conferences."
      picture={
        <div ref={ref} className="relative h-[150px] overflow-hidden select-none p-5 pt-0">
          {/* Staggered bleeding badges / chips */}
          <div
            className="flex flex-col gap-2 transition-all duration-700 ease-out"
            style={{
              transform: active ? 'translateY(0) scale(1)' : 'translateY(8px) scale(0.98)',
            }}
          >
            {/* Chip 1: arXiv */}
            <div className="flex items-center justify-between px-3.5 py-1.5 rounded-lg bg-white/5 border border-white/10 shadow-sm text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-400/80" />
                <span className="text-white font-medium">arXiv:2604.0918</span>
              </div>
              <span className="text-white/40 text-[11px]">cs.AI / math.ST</span>
            </div>

            {/* Chip 2: IEEE */}
            <div className="flex items-center justify-between px-3.5 py-1.5 rounded-lg bg-white/5 border border-white/10 shadow-sm text-xs font-mono ml-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-sky-400/80" />
                <span className="text-white font-medium">IEEEtran.cls</span>
              </div>
              <span className="text-emerald-400/90 text-[11px]">Verified</span>
            </div>

            {/* Chip 3: ACM SIGGRAPH */}
            <div className="flex items-center justify-between px-3.5 py-1.5 rounded-lg bg-white/5 border border-white/10 shadow-sm text-xs font-mono ml-6 opacity-80">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400/80" />
                <span className="text-white font-medium">ACM-Reference-Format</span>
              </div>
              <span className="text-white/40 text-[11px]">BibTeX</span>
            </div>
          </div>
        </div>
      }
    />
  )
}

// ─── Exported BentoGrid Component ────────────────────────────────────────────
export function BentoGrid() {
  return (
    <div className="papur-bento w-full max-w-5xl mx-auto">
      <div className="bento-grid">
        <HeroEditorTile />
        <ChatAssistantTile />
        <AiDiffTile />
        <ByokObjectTile />
        <TemplatesCollectionTile />
      </div>

      {/* Responsive layout styles matching Stageshow Bento standards */}
      <style>{`
        .bento-grid {
          display: grid;
          gap: 16px;
          grid-template-columns: minmax(0, 1fr);
        }

        /* Tablet (2 columns): Hero spans top row, pairs follow */
        @media (min-width: 640px) {
          .bento-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            grid-template-areas:
              'hero hero'
              'chat ai'
              'byok templates';
          }
          .bento-tile--hero { grid-area: hero; }
          .bento-tile--chat { grid-area: chat; }
          .bento-tile--ai { grid-area: ai; }
          .bento-tile--byok { grid-area: byok; }
          .bento-tile--templates { grid-area: templates; }
        }

        /* Desktop (3 columns): Hero (2 cols) + Chat (1 col), then 3 strip tiles */
        @media (min-width: 960px) {
          .bento-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            grid-template-rows: 380px 290px;
            grid-template-areas:
              'hero hero chat'
              'ai byok templates';
          }
        }
      `}</style>
    </div>
  )
}
