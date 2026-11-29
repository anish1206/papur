import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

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
            background: 'rgba(20,10,16,0.75)',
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
        background: 'rgba(10,5,10,0.92)',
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
            background: 'rgba(60,30,40,0.8)',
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

// ─── Main landing page ────────────────────────────────────────────────────────
export function LandingPage() {
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  // Scroll-to-glass nav
  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20)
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

        @media (prefers-reduced-motion: reduce) {
          .hero-bg, .anim-nav, .anim-h1, .anim-sub, .anim-pill {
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
          background: rgba(30,20,24,0.65);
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
        .btn-pill-nav:hover  { background: rgba(60,40,48,0.8); border-color: rgba(255,255,255,0.4); }
        .btn-pill-nav:active { transform: scale(0.98); }
        .btn-pill-nav:focus-visible {
          outline: 2px solid #fff;
          outline-offset: 4px;
          border-radius: 999px;
        }
      `}</style>

      <div className="landing-root">
        {/* Mobile menu overlay */}
        <MobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} onGetStarted={goToApp} />

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section
          className="relative min-h-screen overflow-hidden"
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

          {/* Top fade overlay */}
          <div
            className="absolute inset-x-0 top-0 pointer-events-none"
            style={{
              height: '22%',
              background: 'linear-gradient(to bottom, rgba(10,6,12,0.55), transparent)',
              zIndex: -1,
            }}
            aria-hidden="true"
          />

          {/* Vignette overlay */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `
                radial-gradient(ellipse at 50% 55%, transparent 40%, rgba(15,5,10,0.45) 100%),
                linear-gradient(to bottom, rgba(0,0,0,0.10), rgba(0,0,0,0.25))
              `,
              zIndex: -1,
            }}
            aria-hidden="true"
          />

          {/* ── Navbar ───────────────────────────────────────────────── */}
          <header
            className="anim-nav fixed top-0 left-0 right-0 z-30 transition-all duration-300"
            style={scrolled ? {
              background: 'rgba(20,12,16,0.55)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
            } : {}}
          >
            <div
              className="w-full px-6 md:px-8"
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

        {/* ── Below-fold teaser ─────────────────────────────────────── */}
        <section
          className="relative py-24 px-5 flex flex-col items-center text-center gap-10"
          style={{
            background: 'linear-gradient(to bottom, #0a060c, #111318)',
          }}
        >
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 w-full max-w-5xl">
            {[
              {
                icon: (
                  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                    <polyline points="10 9 9 9 8 9" />
                  </svg>
                ),
                title: 'Full LaTeX editor',
                desc: 'Syntax highlighting, bracket matching, and auto-save built into the browser.',
              },
              {
                icon: (
                  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <path d="M3 9h18M9 21V9" />
                  </svg>
                ),
                title: 'Live PDF preview',
                desc: 'WebAssembly-powered TeX compilation. See your PDF seconds after you type.',
              },
              {
                icon: (
                  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                  </svg>
                ),
                title: 'AI-assisted editing',
                desc: 'Ask the AI to fix errors, write equations, restructure sections, or explain output.',
              },
              {
                icon: (
                  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                    <polyline points="16 6 12 2 8 6" />
                    <line x1="12" y1="2" x2="12" y2="15" />
                  </svg>
                ),
                title: 'One-click export',
                desc: 'Download your compiled PDF instantly. No server round-trip, no waiting.',
              },
              {
                icon: (
                  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                ),
                title: 'Secure & private',
                desc: 'All files stored encrypted. AI keys are never logged. Projects are yours alone.',
              },
              {
                icon: (
                  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                ),
                title: 'No install, ever',
                desc: 'Open a browser, sign in, and start writing. Works on any device.',
              },
            ].map(({ icon, title, desc }) => (
              <div
                key={title}
                className="flex flex-col gap-3 p-6 rounded-2xl text-left"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <span style={{ color: 'rgba(255,255,255,0.6)' }}>{icon}</span>
                <h3 className="text-white font-semibold text-base">{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.5)' }}>{desc}</p>
              </div>
            ))}
          </div>

          {/* Final CTA */}
          <div className="flex flex-col items-center gap-4 mt-6">
            <button
              type="button"
              onClick={goToApp}
              className="btn-pill-nav"
              style={{ height: '48px', padding: '0 32px', fontSize: '16px' }}
            >
              Start writing for free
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
            background: '#0a060c',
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
