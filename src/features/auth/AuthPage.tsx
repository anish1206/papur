import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { useDarkMode } from '@/lib/useDarkMode'

type AuthMode = 'signin' | 'signup' | 'recovery'

// ─── Auth page ────────────────────────────────────────────────────────────────
export function AuthPage() {
  const navigate = useNavigate()
  const [dark, ] = useDarkMode()
  const [mode, setMode] = useState<AuthMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (err) throw err
      } else if (mode === 'signup') {
        const { error: err } = await supabase.auth.signUp({ email: email.trim(), password })
        if (err) throw err
        setNotice('Check your email to confirm your account, then sign in.')
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth`,
        })
        if (err) throw err
        setNotice('Password reset instructions sent if an account exists for that email.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setError(null)
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (err) setError(err.message)
  }

  // Colour tokens — clean blue/neutral palette
  const cardBg      = dark ? 'rgba(18,18,26,0.82)'    : 'rgba(255,255,255,0.80)'
  const cardBorder  = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)'
  const headingClr  = dark ? '#f4f4f5'                : '#0a0a0a'
  const subClr      = dark ? 'rgba(255,255,255,0.50)' : 'rgba(0,0,0,0.45)'
  const labelClr    = dark ? 'rgba(255,255,255,0.60)' : 'rgba(0,0,0,0.55)'
  const inputBg     = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'
  const inputBorder = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'
  const inputClr    = dark ? '#f4f4f5'                : '#0a0a0a'
  const dividerClr  = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'
  const dividerText = dark ? 'rgba(255,255,255,0.30)' : 'rgba(0,0,0,0.30)'
  const googleBg    = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'
  const googleClr   = dark ? '#f4f4f5'                : '#0a0a0a'
  const googleHover = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)'
  const linkClr     = dark ? '#7cb5ff'                : '#0075de'
  const mutedClr    = dark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'
  const alertBg     = dark ? 'rgba(221,91,0,0.15)'    : 'rgba(221,91,0,0.08)'
  const alertBorder = 'rgba(221,91,0,0.4)'
  const noticeBg    = dark ? 'rgba(26,174,57,0.12)'   : 'rgba(26,174,57,0.08)'
  const noticeBorder= 'rgba(26,174,57,0.35)'

  const inputClass = `w-full type-body-sm rounded-lg px-3 py-2.5 outline-none transition-colors`

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#0d0d12', position: 'relative' }}>

      {/* Dithered blackhole background */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: 'url(/blackhole-2-1.jpg-dithered.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          zIndex: 0,
        }}
        aria-hidden="true"
      />
      {/* Dark overlay so the form stays readable */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{ background: 'rgba(10,6,8,0.55)', zIndex: 0 }}
        aria-hidden="true"
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col min-h-screen">

        {/* Header */}
        <header className="px-6 py-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5"
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <img src="/favicon.svg" alt="" className="w-7 h-7 rounded-md" aria-hidden="true" />
            <span className="type-title" style={{ color: dark ? '#f4f4f5' : '#0a0a0a' }}>Papur</span>
          </button>

        </header>

        {/* Card */}
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div
            className="w-full max-w-md rounded-2xl p-7 sm:p-9"
            style={{
              background: cardBg,
              border: `1px solid ${cardBorder}`,
              backdropFilter: 'blur(32px)',
              WebkitBackdropFilter: 'blur(32px)',
              boxShadow: dark
                ? '0 24px 64px rgba(0,0,0,0.6)'
                : '0 24px 64px rgba(0,0,0,0.12)',
            }}
          >
            <h1 className="type-heading-2 mb-1.5" style={{ color: headingClr }}>
              {mode === 'signin' ? 'Welcome back'
                : mode === 'signup' ? 'Create your account'
                : 'Reset password'}
            </h1>
            <p className="type-body-sm mb-7" style={{ color: subClr }}>
              {mode === 'recovery'
                ? 'Enter your email to receive a reset link.'
                : 'Your LaTeX workspace, always in the browser.'}
            </p>

            {!isSupabaseConfigured && (
              <div role="alert" className="mb-4 p-3 rounded-lg type-caption"
                style={{ background: alertBg, border: `1px solid ${alertBorder}`, color: headingClr }}>
                Supabase environment variables are missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.
              </div>
            )}

            {error && (
              <div role="alert" className="mb-4 p-3 rounded-lg type-caption"
                style={{ background: alertBg, border: `1px solid ${alertBorder}`, color: headingClr }}>
                {error}
              </div>
            )}

            {notice && (
              <div role="status" className="mb-4 p-3 rounded-lg type-caption"
                style={{ background: noticeBg, border: `1px solid ${noticeBorder}`, color: headingClr }}>
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="auth-email" className="block type-caption mb-1.5" style={{ color: labelClr }}>
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                  style={{ background: inputBg, border: `1px solid ${inputBorder}`, color: inputClr }}
                />
              </div>

              {mode !== 'recovery' && (
                <div>
                  <label htmlFor="auth-password" className="block type-caption mb-1.5" style={{ color: labelClr }}>
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                    style={{ background: inputBg, border: `1px solid ${inputBorder}`, color: inputClr }}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full bg-primary hover:bg-primary-active text-on-primary type-button rounded-full py-2.5 px-4 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Working...'
                  : mode === 'signin' ? 'Sign in'
                  : mode === 'signup' ? 'Create account'
                  : 'Send reset link'}
              </button>
            </form>

            {mode !== 'recovery' && (
              <>
                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1" style={{ background: dividerClr }} />
                  <span className="type-caption" style={{ color: dividerText }}>or</span>
                  <div className="h-px flex-1" style={{ background: dividerClr }} />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full type-button rounded-full py-2.5 px-4 transition-colors cursor-pointer border flex items-center justify-center gap-2.5"
                  style={{ background: googleBg, borderColor: inputBorder, color: googleClr }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = googleHover)}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.background = googleBg)}
                >
                  <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
                    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
                    <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z"/>
                    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.163 6.656 3.58 9 3.58z"/>
                  </svg>
                  Continue with Google
                </button>
              </>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 type-caption" style={{ color: mutedClr }}>
              {mode === 'signin' ? (
                <>
                  <button type="button"
                    onClick={() => { setMode('signup'); setError(null); setNotice(null) }}
                    className="hover:underline cursor-pointer" style={{ color: linkClr }}>
                    Create an account
                  </button>
                  <button type="button"
                    onClick={() => { setMode('recovery'); setError(null); setNotice(null) }}
                    className="hover:underline cursor-pointer" style={{ color: mutedClr }}>
                    Forgot password?
                  </button>
                </>
              ) : (
                <button type="button"
                  onClick={() => { setMode('signin'); setError(null); setNotice(null) }}
                  className="hover:underline cursor-pointer" style={{ color: linkClr }}>
                  Back to sign in
                </button>
              )}
            </div>
          </div>
        </main>

        <footer className="px-6 py-4 text-center type-caption" style={{ color: mutedClr }}>
          Your AI key is encrypted at rest and never logged.
        </footer>
      </div>
    </div>
  )
}
