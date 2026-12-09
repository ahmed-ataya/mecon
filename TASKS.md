# TASKS — Fleet Ops build spec v2

Task tracker for *Fleet Ops – Full build spec v2* (8 Dec 2026). Every task in
the spec is a checkbox here. ROADMAP.md stays the long-form record of what
was built in earlier rounds and why; this file tracks spec v2 item by item.

- `[x]` built and verified · `[ ]` not built
- **Partial** = some of it exists; what is missing is written next to it.
- **Deferred / Skipped** = deliberately not built, with the reason.

**Where the work happens**
- Git branch: `feat/spec-v2` (from `main` at `c820e59`). Merged to `main` only on explicit confirmation.
- Database: Neon branch `feat/spec-v2` in the Mecon-dev project, a copy of the dev database. Local `.env` points at it. The live database is not touched.

**Phase letters.** Spec v2 keeps A–E as before. F, G and H are new, and
they are not the same as ROADMAP.md's F and G:

| Spec v2 | ROADMAP.md equivalent |
|---|---|
| A–E | Same letters (ROADMAP's B4 batch is folded into A and B here) |
| F: roles and access control | ROADMAP "Phase F — Access control and per-bank WPS export" |
| G: fleet map | Not in ROADMAP. ROADMAP's "G" was the app shell and audit log. |
| H: AI assistant | Not in ROADMAP |

---

## Build order (owner's decision, 9 Dec 2026)

Phase A, then the employee photo (C), then the fleet map (G), then the remaining phases. **Roles and access control (F) moves to the end:** set them up once everything the system holds is known, rather than first.

## Before starting

- [x] Git branch `feat/spec-v2` created (8 Dec 2026)
- [x] Matching Neon database branch `feat/spec-v2` created; local development points at it (8 Dec 2026)
- [x] TASKS.md created and reconciled against spec v2 (8 Dec 2026)
- [ ] **Keep preview deployments off the live database. Must be done before this branch is ever pushed.** Vercel's Preview environment uses the same `DATABASE_URL` setting as Production, and every Vercel deploy runs `prisma migrate deploy`. Pushing this branch would therefore apply its database changes to the live database. Fix: give branch `feat/spec-v2` its own Preview `DATABASE_URL` pointing at the Neon branch. Phase A has no database change, so nothing is at risk yet.

## Build for resale (keep company-specific values configurable)

- [ ] Product name as a single configurable value. **Outstanding:** "Mecon" / "Mecon Operations" is typed out in `src/app/layout.tsx`, `src/app/login/page.tsx` and `src/components/shell/Sidebar.tsx`.
- [x] Logo: one config value, `COMPANY.logo` in `src/lib/company.ts`. The file itself has not been supplied (see A7).
- [ ] Yard and workshop locations. **Outstanding:** needed by Phase G.
- [x] Document type lists: held as lists in `src/lib/enums.ts`, plus the permit keyword list (A6). In code, not editable settings; fine until multi-company setup.
- [ ] **Partial:** site / approval bodies. Listed in `src/lib/enums.ts`, but the eligibility check names QatarEnergy directly (`src/lib/warnings.ts`).
- [x] WPS bank file formats: one layout per bank in `WPS_LAYOUTS` (`src/lib/wps.ts`).
- [ ] AI model IDs. **Outstanding:** Phase H.

---

## Phase A — Document types and fields

Most of Phase A was built in August 2026 (ROADMAP Phase A and B4). This
round checked each item against spec v2 and closed the gaps.

- [x] **A1. Customer document types**: CR (Commercial Registration), Commercial License, Computer Card, Other. List in place since 15 Aug 2026 (migration `20260815120000_document_type_cleanup`). Checked 8 Dec 2026: no customer document on the dev or live database uses any other type, so nothing to migrate and nothing unmappable. The sample data (seed) still created one "Commercial Registration" row; corrected to "CR (Commercial Registration)".
- [x] **A2. Equipment document types**: Registration (Istimara), Insurance, Load Test, 3rd Party Certificate, Other. Gate Pass removed 15 Aug 2026. Permit Sticker was never a type. Checked 8 Dec 2026: no equipment document on dev or live uses a type outside the list.
- [x] **A3. Other requires a document name, shown everywhere.**
  - Required field since 17 Aug 2026. Until now the name only showed in the document list and form.
  - Added 8 Dec 2026, through one shared helper (`src/lib/document-name.ts`): the name now also shows in expiry warnings (contract pages, contract form pickers, the master view), the permit warning, the delete prompt and the audit log.
  - Other documents saved before the name was required show **"Name missing"** in the document list.
  - 12 live documents have no name: 1 equipment (on the record named "MECON") and 11 employee documents across 7 employees (Ajay Shrestha, Basanta Adhikari ×2, Latif Gul ×2, Laxmi Prasad, Raj Kumar Nembang, Ramesh Kandel ×2, Vim Bahadur Bharati ×2). Nothing on file says what they are, so they cannot be named automatically. The business needs to open each one and fill in the name.
  - The three sample-data Other documents were given names.
- [x] **A4. Notes on every document**, all owner types. Built 17 Aug 2026 (`Document.notes`), shown in the document list. Added 8 Dec 2026: changes to notes and to the Other name are now recorded in the audit log.
- [x] **A5. Document number labels.** Investigated and reported 8 Dec 2026; decided by the owner 9 Dec 2026:
  - One stored number field, no change. The type-based labels (Policy / Certificate / Registration Number, otherwise generic) stay on the form, where they have been since 15 Aug 2026.
  - **Skipped:** labels in the document list. The document type next to the number already says what it is.
  - **Built:** the bank file (WPS) is blocked when an employee's Qatar ID / Visa is valid but its number is blank (`validateEmployeesForWps`, `src/lib/wps.ts`). The number is what the bank file carries. All 28 live Qatar IDs have an 11-digit number today.
- [x] **A6. Permit validity rule.**
  - First built in August, but it fired on *every* Other document on a machine. Narrowed 8 Dec 2026 to Other documents whose name says permit, sticker or pass. The word list is in `PERMIT_NAME_KEYWORDS` (`src/lib/enums.ts`).
  - Warning only, both live while typing and on the equipment page. It now names the document instead of quoting its number.
  - Verified on dev with Wheel Excavator #4:
    - named "Fire Extinguisher Certificate": no warning;
    - named "Ras Laffan Permit Sticker": warning in the form and on the page.
  - Unnamed Other documents are not checked. They carry the "Name missing" flag instead.
- [x] **A7. Invoice logo slot.** `CompanyLogo` component, driven by `COMPANY.logo`. Used on the invoice and also on the timesheet and payslip letterheads, which share the same header. Until the file arrives, the slot prints "ME.CON" as text, exactly as before. Verified with a stand-in image, then set back. To add the real logo: put the file in `public/` and set its path and size in `src/lib/company.ts`.

## Phase B — 3rd party certificates and site eligibility

- [x] B1. Assessment and TPC/QE as separate records; one, both or neither (ROADMAP B1)
- [x] B2. Certificates per machine type: machine type, certificate number, issuing company, issue and expiry dates on each record; several per operator (ROADMAP B4/F5)
- [x] B3. Gate Pass, H2S Certificate and Defensive Driving Certificate as their own operator document types; "Machines qualified to operate" kept by hand, separate from certificates (ROADMAP B2)
- [x] B4. QatarEnergy eligibility check on contract creation, operator replacement and equipment replacement; flags missing, expired and wrong-machine certificates; non-blocking (ROADMAP B3, B4/F5)

## Phase C — File upload

- [x] PDF and image upload on every document, stored in Vercel Blob (private), view and download, replace without losing the record (ROADMAP C)
- [x] **Employee photo** (9 Dec 2026).
  - `Employee.photoUrl` added (migration `20261208234254_employee_photo`).
  - Photos are stored privately in Vercel Blob and shown through `/api/employees/[id]/photo`.
  - The employee page has Upload / Replace / Remove, and initials when there is no photo. JPG, PNG or WebP, up to 10 MB.
  - Replacing or removing deletes the old file. Each change is recorded in the history log.
  - Verified on dev: upload, replace, remove. Storage was left empty afterwards.
- [ ] Upload permission. **Partial:** the upload route accepts any signed-in user, Viewer included. Saving the document is still blocked for Viewers, but the file reaches storage first.

## Phase D — Timesheets

- [x] D1. Equipment and operator timesheets as separate records
- [ ] D2. Header. **Partial.**
  - Has: reference, month, customer, project / site, equipment name / type / plate, operator name.
  - Missing: logo (slot added in A7), LPO number, contract reference, employee number, serial number. The operator sheet doesn't name the equipment, and the equipment sheet doesn't name the operator.
- [ ] D3. Daily rows. **Partial:** no idle / standby column. It was dropped in August because none of the three real timesheets supplied track idle time (ROADMAP Phase D). Spec v2 lists it again, so this needs a decision.
- [ ] D4. Auto-fill. **Partial.**
  - Built: 10 h per day, Friday 0, all editable.
  - Missing: the 8 h default for an operator not assigned to equipment. Leave days are marked on screen but not on the printout or the CSV.
- [ ] D5. Footer. **Partial:** totals, three signature blocks and the signed date are built. No idle total, which follows from D3.
- [ ] D6. Downstream. **Partial.**
  - Payroll reads signed operator timesheets.
  - **Invoicing still uses the 10-hours-per-day estimate.** It does not read equipment timesheets yet. The single hours source (`hoursFor` in `src/lib/hours.ts`) is built so the switch is one function.
- [ ] D7. Output. **Partial.**
  - Built: browser print-to-PDF page, CSV export, a Draft → Signed lock.
  - Missing: the "must be signed before invoicing" rule. It isn't enforced, because invoicing doesn't read timesheets (D6).

## Phase E — HR and payroll

### E0 — Employee table
- [x] Operator → Employee with category; assignments kept intact (ROADMAP E0)
- [x] Fields built: employee number, name, nationality, category, job title, joining date, status (worked out from dates), exit date, phone, bank, IBAN / account
- [ ] **Partial:** QID / Visa ID. Taken from the Qatar ID or Visa document, not held on the employee.
- [ ] **Partial:** machines qualified to operate. Shown for Operator only, not Driver.
- [ ] Fields outstanding: Arabic name, date of birth, department, contract type, probation end date, sponsor / establishment, personal email, accommodation, emergency contact, home country address, photo

### E1 — Employee documents
- [x] Document list: Qatar ID, Passport, Visa / Residence Permit, Employment Contract, Medical Certificate, Driving License, Operator License, 3rd Party Certificate (Assessment or TPC/QE, per machine type), H2S, Defensive Driving, Gate Pass, Other
- [ ] **Partial:** "QID and Visa expiry escalate harder." Today that means an earlier warning (60 days instead of 30); the severity isn't raised.

### E2 — Leave
- [x] Leave types and sick-pay tiers; entitlement defaulting to statutory and overridable; accrual and balance; carry-over capped at half; public holidays not counted against annual leave; request and approval; leave calendar
- [ ] **Partial:** Hajj (20 days, once in service). Unpaid by default; the 20-day length and once-only rule aren't enforced.
- [ ] **Partial:** Maternity (50 days, 35 after delivery). Paid by default; the length rules aren't enforced.
- [ ] **Partial:** Sick leave. The 3-month eligibility and the medical-certificate requirement aren't enforced.
- [ ] **Partial:** approval records who decided as typed text, not the signed-in user.
- [ ] Leave encashment on exit. **Deferred** in August (ROADMAP E2); belongs with E4 final settlement.

### E3 — Payroll
- [x] Salary structure: basic plus housing, transport, food, site and other allowances
- [x] Minimum wage warning (QAR 1,000 basic + 500 housing + 300 food where not in kind)
- [x] Overtime hours: up to 8 h at the regular rate, 8–10 h at 125%, from signed operator timesheets; payroll hours never taken from billed hours
- [ ] **Partial:** "More than 10 hours: flag, do not pay silently." The flag shows on the timesheet; payroll caps overtime at 2 h, and the payslip doesn't mention the cap.
- [ ] **Partial:** payslip. The print page exists but doesn't show regular hours as their own line.
- [ ] Recurring deductions (advances, loans, fines). **Outstanding:** today it's one amount and note per payslip. The bank file shows 9 employees with a monthly loan instalment.
- [ ] Night work 150%. **Outstanding.**
- [ ] Rest-day / public-holiday work at 150% plus a compensatory day off. **Outstanding.**
- [x] Payroll register export (CSV)
- [x] WPS: bank held on the employee; one SIF file per bank; layouts kept as configuration; export blocked with a list of what's missing (ROADMAP F, F2)
- [x] WPS validation: Qatar ID or Visa on file, in date, and with its number filled in (number check added 9 Dec 2026, A5)
- [ ] QNB file. **Waiting on** the company's QNB account IBAN and confirmation of its establishment number.
- [ ] Ramadan hours. **Deferred** in spec v2, but already built (ROADMAP: `RamadanPeriod`, 6 h/day). Left in place; see the chat note.

### E4 — End of service gratuity
- [ ] Running accrual, eligibility after one year, Art. 54 formula on basic, paid leave counted and unpaid leave deducted, forfeiture flag with reason, liability per employee and total, final settlement. **Outstanding.**

### E5 — Air ticket entitlement
- [ ] Cycle, last ticket, next due date, ticket or cash, alert when due. **Outstanding.**

### E6 — Later
- Onboarding / exit checklists, appraisals, self-service, recruitment, training records, accommodation management, GRSIA. **Not to be built** (per spec).

## Phase F — Roles and access control

Existing logic was reported before any work, as the spec requires.

- [x] Roles Admin / Operations / Viewer, email and password sign-in, server-side permission checks on every action
- [x] Payroll, salary, payslips and WPS files are Admin only
- [x] Only Admin creates accounts and assigns roles
- [x] Every create, edit and delete is logged (who, when, what), viewable by Admin
- [ ] **Partial:** UI hides actions a role can't perform. Done for the sidebar, documents and customers. Not yet on equipment, contracts, invoices, LPOs, leave, timesheets and employee pages; the server still blocks those actions.
- [ ] GM-only override authority. **Not started** (ROADMAP "Future — Override authority"): a rule that only the General Manager can override charges like mobilization. Today any Admin or Operations user can set those overrides.

## Phase G — Fleet map

Built 9 Dec 2026, verified on the test database. Migration `fleet_map_location_status`.

- [x] **Site location.** Contract latitude / longitude, set in the new and edit contract forms in three ways:
  - search a place name (OpenStreetMap's free search, limited to Qatar);
  - paste a Google Maps link or coordinates;
  - click or drag the pin.
  Short `maps.app.goo.gl` links can't be read; the form explains how to copy the coordinates instead. Pin changes are in the history log.
- [x] **Yard and workshop** are configurable in `src/lib/fleet-config.ts`. Confirmed by the owner (10 Dec 2026): yard and workshop are the same place, in Mekaines past Aqua Park.
- [x] **Single location source** (`fleetLocation` in `src/lib/fleet.ts`), so GPS / telematics can replace it later.
- [x] **Leaflet with OpenStreetMap tiles.** No API key, no cost.
- [x] **Pins.**
  - Type pictogram: wheel loader, telehandler, excavator, skid steer, forklift, crane, backhoe, roller, truck, generic.
  - Colour shows status.
  - Machines at the same place are grouped with a count. The yard pin shows how many are free.
- [x] **Statuses.**
  - Working and Available are worked out automatically.
  - Standby, Mobilizing, Breakdown, Under repair, Awaiting parts (with a PARTS tag) and Scheduled service are set by hand from the map, with who and when stored and audited. "Automatic" clears a manual status.
- [x] **Workshop statuses block assignment.** Under repair, awaiting parts and scheduled service machines are left out of the machine lists for new contracts and replacements, and refused on save.
- [x] **Compliance badge.** Red or amber dot, from the same warning logic as the contract pages: documents, site certificates, operator eligibility, permit rule.
- [x] **Side panel.**
  - Shows: machine, type, plate and serial, status (with who set it); operator name and photo; customer, project and site; mobilized date, days on site and days to contract end; warnings.
  - Buttons: change status, Open contract, Replace (jumps to the machine section of the contract), Open machine.
- [x] **Controls.** Filter by type, status and customer; search by name, plate or serial; a summary strip with the count per status (click to filter); a "no map pin yet" list for machines on contracts without a site pin.
- [x] **Viewer read-only.** Change status and Replace are hidden for Viewers, and the server refuses them. A full role review is still due at the end (Phase F).
- [ ] **Partial:** operator per machine. Contracts link operators to the contract, not to a specific machine. The panel names the operator when the contract runs one machine; with several machines, it lists all operators on the contract.
- [ ] **Pins for live contracts.** Business task: open each active contract and drop its site pin. Until then those machines appear under "no map pin yet".

## Phase H — AI assistant

- [ ] Stage 1 (read-only, Haiku). **Outstanding.** The proposed tool list must be approved before building.
- [ ] Stage 2 (write actions with confirmation, Sonnet). **Outstanding.**
- [ ] `USER-GUIDE.md`. **Outstanding** (prerequisite for H).

---

## Deferred (per spec)

- Ramadan hours calculation (already built; see E3)
- Live GPS / telematics
- Insight, site capture and customer-facing phases
- Multi-company setup for resale

## Added outside the spec (owner's requests, 10 Dec 2026)

- [x] **New visual style** across the app: raised cards, rounded corners, row-card tables, icon number tiles, indigo accent. Contracts list is a compact table.
- [x] **Action required** home page (`src/lib/action-items.ts`). A live daily to-do: expired / expiring documents, overdue and draft invoices, pending leave, unsigned timesheets, machines down, contract problems, contracts starting / ending this week, unnamed Other documents, active sites with no map pin. Items clear when the record is fixed.
- [ ] **Company details page.** IBAN, establishment number and similar, entered by the business before a bank file is generated.
- [ ] **User guide** as a video plus a highlighted step-by-step HTML guide, not a document.

## Information still needed from the business

1. Product name: Plantflow, YardOps or another.
2. Mecon logo file.
3. Yard and workshop coordinates.
4. Whether any Qatari nationals are employed (GRSIA pension).
5. Any above-statutory pay: gratuity, annual leave.
6. Air ticket cycle (yearly or every two years) and ticket or cash.
7. Accommodation and food in kind or as allowance. For now everyone is treated as in kind, per the owner, 6 Dec 2026.
8. Whether breakdown hours are billable, and whether idle / standby is billed differently.
9. Work over 10 hours on site: compliance flag or documented exception.
10. Company's QNB IBAN and establishment number (WPS).
11. Names for the 12 unnamed Other documents on the live system (A3).
