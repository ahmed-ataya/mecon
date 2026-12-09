import Link from 'next/link'
import type { ReactNode } from 'react'

/**
 * A number box with a round coloured icon chip (the owner's chosen style).
 * Pass `href` to make it a filter link; `selected` outlines it in the accent.
 */
export type StatTone = 'brand' | 'green' | 'red' | 'amber' | 'slate'

const TONES: Record<StatTone, string> = {
  brand: 'bg-brand-100 text-brand-800',
  green: 'bg-green-100 text-green-800',
  red: 'bg-red-100 text-red-700',
  amber: 'bg-amber-100 text-amber-800',
  slate: 'bg-slate-100 text-slate-600',
}

export function StatTile({
  label,
  value,
  icon,
  tone = 'brand',
  href,
  selected = false,
}: {
  label: string
  value: ReactNode
  icon: ReactNode
  tone?: StatTone
  href?: string
  selected?: boolean
}) {
  const body = (
    <>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${TONES[tone]}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-xs text-slate-500">{label}</span>
        <span className="block text-xl font-semibold leading-tight text-slate-900">{value}</span>
      </span>
    </>
  )
  const className = `card flex items-center gap-3 px-4 py-3 transition ${
    selected ? 'ring-2 ring-brand-600' : ''
  } ${href ? 'hover:-translate-y-px hover:shadow-[0_2px_4px_rgb(15_23_42/0.08),0_10px_20px_rgb(15_23_42/0.07)]' : ''}`
  return href ? (
    <Link href={href} className={className} aria-current={selected ? 'true' : undefined}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

/** Small stroke icons for the tiles (16px, inherit colour). */
const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
)
export const TileIcons = {
  active: svg(<><path d="M5 12l4 4 10-10" /></>),
  alert: svg(<><path d="M12 3l9.5 17h-19z" /><path d="M12 10v4M12 17.5v.01" /></>),
  calendar: svg(<><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>),
  archive: svg(<><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" /></>),
  truck: svg(<><path d="M3 16V7h11v9M14 10h4l3 3v3h-7" /><circle cx="7" cy="17" r="1.8" /><circle cx="17" cy="17" r="1.8" /></>),
  list: svg(<><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></>),
}
