import { formatDate, toDateInputValue } from './dates'
import { documentName } from './document-name'
import { PERMIT_NAME_KEYWORDS } from './enums'
import type { Warning } from './warnings'

/**
 * Where a permit or sticker is recorded under Other on a machine, its expiry
 * must not run past that machine's Registration (Istimara) — the
 * registration is what makes the machine legal to be on site at all, and a
 * permit dated to outlive it is not a date anyone should rely on.
 *
 * Compared as YYYY-MM-DD strings on purpose: that format sorts exactly like
 * the dates it represents, and it is what both sides already have without
 * conversion — the server via toDateInputValue, the browser form because it
 * never touches a Date object to begin with (see
 * src/components/documents/types.ts). One comparison, used both places,
 * rather than two implementations that could drift apart.
 */
export function permitExceedsRegistration(
  otherExpiry: string,
  registrationExpiry: string,
): boolean {
  return otherExpiry > registrationExpiry
}

const PERMIT_NAME_PATTERN = new RegExp(
  `\\b(${PERMIT_NAME_KEYWORDS.join('|')})(s|es)?\\b`,
  'i',
)

/**
 * Whether an Other document's name says it is a permit or sticker (spec v2
 * A6). Until 2026-12 the rule fired on every Other document on a machine;
 * the spec narrows it to permits and stickers, so a fire extinguisher
 * certificate that happens to outlive the Registration stays quiet. An Other
 * document with no name is not checked — it is flagged as unnamed instead
 * (see isUnnamedOther), and once named, the rule applies if the name fits.
 */
export function isPermitName(name: string | null | undefined): boolean {
  return !!name && PERMIT_NAME_PATTERN.test(name)
}

type EquipmentDocumentLike = {
  documentType: string
  otherLabel: string | null
  expiryDate: Date | null
  isApplicable: boolean
}

/**
 * Every permit or sticker recorded under Other on this machine whose expiry
 * outruns the Registration (Istimara) expiry. Silent, not a false positive,
 * when there is no applicable Registration on file or it has no expiry
 * recorded — nothing to compare against.
 */
export function permitExceedsRegistrationWarnings(
  equipmentName: string,
  documents: EquipmentDocumentLike[],
): Warning[] {
  const registration = documents.find(
    (doc) => doc.documentType === 'Registration (Istimara)' && doc.isApplicable,
  )
  if (!registration?.expiryDate) return []

  const registrationExpiry = toDateInputValue(registration.expiryDate)

  return documents
    .filter(
      (doc) =>
        doc.documentType === 'Other' &&
        doc.isApplicable &&
        isPermitName(doc.otherLabel) &&
        doc.expiryDate &&
        permitExceedsRegistration(
          toDateInputValue(doc.expiryDate),
          registrationExpiry,
        ),
    )
    .map((doc) => ({
      code: 'PERMIT_EXCEEDS_REGISTRATION',
      severity: 'AMBER',
      message:
        `${equipmentName}: ${documentName(doc)} expires ` +
        `${formatDate(doc.expiryDate)}, after Registration (Istimara) ` +
        `expires ${formatDate(registration.expiryDate)}.`,
    }))
}
