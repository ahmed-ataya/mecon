import Link from 'next/link'
import {
  CONTRACT_STATUS_CLASSES,
  CONTRACT_STATUS_LABELS,
  hasAssignmentEnded,
} from '@/lib/contract-status'
import { formatDate } from '@/lib/dates'
import { SITE_LABELS, type Site } from '@/lib/enums'
import { WARNING_CLASSES, worstSeverity } from '@/lib/warnings'
import type { ContractCardData } from './ContractCard'

/**
 * The contracts list: one compact row per contract (each row its own card).
 * The full picture — rates, LPO, mobilization, history — is on the contract
 * page itself, one click away.
 */
export function ContractsTable({ contracts }: { contracts: ContractCardData[] }) {
  return (
    <div className="table-wrap">
      <table className="w-full text-sm [&_td]:align-top">
        <thead className="text-left text-xs uppercase tracking-wide">
          <tr>
            <th className="px-4 py-3 font-medium">Project</th>
            <th className="px-4 py-3 font-medium">Customer</th>
            <th className="px-4 py-3 font-medium">Machine · operator</th>
            <th className="px-4 py-3 font-medium">Period</th>
            <th className="px-4 py-3 font-medium">Warnings</th>
            <th className="px-4 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {contracts.map((contract) => {
            const machines = contract.equipmentAssignments.filter((a) => !hasAssignmentEnded(a))
            const operators = contract.operatorAssignments.filter((a) => !hasAssignmentEnded(a))
            const severity = worstSeverity(contract.warnings)
            return (
              <tr key={contract.id}>
                <td className="px-4 py-3.5">
                  <Link href={`/contracts/${contract.id}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">
                    {contract.projectName}
                  </Link>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {contract.siteName}
                    <span className="text-slate-400">
                      {' · '}
                      {SITE_LABELS[contract.siteRegime as Site] ?? contract.siteRegime}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-slate-600">
                  <Link href={`/customers/${contract.customer.id}`} className="hover:underline">
                    {contract.customer.name}
                  </Link>
                </td>
                <td className="px-4 py-3.5">
                  {machines.length === 0 ? (
                    <span className="text-slate-400">No machine</span>
                  ) : (
                    machines.map((a) => (
                      <div key={a.id} className="text-slate-800">{a.equipment.name}</div>
                    ))
                  )}
                  <div className="mt-0.5 text-xs text-slate-500">
                    {operators.length === 0
                      ? 'Without operator'
                      : operators.map((a) => a.operator?.name ?? 'Without operator').join(', ')}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                  {formatDate(contract.mobilizationDate)}
                  <div className="mt-0.5 text-xs text-slate-500">
                    {contract.closingDate ? `to ${formatDate(contract.closingDate)}` : 'Ongoing'}
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  {severity ? (
                    <span
                      title={contract.warnings.map((w) => w.message).join('\n')}
                      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${WARNING_CLASSES[severity]}`}
                    >
                      {contract.warnings.length} {contract.warnings.length === 1 ? 'warning' : 'warnings'}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">None</span>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${CONTRACT_STATUS_CLASSES[contract.status]}`}
                  >
                    {CONTRACT_STATUS_LABELS[contract.status]}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
