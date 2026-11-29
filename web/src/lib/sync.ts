// Autosave + synchronisation with optimistic locking.
// Every change is first written to IndexedDB (so nothing is lost), then sent to the server with the version it was
// based on. A 409 means another device saved a newer version: we stop and let the user choose. Offline edits are
// retried automatically when the connection returns.
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from './api'
import { docKey, draftKey, Kind, LocalDoc, putLocal } from './drafts'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'failed' | 'local' | 'conflict'
export type DocState = { title: string; template_id: string; language: string; data: any }
type Server = DocState & { id: string; version: number }

export function useAutosave(kind: Kind, target: { id?: string; clientId?: string; version?: number }, state: DocState | null) {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [conflict, setConflict] = useState<Server | null>(null)
  const version = useRef<number | undefined>(target.version)
  const timer = useRef<number>()
  const latest = useRef(state)
  const inflight = useRef(false)
  const pending = useRef(false)
  latest.current = state
  useEffect(() => { version.current = target.version }, [target.id, target.version])

  const push = useCallback(async (force = false) => {
    const s = latest.current
    if (!s || !target.id) return
    if (inflight.current) { pending.current = true; return }
    inflight.current = true
    setStatus('saving')
    try {
      const res = await api<Server>(`/api/${kind === 'cv' ? 'cvs' : 'letters'}/${target.id}`, { method: 'PUT',
        body: { base_version: version.current, force, ...s } })
      version.current = res.version
      await putLocal({ key: docKey(target.id), kind, id: target.id, base_version: res.version, dirty: false, ...s, updatedAt: 0 })
      setStatus('saved')
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setConflict(e.body?.detail?.server ?? null)
        setStatus('conflict')
      } else if (e instanceof ApiError && e.status === 0) {
        setStatus('offline')
      } else {
        setStatus('failed')
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => push(), 8000)
      }
    } finally {
      inflight.current = false
      if (pending.current) { pending.current = false; push() }
    }
  }, [kind, target.id])

  // every change: save locally at once, push to the server after a short pause
  useEffect(() => {
    if (!state) return
    if (target.id) {
      putLocal({ key: docKey(target.id), kind, id: target.id, base_version: version.current, dirty: true, ...state, updatedAt: 0 })
      if (status === 'conflict') return
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => push(), 1200)
    } else if (target.clientId) {
      putLocal({ key: draftKey(target.clientId), kind, clientId: target.clientId, ...state, updatedAt: 0 } as LocalDoc)
        .then(() => setStatus('local'))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  useEffect(() => {
    const online = () => { if (status === 'offline' || status === 'failed') push() }
    window.addEventListener('online', online)
    const iv = window.setInterval(online, 20000)
    return () => { window.removeEventListener('online', online); window.clearInterval(iv) }
  }, [status, push])

  const keepMine = useCallback(() => {
    if (conflict) version.current = conflict.version
    setConflict(null)
    push(false)
  }, [conflict, push])

  const useTheirs = useCallback((): Server | null => {
    const c = conflict
    if (c) {
      version.current = c.version
      putLocal({ key: docKey(c.id), kind, id: c.id, base_version: c.version, dirty: false, title: c.title,
        template_id: c.template_id, language: c.language, data: c.data, updatedAt: 0 })
    }
    setConflict(null)
    setStatus('saved')
    return c
  }, [conflict, kind])

  return { status, conflict, keepMine, useTheirs, saveNow: () => push(), version }
}
