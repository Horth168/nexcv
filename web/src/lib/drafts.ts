// Local storage of documents in IndexedDB:
//  * guest drafts ("draft:<clientId>") — the only copy for guests; migrated into the account on sign-up
//  * offline cache of account documents ("doc:<id>") — keeps unsynced edits safe across reloads / connection loss
import { createStore, del, entries, get, set } from 'idb-keyval'
import { api } from './api'

const store = createStore('nexcv', 'docs')
export type Kind = 'cv' | 'letter'
export type LocalDoc = {
  key: string; kind: Kind; title: string; template_id: string; language: string; data: any; updatedAt: number
  clientId?: string        // guest drafts
  id?: string              // account documents
  base_version?: number    // server version this local copy is based on
  dirty?: boolean          // has edits not yet confirmed by the server
}

export const newClientId = () => `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
export const draftKey = (clientId: string) => `draft:${clientId}`
export const docKey = (id: string) => `doc:${id}`

export async function putLocal(doc: LocalDoc) { await set(doc.key, { ...doc, updatedAt: Date.now() }, store) }
export async function getLocal(key: string): Promise<LocalDoc | undefined> { return get(key, store) }
export async function delLocal(key: string) { await del(key, store) }
export async function listLocal(prefix: 'draft:' | 'doc:'): Promise<LocalDoc[]> {
  const all = await entries<string, LocalDoc>(store)
  return all.filter(([k]) => k.startsWith(prefix)).map(([, v]) => v).sort((a, b) => b.updatedAt - a.updatedAt)
}

/** After sign-up / login: move every guest draft into the account exactly once (client_id makes it idempotent). */
export async function migrateGuestDrafts(): Promise<number> {
  const drafts = await listLocal('draft:')
  let moved = 0
  for (const d of drafts) {
    try {
      await api(d.kind === 'cv' ? '/api/cvs' : '/api/letters', { body: { title: d.title, template_id: d.template_id,
        language: d.language, data: d.data, client_id: d.clientId } })
      await delLocal(d.key)
      moved++
    } catch { /* stays local; retried on next login */ }
  }
  if (moved) api('/api/analytics/event', { body: { name: 'guest_converted', props: { kind: 'cv' } } }).catch(() => {})
  return moved
}
