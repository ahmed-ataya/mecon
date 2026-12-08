/**
 * Single source of truth for every enumerated value in the system.
 *
 * These live in the database as plain strings rather than native enums (see
 * NOTES.md), which makes this file the only thing standing between the app and
 * bad data — always validate through the zod schemas here before writing.
 *
 * Each group exports: the value tuple, a TS union type, and a label map for
 * display. Storage values are stable identifiers; labels are what users read,
 * so labels can be reworded freely without a migration.
 */

// --- Equipment ------------------------------------------------------------

/**
 * Starting SUGGESTIONS for equipment type, not a closed list.
 *
 * The fleet is not fixed: the master sheet already carries Boom Truck,
 * Telehandler, Motor Grader and Skid Loader, and the next machine bought could
 * be anything. A closed list would force real machines into "Other" and lose
 * what they actually are — the same data loss that made site names free text.
 *
 * The form autocompletes from these plus every type already in use, and
 * accepts anything typed.
 */
export const EQUIPMENT_TYPE_SUGGESTIONS = [
  'Excavator',
  'Wheel Excavator',
  'Mini Excavator',
  'Wheel Loader',
  'Backhoe Loader (JCB)',
  'Skid Loader',
  'Skid Steer (Bobcat)',
  'Boom Truck',
  'Telehandler',
  'Motor Grader',
  'Bulldozer',
  'Crane',
  'Dump Truck',
  'Roller/Compactor',
  'Forklift',
] as const

/**
 * Capacity units. Tonnage covers most of the fleet; metres exists because a
 * telehandler is specified by reach ("17M") rather than by weight.
 */
export const CAPACITY_UNITS = [
  'TON',
  'METRE',
  'KG',
  'CBM',
  'HP',
  'OTHER',
] as const
export type CapacityUnit = (typeof CAPACITY_UNITS)[number]

export const CAPACITY_UNIT_LABELS: Record<CapacityUnit, string> = {
  TON: 'Ton',
  METRE: 'Metre',
  KG: 'kg',
  CBM: 'm³',
  HP: 'HP',
  OTHER: 'Other',
}

// --- Employees (formerly Operators) ----------------------------------------

/**
 * Every category the Employee table is structured to hold, per Phase E0.
 *
 * All six are usable in the general employee list/form (built 2026-08-20).
 * The CONTRACT operator picker (loadOperatorOptions in contract-options.ts)
 * still filters to OPERATOR only, deliberately — assigning a Camp Boss to
 * run an excavator would be wrong, and that filter has nothing to do with
 * whether the other categories have their own UI elsewhere.
 */
export const EMPLOYEE_CATEGORIES = [
  'OPERATOR',
  'DRIVER',
  'MECHANIC_WORKSHOP',
  'HELPER_LABOURER',
  'ADMIN_OFFICE',
  'MANAGEMENT',
] as const
export type EmployeeCategory = (typeof EMPLOYEE_CATEGORIES)[number]

export const EMPLOYEE_CATEGORY_LABELS: Record<EmployeeCategory, string> = {
  OPERATOR: 'Operator',
  DRIVER: 'Driver',
  MECHANIC_WORKSHOP: 'Mechanic / Workshop',
  HELPER_LABOURER: 'Helper / Labourer',
  ADMIN_OFFICE: 'Admin / Office',
  MANAGEMENT: 'Management',
}

export const OPERATOR_SOURCES = ['IN_HOUSE', 'MARKET'] as const
export type OperatorSource = (typeof OPERATOR_SOURCES)[number]

export const OPERATOR_SOURCE_LABELS: Record<OperatorSource, string> = {
  IN_HOUSE: 'In-house',
  MARKET: 'Market',
}

// --- Documents ------------------------------------------------------------

export const OWNER_TYPES = ['CUSTOMER', 'EQUIPMENT', 'OPERATOR'] as const
export type OwnerType = (typeof OWNER_TYPES)[number]

/**
 * Replaced 2026-08-15 — the original list (Trade License, Commercial
 * Registration, VAT Certificate, Company ID / CR Extract, Insurance
 * Certificate) was wrong for what the business actually files under a
 * customer. Existing rows were migrated, not dropped — see the migration
 * dated 20260815120000.
 */
export const CUSTOMER_DOCUMENT_TYPES = [
  'CR (Commercial Registration)',
  'Commercial License',
  'Computer Card',
  'Other',
] as const

/**
 * Gate Pass removed 2026-08-15 — a site pass belongs to the person on site,
 * not the machine. A later phase (see ROADMAP.md) adds it back under
 * OPERATOR_DOCUMENT_TYPES instead; it is not there yet. Inspection Report was
 * never actually used; Permit Sticker was never a real category here either.
 * The one existing equipment Gate Pass row was migrated to Other rather than
 * dropped — see the migration dated 20260815120000.
 */
export const EQUIPMENT_DOCUMENT_TYPES = [
  'Registration (Istimara)',
  'Insurance',
  'Load Test',
  '3rd Party Certificate',
  'Other',
] as const

/**
 * Words that mark an equipment Other document as a permit or sticker, by its
 * name (spec v2 A6): "Ras Laffan Permit Sticker", "Site Permit", "Gate
 * Pass". Only those are held to the "must not outlive the Registration"
 * rule — a fire extinguisher certificate under Other is not. Matched as
 * whole words, case ignored, plural allowed. A list, not a hard-coded check,
 * so another company's own vocabulary is a one-line change.
 */
export const PERMIT_NAME_KEYWORDS = ['permit', 'sticker', 'pass'] as const

export const OPERATOR_DOCUMENT_TYPES = [
  // Legal and identity — compliance-critical, an expiry here can stop
  // someone working. Qatar ID and Visa/Residence Permit escalate harder
  // than the rest — see EXTENDED_ESCALATION_TYPES in document-status.ts.
  'Qatar ID',
  'Passport',
  'Visa/Residence Permit', // Added Phase E1 (2026-08-18)
  'Employment Contract', // Added Phase E1 (2026-08-18)
  'Medical Certificate',
  // Competency and site access
  'Driving License',
  'Operator License',
  '3rd Party Certificate',
  // Added Phase B — Gate Pass moved here from equipment (2026-08-15, see
  // EQUIPMENT_DOCUMENT_TYPES); H2S and Defensive Driving are always separate
  // records, never a single combined certificate.
  'Gate Pass',
  'H2S Certificate',
  'Defensive Driving Certificate',
  'Other',
] as const

/** Allowed document types differ per owner — the form and the validator both read this. */
export const DOCUMENT_TYPES_BY_OWNER: Record<OwnerType, readonly string[]> = {
  CUSTOMER: CUSTOMER_DOCUMENT_TYPES,
  EQUIPMENT: EQUIPMENT_DOCUMENT_TYPES,
  OPERATOR: OPERATOR_DOCUMENT_TYPES,
}

/**
 * Which of OPERATOR_DOCUMENT_TYPES count toward PROFILE COMPLETENESS for
 * each employee category — built alongside the general employee list
 * (2026-08-20), once non-operator categories actually had records to look
 * at. The document TYPE PICKER itself stays the single unified list above
 * for every category, deliberately — restricting what can be RECORDED risks
 * hiding a real, unusual need (e.g. a workshop hand who occasionally needs
 * site access); this only narrows what's REQUIRED to reach 100%, so a
 * Welder isn't held to an "Operator License" they'll never have.
 *
 * Everyone needs the universal legal/identity documents. Operator- and
 * driver-specific competency documents are added on top for the categories
 * that actually need them — a judgment call, not a spec:
 *   - Driving License: Operator and Driver (operators often move between
 *     sites too, not just the assigned machine).
 *   - Operator License, 3rd Party Certificate: Operator only.
 *   - Gate Pass, Defensive Driving Certificate: Operator and Driver (both
 *     roles put someone on a client site or the road); not Workshop/Admin/
 *     Management, who don't.
 *   - H2S Certificate: Operator only, per Phase B3's QatarEnergy scope.
 * Confirm with the business if any of these read wrong.
 */
const EMPLOYEE_CORE_DOCUMENT_TYPES = [
  'Qatar ID',
  'Passport',
  'Visa/Residence Permit',
  'Employment Contract',
  'Medical Certificate',
] as const

export const EMPLOYEE_CATEGORY_DOCUMENT_TYPES: Record<
  EmployeeCategory,
  readonly string[]
> = {
  OPERATOR: OPERATOR_DOCUMENT_TYPES.filter((type) => type !== 'Other'),
  DRIVER: [
    ...EMPLOYEE_CORE_DOCUMENT_TYPES,
    'Driving License',
    'Gate Pass',
    'Defensive Driving Certificate',
  ],
  MECHANIC_WORKSHOP: EMPLOYEE_CORE_DOCUMENT_TYPES,
  HELPER_LABOURER: EMPLOYEE_CORE_DOCUMENT_TYPES,
  ADMIN_OFFICE: EMPLOYEE_CORE_DOCUMENT_TYPES,
  MANAGEMENT: EMPLOYEE_CORE_DOCUMENT_TYPES,
}

/** The one document type that unlocks the 3rd party fields. */
export const THIRD_PARTY_CERTIFICATE = '3rd Party Certificate'

export const EQUIPMENT_THIRD_PARTY_TYPES = [
  'Lifting Equipment Cert',
  'Load Test',
  'Operator Competency',
  'Vehicle Inspection',
  'Pressure Vessel',
  'Other',
] as const

/**
 * Phase B1 — exactly two tiers, not mutually exclusive. An operator can hold
 * Assessment, TPC/QE, both, or neither; each is its own Document row (nothing
 * stops two '3rd Party Certificate' documents on one operator today — the
 * only gap was a field to say which tier a given one is). "TPE" in the
 * business's own notes is the same thing as TPC/QE; this is the one name
 * used everywhere in the UI.
 *
 * Assessment — the normal one, accepted at general sites.
 * TPC/QE — the QatarEnergy one: 3-day training, higher level. Holding
 * Assessment does not substitute for this — see B3's site eligibility check.
 */
export const OPERATOR_THIRD_PARTY_TYPES = ['Assessment', 'TPC/QE'] as const

/** Which 3rd party type list applies depends on the document's owner. */
export const THIRD_PARTY_TYPES_BY_OWNER: Record<OwnerType, readonly string[]> = {
  CUSTOMER: [], // customers never carry a 3rd party certificate
  EQUIPMENT: EQUIPMENT_THIRD_PARTY_TYPES,
  OPERATOR: OPERATOR_THIRD_PARTY_TYPES,
}

export type ThirdPartyType = (typeof EQUIPMENT_THIRD_PARTY_TYPES)[number]

/**
 * Phase C — what a document's attached file is allowed to be. Read by the
 * upload route handler (server-side token constraint, the actual gate) and by
 * the file input's `accept` attribute (a UI hint only — the browser dialog
 * filters what's shown but never blocks a determined user, so it does no
 * security work).
 *
 * Scans of certificates and phone photos of the physical document — the two
 * things staff actually attach here — never need more than 20MB.
 */
export const DOCUMENT_FILE_ALLOWED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const

export const DOCUMENT_FILE_ACCEPT = DOCUMENT_FILE_ALLOWED_TYPES.join(',')

export const DOCUMENT_FILE_MAX_BYTES = 20 * 1024 * 1024

/** Employee photo (spec v2 Phase C) — images only, smaller cap than documents. */
export const EMPLOYEE_PHOTO_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const EMPLOYEE_PHOTO_ACCEPT = EMPLOYEE_PHOTO_ALLOWED_TYPES.join(',')
export const EMPLOYEE_PHOTO_MAX_BYTES = 10 * 1024 * 1024

// --- WPS / banks --------------------------------------------------------

/**
 * Which bank each employee is paid through — Phase F. Most staff are with
 * Commercial Bank of Qatar; the GM and his partner are with QNB and use a
 * separate WPS form. A closed list, not free text like most of this app's
 * "the real world isn't a closed set" fields — this one determines which
 * SIF file an employee's payslip lands in, so an unlisted bank must not be
 * silently possible. Add a bank here only once its own SIF field layout is
 * confirmed from a real form (see src/lib/wps.ts).
 */
export const BANKS = ['CBQ', 'QNB'] as const
export type Bank = (typeof BANKS)[number]

export const BANK_LABELS: Record<Bank, string> = {
  CBQ: 'Commercial Bank of Qatar (CBQ)',
  QNB: 'Qatar National Bank (QNB)',
}

// --- Access control ---------------------------------------------------------

/**
 * ADMIN — full access, including payroll/salary/audit trail, manages
 * accounts.
 * OPERATIONS — create/edit everywhere except payroll/salary; no delete, no
 * user management, no payroll visibility.
 * VIEWER — read-only everywhere except payroll/salary, which stays hidden
 * the same as it is from OPERATIONS.
 *
 * See src/lib/permissions.ts, which is the single place that turns a role
 * into an actual yes/no for a given action — nothing else should
 * reimplement that logic.
 */
export const USER_ROLES = ['ADMIN', 'OPERATIONS', 'VIEWER'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  OPERATIONS: 'Operations',
  VIEWER: 'Viewer',
}

// --- Leave — Phase E2 -------------------------------------------------------

/**
 * Every leave type the business needs to record. PUBLIC_HOLIDAY is included
 * here (not just tracked via PublicHoliday) so a day an employee was off for
 * a declared holiday shows on their own leave history the same way any other
 * leave type does, and so timesheet days can carry it as a dayType.
 */
export const LEAVE_TYPES = [
  'ANNUAL',
  'SICK',
  'UNPAID',
  'HAJJ',
  'MATERNITY',
  'EMERGENCY',
  'PUBLIC_HOLIDAY',
] as const
export type LeaveType = (typeof LEAVE_TYPES)[number]

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  ANNUAL: 'Annual leave',
  SICK: 'Sick leave',
  UNPAID: 'Unpaid leave',
  HAJJ: 'Hajj leave',
  MATERNITY: 'Maternity leave',
  EMERGENCY: 'Emergency leave',
  PUBLIC_HOLIDAY: 'Public holiday',
}

/** A status field only — see LeaveRequest's model comment for why this is
 * not a real approval trail. */
/** LEAVE_TYPES minus PUBLIC_HOLIDAY — that one is system-derived from
 * PublicHoliday records, not something office staff file a request for. */
export const REQUESTABLE_LEAVE_TYPES = LEAVE_TYPES.filter(
  (type) => type !== 'PUBLIC_HOLIDAY',
)

export const LEAVE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const
export type LeaveStatus = (typeof LEAVE_STATUSES)[number]

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}

/** OperatorTimesheetDay.dayType — see the model comment in schema.prisma. */
export const TIMESHEET_DAY_TYPES = ['WORKING', 'LEAVE', 'PUBLIC_HOLIDAY'] as const
export type TimesheetDayType = (typeof TIMESHEET_DAY_TYPES)[number]

export const TIMESHEET_DAY_TYPE_LABELS: Record<TimesheetDayType, string> = {
  WORKING: 'Working',
  LEAVE: 'Leave',
  PUBLIC_HOLIDAY: 'Public holiday',
}

// --- Sites and approval bodies -------------------------------------------

export const APPROVAL_BODIES = [
  'GENERAL_DOHA',
  'QATAR_ENERGY',
  'RAS_LAFFAN',
  'MESAIEED',
  'OTHER',
] as const
export type ApprovalBody = (typeof APPROVAL_BODIES)[number]

export const APPROVAL_BODY_LABELS: Record<ApprovalBody, string> = {
  GENERAL_DOHA: 'General Doha',
  QATAR_ENERGY: 'QatarEnergy',
  RAS_LAFFAN: 'Ras Laffan',
  MESAIEED: 'Mesaieed',
  OTHER: 'Other',
}

export const SITES = [
  'DOHA_GENERAL',
  'QATAR_ENERGY',
  'RAS_LAFFAN',
  'MESAIEED',
  'OTHER',
] as const
export type Site = (typeof SITES)[number]

export const SITE_LABELS: Record<Site, string> = {
  DOHA_GENERAL: 'Doha (General)',
  QATAR_ENERGY: 'QatarEnergy',
  RAS_LAFFAN: 'Ras Laffan',
  MESAIEED: 'Mesaieed',
  OTHER: 'Other',
}

/**
 * Which approval body a site demands on a 3rd party certificate.
 *
 * General Doha work accepts any 3rd party certificate. The three operator-run
 * sites only accept certificates from their own approved companies, so a
 * certificate must explicitly carry that body to be valid there.
 * Used by the phase 2 site/certificate check.
 */
export const SITE_REQUIRED_APPROVAL: Record<Site, ApprovalBody | null> = {
  DOHA_GENERAL: null, // any certificate is acceptable
  QATAR_ENERGY: 'QATAR_ENERGY',
  RAS_LAFFAN: 'RAS_LAFFAN',
  MESAIEED: 'MESAIEED',
  OTHER: null,
}

// --- Contracts ------------------------------------------------------------

/**
 * How the hire was ARRANGED — daily, weekly or monthly.
 *
 * This is NOT the unit of the rate. The rate is always an hourly figure (see
 * EquipmentAssignment.rateAmount); nothing divides by the period any more. The
 * arrangement is recorded because it is a real term of the agreement and
 * because a monthly hire that ran four days is worth questioning.
 *
 * Order matters: longest first. The billing warning compares the arrangement
 * against days actually worked, and "is this arrangement longer than the hire"
 * is a position check in this list.
 */
export const RATE_TYPES = ['PER_MONTH', 'PER_WEEK', 'PER_DAY'] as const
export type RateType = (typeof RATE_TYPES)[number]

export const RATE_TYPE_LABELS: Record<RateType, string> = {
  PER_MONTH: 'Monthly',
  PER_WEEK: 'Weekly',
  PER_DAY: 'Daily',
}

/** The period as a bare noun, for "…for a full month". */
export const RATE_TYPE_PERIOD_LABELS: Record<RateType, string> = {
  PER_MONTH: 'month',
  PER_WEEK: 'week',
  PER_DAY: 'day',
}

/**
 * Nominal hours in one full period of each arrangement.
 *
 * The figures come from the working week: a day is 10 hours, and a week is
 * Saturday to Thursday, so 6 x 10 = 60. A month is 26 working days, 26 x 10
 * = 260.
 *
 * Nothing divides the rate by these — the rate is already hourly. They are
 * used to show what a full period comes to at the agreed rate, which is the
 * figure someone can sanity-check a typed rate against.
 */
export const HOURS_PER_WORKING_DAY = 10

export const RATE_TYPE_HOURS: Record<RateType, number> = {
  PER_MONTH: 26 * HOURS_PER_WORKING_DAY,
  PER_WEEK: 6 * HOURS_PER_WORKING_DAY,
  PER_DAY: HOURS_PER_WORKING_DAY,
}

/** Nominal days in each arrangement — used to spot one longer than the hire. */
export const RATE_TYPE_DAYS: Record<RateType, number> = {
  PER_MONTH: 26,
  PER_WEEK: 6,
  PER_DAY: 1,
}

// --- Off hire -------------------------------------------------------------

/**
 * A machine on site but not billable. Taken from the red OFF HIRE rows on the
 * master sheet — without it, invoices bill every calendar day and get disputed.
 */
export const OFF_HIRE_REASONS = [
  'BREAKDOWN',
  'CUSTOMER_STANDDOWN',
  'AWAITING_ACCESS',
  'WEATHER',
  'OTHER',
] as const
export type OffHireReason = (typeof OFF_HIRE_REASONS)[number]

export const OFF_HIRE_REASON_LABELS: Record<OffHireReason, string> = {
  BREAKDOWN: 'Breakdown',
  CUSTOMER_STANDDOWN: 'Customer stand-down',
  AWAITING_ACCESS: 'Awaiting site access',
  WEATHER: 'Weather',
  OTHER: 'Other',
}

// --- Mobilization ---------------------------------------------------------

/** Who physically moves the machine. */
export const MOVED_BY = ['MECON', 'OUTSOURCED', 'CUSTOMER', 'SUPPLIER'] as const
export type MovedBy = (typeof MOVED_BY)[number]

export const MOVED_BY_LABELS: Record<MovedBy, string> = {
  MECON: 'Mecon',
  OUTSOURCED: 'Outsourced transporter',
  CUSTOMER: 'Customer',
  SUPPLIER: 'Cross-hire supplier',
}

// --- Assignments ----------------------------------------------------------

export const EQUIPMENT_ASSIGNMENT_REASONS = [
  'INITIAL',
  'BREAKDOWN_REPLACEMENT',
  'CUSTOMER_REQUEST',
  'SCHEDULED_SWAP',
  'OTHER',
] as const
export type EquipmentAssignmentReason =
  (typeof EQUIPMENT_ASSIGNMENT_REASONS)[number]

export const OPERATOR_ASSIGNMENT_REASONS = [
  'INITIAL',
  'SICK_INJURED',
  'BREAKDOWN_REPLACEMENT',
  'CUSTOMER_REQUEST',
  'SCHEDULED_SWAP',
  'OTHER',
] as const
export type OperatorAssignmentReason =
  (typeof OPERATOR_ASSIGNMENT_REASONS)[number]

export const ASSIGNMENT_REASON_LABELS: Record<string, string> = {
  INITIAL: 'Initial',
  BREAKDOWN_REPLACEMENT: 'Breakdown replacement',
  SICK_INJURED: 'Sick / injured',
  CUSTOMER_REQUEST: 'Customer request',
  SCHEDULED_SWAP: 'Scheduled swap',
  OTHER: 'Other',
}

export const ARRANGEMENTS = [
  'WITH_OPERATOR',
  'WITHOUT_OPERATOR',
  'MARKET_OPERATOR',
] as const
export type Arrangement = (typeof ARRANGEMENTS)[number]

export const ARRANGEMENT_LABELS: Record<Arrangement, string> = {
  WITH_OPERATOR: 'With operator',
  WITHOUT_OPERATOR: 'Without operator',
  MARKET_OPERATOR: 'Market operator',
}

// --- Invoices (phase 3) ---------------------------------------------------

/** Stored lifecycle only. OVERDUE is derived from dueDate — see invoice-status.ts */
export const INVOICE_STATUSES = ['DRAFT', 'ISSUED', 'PAID'] as const
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number]

export const INVOICE_LINE_KINDS = [
  'EQUIPMENT',
  'OPERATOR_REBILL',
  'MOBILIZATION',
  'DEMOBILIZATION',
  'OTHER',
] as const
export type InvoiceLineKind = (typeof INVOICE_LINE_KINDS)[number]

/**
 * The UOM column on the printed invoice.
 *
 * Only two, because hire is always billed in hours whatever the agreed rate,
 * and everything else is a lump sum.
 */
export const UOMS = ['Hours', 'LS'] as const
export type Uom = (typeof UOMS)[number]
