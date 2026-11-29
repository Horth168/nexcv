// Loads / creates a CV or cover letter for the editor, for guests (IndexedDB draft) and accounts (server + offline cache),
// with undo/redo and autosave. Shared by the CV editor and the cover-letter editor.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, ApiError, isLoggedIn } from './api'
import { delLocal, docKey, draftKey, getLocal, Kind, listLocal, LocalDoc, newClientId } from './drafts'
import { useAutosave } from './sync'
import { useBase } from '../components/ui'

export type Doc = { title: string; template_id: string; language: string; data: any }

export function useDocument(kind: Kind, makeEmpty: () => any, hydrate: (d: any) => any, defaults: Partial<Doc>) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const base = useBase()
  const path = kind === 'cv' ? 'cvs' : 'letters'
  const editorPath = `${base}/${kind === 'cv' ? 'editor' : 'letter'}`
  const [doc, setDoc] = useState<Doc | null>(null)
  const [target, setTarget] = useState<{ id?: string; clientId?: string; version?: number }>({})
  const [recover, setRecover] = useState<LocalDoc | null>(null)
  const [error, setError] = useState('')
  const hist = useRef<{ past: any[]; future: any[]; last: number }>({ past: [], future: [], last: 0 })

  // ---- load
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setError('')
      hist.current = { past: [], future: [], last: 0 }
      if (id) {   // account document
        const local = await getLocal(docKey(id))
        try {
          const server = await api<any>(`/api/${path}/${id}`)
          if (cancelled) return
          if (local?.dirty && local.base_version === server.version) {
            // unsynced edits made offline on top of the current server version: keep them, they will sync
            setDoc({ title: local.title, template_id: local.template_id, language: local.language, data: hydrate(local.data) })
          } else {
            if (local?.dirty && (local.base_version ?? 0) < server.version) setRecover(local)   // let the user decide
            setDoc({ title: server.title, template_id: server.template_id, language: server.language, data: hydrate(server.data) })
          }
          setTarget({ id, version: server.version })
        } catch (e) {
          if (e instanceof ApiError && e.status === 0 && local) {   // offline: work from the cached copy
            setDoc({ title: local.title, template_id: local.template_id, language: local.language, data: hydrate(local.data) })
            setTarget({ id, version: local.base_version })
          } else setError(e instanceof ApiError && e.status === 404 ? 'common.notFound' : 'common.error')
        }
        return
      }
      const draftId = params.get('draft')
      if (draftId) {
        const d = await getLocal(draftKey(draftId))
        if (d && !cancelled) { setDoc({ title: d.title, template_id: d.template_id, language: d.language, data: hydrate(d.data) }); setTarget({ clientId: draftId }); return }
      }
      const fresh: Doc = { title: '', template_id: params.get('template') || defaults.template_id || 'clarity',
        language: defaults.language || 'en', data: makeEmpty(), ...defaults }
      if (params.get('template')) fresh.template_id = params.get('template')!
      if (isLoggedIn()) {   // create on the server straight away so it syncs everywhere
        try {
          const created = await api<any>(`/api/${path}`, { body: { ...fresh, title: fresh.title || undefined, cv_id: params.get('cv') || undefined } })
          if (!cancelled) nav(`${editorPath}/${created.id}`, { replace: true })
          return
        } catch { /* offline: fall back to a local draft */ }
      } else {
        const drafts = (await listLocal('draft:')).filter((d) => d.kind === kind)
        if (drafts.length && !cancelled) setRecover(drafts[0])
      }
      const clientId = newClientId()
      if (!cancelled) { setDoc(fresh); setTarget({ clientId }) }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, params.get('draft')])

  const save = useAutosave(kind, target, doc)

  // ---- editing with undo/redo (snapshots grouped per ~0.8s of typing)
  const update = useCallback((fn: (d: Doc) => Doc) => {
    setDoc((cur) => {
      if (!cur) return cur
      const next = fn(cur)
      const h = hist.current
      const now = Date.now()
      if (now - h.last > 800) { h.past.push(cur); if (h.past.length > 60) h.past.shift() }
      h.last = now
      h.future = []
      return next
    })
  }, [])
  const updData = useCallback((fn: (d: any) => any) => update((doc) => ({ ...doc, data: fn(doc.data) })), [update])
  const undo = useCallback(() => setDoc((cur) => { const h = hist.current; const prev = h.past.pop(); if (!prev || !cur) return cur; h.future.push(cur); h.last = 0; return prev }), [])
  const redo = useCallback(() => setDoc((cur) => { const h = hist.current; const nxt = h.future.pop(); if (!nxt || !cur) return cur; h.past.push(cur); h.last = 0; return nxt }), [])

  const restore = useCallback(async (d: LocalDoc | null) => {
    setRecover(null)
    if (!d) return
    if (d.clientId) nav(`${editorPath}?draft=${d.clientId}`, { replace: true })
    else setDoc({ title: d.title, template_id: d.template_id, language: d.language, data: hydrate(d.data) })
  }, [editorPath, hydrate, nav])
  const discard = useCallback(async () => { if (recover?.clientId) await delLocal(recover.key); setRecover(null) }, [recover])

  const applyServer = useCallback(() => {
    const s = save.useTheirs()
    if (s) setDoc({ title: s.title, template_id: s.template_id, language: s.language, data: hydrate(s.data) })
  }, [save, hydrate])

  return { doc, setDoc, update, updData, undo, redo, canUndo: hist.current.past.length > 0, canRedo: hist.current.future.length > 0,
    target, save, recover, restore, discard, error, applyServer }
}
