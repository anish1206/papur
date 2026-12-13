import { supabase } from '@/lib/supabase'
import { sha256Hex } from '@/lib/hash'
import {
  MAX_FILE_BYTES,
  MAX_PROJECT_BYTES,
  MAX_PROJECTS_PER_USER,
  detectImageMimeFromMagicBytes,
  validateRelativePath,
} from '@/lib/path'

export interface ProjectRecord {
  id: string
  owner_id: string
  name: string
  root_file_path: string
  created_at: string
  updated_at: string
}

export interface ProjectFileRecord {
  id: string
  project_id: string
  owner_id: string
  path: string
  name: string
  kind: 'file' | 'folder'
  mime_type: string | null
  size_bytes: number | null
  storage_path: string | null
  content_sha256: string | null
  created_at: string
  updated_at: string
}

const BUCKET = 'papur-projects'

const STARTER_MAIN_TEX = `\\documentclass{article}

\\begin{document}

Hello, world!

\\end{document}
`

export function buildStoragePath(userId: string, projectId: string, relPath: string): string {
  return `${userId}/${projectId}/source/${relPath}`
}

export async function listProjects(): Promise<ProjectRecord[]> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as ProjectRecord[]
}

export async function getProject(projectId: string): Promise<ProjectRecord> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .single()
  if (error) throw new Error(error.message)
  return data as ProjectRecord
}

export async function createProject(userId: string, name: string): Promise<ProjectRecord> {
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > 100) {
    throw new Error('Project name must be between 1 and 100 characters.')
  }

  const { count, error: countError } = await supabase
    .from('projects')
    .select('*', { count: 'exact', head: true })
    .eq('owner_id', userId)
  if (countError) throw new Error(countError.message)
  if ((count ?? 0) >= MAX_PROJECTS_PER_USER) {
    throw new Error(`Maximum ${MAX_PROJECTS_PER_USER} projects per account reached.`)
  }

  const { data: project, error } = await supabase
    .from('projects')
    .insert({ owner_id: userId, name: trimmed, root_file_path: 'main.tex' })
    .select('*')
    .single()

  if (error || !project) {
    throw new Error(error?.message || 'Failed to create project.')
  }

  const typedProject = project as ProjectRecord
  try {
    await saveProjectFile(userId, typedProject.id, 'main.tex', STARTER_MAIN_TEX, 'text/x-tex')
  } catch (err) {
    await supabase.from('projects').delete().eq('id', typedProject.id)
    throw err
  }

  return typedProject
}

export async function renameProject(projectId: string, name: string): Promise<ProjectRecord> {
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > 100) {
    throw new Error('Project name must be between 1 and 100 characters.')
  }
  const { data, error } = await supabase
    .from('projects')
    .update({ name: trimmed })
    .eq('id', projectId)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as ProjectRecord
}

export async function deleteProject(projectId: string): Promise<void> {
  const files = await listProjectFiles(projectId)
  const storagePaths = files
    .map((f) => f.storage_path)
    .filter((p): p is string => Boolean(p))

  const { error } = await supabase.from('projects').delete().eq('id', projectId)
  if (error) throw new Error(error.message)

  if (storagePaths.length > 0) {
    await supabase.storage.from(BUCKET).remove(storagePaths)
  }
}

export async function listProjectFiles(projectId: string): Promise<ProjectFileRecord[]> {
  const { data, error } = await supabase
    .from('project_files')
    .select('*')
    .eq('project_id', projectId)
    .order('path', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as ProjectFileRecord[]
}

export async function downloadFileBytes(storagePath: string): Promise<Uint8Array> {
  const { data, error } = await supabase.storage.from(BUCKET).download(storagePath)
  if (error || !data) {
    throw new Error(error?.message || `Failed to download ${storagePath}`)
  }
  return new Uint8Array(await data.arrayBuffer())
}

export async function createFolder(
  userId: string,
  projectId: string,
  path: string
): Promise<ProjectFileRecord> {
  const pathErr = validateRelativePath(path)
  if (pathErr) throw new Error(pathErr)

  const { data, error } = await supabase
    .from('project_files')
    .insert({
      project_id: projectId,
      owner_id: userId,
      path,
      kind: 'folder',
      mime_type: null,
      size_bytes: null,
      storage_path: null,
      content_sha256: null,
    })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as ProjectFileRecord
}

export async function saveProjectFile(
  userId: string,
  projectId: string,
  path: string,
  content: string | Uint8Array,
  mimeType: string,
  expectedSha256?: string
): Promise<ProjectFileRecord> {
  const pathErr = validateRelativePath(path)
  if (pathErr) throw new Error(pathErr)

  const bytes =
    typeof content === 'string' ? new TextEncoder().encode(content) : new Uint8Array(content)
  if (bytes.byteLength > MAX_FILE_BYTES) {
    throw new Error('File exceeds the 5 MB P0 limit.')
  }

  const existingFiles = await listProjectFiles(projectId)
  const existing = existingFiles.find((f) => f.path === path)
  const otherTotal = existingFiles
    .filter((f) => f.kind === 'file' && f.path !== path)
    .reduce((sum, f) => sum + (f.size_bytes ?? 0), 0)

  if (otherTotal + bytes.byteLength > MAX_PROJECT_BYTES) {
    throw new Error('Project exceeds the 25 MB total size limit.')
  }

  if (expectedSha256 !== undefined) {
    if (!existing || existing.content_sha256 !== expectedSha256) {
      throw new Error(
        `Conflict: "${path}" changed since the AI proposal was generated. Re-generate the suggestion.`
      )
    }
  }

  const nextSha = await sha256Hex(bytes)
  const storagePath = buildStoragePath(userId, projectId, path)
  const blob = new Blob([bytes], { type: mimeType })

  // Upload bytes to Storage before upserting metadata so DB never points to missing objects.
  const { error: uploadErr } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, blob, { upsert: true, contentType: mimeType })
  if (uploadErr) {
    throw new Error(uploadErr.message)
  }

  if (existing) {
    let query = supabase
      .from('project_files')
      .update({
        mime_type: mimeType,
        size_bytes: bytes.byteLength,
        storage_path: storagePath,
        content_sha256: nextSha,
      })
      .eq('id', existing.id)

    if (expectedSha256 !== undefined) {
      query = query.eq('content_sha256', expectedSha256)
    }

    const { data, error: dbErr } = await query.select('*').maybeSingle()
    if (dbErr || !data) {
      throw new Error(
        dbErr?.message || `Conflict while saving "${path}". Reload and retry.`
      )
    }
    return data as ProjectFileRecord
  }

  const { data, error: insertErr } = await supabase
    .from('project_files')
    .insert({
      project_id: projectId,
      owner_id: userId,
      path,
      kind: 'file',
      mime_type: mimeType,
      size_bytes: bytes.byteLength,
      storage_path: storagePath,
      content_sha256: nextSha,
    })
    .select('*')
    .single()

  if (insertErr) {
    await supabase.storage.from(BUCKET).remove([storagePath])
    throw new Error(insertErr.message)
  }

  return data as ProjectFileRecord
}

export async function uploadImageAsset(
  userId: string,
  projectId: string,
  targetPath: string,
  file: File
): Promise<ProjectFileRecord> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Image exceeds the 5 MB file limit.')
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const detectedMime = detectImageMimeFromMagicBytes(bytes)
  if (!detectedMime) {
    throw new Error('Only PNG and JPG/JPEG images are supported in P0.')
  }
  return saveProjectFile(userId, projectId, targetPath, bytes, detectedMime)
}

export async function deleteProjectEntry(
  projectId: string,
  entry: ProjectFileRecord
): Promise<void> {
  const all = await listProjectFiles(projectId)
  const affected =
    entry.kind === 'folder'
      ? all.filter((f) => f.path === entry.path || f.path.startsWith(`${entry.path}/`))
      : [entry]

  const storagePaths = affected
    .map((f) => f.storage_path)
    .filter((p): p is string => Boolean(p))

  const ids = affected.map((f) => f.id)
  const { error } = await supabase.from('project_files').delete().in('id', ids)
  if (error) throw new Error(error.message)

  if (storagePaths.length > 0) {
    await supabase.storage.from(BUCKET).remove(storagePaths)
  }
}

export async function renameProjectFile(
  userId: string,
  projectId: string,
  entry: ProjectFileRecord,
  newPath: string
): Promise<ProjectFileRecord> {
  const pathErr = validateRelativePath(newPath)
  if (pathErr) throw new Error(pathErr)

  // For folders just update the path column (children keep their own paths)
  if (entry.kind === 'folder') {
    const { data, error } = await supabase
      .from('project_files')
      .update({ path: newPath })
      .eq('id', entry.id)
      .select('*')
      .single()
    if (error || !data) throw new Error(error?.message || 'Rename failed.')
    return data as ProjectFileRecord
  }

  // For files: copy the storage object to the new key, then update the DB row
  const oldStoragePath = entry.storage_path
  const newStoragePath = buildStoragePath(userId, projectId, newPath)

  if (oldStoragePath && oldStoragePath !== newStoragePath) {
    const { error: copyErr } = await supabase.storage
      .from(BUCKET)
      .copy(oldStoragePath, newStoragePath)
    if (copyErr) throw new Error(copyErr.message)
  }

  const { data, error } = await supabase
    .from('project_files')
    .update({ path: newPath, storage_path: newStoragePath })
    .eq('id', entry.id)
    .select('*')
    .single()
  if (error || !data) throw new Error(error?.message || 'Rename failed.')

  // Remove old storage object after DB is updated
  if (oldStoragePath && oldStoragePath !== newStoragePath) {
    await supabase.storage.from(BUCKET).remove([oldStoragePath])
  }

  return data as ProjectFileRecord
}
