import Link from 'next/link'
import { loadContracts } from '@/lib/contract-queries'
import { SITE_LABELS, type Site } from '@/lib/enums'
import { ContractsTable } from '@/components/contracts/ContractsTable'
import { hasAssignmentEnded } from '@/lib/contract-status'
import { SearchInput } from '@/components/ui/SearchInput'
import { buttonPrimaryClass } from '@/components/ui/form'
import { PageHeader } from '@/components/shell/PageHeader'
import { StatTile, TileIcons } from '@/components/ui/StatTile'

/**
 * Master view. "Needs attention" is not a status — it cuts across the others,
 * so it filters on warnings rather than on dates. See contract-status.ts.
 */
const FILTERS = [
  { key: 'active', label: 'Active' },
  { key: 'attention', label: 'Needs attention' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'closed', label: 'Closed' },
  { key: 'all', label: 'All' },
] as const

type FilterKey = (typeof FILTERS)[number]['key']

export default async function ContractsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>
}) {
  const { q, filter } = await searchParams
  const query = q?.trim().toLowerCase() ?? ''
  const active: FilterKey = FILTERS.some((f) => f.key === filter)
    ? (filter as FilterKey)
    : 'active'

  const all = await loadContracts()

  const counts = {
    active: all.filter((c) => c.status === 'ACTIVE').length,
    attention: all.filter((c) => c.warnings.length > 0).length,
    upcoming: all.filter((c) => c.status === 'UPCOMING').length,
    closed: all.filter((c) => c.status === 'CLOSED').length,
    all: all.length,
  }

  // Machines on an active contract right now (one machine counts once).
  const machinesOut = new Set(
    all
      .filter((c) => c.status === 'ACTIVE')
      .flatMap((c) => c.equipmentAssignments.filter((a) => !hasAssignmentEnded(a)).map((a) => a.equipment.id)),
  ).size

  const byFilter = all.filter((contract) => {
    if (active === 'active') return contract.status === 'ACTIVE'
    if (active === 'upcoming') return contract.status === 'UPCOMING'
    if (active === 'closed') return contract.status === 'CLOSED'
    if (active === 'attention') return contract.warnings.length > 0
    return true
  })

  // Search covers everything visible on a card, including the machines and
  // operators currently on it — that is how people actually look for a job.
  const contracts = query
    ? byFilter.filter((contract) =>
        [
          contract.projectName,
          contract.customer.name,
          contract.lpo?.number ?? '',
          contract.quotationRef ?? '',
          contract.siteName,
          SITE_LABELS[contract.siteRegime as Site] ?? contract.siteRegime,
          ...contract.equipmentAssignments.map((a) => a.equipment.name),
          ...contract.operatorAssignments.map((a) => a.operator?.name ?? ''),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query),
      )
    : byFilter

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contracts"
        description={`${contracts.length} ${contracts.length === 1 ? 'contract' : 'contracts'}${query ? ' matching your search' : ''}`}
        actions={
          <Link href="/contracts/new" className={buttonPrimaryClass}>
            New contract
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Active contracts" value={counts.active} icon={TileIcons.active} tone="brand" href="/contracts?filter=active" selected={active === 'active'} />
        <StatTile label="Machines out" value={machinesOut} icon={TileIcons.truck} tone="green" href="/fleet" />
        <StatTile label="Needs attention" value={counts.attention} icon={TileIcons.alert} tone="red" href="/contracts?filter=attention" selected={active === 'attention'} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((option) => {
            const isActive = option.key === active
            return (
              <Link
                key={option.key}
                href={`/contracts?filter=${option.key}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
                className={`rounded-full px-3 py-1.5 text-sm ring-1 ring-inset transition ${
                  isActive
                    ? 'bg-brand-600 text-white ring-brand-600 shadow-[0_2px_6px_rgb(79_70_229/0.3)]'
                    : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {option.label}
                <span className={`ml-1.5 ${isActive ? 'text-white/75' : 'text-slate-400'}`}>{counts[option.key]}</span>
              </Link>
            )
          })}
        </div>
        <div className="min-w-[260px] flex-1">
          <SearchInput placeholder="Search project, customer, LPO, machine or operator…" />
        </div>
      </div>

      {contracts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
          <p className="text-sm text-slate-500">
            {all.length === 0
              ? 'No contracts yet. Create the first one to get started.'
              : 'No contracts match this filter.'}
          </p>
        </div>
      ) : (
        <ContractsTable contracts={contracts} />
      )}
    </div>
  )
}
