// NexCV brand mark: an "N" monogram on a document with a folded corner; the gold chevron is the forward move.
export function LogoIcon({ size = 32, dark = false }: { size?: number; dark?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
    <path d="M13 4h29l14 14v38a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill={dark ? '#F8FAFC' : '#101827'} />
    <path d="M42 4v10a4 4 0 0 0 4 4h10z" fill="#356AE6" />
    <path d="M21 47V24l17 23V29" fill="none" stroke={dark ? '#101827' : '#F8FAFC'} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M31.5 31.5 38 25l6.5 6.5" fill="none" stroke="#C7A66A" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

export function Logo({ dark = false, size = 30 }: { dark?: boolean; size?: number }) {
  return <span className="inline-flex items-center gap-2" aria-label="NexCV">
    <LogoIcon size={size} dark={dark} />
    <span className={`text-[1.35rem] font-extrabold tracking-tight ${dark ? 'text-white' : 'text-navy'}`}>Nex<span className={dark ? 'text-[#7FA4F5]' : 'text-brand'}>CV</span></span>
  </span>
}
