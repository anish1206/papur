import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/features/auth/AuthContext'
import { AuthPage } from '@/features/auth/AuthPage'
import { LandingPage } from '@/features/landing/LandingPage'
import { ProjectsDashboard } from '@/features/projects/ProjectsDashboard'
import { WorkspacePage } from '@/features/editor/WorkspacePage'
import { loadAiSettings, saveAiSettings, type AiSettings, type AiSettingsDraft } from '@/lib/aiClient'

const INITIAL_AI_SETTINGS: AiSettings = {
  provider: 'gemini',
  baseUrl: '',
  model: 'gemini-2.5-flash',
  hasApiKey: false,
}

function AppRoutes({
  aiSettings,
  onUpdateAiSettings,
}: {
  aiSettings: AiSettings
  onUpdateAiSettings: (next: AiSettings) => void
}) {
  const { user, loading } = useAuth()
  const [aiSettingsLoading, setAiSettingsLoading] = useState(true)
  const [aiSettingsError, setAiSettingsError] = useState<string | null>(null)

  useEffect(() => {
    if (loading) return
    let cancelled = false

    if (!user) {
      onUpdateAiSettings(INITIAL_AI_SETTINGS)
      setAiSettingsLoading(false)
      setAiSettingsError(null)
      return
    }

    setAiSettingsLoading(true)
    loadAiSettings()
      .then((settings) => {
        if (cancelled) return
        onUpdateAiSettings(settings)
        setAiSettingsError(null)
      })
      .catch((err) => {
        if (cancelled) return
        onUpdateAiSettings(INITIAL_AI_SETTINGS)
        setAiSettingsError(err instanceof Error ? err.message : 'Could not load AI settings.')
      })
      .finally(() => {
        if (!cancelled) setAiSettingsLoading(false)
      })

    return () => { cancelled = true }
  }, [loading, user?.id, onUpdateAiSettings])

  const handleSaveAiSettings = useCallback(
    async (next: AiSettingsDraft) => {
      const saved = await saveAiSettings(next)
      onUpdateAiSettings(saved)
      setAiSettingsError(null)
      return saved
    },
    [onUpdateAiSettings]
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas-soft flex items-center justify-center type-body-sm text-ink-muted">
        Checking session...
      </div>
    )
  }

  return (
    <Routes>
      {/* Public landing page — always accessible */}
      <Route path="/" element={<LandingPage />} />

      {/* Auth page — redirect to dashboard if already signed in */}
      <Route
        path="/auth"
        element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />}
      />

      {/* Protected routes */}
      <Route
        path="/dashboard"
        element={user ? <ProjectsDashboard /> : <Navigate to="/auth" replace />}
      />
      <Route
        path="/project/:projectId"
        element={
          user ? (
            <WorkspacePage
              aiSettings={aiSettings}
              aiSettingsLoading={aiSettingsLoading}
              aiSettingsError={aiSettingsError}
              onUpdateAiSettings={handleSaveAiSettings}
            />
          ) : (
            <Navigate to="/auth" replace />
          )
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export function App() {
  const [aiSettings, setAiSettings] = useState<AiSettings>(INITIAL_AI_SETTINGS)

  const clearSessionSecrets = useCallback(() => {
    setAiSettings(INITIAL_AI_SETTINGS)
  }, [])

  return (
    <BrowserRouter>
      <AuthProvider onSignOutCleanup={clearSessionSecrets}>
        <AppRoutes aiSettings={aiSettings} onUpdateAiSettings={setAiSettings} />
      </AuthProvider>
    </BrowserRouter>
  )
}
