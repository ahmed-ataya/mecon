'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import type { LayerGroup, Map as LeafletMap } from 'leaflet'
import type { FleetMachine } from '@/lib/fleet'
import {
  FLEET_MANUAL_STATUSES,
  FLEET_MAP_CENTER,
  FLEET_STATUS_COLORS,
  FLEET_STATUS_LABELS,
  FLEET_STATUS_ORDER,
  type FleetManualStatus,
  type FleetStatus,
} from '@/lib/fleet-config'
import { setEquipmentFleetStatus } from '@/lib/actions/equipment'
import { addStreetTiles, loadLeaflet } from './leaflet'
import { pictogramFor, pictogramSvg } from './pictograms'

type Group = {
  key: string
  latitude: number
  longitude: number
  label: string
  isBase: boolean
  machines: FleetMachine[]
}

const BADGE = { RED: '#dc2626', AMBER: '#f59e0b' } as const

function formatDay(iso: string): string {
  const [y, m, d] = iso.split('-')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${d} ${months[Number(m) - 1]} ${y}`
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/)
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
}

/** One machine: a circle in its status colour with the type pictogram. */
function machinePinHtml(machine: FleetMachine): string {
  const colors = FLEET_STATUS_COLORS[machine.status]
  const iconColor = machine.status === 'AVAILABLE' ? '#334155' : '#ffffff'
  const parts =
    machine.status === 'AWAITING_PARTS'
      ? '<span style="position:absolute;bottom:-4px;right:-6px;background:#f59e0b;color:#111;font:600 8px/1 sans-serif;padding:2px 3px;border-radius:4px;border:1px solid #fff">PARTS</span>'
      : ''
  const badge = machine.warningSeverity
    ? `<span title="Compliance warning" style="position:absolute;top:-4px;right:-4px;width:14px;height:14px;border-radius:50%;background:${BADGE[machine.warningSeverity]};border:2px solid #fff;color:#fff;font:700 9px/10px sans-serif;text-align:center">!</span>`
    : ''
  return `<div style="position:relative;width:36px;height:36px;border-radius:50%;background:${colors.fill};border:2px solid ${colors.ring};box-shadow:0 1px 3px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center">${pictogramSvg(pictogramFor(machine.type), 22, iconColor)}${badge}${parts}</div>`
}

/** Several machines at one place (or the yard): count plus a status strip. */
function groupPinHtml(group: Group): string {
  const counts = new Map<FleetStatus, number>()
  for (const m of group.machines) counts.set(m.status, (counts.get(m.status) ?? 0) + 1)
  const strip = FLEET_STATUS_ORDER.filter((s) => counts.has(s))
    .map(
      (s) =>
        `<span style="flex:${counts.get(s)};background:${FLEET_STATUS_COLORS[s].fill};border-right:1px solid #fff"></span>`,
    )
    .join('')
  const warn = group.machines.some((m) => m.warningSeverity === 'RED')
    ? 'RED'
    : group.machines.some((m) => m.warningSeverity)
      ? 'AMBER'
      : null
  const badge = warn
    ? `<span style="position:absolute;top:-5px;right:-5px;width:14px;height:14px;border-radius:50%;background:${BADGE[warn]};border:2px solid #fff;color:#fff;font:700 9px/10px sans-serif;text-align:center">!</span>`
    : ''
  const icon = group.isBase ? pictogramSvg('yard', 18, '#0f172a') : ''
  const available = group.machines.filter((m) => m.status === 'AVAILABLE').length
  const text = group.isBase ? `${available} free` : `${group.machines.length}`
  return `<div style="position:relative;min-width:46px;background:#fff;border:2px solid #0f172a;border-radius:10px;box-shadow:0 1px 4px rgba(0,0,0,.35);overflow:hidden"><div style="display:flex;align-items:center;gap:3px;justify-content:center;padding:3px 6px;font:700 13px/16px sans-serif;color:#0f172a;white-space:nowrap">${icon}${text}</div><div style="display:flex;height:5px">${strip}</div>${badge}</div>`
}

export function FleetMap({
  machines,
  canWrite,
}: {
  machines: FleetMachine[]
  canWrite: boolean
}) {
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<FleetStatus | ''>('')
  const [customerFilter, setCustomerFilter] = useState('')
  const [search, setSearch] = useState('')
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null)
  const [selectedMachineId, setSelectedMachineId] = useState<string | null>(null)
  const [showUnpinned, setShowUnpinned] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const layerRef = useRef<LayerGroup | null>(null)
  const leafletRef = useRef<Awaited<ReturnType<typeof loadLeaflet>> | null>(null)
  const [mapReady, setMapReady] = useState(false)

  const types = useMemo(() => [...new Set(machines.map((m) => m.type))].sort(), [machines])
  const customers = useMemo(
    () => [...new Set(machines.map((m) => m.contract?.customerName).filter(Boolean) as string[])].sort(),
    [machines],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return machines.filter(
      (m) =>
        (!typeFilter || m.type === typeFilter) &&
        (!statusFilter || m.status === statusFilter) &&
        (!customerFilter || m.contract?.customerName === customerFilter) &&
        (!q ||
          m.name.toLowerCase().includes(q) ||
          (m.plateNumber ?? '').toLowerCase().includes(q) ||
          (m.serialNumber ?? '').toLowerCase().includes(q)),
    )
  }, [machines, typeFilter, statusFilter, customerFilter, search])

  const groups = useMemo(() => {
    const byKey = new Map<string, Group>()
    for (const m of filtered) {
      if (!m.location) continue
      const key = `${m.location.latitude.toFixed(5)},${m.location.longitude.toFixed(5)}`
      const isBase = m.location.place !== 'SITE'
      const group = byKey.get(key)
      if (group) {
        group.machines.push(m)
        if (!group.label.includes(m.location.label)) group.label += ` · ${m.location.label}`
        group.isBase ||= isBase
      } else {
        byKey.set(key, {
          key,
          latitude: m.location.latitude,
          longitude: m.location.longitude,
          label: m.location.label,
          isBase,
          machines: [m],
        })
      }
    }
    return [...byKey.values()]
  }, [filtered])

  const unpinned = filtered.filter((m) => !m.location)
  const counts = useMemo(() => {
    const c = new Map<FleetStatus, number>()
    for (const m of machines) c.set(m.status, (c.get(m.status) ?? 0) + 1)
    return c
  }, [machines])

  const selectedMachine = machines.find((m) => m.id === selectedMachineId) ?? null
  const selectedGroup = groups.find((g) => g.key === selectedGroupKey) ?? null

  // Build the map once.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const L = await loadLeaflet()
      if (cancelled || !containerRef.current || mapRef.current) return
      leafletRef.current = L
      const map = L.map(containerRef.current).setView(
        [FLEET_MAP_CENTER.latitude, FLEET_MAP_CENTER.longitude],
        FLEET_MAP_CENTER.zoom,
      )
      addStreetTiles(L, map)
      layerRef.current = L.layerGroup().addTo(map)
      mapRef.current = map
      setMapReady(true)
    })()
    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [])

  // Redraw pins whenever the filters change.
  useEffect(() => {
    const L = leafletRef.current
    const layer = layerRef.current
    if (!mapReady || !L || !layer) return
    layer.clearLayers()
    for (const group of groups) {
      const single = group.machines.length === 1 && !group.isBase
      const html = single ? machinePinHtml(group.machines[0]) : groupPinHtml(group)
      const icon = L.divIcon({
        html,
        className: '',
        iconSize: single ? [36, 36] : [56, 30],
        iconAnchor: single ? [18, 18] : [28, 15],
      })
      const tooltip = single
        ? `${group.machines[0].name} — ${FLEET_STATUS_LABELS[group.machines[0].status]}`
        : `${group.label} — ${group.machines.length} machine${group.machines.length === 1 ? '' : 's'}`
      L.marker([group.latitude, group.longitude], { icon, title: tooltip })
        .bindTooltip(tooltip, { direction: 'top', offset: [0, -16] })
        .on('click', () => {
          setShowUnpinned(false)
          if (single) {
            setSelectedGroupKey(null)
            setSelectedMachineId(group.machines[0].id)
          } else {
            setSelectedGroupKey(group.key)
            setSelectedMachineId(null)
          }
        })
        .addTo(layer)
    }
  }, [groups, mapReady])

  function focusMachine(machine: FleetMachine) {
    setSelectedMachineId(machine.id)
    if (machine.location && mapRef.current) {
      mapRef.current.setView([machine.location.latitude, machine.location.longitude], Math.max(mapRef.current.getZoom(), 12))
    }
  }

  const [fullscreen, setFullscreen] = useState(false)

  // Leaflet measures its box once; tell it when the box changes size.
  useEffect(() => {
    const timer = setTimeout(() => mapRef.current?.invalidateSize(), 60)
    if (!fullscreen) return () => clearTimeout(timer)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [fullscreen])

  const selectClass =
    'rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 shadow-xs outline-none focus:border-slate-900'

  const panelOpen = !!selectedMachine || !!selectedGroup || showUnpinned
  function closePanel() {
    setSelectedMachineId(null)
    setSelectedGroupKey(null)
    setShowUnpinned(false)
  }

  const summary = (
    <div className="flex flex-wrap gap-2">
      {FLEET_STATUS_ORDER.filter((s) => counts.has(s)).map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => setStatusFilter(statusFilter === s ? '' : s)}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
            statusFilter === s ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: FLEET_STATUS_COLORS[s].fill, boxShadow: `inset 0 0 0 1px ${FLEET_STATUS_COLORS[s].ring}` }}
          />
          {FLEET_STATUS_LABELS[s]} · {counts.get(s)}
        </button>
      ))}
      {unpinned.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setShowUnpinned(true)
            setSelectedGroupKey(null)
            setSelectedMachineId(null)
          }}
          className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200 hover:bg-amber-100"
        >
          {unpinned.length} on sites with no map pin
        </button>
      )}
    </div>
  )

  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search machine name or plate…"
        className={`${selectClass} w-56`}
      />
      <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={selectClass} aria-label="Equipment type">
        <option value="">All types</option>
        {types.map((t) => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>
      <select
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value as FleetStatus | '')}
        className={selectClass}
        aria-label="Status"
      >
        <option value="">All statuses</option>
        {FLEET_STATUS_ORDER.map((s) => (
          <option key={s} value={s}>{FLEET_STATUS_LABELS[s]}</option>
        ))}
      </select>
      <select value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)} className={selectClass} aria-label="Customer">
        <option value="">All customers</option>
        {customers.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      <span className="text-xs text-slate-500">
        {filtered.length} of {machines.length} machines
      </span>
    </div>
  )

  const panel = selectedMachine ? (
    <MachinePanel
      machine={selectedMachine}
      canWrite={canWrite}
      onBack={selectedGroup ? () => setSelectedMachineId(null) : undefined}
    />
  ) : selectedGroup ? (
    <MachineList title={selectedGroup.label} machines={selectedGroup.machines} onPick={focusMachine} />
  ) : showUnpinned ? (
    <MachineList
      title="On sites with no map pin"
      note="Open the contract and drop a pin on its site so these show on the map."
      machines={unpinned}
      onPick={(m) => setSelectedMachineId(m.id)}
    />
  ) : (
    <p className="text-sm text-slate-500">Click a pin to see the machine, or a group to see what is there.</p>
  )

  // One DOM tree for both modes, so the Leaflet map is never torn down —
  // only the classes change, and the controls move onto the map.
  return (
    <div className={fullscreen ? 'fixed inset-0 z-[1000] bg-slate-100' : 'space-y-3'}>
      {!fullscreen && (
        <>
          {summary}
          {filters}
        </>
      )}

      <div className={fullscreen ? 'absolute inset-0' : 'flex flex-col gap-3 lg:flex-row'}>
        <div className={fullscreen ? 'relative h-full w-full' : 'relative flex-1'}>
          {/* Leaflet adds its own classes to the inner box, so only the
              wrapper's classes ever change between modes. */}
          <div
            className={
              fullscreen
                ? 'h-full w-full'
                : 'h-[65vh] min-h-[420px] w-full overflow-hidden rounded-lg border border-slate-200'
            }
          >
            <div ref={containerRef} className="h-full w-full" />
          </div>

          <button
            type="button"
            onClick={() => setFullscreen(!fullscreen)}
            className="absolute right-3 top-3 z-[1100] rounded-md bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow ring-1 ring-slate-300 hover:bg-slate-50"
          >
            {fullscreen ? 'Exit full screen (Esc)' : 'Full screen'}
          </button>

          {fullscreen && (
            <div className="absolute bottom-4 left-4 z-[1100] max-w-[calc(100%-2rem)] space-y-2.5 rounded-lg bg-white/95 p-3 shadow-lg ring-1 ring-slate-200 backdrop-blur md:max-w-[calc(100%-23rem)]">
              {summary}
              {filters}
            </div>
          )}

          {fullscreen && panelOpen && (
            <aside className="absolute bottom-4 right-3 top-14 z-[1100] w-80 overflow-y-auto rounded-lg bg-white p-4 shadow-lg ring-1 ring-slate-200">
              <button
                type="button"
                onClick={closePanel}
                aria-label="Close"
                className="float-right -mt-1 text-lg leading-none text-slate-400 hover:text-slate-700"
              >
                ×
              </button>
              {panel}
            </aside>
          )}
        </div>

        {!fullscreen && (
          <aside className="w-full shrink-0 overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 lg:h-[65vh] lg:w-80">
            {panel}
          </aside>
        )}
      </div>
    </div>
  )
}

function MachineList({
  title,
  note,
  machines,
  onPick,
}: {
  title: string
  note?: string
  machines: FleetMachine[]
  onPick: (machine: FleetMachine) => void
}) {
  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500">
          {machines.length} machine{machines.length === 1 ? '' : 's'}
        </p>
        {note && <p className="mt-1 text-xs text-amber-700">{note}</p>}
      </div>
      <ul className="divide-y divide-slate-100">
        {machines.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => onPick(m)} className="flex w-full items-center gap-2 py-2 text-left hover:bg-slate-50">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ background: FLEET_STATUS_COLORS[m.status].fill, boxShadow: `inset 0 0 0 1px ${FLEET_STATUS_COLORS[m.status].ring}` }}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-900">{m.name}</span>
                <span className="block truncate text-xs text-slate-500">
                  {m.type} · {FLEET_STATUS_LABELS[m.status]}
                  {m.contract ? ` · ${m.contract.customerName}` : ''}
                </span>
              </span>
              {m.warningSeverity && (
                <span className={`text-xs font-bold ${m.warningSeverity === 'RED' ? 'text-red-600' : 'text-amber-600'}`}>!</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MachinePanel({
  machine,
  canWrite,
  onBack,
}: {
  machine: FleetMachine
  canWrite: boolean
  onBack?: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function changeStatus(value: string) {
    setError(null)
    startTransition(async () => {
      const result = await setEquipmentFleetStatus(
        machine.id,
        value === 'AUTO' ? null : (value as FleetManualStatus),
      )
      if ('error' in result) setError(result.error)
    })
  }

  const c = machine.contract
  return (
    <div className="space-y-4 text-sm">
      {onBack && (
        <button type="button" onClick={onBack} className="text-xs text-slate-500 hover:text-slate-900 hover:underline">
          ← Back to list
        </button>
      )}

      <div>
        <h2 className="text-base font-semibold text-slate-900">{machine.name}</h2>
        <p className="text-slate-500">
          {[machine.type, machine.plateNumber, machine.serialNumber].filter(Boolean).join(' · ')}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-full"
            style={{ background: FLEET_STATUS_COLORS[machine.status].fill, boxShadow: `inset 0 0 0 1px ${FLEET_STATUS_COLORS[machine.status].ring}` }}
          />
          <span className="font-medium text-slate-800">{FLEET_STATUS_LABELS[machine.status]}</span>
          {!machine.statusIsManual && <span className="text-xs text-slate-400">(automatic)</span>}
        </div>
        {machine.statusIsManual && machine.statusChangedAt && (
          <p className="mt-0.5 text-xs text-slate-500">
            Set by {machine.statusChangedBy ?? 'someone'} on {formatDay(machine.statusChangedAt.slice(0, 10))}
          </p>
        )}
        {machine.location && <p className="mt-0.5 text-xs text-slate-500">At: {machine.location.label}</p>}
      </div>

      {machine.operators.length > 0 && (
        <div>
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {machine.operatorsAreContractWide ? 'Operators on this contract' : 'Operator'}
          </h3>
          <ul className="space-y-2">
            {machine.operators.map((op) => (
              <li key={op.id} className="flex items-center gap-2">
                {op.hasPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element -- streamed from our own private route
                  <img src={`/api/employees/${op.id}/photo`} alt={op.name} className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-200" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-500 ring-1 ring-slate-200">
                    {initials(op.name)}
                  </span>
                )}
                <Link href={`/operators/${op.id}`} className="font-medium text-slate-800 hover:underline">
                  {op.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {c && (
        <div>
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {c.upcoming ? 'Heading to' : 'On contract'}
          </h3>
          <p className="font-medium text-slate-800">{c.customerName}</p>
          <p className="text-slate-600">{c.projectName}</p>
          <p className="text-slate-600">{c.siteName}</p>
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <dt className="text-slate-500">Mobilized</dt>
            <dd className="text-slate-800">{formatDay(c.mobilizationDate)}</dd>
            <dt className="text-slate-500">{c.upcoming ? 'Starts' : 'On site'}</dt>
            <dd className="text-slate-800">
              {c.upcoming ? formatDay(c.onSiteSince) : `${c.daysOnSite} day${c.daysOnSite === 1 ? '' : 's'}`}
            </dd>
            <dt className="text-slate-500">Contract ends</dt>
            <dd className="text-slate-800">
              {c.closingDate
                ? `${formatDay(c.closingDate)} (${c.daysUntilEnd! >= 0 ? `in ${c.daysUntilEnd} days` : `${-c.daysUntilEnd!} days ago`})`
                : 'Open-ended'}
            </dd>
          </dl>
        </div>
      )}

      {machine.warnings.length > 0 && (
        <div>
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Warnings</h3>
          <ul className="space-y-1">
            {machine.warnings.map((w, i) => (
              <li
                key={i}
                className={`rounded px-2 py-1 text-xs ring-1 ring-inset ${
                  w.severity === 'RED' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-amber-50 text-amber-800 ring-amber-200'
                }`}
              >
                {w.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2 border-t border-slate-100 pt-3">
        {canWrite && (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Change status</span>
            <select
              value={machine.statusIsManual ? machine.status : 'AUTO'}
              disabled={isPending}
              onChange={(e) => changeStatus(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-50"
            >
              <option value="AUTO">Automatic (Working / Available in yard)</option>
              {FLEET_MANUAL_STATUSES.map((s) => (
                <option key={s} value={s}>{FLEET_STATUS_LABELS[s]}</option>
              ))}
            </select>
            {isPending && <span className="mt-1 block text-xs text-slate-500">Saving…</span>}
            {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          {c && (
            <Link href={`/contracts/${c.id}`} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
              Open contract
            </Link>
          )}
          {c && canWrite && (
            <Link href={`/contracts/${c.id}#equipment`} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
              Replace
            </Link>
          )}
          <Link href={`/equipment/${machine.id}`} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            Open machine
          </Link>
        </div>
      </div>
    </div>
  )
}
