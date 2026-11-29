// CV content model — the TypeScript twin of backend/app/cvschema.py. Content only, never design.
export type Skill = { name: string; level: number }
export type Experience = { id: string; jobTitle: string; company: string; location: string; start: string; end: string;
  current: boolean; responsibilities: string; achievements: string }
export type Education = { id: string; school: string; degree: string; major: string; location: string; start: string; end: string; description: string }
export type Item = { id: string; name: string; org: string; link: string; start: string; end: string; description: string }
export type Reference = { id: string; name: string; position: string; company: string; phone: string; email: string }
export type SectionKey = 'summary' | 'experience' | 'education' | 'skills' | 'languages' | 'certifications' | 'projects' |
  'awards' | 'volunteer' | 'references' | 'hobbies'

export type CvData = {
  personal: { fullName: string; title: string; photo: string; phone: string; email: string; address: string; city: string;
    country: string; linkedin: string; portfolio: string; website: string }
  summary: { kind: 'summary' | 'objective' | 'intro'; text: string }
  experience: Experience[]
  education: Education[]
  skills: { technical: Skill[]; soft: Skill[]; languages: Skill[]; showLevels: boolean }
  certifications: Item[]; awards: Item[]; projects: Item[]; volunteer: Item[]
  references: Reference[]; referencesOnRequest: boolean
  hobbies: string[]
  sections: SectionKey[]
}

export type LetterData = { senderName: string; senderTitle: string; senderEmail: string; senderPhone: string; senderAddress: string;
  date: string; company: string; companyAddress: string; jobTitle: string; hiringManager: string; jobDescription: string;
  reasons: string; body: string; closing: string }

export const ALL_SECTIONS: SectionKey[] = ['summary', 'experience', 'education', 'skills', 'languages', 'certifications',
  'projects', 'awards', 'volunteer', 'references', 'hobbies']
export const ITEM_SECTIONS = ['certifications', 'projects', 'awards', 'volunteer'] as const

export const uid = () => Math.random().toString(36).slice(2, 10)

export function emptyCv(): CvData {
  return {
    personal: { fullName: '', title: '', photo: '', phone: '', email: '', address: '', city: '', country: '', linkedin: '', portfolio: '', website: '' },
    summary: { kind: 'summary', text: '' },
    experience: [], education: [],
    skills: { technical: [], soft: [], languages: [], showLevels: false },
    certifications: [], awards: [], projects: [], volunteer: [], references: [], referencesOnRequest: false, hobbies: [],
    sections: ['summary', 'experience', 'education', 'skills', 'languages'],
  }
}

export function emptyLetter(): LetterData {
  return { senderName: '', senderTitle: '', senderEmail: '', senderPhone: '', senderAddress: '', date: new Date().toISOString().slice(0, 10),
    company: '', companyAddress: '', jobTitle: '', hiringManager: '', jobDescription: '', reasons: '', body: '', closing: '' }
}

export const newExperience = (): Experience => ({ id: uid(), jobTitle: '', company: '', location: '', start: '', end: '', current: false, responsibilities: '', achievements: '' })
export const newEducation = (): Education => ({ id: uid(), school: '', degree: '', major: '', location: '', start: '', end: '', description: '' })
export const newItem = (): Item => ({ id: uid(), name: '', org: '', link: '', start: '', end: '', description: '' })
export const newReference = (): Reference => ({ id: uid(), name: '', position: '', company: '', phone: '', email: '' })

/** Fill missing keys (older drafts) so the editor never crashes. */
export function hydrate(d: any): CvData {
  const base = emptyCv()
  const out: any = { ...base, ...(d || {}) }
  out.personal = { ...base.personal, ...(d?.personal || {}) }
  out.summary = { ...base.summary, ...(d?.summary || {}) }
  out.skills = { ...base.skills, ...(d?.skills || {}) }
  for (const k of ['experience', 'education', 'certifications', 'awards', 'projects', 'volunteer', 'references', 'hobbies', 'sections'])
    if (!Array.isArray(out[k])) out[k] = (base as any)[k]
  return out
}

/** Completion checklist (Feature B), mirrors backend quality.completion */
export function completion(cv: CvData) {
  const p = cv.personal
  const items = {
    personal: !!(p.fullName && p.title), contact: !!(p.email && p.phone), summary: !!cv.summary.text.trim(),
    experience: cv.experience.length > 0, education: cv.education.length > 0,
    skills: [...cv.skills.technical, ...cv.skills.soft].some((s) => s.name),
  }
  const done = Object.values(items).filter(Boolean).length
  return { items, percent: Math.round((100 * done) / 6) }
}
