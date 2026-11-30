import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { MAX_PROJECTS_PER_USER } from '@/lib/path'
import {
  createProject,
  deleteProject,
  listProjects,
  renameProject,
  type ProjectRecord,
} from './projectApi'

export function ProjectsDashboard() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [showNamePrompt, setShowNamePrompt] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const rows = await listProjects()
      setProjects(rows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!user || !newName.trim()) return
    setCreating(true)
    setError(null)
    try {
      const created = await createProject(user.id, newName)
      setNewName('')
      setShowNamePrompt(false)
      navigate(`/project/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create project.')
    } finally {
      setCreating(false)
    }
  }

  const handleCancelCreate = () => {
    setShowNamePrompt(false)
    setNewName('')
  }

  const handleRename = async (projectId: string) => {
    if (!editingName.trim()) return
    setError(null)
    try {
      const updated = await renameProject(projectId, editingName)
      setProjects((prev) => prev.map((p) => (p.id === projectId ? updated : p)))
      setEditingId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename project.')
    }
  }

  const handleDelete = async (project: ProjectRecord) => {
    if (!window.confirm(`Delete "${project.name}" and all its files?`)) return
    setError(null)
    try {
      await deleteProject(project.id)
      setProjects((prev) => prev.filter((p) => p.id !== project.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete project.')
    }
  }

  const atLimit = projects.length >= MAX_PROJECTS_PER_USER

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundImage: 'url(/dark-textured-surface-with-a-spotlight-photo.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    >
      {/* Background overlay to deepen contrast */}
      <div className="fixed inset-0 bg-black/40 pointer-events-none" aria-hidden="true" />

      {/* Header — glass */}
      <header
        className="relative z-10 px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b"
        style={{
          background: 'rgba(255,255,255,0.12)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderColor: 'rgba(255,255,255,0.2)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true">
            <img src="/favicon.svg" alt="" className="w-7 h-7 rounded-md" />
          </span>
          <span className="type-title text-white drop-shadow">Papur</span>
        </div>

        <div className="flex items-center gap-4">
          <span className="type-caption text-white/70">{user?.email}</span>
          <button
            type="button"
            onClick={signOut}
            className="type-button rounded-md px-3.5 py-1.5 cursor-pointer border transition-colors"
            style={{
              background: 'rgba(255,255,255,0.15)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              borderColor: 'rgba(255,255,255,0.25)',
              color: 'white',
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-10">

        {/* Title row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="type-heading-1 text-white drop-shadow">Projects</h1>
            <p className="type-body-sm mt-1" style={{ color: 'rgba(255,255,255,0.65)' }}>
              {projects.length} of {MAX_PROJECTS_PER_USER} projects used. 25 MB limit per project.
            </p>
          </div>

          <button
            type="button"
            disabled={atLimit}
            onClick={() => setShowNamePrompt(true)}
            className="bg-primary hover:bg-primary-active text-on-primary type-button rounded-full px-5 py-2 disabled:opacity-50 cursor-pointer shadow-lg"
          >
            New project
          </button>
        </div>

        {/* New project modal */}
        {showNamePrompt && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.5)' }}
            onClick={handleCancelCreate}
          >
            <div
              className="rounded-xl p-6 w-full max-w-sm mx-4 border"
              style={{
                background: 'rgba(255,255,255,0.18)',
                backdropFilter: 'blur(32px)',
                WebkitBackdropFilter: 'blur(32px)',
                borderColor: 'rgba(255,255,255,0.3)',
                boxShadow: '0 8px 40px rgba(0,0,0,0.35)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="type-heading-3 text-white mb-4">New project</h2>
              <form onSubmit={handleCreate} className="flex flex-col gap-4">
                <div>
                  <label
                    htmlFor="new-project-name"
                    className="type-body-sm block mb-1.5"
                    style={{ color: 'rgba(255,255,255,0.75)' }}
                  >
                    Project title
                  </label>
                  <input
                    id="new-project-name"
                    type="text"
                    placeholder="e.g. My Research Paper"
                    value={newName}
                    maxLength={100}
                    disabled={creating}
                    onChange={(e) => setNewName(e.target.value)}
                    autoFocus
                    onKeyDown={(e) => { if (e.key === 'Escape') handleCancelCreate() }}
                    className="type-body-sm rounded-xs px-3 py-2 w-full disabled:opacity-60 outline-none focus:ring-2 focus:ring-white/40"
                    style={{
                      background: 'rgba(255,255,255,0.15)',
                      border: '1px solid rgba(255,255,255,0.3)',
                      color: 'white',
                    }}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCancelCreate}
                    disabled={creating}
                    className="type-button rounded-full px-4 py-2 disabled:opacity-50 cursor-pointer border transition-colors"
                    style={{
                      background: 'rgba(255,255,255,0.1)',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                      borderColor: 'rgba(255,255,255,0.25)',
                      color: 'white',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating || !newName.trim()}
                    className="bg-primary hover:bg-primary-active text-on-primary type-button rounded-full px-5 py-2 disabled:opacity-50 cursor-pointer"
                  >
                    {creating ? 'Creating...' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* At-limit warning */}
        {atLimit && (
          <div
            className="mb-6 p-3 rounded-lg type-body-sm border"
            style={{
              background: 'rgba(255,255,255,0.12)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              borderColor: 'rgba(255,255,255,0.2)',
              color: 'rgba(255,255,255,0.85)',
            }}
          >
            You have reached the 10-project limit. Delete an existing project to create a new one.
          </div>
        )}

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-lg border flex items-center justify-between gap-4"
            style={{
              background: 'rgba(221,91,0,0.2)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              borderColor: 'rgba(221,91,0,0.5)',
            }}
          >
            <span className="type-body-sm text-white">{error}</span>
            <button
              type="button"
              onClick={load}
              className="type-caption rounded-md px-3 py-1.5 cursor-pointer border"
              style={{
                background: 'rgba(255,255,255,0.15)',
                borderColor: 'rgba(255,255,255,0.25)',
                color: 'white',
              }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Content area */}
        {loading ? (
          <div
            className="rounded-xl p-8 text-center type-body-sm border"
            style={{
              background: 'rgba(255,255,255,0.1)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              borderColor: 'rgba(255,255,255,0.2)',
              color: 'rgba(255,255,255,0.7)',
            }}
          >
            Loading your projects...
          </div>
        ) : projects.length === 0 ? (
          <div
            className="rounded-xl p-10 text-center border"
            style={{
              background: 'rgba(255,255,255,0.1)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              borderColor: 'rgba(255,255,255,0.2)',
            }}
          >
            <h2 className="type-heading-3 text-white mb-2">No projects yet</h2>
            <p className="type-body-sm max-w-md mx-auto" style={{ color: 'rgba(255,255,255,0.6)' }}>
              Click New project to start a LaTeX workspace with main.tex.
            </p>
          </div>
        ) : (
          <div
            className="rounded-xl overflow-hidden border"
            style={{
              background: 'rgba(255,255,255,0.1)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              borderColor: 'rgba(255,255,255,0.2)',
              boxShadow: '0 8px 40px rgba(0,0,0,0.25)',
            }}
          >
            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.08)' }}>
                  <th className="type-eyebrow px-4 py-3" style={{ color: 'rgba(255,255,255,0.55)' }}>Project</th>
                  <th className="type-eyebrow px-4 py-3 hidden sm:table-cell" style={{ color: 'rgba(255,255,255,0.55)' }}>
                    Root file
                  </th>
                  <th className="type-eyebrow px-4 py-3 hidden md:table-cell" style={{ color: 'rgba(255,255,255,0.55)' }}>
                    Updated
                  </th>
                  <th className="type-eyebrow px-4 py-3 text-right" style={{ color: 'rgba(255,255,255,0.55)' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => (
                  <tr
                    key={project.id}
                    style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}
                    className="last:border-b-0 transition-colors hover:bg-white/5"
                  >
                    <td className="px-4 py-3">
                      {editingId === project.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingName}
                            maxLength={100}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRename(project.id)
                              if (e.key === 'Escape') setEditingId(null)
                            }}
                            className="type-body-sm rounded-xs px-2 py-1 outline-none"
                            style={{
                              background: 'rgba(255,255,255,0.15)',
                              border: '1px solid rgba(255,255,255,0.3)',
                              color: 'white',
                            }}
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleRename(project.id)}
                            className="type-caption hover:underline cursor-pointer"
                            style={{ color: '#62aef0' }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="type-caption hover:text-white cursor-pointer"
                            style={{ color: 'rgba(255,255,255,0.5)' }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate(`/project/${project.id}`)}
                          className="type-body-sm font-medium text-left cursor-pointer hover:underline"
                          style={{ color: 'white' }}
                        >
                          {project.name}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 type-caption hidden sm:table-cell" style={{ color: 'rgba(255,255,255,0.5)' }}>
                      {project.root_file_path}
                    </td>
                    <td className="px-4 py-3 type-caption hidden md:table-cell" style={{ color: 'rgba(255,255,255,0.5)' }}>
                      {new Date(project.updated_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/project/${project.id}`)}
                          className="type-caption rounded-md px-3 py-1 cursor-pointer border transition-colors hover:bg-white/10"
                          style={{
                            background: 'rgba(255,255,255,0.1)',
                            borderColor: 'rgba(255,255,255,0.2)',
                            color: 'white',
                          }}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(project.id)
                            setEditingName(project.name)
                          }}
                          className="type-caption rounded-md px-3 py-1 cursor-pointer border transition-colors hover:bg-white/10"
                          style={{
                            background: 'rgba(255,255,255,0.08)',
                            borderColor: 'rgba(255,255,255,0.15)',
                            color: 'rgba(255,255,255,0.7)',
                          }}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(project)}
                          aria-label={`Delete ${project.name}`}
                          title="Delete project"
                          className="rounded-md px-2 py-1 cursor-pointer border transition-colors hover:bg-red-500/20"
                          style={{
                            background: 'rgba(221,91,0,0.12)',
                            borderColor: 'rgba(221,91,0,0.3)',
                            color: '#ff9966',
                          }}
                        >
                          <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M2 4h12M5 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M6 7v5M10 7v5M3 4l1 9a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-9" />
                          </svg>
                        </button>
                      </div>
                    </td>                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}
