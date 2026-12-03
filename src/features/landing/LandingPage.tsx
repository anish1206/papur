import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BentoGrid } from './BentoGrid'

// ─── Chevron icon ─────────────────────────────────────────────────────────────
function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 12 12"
      className="w-3 h-3 ml-1.5 shrink-0 transition-transform duration-150"
      style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m2 4 4 4 4-4" />
    </svg>
  )
}

// ─── Nav dropdown ─────────────────────────────────────────────────────────────
function NavItem({ label, items }: { label: string; items: string[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        className="flex items-center nav-link"
      >
        {label}
        <Chevron open={open} />
      </button>
      {open && (
        <div
          className="absolute top-full left-1/2 -translate-x-1/2 mt-2 py-1.5 rounded-xl border min-w-[140px]"
          style={{
            background: 'rgba(12,12,14,0.85)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderColor: 'rgba(255,255,255,0.15)',
            boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
          }}
          role="menu"
        >
          {items.map((item) => (
            <button
              key={item}
              type="button"
              role="menuitem"
              className="w-full text-left px-4 py-2 text-sm font-medium transition-colors duration-100"
              style={{ color: 'rgba(255,255,255,0.75)' }}
              onMouseEnter={(e) => ((e.target as HTMLElement).style.color = '#fff')}
              onMouseLeave={(e) => ((e.target as HTMLElement).style.color = 'rgba(255,255,255,0.75)')}
              onClick={() => setOpen(false)}
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Hamburger menu ───────────────────────────────────────────────────────────
function MobileMenu({
  open,
  onClose,
  onGetStarted,
}: {
  open: boolean
  onClose: () => void
  onGetStarted: () => void
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col"
      style={{
        background: 'rgba(5,5,6,0.96)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
      }}
    >
      <div className="flex items-center justify-between px-6 h-[72px]">
        <span className="text-white font-bold text-xl tracking-tight">Papur</span>
        <button type="button" onClick={onClose} className="text-white/70 hover:text-white p-2" aria-label="Close menu">
          <svg viewBox="0 0 20 20" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M4 4 16 16M16 4 4 16" />
          </svg>
        </button>
      </div>
      <nav className="flex flex-col px-6 py-8 gap-6">
        {['Features', 'Templates', 'Pricing', 'Docs'].map((item) => (
          <button
            key={item}
            type="button"
            onClick={onClose}
            className="text-left text-2xl font-semibold text-white/80 hover:text-white transition-colors duration-150"
          >
            {item}
          </button>
        ))}
        <button
          type="button"
          onClick={onClose}
          className="text-left text-lg text-white/50 hover:text-white/80 transition-colors duration-150"
        >
          Sign in
        </button>
      </nav>
      <div className="px-6 pb-10 mt-auto">
        <button
          type="button"
          onClick={() => { onClose(); onGetStarted() }}
          className="w-full h-12 rounded-full text-white font-semibold text-base"
          style={{
            background: 'rgba(30,30,34,0.85)',
            border: '1px solid rgba(255,255,255,0.3)',
            backdropFilter: 'blur(10px)',
          }}
        >
          Get started free
        </button>
      </div>
    </div>
  )
}

// ─── Showcase Section ─────────────────────────────────────────────────────────
const SHOWCASE_ROWS: {
  img: string
  headline: string
  sub: string
  features: string[]
}[] = [
  {
    img: '/artifacts/3.png',
    headline: 'Compile in seconds, right in your browser',
    sub: 'WebAssembly TeX compiles your document locally with zero queue. Live diagnostics and SyncTeX keep you in flow.',
    features: ['Live error diagnostics', 'SyncTeX jump-to-source', 'Instant WebAssembly TeX', 'Multi-file compilation'],
  },
  {
    img: '/artifacts/2.png',
    headline: 'Pixel-perfect PDF alongside your source',
    sub: 'Side-by-side preview updates continuously as you type. Export publication-ready vector PDFs directly to camera-ready format.',
    features: ['Vector PDF rendering', 'Synchronized split view', 'One-click PDF export', 'Print-ready typography'],
  },
  {
    img: '/artifacts/1.png',
    headline: 'Organize every paper, chapter, and asset',
    sub: 'Manage multi-file projects, bibliographies, and figures with a unified workspace tree and continuous local auto-save.',
    features: ['Multi-file project tree', 'BibTeX citation manager', 'Offline-first storage', 'Asset & figure explorer'],
    },
  {
    img: '/artifacts/4.png',
    headline: 'Bring your own AI key — private by design',
    sub: 'Connect Claude, OpenAI, or Gemini with client-side AES-GCM encryption. Your keys and research never touch an intermediary server.',
    features: ['Client-side AES-GCM encryption', 'Claude, OpenAI & Gemini', 'Zero telemetry or logging', 'Direct provider connection'],
  },
]

function ShowcaseRow({
  row,
  flip,
}: {
  row: (typeof SHOWCASE_ROWS)[number]
  flip: boolean
}) {
  return (
    <div className="relative w-full py-20 lg:py-28 overflow-hidden">
      <div className="w-full max-w-[1400px] mx-auto px-6 sm:px-10 lg:px-16">
        <div
          className={`grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center ${
            flip ? 'lg:[&>*:first-child]:order-2 lg:[&>*:last-child]:order-1' : ''
          }`}
        >
          {/* Text column (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-6 z-10">
            <h3 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-white tracking-tight leading-[1.12]">
              {row.headline}
            </h3>

            <p className="text-base sm:text-lg text-white/60 leading-relaxed font-normal">
              {row.sub}
            </p>

            <div className="flex flex-col gap-3 pt-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-white/40">
                Features
              </span>
              <ul className="flex flex-col gap-2">
                {row.features.map((feature) => (
                  <li
                    key={feature}
                    className="text-sm sm:text-base text-white/80 font-medium flex items-center gap-2.5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white/40 shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Image column (7 cols) */}
          <div className="lg:col-span-7 relative flex items-center">
            {/* Enlarged image container bleeding 15-20% off screen */}
            <div
              className={`relative w-full ${
                flip
                  ? 'lg:w-[130%] lg:-ml-[30%] lg:justify-self-start'
                  : 'lg:w-[115%] lg:-mr-[15%] lg:justify-self-end'
              }`}
            >
              {/* Rounded card with prominent thick border, top glow, and bottom border fade/dissolve */}
              <div
                style={{
                  borderRadius: '28px',
                  border: '2.5px solid rgba(255, 255, 255, 0.42)',
                  boxShadow:
                    '0 -4px 24px -2px rgba(255, 255, 255, 0.22), inset 0 1.5px 0 rgba(255, 255, 255, 0.6), 0 24px 60px rgba(0, 0, 0, 0.9)',
                  overflow: 'hidden',
                  position: 'relative',
                  backgroundColor: '#0a0a0c',
                  maskImage:
                    'linear-gradient(to bottom, #000 0%, #000 60%, rgba(0,0,0,0.7) 78%, rgba(0,0,0,0.15) 92%, transparent 100%)',
                  WebkitMaskImage:
                    'linear-gradient(to bottom, #000 0%, #000 60%, rgba(0,0,0,0.7) 78%, rgba(0,0,0,0.15) 92%, transparent 100%)',
                }}
              >
                <img
                  src={row.img}
                  alt={row.headline}
                  loading="lazy"
                  className="w-full h-auto block select-none"
                />

                {/* Inner bottom gradient: fades image content to black */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: '38%',
                    background:
                      'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.6) 40%, #000000 85%, #000000 100%)',
                    pointerEvents: 'none',
                  }}
                />
              </div>

              {/* Outer bottom blur/merge gradient: guarantees bottom edge seamlessly bleeds into pure black background */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  bottom: -4,
                  left: 0,
                  right: 0,
                  height: '22%',
                  background:
                    'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.8) 50%, #000000 85%, #000000 100%)',
                  pointerEvents: 'none',
                  zIndex: 5,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main landing page ────────────────────────────────────────────────────────
export function LandingPage() {
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [navHidden, setNavHidden] = useState(false)

  const [mobileOpen, setMobileOpen] = useState(false)

  // Hide nav after scrolling past hero (~85vh), show glass style before that
  useEffect(() => {
    const handler = () => {
      const y = window.scrollY
      setScrolled(y > 20)
      setNavHidden(y > window.innerHeight * 0.85)
    }
    handler()
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  const goToApp = () => navigate('/auth')

  return (
    <>
      {/* ── Inline styles ───────────────────────────────────────────────── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&family=JetBrains+Mono:wght@500&display=swap');

        .landing-root {
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
          background-color: #000000;
          color: #ffffff;
        }

        /* Ken Burns on the background */
        @keyframes kenburns {
          0%   { transform: scale(1.00); }
          50%  { transform: scale(1.04); }
          100% { transform: scale(1.00); }
        }
        .hero-bg {
          animation: kenburns 30s ease-in-out infinite;
        }

        /* Load-in animations */
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeDown {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .anim-nav    { animation: fadeDown 600ms ease-out both; }
        .anim-h1     { animation: fadeUp 800ms ease-out 150ms both; }
        .anim-sub    { animation: fadeUp 800ms ease-out 300ms both; }
        .anim-pill   { animation: fadeUp 800ms ease-out 450ms both; }

        @keyframes videoBorderSpin {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to   { transform: translate(-50%, -50%) rotate(360deg); }
        }
        .video-border-glow {
          animation: videoBorderSpin 14s linear infinite;
        }

        @keyframes ditherDrift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.55; }
          50%      { transform: translate3d(-12px, -8px, 0) scale(1.03); opacity: 0.85; }
        }
        @keyframes ctaDitherPan {
          0%   { background-position: 0 0; }
          100% { background-position: 24px 24px; }
        }
        .cta-dither-field {
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 4 4' width='4' height='4' xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='1' height='1' x='0' y='0' fill='%23ffffff' fill-opacity='0.35'/%3E%3Crect width='1' height='1' x='2' y='2' fill='%23ffffff' fill-opacity='0.35'/%3E%3Crect width='1' height='1' x='1' y='3' fill='%23ffffff' fill-opacity='0.14'/%3E%3Crect width='1' height='1' x='3' y='1' fill='%23ffffff' fill-opacity='0.14'/%3E%3C/svg%3E");
          background-repeat: repeat;
          mask-image: radial-gradient(ellipse 55% 65% at 50% 50%, #000 0%, rgba(0,0,0,0.45) 45%, transparent 75%);
          -webkit-mask-image: radial-gradient(ellipse 55% 65% at 50% 50%, #000 0%, rgba(0,0,0,0.45) 45%, transparent 75%);
          animation: ditherDrift 14s ease-in-out infinite;
        }
        .cta-dither-btn {
          position: relative;
          overflow: hidden;
          height: 50px;
          padding: 0 34px;
          border-radius: 999px;
          background: rgba(24, 24, 28, 0.88);
          border: 1.5px solid rgba(255, 255, 255, 0.28);
          color: #ffffff;
          font-weight: 600;
          font-size: 16px;
          letter-spacing: -0.01em;
          cursor: pointer;
          box-shadow: 0 0 28px -6px rgba(255, 255, 255, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.22);
          transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s, box-shadow 0.25s, background 0.25s;
        }
        .cta-dither-btn::before {
          content: '';
          position: absolute;
          inset: 0;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 4 4' width='4' height='4' xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='1' height='1' x='0' y='0' fill='%23ffffff' fill-opacity='0.14'/%3E%3Crect width='1' height='1' x='2' y='2' fill='%23ffffff' fill-opacity='0.14'/%3E%3C/svg%3E");
          background-repeat: repeat;
          animation: ctaDitherPan 6s linear infinite;
          opacity: 0.7;
          pointer-events: none;
        }
        .cta-dither-btn::after {
          content: '';
          position: absolute;
          top: -50%;
          left: -60%;
          width: 45%;
          height: 200%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent);
          transform: rotate(22deg);
          transition: left 0.65s cubic-bezier(0.22, 1, 0.36, 1);
          pointer-events: none;
        }
        .cta-dither-btn:hover {
          transform: translateY(-2px);
          background: rgba(38, 38, 44, 0.95);
          border-color: rgba(255, 255, 255, 0.55);
          box-shadow: 0 0 38px -4px rgba(255, 255, 255, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.35);
        }
        .cta-dither-btn:hover::after {
          left: 130%;
        }
        .cta-dither-btn:active {
          transform: scale(0.98);
        }
        .cta-dither-btn:focus-visible {
          outline: 2px solid #fff;
          outline-offset: 4px;
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-bg, .anim-nav, .anim-h1, .anim-sub, .anim-pill, .video-border-glow, .cta-dither-field, .cta-dither-btn::before {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
          }
        }

        /* Command pill */
        .cmd-pill {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: min(480px, 90vw);
          height: 46px;
          padding: 0 18px 0 22px;
          border-radius: 999px;
          background: rgba(255,255,255,0.10);
          border: 1px solid rgba(255,255,255,0.22);
          backdrop-filter: blur(14px) saturate(120%);
          -webkit-backdrop-filter: blur(14px) saturate(120%);
          cursor: pointer;
          box-shadow: 0 8px 32px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.12);
          transition: background 0.2s, border-color 0.2s, transform 0.15s;
        }
        .cmd-pill:hover  { background: rgba(255,255,255,0.18); border-color: rgba(255,255,255,0.35); }
        .cmd-pill:active { transform: scale(0.985); }

        /* Nav link */
        .nav-link {
          font-size: 15px;
          font-weight: 500;
          color: rgba(255,255,255,0.82);
          transition: color 0.15s;
          display: flex;
          align-items: center;
        }
        .nav-link:hover { color: #fff; }
        .nav-link:focus-visible {
          outline: 2px solid #fff;
          outline-offset: 4px;
          border-radius: 4px;
        }

        /* Pill button */
        .btn-pill-nav {
          height: 40px;
          padding: 0 20px;
          border-radius: 999px;
          background: rgba(22,22,24,0.75);
          border: 1px solid rgba(255,255,255,0.22);
          color: #fff;
          font-weight: 600;
          font-size: 14.5px;
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          transition: background 0.2s, border-color 0.2s, transform 0.2s;
          cursor: pointer;
          white-space: nowrap;
        }
        .btn-pill-nav:hover  { background: rgba(40,40,44,0.85); border-color: rgba(255,255,255,0.4); }
        .btn-pill-nav:active { transform: scale(0.98); }
        .btn-pill-nav:focus-visible {
          outline: 2px solid #fff;
          outline-offset: 4px;
          border-radius: 999px;
        }
      `}</style>

      <div className="landing-root bg-black">
        {/* Mobile menu overlay */}
        <MobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} onGetStarted={goToApp} />

        {/* ── Navbar (outside hero stacking context; hidden past hero) ── */}
        <header
          className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
          style={{
            ...(scrolled ? {
              background: 'rgba(8,8,10,0.75)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
            } : {}),
            opacity: navHidden ? 0 : 1,
            visibility: navHidden ? 'hidden' : 'visible',
            pointerEvents: navHidden ? 'none' : 'auto',
            transform: navHidden ? 'translateY(-8px)' : 'translateY(0)',
          }}
        >
          <div
            className="anim-nav w-full px-6 md:px-8"
            style={{
              height: '72px',
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            {/* Logo */}
            <a
              href="/"
              className="flex items-center gap-2 no-underline"
              style={{ color: '#fff', fontWeight: 700, fontSize: '20px', letterSpacing: '-0.03em' }}
            >
              <img src="/favicon.svg" alt="" className="w-7 h-7 rounded-md" aria-hidden="true" />
              Papur
            </a>

            {/* Center nav — desktop */}
            <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
              <NavItem label="Features" items={['LaTeX editor', 'AI assistant', 'PDF preview', 'Collaboration']} />
              <NavItem label="Templates" items={['Research paper', 'Thesis', 'CV', 'Presentation']} />
              <NavItem label="Pricing" items={['Free', 'Pro', 'Team']} />
              <NavItem label="Docs" items={['Getting started', 'API reference', 'Changelog']} />
            </nav>

            {/* Right actions — desktop */}
            <div className="hidden md:flex items-center justify-end gap-5">
              <button
                type="button"
                onClick={goToApp}
                className="nav-link"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={goToApp}
                className="btn-pill-nav"
              >
                Get started free
              </button>
            </div>

            {/* Hamburger — mobile */}
            <div className="flex md:hidden justify-end">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="p-2 text-white/80 hover:text-white"
              >
                <svg viewBox="0 0 20 20" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M3 5h14M3 10h14M3 15h14" />
                </svg>
              </button>
            </div>
          </div>
        </header>

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section
          className="relative min-h-screen overflow-hidden bg-black"
          style={{ isolation: 'isolate' }}
        >
          {/* Background image with Ken Burns */}
          <div
            className="hero-bg absolute inset-0"
            style={{
              backgroundImage: 'url(/blackhole-2-1.jpg-dithered.png)',
              backgroundSize: 'cover',
              backgroundPosition: 'center bottom',
              backgroundRepeat: 'no-repeat',
              zIndex: -2,
            }}
            role="presentation"
            aria-hidden="true"
          />

          {/* Top fade overlay to neutral black */}
          <div
            className="absolute inset-x-0 top-0 pointer-events-none"
            style={{
              height: '25%',
              background: 'linear-gradient(to bottom, rgba(0,0,0,0.8), transparent)',
              zIndex: -1,
            }}
            aria-hidden="true"
          />

          {/* Vignette overlay — pure neutral black */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `
                radial-gradient(ellipse at 50% 55%, transparent 40%, rgba(0,0,0,0.7) 100%),
                linear-gradient(to bottom, rgba(0,0,0,0.15), rgba(0,0,0,0.4))
              `,
              zIndex: -1,
            }}
            aria-hidden="true"
          />

          {/* Bottom fade overlay to seamless pure black */}
          <div
            className="absolute inset-x-0 bottom-0 pointer-events-none"
            style={{
              height: '32%',
              background: 'linear-gradient(to bottom, transparent, #000000)',
              zIndex: -1,
            }}
            aria-hidden="true"
          />

          {/* ── Hero content ─────────────────────────────────────────── */}
          <div
            className="relative z-10 flex flex-col items-center text-center px-5"
            style={{
              paddingTop: 'clamp(160px, 28vh, 300px)',
              gap: '24px',
            }}
          >
            {/* Eyebrow badge */}
            <div
              className="anim-nav inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide"
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                color: 'rgba(255,255,255,0.85)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 inline-block" />
              Bring your own API key
            </div>

            {/* H1 */}
            <h1
              className="anim-h1 text-white font-extrabold"
              style={{
                fontSize: 'clamp(2.75rem, 6vw, 5rem)',
                lineHeight: 1.05,
                letterSpacing: '-0.02em',
                textShadow: '0 2px 24px rgba(0,0,0,0.45), 0 0 60px rgba(0,0,0,0.25)',
                maxWidth: '880px',
                textWrap: 'balance',
              } as React.CSSProperties}
            >
              Write LaTeX.<br className="hidden sm:block" /> Ship papers faster.
            </h1>

            {/* Subheadline */}
            <p
              className="anim-sub"
              style={{
                fontSize: 'clamp(1rem, 1.4vw, 1.25rem)',
                fontWeight: 500,
                lineHeight: 1.5,
                color: 'rgba(255,255,255,0.82)',
                maxWidth: '540px',
                textWrap: 'balance',
              } as React.CSSProperties}
            >
              A browser-native LaTeX editor with live PDF preview.<br />
              AI-assisted editing. No install. Compiles in seconds.
            </p>

            {/* CTA button */}
            <div className="anim-pill">
              <button
                type="button"
                onClick={goToApp}
                className="btn-pill-nav"
                style={{ height: '48px', padding: '0 36px', fontSize: '16px' }}
              >
                Start writing
              </button>
            </div>

            {/* BYOK note */}
            <p
              className="anim-pill type-caption"
              style={{ color: 'rgba(255,255,255,0.45)', marginTop: '-8px' }}
            >
              Use your own AI API key — yours stays yours, always encrypted at rest
            </p>
          </div>
        </section>

        {/* ── Below-fold Bento Grid ─────────────────────────────────── */}
        <section
          className="relative py-24 px-5 flex flex-col items-center text-center gap-12"
          style={{
            background: '#000000',
          }}
        >
          <div className="flex flex-col items-center gap-3">
            <h2
              className="text-white font-bold"
              style={{
                fontSize: 'clamp(1.75rem, 3.5vw, 2.75rem)',
                letterSpacing: '-0.02em',
                lineHeight: 1.1,
                maxWidth: '640px',
                textWrap: 'balance',
              } as React.CSSProperties}
            >
              Everything you need to write academic papers
            </h2>
            <p
              className="text-sm md:text-base text-white/50 max-w-[540px]"
              style={{ textWrap: 'balance' } as React.CSSProperties}
            >
              Zero setup, instant WebAssembly TeX compilation, and private AI assistance engineered for academic rigor.
            </p>
          </div>

          <BentoGrid />
        </section>

        {/* ── Demo Video Section ────────────────────────────────────────── */}
        <section
          className="relative w-full py-16 lg:py-24 px-6 sm:px-10 lg:px-16"
          style={{ background: '#000000' }}
        >
          <div className="w-full max-w-[860px] mx-auto relative">
            {/* Rounded frame with slow, light moving white border glow (no bottom blur) */}
            <div
              style={{
                borderRadius: '28px',
                padding: '2.5px',
                position: 'relative',
                overflow: 'hidden',
                backgroundColor: 'rgba(255, 255, 255, 0.18)',
                boxShadow:
                  '0 0 40px -8px rgba(255, 255, 255, 0.12), 0 24px 60px rgba(0, 0, 0, 0.9)',
              }}
            >
              {/* Rotating soft white highlight along the border */}
              <div
                aria-hidden="true"
                className="video-border-glow pointer-events-none"
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: '200%',
                  aspectRatio: '1 / 1',
                  background:
                    'conic-gradient(from 0deg, transparent 0deg, transparent 295deg, rgba(255, 255, 255, 0.35) 325deg, rgba(255, 255, 255, 0.8) 342deg, rgba(255, 255, 255, 0.35) 356deg, transparent 360deg)',
                  filter: 'blur(2px)',
                }}
              />

              {/* Inner video surface */}
              <div
                style={{
                  borderRadius: '25.5px',
                  overflow: 'hidden',
                  position: 'relative',
                  backgroundColor: '#0a0a0c',
                  zIndex: 1,
                }}
              >
                <video
                  src="/artifacts/Papur_demo.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  controls
                  className="w-full h-auto block select-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ── Showcase Section ──────────────────────────────────────────── */}
        <section style={{ background: '#000000', overflowX: 'clip' }}>
          {SHOWCASE_ROWS.map((row, i) => (
            <ShowcaseRow key={row.img} row={row} flip={i % 2 === 1} />
          ))}
        </section>

        {/* ── Marquee ───────────────────────────────────────────────── */}
        {(() => {
          const S = ({ d }: { d: string }) => (
            <svg width="40" height="40" viewBox="0 0 24 24" fill="white" style={{ opacity: 0.55, flexShrink: 0 }}>
              <path d={d} />
            </svg>
          )
          const logos = [
            { name: 'OpenAI',    el: <S d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0L4.071 14.11A4.503 4.503 0 0 1 2.34 7.896zm16.597 3.855-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.816 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.393-.667zm2.01-3.023-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.816-2.788a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365 2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" /> },
            { name: 'Gemini',    el: <S d="M11.9999 0C11.9999 6.6274 6.6273 12 0 12 6.6273 12 11.9999 17.3726 11.9999 24 11.9999 17.3726 17.3725 12 24 12 17.3725 12 11.9999 6.6274 11.9999 0Z" /> },
            { name: 'Claude',    el: <S d="M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z" /> },
            { name: 'Meta',    el: <S d="M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z" /> },
            { name: 'Microsoft', el: <S d="M0 0h11.377v11.372H0zm12.623 0H24v11.372H12.623zM0 12.628h11.377V24H0zm12.623 0H24V24H12.623z" /> },
            { name: 'GitHub',    el: <S d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /> },
            { name: 'Vercel',    el: <S d="M24 22.525H0l12-21.05 12 21.05z" /> },
            { name: 'Mistral', el: <S d="M17.143 3.429v3.428h-3.429v3.429h-3.428V6.857H6.857V3.43H3.43v13.714H0v3.428h10.286v-3.428H6.857v-3.429h3.429v3.429h3.429v-3.429h3.428v3.429h-3.428v3.428H24v-3.428h-3.43V3.429z" /> },
            { name: 'xAI',       el: <svg width="40" height="40" viewBox="0 0 24 24" fill="white" style={{ opacity: 0.55, flexShrink: 0 }}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.747l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg> },
          ]

          const Track = () => (
            <div style={{ display: 'flex', alignItems: 'center', gap: '72px', paddingRight: '72px' }}>
              {logos.map((l) => (
                <div key={l.name} style={{ display: 'flex', alignItems: 'center', gap: '15px', flexShrink: 0 }}>
                  {l.el}
                  <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '21px', fontWeight: 600, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                    {l.name}
                  </span>
                </div>
              ))}
            </div>
          )

          return (
            <section style={{ background: '#000', borderTop: '1px solid rgba(255,255,255,0.07)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '36px 0' }}>
              <p className="text-center mb-7 select-none">
                <span style={{ color: 'rgba(255,255,255,0.22)', fontSize: '11px', fontWeight: 400, marginRight: '7px', letterSpacing: '0.03em', fontStyle: 'italic' }}>Not yet</span>
                <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase' }}>Supported by</span>
              </p>
              <div style={{ overflow: 'hidden', position: 'relative' }}>
                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '160px', background: 'linear-gradient(to right, #000, transparent)', zIndex: 2, pointerEvents: 'none' }} />
                <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '160px', background: 'linear-gradient(to left, #000, transparent)', zIndex: 2, pointerEvents: 'none' }} />
                <div style={{ display: 'flex', animation: 'marqueeScroll 55s linear infinite', width: 'max-content', alignItems: 'center' }}>
                  <Track /><Track />
                </div>
              </div>
              <style>{`@keyframes marqueeScroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>
            </section>
          )
        })()}
        {/* ── CTA Section ───────────────────────────────────────────────── */}
        <section
          className="relative py-28 px-5 flex flex-col items-center text-center gap-12 overflow-hidden"
          style={{ background: '#000000', borderTop: '1px solid rgba(255,255,255,0.07)' }}
        >
          {/* Ambient drifting dither field behind CTA */}
          <div
            aria-hidden="true"
            className="cta-dither-field absolute inset-0 pointer-events-none select-none"
          />

          {/* Final CTA */}
          <div className="relative z-10 flex flex-col items-center gap-4 mt-2">
            <button
              type="button"
              onClick={goToApp}
              className="cta-dither-btn"
            >
              <span className="relative z-10">Start writing for free</span>
            </button>
            <p className="text-xs" style={{ color: 'rgba(255,255,255,0.35)' }}>
              Already have an account?{' '}
              <button
                type="button"
                onClick={goToApp}
                className="underline underline-offset-2 hover:text-white/70 transition-colors"
                style={{ color: 'rgba(255,255,255,0.5)' }}
              >
                Sign in
              </button>
            </p>
          </div>
        </section>

        {/* ── Footer ───────────────────────────────────────────────────── */}
        <footer
          className="py-8 px-6 flex flex-wrap items-center justify-between gap-4 text-xs"
          style={{
            background: '#000000',
            borderTop: '1px solid rgba(255,255,255,0.07)',
            color: 'rgba(255,255,255,0.3)',
          }}
        >
          <span className="font-bold text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>Papur</span>
          <span>© {new Date().getFullYear()} Papur. All rights reserved.</span>
          <div className="flex gap-5">
            {['Privacy', 'Terms', 'Contact'].map((l) => (
              <button
                key={l}
                type="button"
                className="hover:text-white/60 transition-colors"
              >
                {l}
              </button>
            ))}
          </div>
        </footer>
      </div>
    </>
  )
}
