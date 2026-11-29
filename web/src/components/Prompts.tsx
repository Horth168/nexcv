import { useLocation, useNavigate } from 'react-router-dom'
import { Cloud, Lock, Smartphone, Star } from 'lucide-react'
import { useT } from '../i18n'
import { Button, Modal } from './ui'

export type RegisterReason = 'save' | 'sync' | 'telegram' | 'premium'

/** Registration conversion: shown only when a guest tries something that needs an account. */
export function RegisterPrompt({ reason, onClose }: { reason: RegisterReason | null; onClose: () => void }) {
  const { t } = useT()
  const nav = useNavigate()
  const loc = useLocation()
  const next = encodeURIComponent(loc.pathname + loc.search)
  const Icon = { save: Cloud, sync: Smartphone, telegram: Lock, premium: Star }[reason || 'save']
  return <Modal open={!!reason} onClose={onClose} title={t('auth.registerToContinue')}>
    <div className="flex gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand"><Icon size={20} /></span>
      <div className="text-sm text-slate-700">
        <p className="font-medium text-navy">{reason && t(`auth.registerReason.${reason}` as any)}</p>
        <p className="mt-1">{t('auth.whyRegister')}</p>
        <p className="mt-1 text-slate-500">{t('auth.guestMigrate')}</p>
      </div>
    </div>
    <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
      <Button onClick={() => nav(`/register?next=${next}`)}>{t('nav.register')}</Button>
      <Button variant="secondary" onClick={() => nav(`/login?next=${next}`)}>{t('nav.login')}</Button>
      <Button variant="ghost" onClick={onClose}>{t('auth.notNow')}</Button>
    </div>
  </Modal>
}
