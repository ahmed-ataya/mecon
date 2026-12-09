/**
 * Fleet map settings (spec v2 Phase G) — company-specific values kept as
 * configuration, per the "build for resale" rule.
 *
 * Yard and workshop are TEMPORARY: the owner asked (2026-12-09) for a spot
 * near Mekaines, past Aqua Park off Salwa Road, until the real coordinates
 * are supplied. Change the numbers here — nothing else needs to move.
 */
export const FLEET_PLACES = {
  YARD: { label: 'Yard (Mekaines)', latitude: 25.1255, longitude: 51.3292 },
  WORKSHOP: { label: 'Workshop (Mekaines)', latitude: 25.1255, longitude: 51.3292 },
} as const

/** Where the map opens: all of Qatar in view. */
export const FLEET_MAP_CENTER = { latitude: 25.3, longitude: 51.25, zoom: 9 } as const

/**
 * Statuses set by hand by Operations or Admin. Null on the record means
 * automatic (see FleetStatus below).
 */
export const FLEET_MANUAL_STATUSES = [
  'STANDBY',
  'MOBILIZING',
  'BREAKDOWN',
  'UNDER_REPAIR',
  'AWAITING_PARTS',
  'SCHEDULED_SERVICE',
] as const
export type FleetManualStatus = (typeof FLEET_MANUAL_STATUSES)[number]

/** Every status a machine can show: the manual ones plus the two derived. */
export type FleetStatus = FleetManualStatus | 'WORKING' | 'AVAILABLE'

/** In the workshop and unavailable — cannot be picked for an assignment. */
export const FLEET_WORKSHOP_STATUSES: readonly FleetManualStatus[] = [
  'UNDER_REPAIR',
  'AWAITING_PARTS',
  'SCHEDULED_SERVICE',
]

export const FLEET_STATUS_LABELS: Record<FleetStatus, string> = {
  WORKING: 'Working',
  STANDBY: 'Standby on site',
  MOBILIZING: 'Mobilizing / in transit',
  BREAKDOWN: 'Breakdown on site',
  UNDER_REPAIR: 'Under repair (workshop)',
  AWAITING_PARTS: 'Awaiting parts',
  SCHEDULED_SERVICE: 'Scheduled service',
  AVAILABLE: 'Available in yard',
}

/** Pin colours, per the spec's status table. */
export const FLEET_STATUS_COLORS: Record<FleetStatus, { fill: string; ring: string }> = {
  WORKING: { fill: '#16a34a', ring: '#15803d' },
  STANDBY: { fill: '#f59e0b', ring: '#b45309' },
  MOBILIZING: { fill: '#2563eb', ring: '#1d4ed8' },
  BREAKDOWN: { fill: '#dc2626', ring: '#b91c1c' },
  UNDER_REPAIR: { fill: '#374151', ring: '#111827' },
  AWAITING_PARTS: { fill: '#374151', ring: '#111827' },
  SCHEDULED_SERVICE: { fill: '#9ca3af', ring: '#6b7280' },
  AVAILABLE: { fill: '#ffffff', ring: '#334155' },
}

export const FLEET_STATUS_ORDER: FleetStatus[] = [
  'WORKING',
  'STANDBY',
  'MOBILIZING',
  'BREAKDOWN',
  'UNDER_REPAIR',
  'AWAITING_PARTS',
  'SCHEDULED_SERVICE',
  'AVAILABLE',
]

export function isFleetManualStatus(value: string | null | undefined): value is FleetManualStatus {
  return !!value && (FLEET_MANUAL_STATUSES as readonly string[]).includes(value)
}
