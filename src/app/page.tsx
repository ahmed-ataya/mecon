import Link from 'next/link'
import { requirePageUser } from '@/lib/auth/guard'
import { loadActionItems, type ActionItem, type ActionLevel } from '@/lib/action-items'
import { formatDate, todayUtc } from '@/lib/dates'
import { PageHeader } from '@/components/shell/PageHeader'
import { StatTile, TileIcons } from '@/components/ui/StatTile'

/**
 * Home page: "Action required" — everything that needs someone today, worked
 * out live from the records (see src/lib/action-items.ts). Fix the record and
 * the item disappears on its own.
 */
const LEVELS: {
  key: ActionLevel
  label: string
  tone: 'red' | 'amber' | 'slate'
  icon: keyof typeof TileIcons
  dot: string
  button: string
}[] = [
  { key: 'URGENT', label: 'Urgent', tone: 'red', icon: 'alert', dot: 'bg-red-500', button: 'bg-red-600 text-white hover:bg-red-700 shadow-[0_2px_6px_rgb(220_38_38/0.3)]' },
  { key: 'SOON', label: 'Due soon', tone: 'amber', icon: 'calendar', dot: 'bg-amber-400', button: 'bg-brand-600 text-white hover:bg-brand-700 shadow-[0_2px_6px_rgb(79_70_229/0.3)]' },
  { key: 'TIDY', label: 'To tidy up', tone: 'slate', icon: 'list', dot: 'bg-slate-400', button: 'bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50' },
]

export default async function ActionRequiredPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>
}) {
  await requirePageUser()
  const { level } = await searchParams
  const selected = LEVELS.find((l) => l.key === level)?.key ?? null

  const all = await loadActionItems()
  const count = (key: ActionLevel) => all.filter((i) => i.level === key).length
  const shown = LEVELS.filter((l) => !selected || l.key === selected)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Action required"
        description={`What needs doing, as of today ${formatDate(todayUtc())}. Fix the record and the item clears by itself.`}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {LEVELS.map((l) => (
          <StatTile
            key={l.key}
            label={l.label}
            value={count(l.key)}
            icon={TileIcons[l.icon]}
            tone={l.tone}
            href={selected === l.key ? '/' : `/?level=${l.key}`}
            selected={selected === l.key}
          />
        ))}
      </div>

      {all.length === 0 && (
        <div className="card px-6 py-12 text-center">
          <p className="text-lg font-semibold text-slate-900">All clear</p>
          <p className="mt-1 text-sm text-slate-500">Nothing needs attention right now.</p>
        </div>
      )}

      {shown.map((l) => {
        const items = all.filter((i) => i.level === l.key)
        if (items.length === 0) return null
        const groups = new Map<string, ActionItem[]>()
        for (const item of items) groups.set(item.group, [...(groups.get(item.group) ?? []), item])

        return (
          <section key={l.key} className="space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
              <span className={`h-2.5 w-2.5 rounded-full ${l.dot}`} />
              {l.label}
              <span className="font-normal text-slate-400">{items.length}</span>
            </h2>

            {[...groups.entries()].map(([group, groupItems]) => (
              <div key={group} className="space-y-2">
                <h3 className="px-1 text-[13px] font-semibold text-slate-700">
                  {group} <span className="font-normal text-slate-400">· {groupItems.length}</span>
                </h3>
                {groupItems
                  .sort((a, b) => a.rank - b.rank)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-4 rounded-xl bg-white px-4 py-3 shadow-[var(--shadow-row)] transition hover:shadow-[0_2px_4px_rgb(15_23_42/0.08),0_8px_18px_rgb(15_23_42/0.07)]"
                    >
                      <span className={`h-9 w-1 shrink-0 rounded-full ${l.dot}`} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900">{item.title}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{item.detail}</div>
                      </div>
                      <Link
                        href={item.href}
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${l.button}`}
                      >
                        {item.action}
                      </Link>
                    </div>
                  ))}
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
