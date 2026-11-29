import { describe, expect, it } from 'vitest'
import en from './en'
import km from './km'
import zh from './zh'

describe('translations', () => {
  it('Khmer and Chinese have every English key, none empty', () => {
    for (const k of Object.keys(en)) {
      expect((km as any)[k], `km ${k}`).toBeTruthy()
      expect((zh as any)[k], `zh ${k}`).toBeTruthy()
    }
    expect(Object.keys(km).length).toBe(Object.keys(en).length)
    expect(Object.keys(zh).length).toBe(Object.keys(en).length)
  })
  it('placeholders are kept in translations', () => {
    for (const [k, v] of Object.entries(en)) {
      for (const ph of v.match(/\{\w+\}/g) || []) {
        expect((km as any)[k], `km ${k}`).toContain(ph)
        expect((zh as any)[k], `zh ${k}`).toContain(ph)
      }
    }
  })
})
