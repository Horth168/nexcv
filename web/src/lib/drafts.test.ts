import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: any[] = []
vi.mock('./api', () => ({
  api: vi.fn(async (path: string, opts: any) => { calls.push([path, opts?.body]); if (opts?.body?.client_id === 'fail') throw new Error('net'); return {} }),
}))

import { delLocal, draftKey, getLocal, listLocal, migrateGuestDrafts, newClientId, putLocal } from './drafts'

describe('guest drafts', () => {
  beforeEach(async () => { calls.length = 0; for (const d of await listLocal('draft:')) await delLocal(d.key) })

  it('creates and recovers a draft from IndexedDB', async () => {
    const id = newClientId()
    await putLocal({ key: draftKey(id), kind: 'cv', clientId: id, title: 'Mine', template_id: 'clarity', language: 'km', data: { personal: { fullName: 'សុភា' } }, updatedAt: 0 })
    const back = await getLocal(draftKey(id))
    expect(back?.data.personal.fullName).toBe('សុភា')
    expect(back!.updatedAt).toBeGreaterThan(0)
    expect((await listLocal('draft:')).length).toBe(1)
  })

  it('migrates drafts into the account with their client_id and removes them locally', async () => {
    await putLocal({ key: draftKey('a'), kind: 'cv', clientId: 'a', title: 'A', template_id: 'clarity', language: 'en', data: {}, updatedAt: 0 })
    await putLocal({ key: draftKey('b'), kind: 'letter', clientId: 'b', title: 'B', template_id: 'metro', language: 'en', data: {}, updatedAt: 0 })
    expect(await migrateGuestDrafts()).toBe(2)
    expect(calls.filter((c) => c[0] === '/api/cvs')[0][1].client_id).toBe('a')
    expect(calls.some((c) => c[0] === '/api/letters')).toBe(true)
    expect(await listLocal('draft:')).toEqual([])
  })

  it('keeps a draft locally when the upload fails (retried on next login)', async () => {
    await putLocal({ key: draftKey('fail'), kind: 'cv', clientId: 'fail', title: 'X', template_id: 'clarity', language: 'en', data: {}, updatedAt: 0 })
    expect(await migrateGuestDrafts()).toBe(0)
    expect((await listLocal('draft:')).length).toBe(1)
  })
})
