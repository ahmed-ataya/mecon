/**
 * How a document is named wherever it appears — the document list, expiry
 * warnings, the delete prompt, the audit log. One place, so an Other document
 * reads the same everywhere (spec v2 A3) instead of as the bare word "Other".
 *
 * Plain module, no server imports: the document list is a client component
 * and uses this too.
 */

type NamedDocument = {
  documentType: string
  otherLabel: string | null
}

const OTHER = 'Other'

function otherName(document: NamedDocument): string | null {
  if (document.documentType !== OTHER) return null
  const name = document.otherLabel?.trim()
  return name ? name : null
}

/**
 * Short form, for use inside a sentence: "Fire Extinguisher Certificate
 * expires in 12 days". An Other document with no name on file — rows saved
 * before the name became required — says so rather than hiding behind
 * "Other".
 */
export function documentName(document: NamedDocument): string {
  if (document.documentType !== OTHER) return document.documentType
  return otherName(document) ?? 'Other document (no name)'
}

/**
 * Heading form, for lists and logs where the category is worth keeping:
 * "Other — Fire Extinguisher Certificate".
 */
export function documentHeading(document: NamedDocument): string {
  if (document.documentType !== OTHER) return document.documentType
  const name = otherName(document)
  return name ? `${OTHER} — ${name}` : `${OTHER} (no name)`
}

/**
 * An applicable Other document with no name. The form has required one since
 * 2026-08-17, but rows entered before that have none and nothing can work
 * the name out for them — someone has to open each and fill it in. A
 * deliberate "doesn't apply" record is allowed to stay unnamed, same rule
 * the form enforces.
 */
export function isUnnamedOther(
  document: NamedDocument & { isApplicable: boolean },
): boolean {
  return (
    document.documentType === OTHER &&
    document.isApplicable &&
    otherName(document) === null
  )
}
