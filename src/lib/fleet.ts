import { db } from './db'
import { loadContracts, type ContractWithRelations } from './contract-queries'
import { isAssignmentActiveOn, isAssignmentUpcoming } from './contract-status'
import { getContractWarnings } from './contract-warnings'
import { permitExceedsRegistrationWarnings } from './equipment-warnings'
import { documentWarnings, worstSeverity, type Warning } from './warnings'
import { daysUntil, todayUtc } from './dates'
import {
  FLEET_PLACES,
  FLEET_WORKSHOP_STATUSES,
  isFleetManualStatus,
  type FleetStatus,
} from './fleet-config'

/**
 * Everything the fleet map (spec v2 Phase G) shows about one machine, already
 * worked out on the server and safe to send to the browser — dates as
 * YYYY-MM-DD strings, no documents, no Blob URLs.
 */
export type FleetMachine = {
  id: string
  name: string
  type: string
  plateNumber: string | null
  serialNumber: string | null
  status: FleetStatus
  statusIsManual: boolean
  statusChangedAt: string | null
  statusChangedBy: string | null
  /** Null when the machine is on a contract whose site has no pin yet. */
  location: FleetLocation | null
  contract: {
    id: string
    projectName: string
    customerName: string
    siteName: string
    mobilizationDate: string
    closingDate: string | null
    onSiteSince: string
    daysOnSite: number
    daysUntilEnd: number | null
    upcoming: boolean
  } | null
  /** One when the contract runs one machine; otherwise everyone on it. */
  operators: { id: string; name: string; hasPhoto: boolean }[]
  operatorsAreContractWide: boolean
  warnings: { severity: 'RED' | 'AMBER'; message: string }[]
  warningSeverity: 'RED' | 'AMBER' | null
}

export type FleetLocation = {
  latitude: number
  longitude: number
  place: 'SITE' | 'YARD' | 'WORKSHOP'
  label: string
}

const iso = (date: Date) => date.toISOString().slice(0, 10)

type EquipmentAssignmentRow = ContractWithRelations['equipmentAssignments'][number]

/**
 * THE single source of a machine's location. Today it is the assigned
 * location — contract site pin, yard or workshop. When telematics GPS
 * (CAT Product Link, Komtrax) arrives, it replaces this function and
 * nothing on the map changes.
 */
export function fleetLocation(
  status: FleetStatus,
  contract: { siteName: string; siteLatitude: number | null; siteLongitude: number | null } | null,
): FleetLocation | null {
  if ((FLEET_WORKSHOP_STATUSES as readonly string[]).includes(status)) {
    const { latitude, longitude, label } = FLEET_PLACES.WORKSHOP
    return { latitude, longitude, place: 'WORKSHOP', label }
  }
  if (contract) {
    if (contract.siteLatitude === null || contract.siteLongitude === null) return null
    return {
      latitude: contract.siteLatitude,
      longitude: contract.siteLongitude,
      place: 'SITE',
      label: contract.siteName,
    }
  }
  const { latitude, longitude, label } = FLEET_PLACES.YARD
  return { latitude, longitude, place: 'YARD', label }
}

/** Manual status wins; otherwise Working with an active assignment, Available without. */
export function effectiveFleetStatus(
  manual: string | null,
  hasActiveAssignment: boolean,
): FleetStatus {
  if (isFleetManualStatus(manual)) return manual
  return hasActiveAssignment ? 'WORKING' : 'AVAILABLE'
}

export async function loadFleet(): Promise<FleetMachine[]> {
  const today = todayUtc()
  const [equipment, contracts] = await Promise.all([
    db.equipment.findMany({
      include: { documents: { include: { approvedFor: true } } },
      orderBy: { name: 'asc' },
    }),
    loadContracts(),
  ])

  // Each machine's current assignment, or failing that its next one (a
  // machine mobilizing is heading to a site it has not started on yet).
  const current = new Map<string, { contract: ContractWithRelations; assignment: EquipmentAssignmentRow; upcoming: boolean }>()
  for (const contract of contracts) {
    for (const assignment of contract.equipmentAssignments) {
      if (!isAssignmentActiveOn(assignment, today)) continue
      // A double-booked machine (flagged on the contract pages) shows at its
      // most recent assignment — the likelier of the two to be true.
      const existing = current.get(assignment.equipmentId)
      if (!existing || assignment.startDate > existing.assignment.startDate) {
        current.set(assignment.equipmentId, { contract, assignment, upcoming: false })
      }
    }
  }
  const upcoming = new Map<string, { contract: ContractWithRelations; assignment: EquipmentAssignmentRow; upcoming: boolean }>()
  for (const contract of contracts) {
    for (const assignment of contract.equipmentAssignments) {
      if (!isAssignmentUpcoming(assignment, today)) continue
      const existing = upcoming.get(assignment.equipmentId)
      if (!existing || assignment.startDate < existing.assignment.startDate) {
        upcoming.set(assignment.equipmentId, { contract, assignment, upcoming: true })
      }
    }
  }

  return equipment.map((machine) => {
    const active = current.get(machine.id) ?? null
    const status = effectiveFleetStatus(machine.fleetStatus, !!active)
    const onWay = !active && status === 'MOBILIZING' ? upcoming.get(machine.id) ?? null : null
    const link = active ?? onWay

    const contract = link?.contract ?? null
    const activeMachinesOnContract = contract
      ? contract.equipmentAssignments.filter((a) => isAssignmentActiveOn(a, today)).length
      : 0
    const operatorRows = contract
      ? contract.operatorAssignments.filter(
          (a) => a.operator && (link!.upcoming ? isAssignmentUpcoming(a, today) : isAssignmentActiveOn(a, today)),
        )
      : []

    // Compliance: the same warning logic the contract pages use, narrowed to
    // this machine and (when it is clear who drives it) its operator.
    let warnings: Warning[]
    if (contract && link) {
      warnings = getContractWarnings({
        siteName: contract.siteName,
        siteRegime: contract.siteRegime,
        lpo: null,
        customer: { name: contract.customer.name, documents: [] },
        equipmentAssignments: [link.assignment],
        operatorAssignments: activeMachinesOnContract <= 1 ? operatorRows : [],
      })
    } else {
      warnings = documentWarnings(machine.name, machine.documents)
    }
    warnings = [...warnings, ...permitExceedsRegistrationWarnings(machine.name, machine.documents)]

    const location = fleetLocation(status, contract)

    const onSiteSince = link ? link.assignment.startDate : null

    return {
      id: machine.id,
      name: machine.name,
      type: machine.type,
      plateNumber: machine.plateNumber,
      serialNumber: machine.serialNumber,
      status,
      statusIsManual: isFleetManualStatus(machine.fleetStatus),
      statusChangedAt: machine.fleetStatusChangedAt?.toISOString() ?? null,
      statusChangedBy: machine.fleetStatusChangedBy,
      location,
      contract:
        contract && onSiteSince
          ? {
              id: contract.id,
              projectName: contract.projectName,
              customerName: contract.customer.name,
              siteName: contract.siteName,
              mobilizationDate: iso(contract.mobilizationDate),
              closingDate: contract.closingDate ? iso(contract.closingDate) : null,
              onSiteSince: iso(onSiteSince),
              daysOnSite: link!.upcoming ? 0 : -daysUntil(onSiteSince),
              daysUntilEnd: contract.closingDate ? daysUntil(contract.closingDate) : null,
              upcoming: link!.upcoming,
            }
          : null,
      operators: operatorRows.map((a) => ({
        id: a.operator!.id,
        name: a.operator!.name,
        hasPhoto: !!a.operator!.photoUrl,
      })),
      operatorsAreContractWide: activeMachinesOnContract > 1,
      warnings: warnings.map((w) => ({ severity: w.severity, message: w.message })),
      warningSeverity: worstSeverity(warnings),
    }
  })
}
