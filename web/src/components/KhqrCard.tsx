// KHQR payment card, laid out like the standard KHQR presentation: red header with the KHQR wordmark and folded
// corner, payee name, amount + currency, dashed tear line, and the QR with the KHQR mark in the centre.
// Colours are fixed (not themed): the card must look identical in light and dark mode so banking apps scan it well.
import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'

const RED = '#E1232E'

function useCountdown(expiresAt?: string) {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (!expiresAt) return
    const tick = () => setLeft(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [expiresAt])
  return left
}

export function KhqrCard({ qr, merchant, amount, currency, expiresAt, active = true, expiresLabel }: {
  qr: string; merchant: string; amount: string; currency: string; expiresAt?: string; active?: boolean; expiresLabel?: (mmss: string) => string }) {
  const left = useCountdown(expiresAt)
  const mmss = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`
  return <motion.div initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}
    className="relative mx-auto w-full max-w-[300px] overflow-hidden rounded-[18px] text-left"
    style={{ background: '#FFFFFF', boxShadow: '0 24px 60px -24px rgba(16,24,39,.45), 0 0 0 1px rgba(16,24,39,.06)' }}>
    {/* header */}
    <div className="relative flex h-[58px] items-center justify-center" style={{ background: RED }}>
      <img src="/khqr/khqr-logo.png" alt="KHQR" className="h-[22px] w-auto" style={{ filter: 'brightness(0) invert(1)' }} />
    </div>
    {/* folded corner */}
    <div className="absolute right-0 top-[58px] h-0 w-0" style={{ borderTop: `26px solid ${RED}`, borderLeft: '26px solid transparent' }} aria-hidden />
    {/* payee + amount */}
    <div className="px-6 pb-4 pt-5">
      <div className="truncate pr-6 text-[15px]" style={{ color: '#1F2937' }}>{merchant}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="text-[26px] font-bold tracking-tight" style={{ color: '#111827', fontVariantNumeric: 'tabular-nums' }}>{amount}</span>
        <span className="text-[13px] font-semibold" style={{ color: '#4B5563' }}>{currency}</span>
      </div>
    </div>
    {/* tear line with notches */}
    <div className="relative h-0">
      <div className="mx-5 border-t-2 border-dashed" style={{ borderColor: '#D1D5DB' }} />
      <span className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full" style={{ background: 'var(--khqr-page, #F8FAFC)' }} />
      <span className="absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full" style={{ background: 'var(--khqr-page, #F8FAFC)' }} />
    </div>
    {/* QR */}
    <div className="relative flex justify-center px-6 pb-6 pt-6">
      <div className={active ? '' : 'opacity-15 blur-[2px]'}>
        <QRCodeSVG value={qr || 'KHQR'} size={232} level="H" bgColor="#FFFFFF" fgColor="#000000"
          imageSettings={{ src: '/khqr/khqr-mark.png', height: 44, width: 44, excavate: true }} />
      </div>
      {active && <motion.div className="pointer-events-none absolute inset-x-8 top-6 h-[2px] rounded-full"
        style={{ background: `linear-gradient(90deg, transparent, ${RED}, transparent)`, boxShadow: `0 0 12px ${RED}` }}
        animate={{ y: [0, 230, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }} />}
    </div>
    {expiresAt && active && <div className="flex items-center justify-center gap-1.5 pb-5 text-xs font-medium" style={{ color: left < 60 ? RED : '#6B7280' }}>
      <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: RED }} />
        <span className="relative h-2 w-2 rounded-full" style={{ background: RED }} /></span>
      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{expiresLabel ? expiresLabel(mmss) : mmss}</span>
    </div>}
  </motion.div>
}
