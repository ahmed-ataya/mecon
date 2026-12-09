import { requirePageUser } from '@/lib/auth/guard'
import { canWrite } from '@/lib/permissions'
import { loadFleet } from '@/lib/fleet'
import { PageHeader } from '@/components/shell/PageHeader'
import { FleetMap } from '@/components/fleet/FleetMap'

/**
 * Fleet map (spec v2 Phase G): every machine at its assigned location —
 * contract site, yard or workshop. Assigned, not live GPS; see fleetLocation
 * in src/lib/fleet.ts for the one place that would change.
 */
export default async function FleetPage() {
  const user = await requirePageUser()
  const machines = await loadFleet()

  return (
    <div>
      <PageHeader
        title="Fleet map"
        description="Every machine at its site, the yard or the workshop. Pin colour is status; a red or amber dot means a compliance warning."
      />
      <FleetMap machines={machines} canWrite={canWrite(user.role)} />
    </div>
  )
}
