import { db } from './db'
import { loadContracts } from './contract-queries'
import { getDocumentStatus } from './document-status'
import { documentName, isUnnamedOther } from './document-name'
import { daysUntil, formatDate, todayUtc } from './dates'
import { getInvoiceState } from './invoice-status'
import { LEAVE_TYPE_LABELS, type LeaveType } from './enums'
import { FLEET_STATUS_LABELS, type FleetStatus } from './fleet-config'
import { worstSeverity } from './warnings'
import { formatQar } from './money'

/**
 * "Action required" — the daily to-do on the home page. Everything here is
 * worked out from records already in the system, never stored, so an item
 * disappears on its own once someone fixes the underlying record.
 *
 * Three levels:
 * - URGENT: something is already wrong (expired, overdue, broken down).
 * - SOON: will go wrong unless someone acts (expiring, unsigned, undecided).
 * - TIDY: records that are incomplete and make other checks less reliable.
 */
export type ActionLevel = 'URGENT' | 'SOON' | 'TIDY'

export type ActionItem = {
  id: string
  level: ActionLevel
  /** Short group heading, e.g. "Expired documents". */
  group: string
  title: string
  detail: string
  href: string
  /** What clicking does, e.g. "Renew", "Sign", "Decide". */
  action: string
  /** Sort key inside a group: smaller is more urgent. */
  rank: number
}

const DOCUMENT_CONTRACT_CODES = new Set(['DOCUMENT_EXPIRED', 'DOCUMENT_EXPIRING_SOON'])

export async function loadActionItems(): Promise<ActionItem[]> {
  const today = todayUtc()
  const items: ActionItem[] = []

  const [documents, invoices, leave, operatorSheets, equipmentSheets, brokenMachines, contracts] =
    await Promise.all([
      db.document.findMany({
        where: {
          isApplicable: true,
          OR: [
            { customerId: { not: null } },
            { equipmentId: { not: null } },
            // Exited employees' papers no longer matter.
            { operator: { OR: [{ dateOfExit: null }, { dateOfExit: { gt: today } }] } },
          ],
        },
        select: {
          id: true,
          documentType: true,
          otherLabel: true,
          expiryDate: true,
          isApplicable: true,
          customer: { select: { id: true, name: true } },
          equipment: { select: { id: true, name: true } },
          operator: { select: { id: true, name: true } },
        },
      }),
      db.invoice.findMany({
        where: { status: { in: ['DRAFT', 'ISSUED'] } },
        select: {
          id: true,
          invoiceNumber: true,
          status: true,
          dueDate: true,
          paidDate: true,
          totalAmount: true,
          createdAt: true,
          customer: { select: { name: true } },
        },
      }),
      db.leaveRequest.findMany({
        where: { status: 'PENDING' },
        select: {
          id: true,
          leaveType: true,
          startDate: true,
          endDate: true,
          employee: { select: { name: true } },
        },
      }),
      db.operatorTimesheet.findMany({
        where: { status: 'DRAFT' },
        select: {
          id: true,
          referenceNumber: true,
          operatorAssignment: { select: { operator: { select: { name: true } }, contract: { select: { projectName: true } } } },
        },
      }),
      db.equipmentTimesheet.findMany({
        where: { status: 'DRAFT' },
        select: {
          id: true,
          referenceNumber: true,
          equipmentAssignment: { select: { equipment: { select: { name: true } }, contract: { select: { projectName: true } } } },
        },
      }),
      db.equipment.findMany({
        where: { fleetStatus: { in: ['BREAKDOWN', 'AWAITING_PARTS'] } },
        select: { id: true, name: true, fleetStatus: true, fleetStatusChangedAt: true },
      }),
      loadContracts(),
    ])

  // ---- Documents -----------------------------------------------------------
  for (const document of documents) {
    const owner = document.operator
      ? { name: document.operator.name, href: `/operators/${document.operator.id}`, kind: 'Employee' }
      : document.equipment
        ? { name: document.equipment.name, href: `/equipment/${document.equipment.id}`, kind: 'Machine' }
        : document.customer
          ? { name: document.customer.name, href: `/customers/${document.customer.id}`, kind: 'Customer' }
          : null
    if (!owner) continue

    if (isUnnamedOther(document)) {
      items.push({
        id: `unnamed-${document.id}`,
        level: 'TIDY',
        group: 'Documents with no name',
        title: `${owner.name} — "Other" document with no name`,
        detail: `${owner.kind}. Open it and type what the document is, so warnings can name it.`,
        href: owner.href,
        action: 'Name it',
        rank: 0,
      })
    }

    const status = getDocumentStatus(document)
    if (status === 'EXPIRED' || status === 'EXPIRING_SOON') {
      const days = daysUntil(document.expiryDate!)
      const expired = status === 'EXPIRED'
      items.push({
        id: `doc-${document.id}`,
        level: expired ? 'URGENT' : 'SOON',
        group: expired ? 'Expired documents' : 'Documents expiring soon',
        title: `${owner.name} — ${documentName(document)}`,
        detail: expired
          ? `${owner.kind}. Expired ${formatDate(document.expiryDate)} (${-days} day${days === -1 ? '' : 's'} ago).`
          : `${owner.kind}. Expires ${formatDate(document.expiryDate)} — in ${days} day${days === 1 ? '' : 's'}.`,
        href: owner.href,
        action: 'Renew',
        rank: days,
      })
    }
  }

  // ---- Invoices ------------------------------------------------------------
  for (const invoice of invoices) {
    const state = getInvoiceState(invoice)
    if (state === 'OVERDUE') {
      const days = -daysUntil(invoice.dueDate!)
      items.push({
        id: `inv-${invoice.id}`,
        level: 'URGENT',
        group: 'Overdue invoices',
        title: `Invoice ${invoice.invoiceNumber} — ${invoice.customer.name}`,
        detail: `${formatQar(invoice.totalAmount)}, due ${formatDate(invoice.dueDate)} — ${days} day${days === 1 ? '' : 's'} overdue.`,
        href: `/invoices/${invoice.id}`,
        action: 'Follow up',
        rank: -days,
      })
    } else if (state === 'DRAFT') {
      items.push({
        id: `inv-${invoice.id}`,
        level: 'SOON',
        group: 'Draft invoices not yet issued',
        title: `Invoice ${invoice.invoiceNumber} — ${invoice.customer.name}`,
        detail: `${formatQar(invoice.totalAmount)}. Check it and issue it to the customer.`,
        href: `/invoices/${invoice.id}`,
        action: 'Issue',
        rank: invoice.createdAt.getTime(),
      })
    }
  }

  // ---- Leave ---------------------------------------------------------------
  for (const request of leave) {
    const days = daysUntil(request.startDate)
    items.push({
      id: `leave-${request.id}`,
      level: days <= 7 ? 'URGENT' : 'SOON',
      group: 'Leave waiting for a decision',
      title: `${request.employee.name} — ${LEAVE_TYPE_LABELS[request.leaveType as LeaveType] ?? request.leaveType}`,
      detail: `${formatDate(request.startDate)} to ${formatDate(request.endDate)}${
        days < 0 ? ' — already started' : days <= 7 ? ` — starts in ${days} day${days === 1 ? '' : 's'}` : ''
      }.`,
      href: `/leave/${request.id}`,
      action: 'Decide',
      rank: days,
    })
  }

  // ---- Timesheets ----------------------------------------------------------
  for (const sheet of operatorSheets) {
    const a = sheet.operatorAssignment
    items.push({
      id: `ots-${sheet.id}`,
      level: 'SOON',
      group: 'Timesheets waiting for signature',
      title: `${sheet.referenceNumber} — ${a.operator?.name ?? 'Operator'}`,
      detail: `${a.contract.projectName}. Get it signed, then mark it signed — payroll uses it.`,
      href: `/timesheets/operator/${sheet.id}`,
      action: 'Sign',
      rank: 0,
    })
  }
  for (const sheet of equipmentSheets) {
    const a = sheet.equipmentAssignment
    items.push({
      id: `ets-${sheet.id}`,
      level: 'SOON',
      group: 'Timesheets waiting for signature',
      title: `${sheet.referenceNumber} — ${a.equipment.name}`,
      detail: `${a.contract.projectName}. Get it signed by the customer, then mark it signed.`,
      href: `/timesheets/equipment/${sheet.id}`,
      action: 'Sign',
      rank: 0,
    })
  }

  // ---- Machines ------------------------------------------------------------
  for (const machine of brokenMachines) {
    items.push({
      id: `fleet-${machine.id}`,
      level: machine.fleetStatus === 'BREAKDOWN' ? 'URGENT' : 'SOON',
      group: 'Machines down',
      title: `${machine.name} — ${FLEET_STATUS_LABELS[machine.fleetStatus as FleetStatus]}`,
      detail: machine.fleetStatusChangedAt
        ? `Since ${formatDate(machine.fleetStatusChangedAt)}. Arrange repair or a replacement on site.`
        : 'Arrange repair or a replacement on site.',
      href: `/equipment/${machine.id}`,
      action: 'Open',
      rank: machine.fleetStatusChangedAt?.getTime() ?? 0,
    })
  }

  // ---- Contracts -----------------------------------------------------------
  for (const contract of contracts) {
    if (contract.status === 'CLOSED') continue
    const label = `${contract.projectName} — ${contract.customer.name}`

    // Document expiry is already listed above per document; here only the
    // problems that belong to the contract itself.
    const own = contract.warnings.filter((w) => !DOCUMENT_CONTRACT_CODES.has(w.code))
    if (own.length > 0) {
      const red = worstSeverity(own) === 'RED'
      items.push({
        id: `ct-${contract.id}`,
        level: red ? 'URGENT' : 'SOON',
        group: 'Contract problems',
        title: label,
        detail: own.length === 1 ? own[0].message : `${own[0].message} (+${own.length - 1} more)`,
        href: `/contracts/${contract.id}`,
        action: 'Fix',
        rank: red ? 0 : 1,
      })
    }

    if (contract.closingDate) {
      const days = daysUntil(contract.closingDate)
      if (days >= 0 && days <= 7) {
        items.push({
          id: `ct-end-${contract.id}`,
          level: 'SOON',
          group: 'Contracts ending this week',
          title: label,
          detail: `Ends ${formatDate(contract.closingDate)}. Plan demobilization and the final invoice, or extend it.`,
          href: `/contracts/${contract.id}`,
          action: 'Open',
          rank: days,
        })
      }
    }

    const startsIn = daysUntil(contract.mobilizationDate)
    if (contract.status === 'UPCOMING' && startsIn <= 7) {
      items.push({
        id: `ct-start-${contract.id}`,
        level: 'SOON',
        group: 'Contracts starting this week',
        title: label,
        detail: `Mobilizes ${formatDate(contract.mobilizationDate)}. Check the machine, operator and papers are ready.`,
        href: `/contracts/${contract.id}`,
        action: 'Open',
        rank: startsIn,
      })
    }

    if (contract.status === 'ACTIVE' && contract.siteLatitude == null) {
      items.push({
        id: `ct-pin-${contract.id}`,
        level: 'TIDY',
        group: 'Contract sites with no map pin',
        title: label,
        detail: 'Drop the site on the map so its machines show on the fleet map.',
        href: `/contracts/${contract.id}/edit`,
        action: 'Add pin',
        rank: 0,
      })
    }
  }

  return items
}
