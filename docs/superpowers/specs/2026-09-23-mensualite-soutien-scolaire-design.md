# Mensualité (Soutien Scolaire) — Design

## Purpose

The Soutien Scolaire section currently has no way to track monthly tuition
payments. A student enrolled in soutien pays a monthly fee per subject (the
per-subject price already lives in `Student.subjects`, a JSON map set at
inscription time, e.g. `{ maths: 150, francais: 100 }`). Today there is no
record of which subject/month combinations have been paid, partially paid,
or are still owed.

This feature adds a "Mensualités" section under Soutien Scolaire where staff
can, per month, mark each student's subjects as paid/partial/unpaid, either
by browsing a group's full roster or by searching for one student.

## Data model

New Prisma model, mirroring the existing `SalaryPayment` month-tracking
pattern:

```prisma
enum TuitionStatus {
  PENDING
  PARTIAL
  PAID
}

model MonthlyTuition {
  id           String        @id @default(auto()) @map("_id") @db.ObjectId
  studentId    String        @db.ObjectId
  student      Student       @relation(fields: [studentId], references: [id], onDelete: Cascade)
  groupId      String?       @db.ObjectId // plain reference, no Prisma relation — informational only
  subjectKey   String        // normalized key, matches a key in Student.subjects
  subjectLabel String        // display label, e.g. "Maths"
  month        String        // "YYYY-MM"
  amountDue    Float
  amountPaid   Float         @default(0)
  status       TuitionStatus @default(PENDING)
  paymentDate  DateTime?
  method       String?
  note         String?
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt

  @@unique([studentId, subjectKey, month])
  @@map("monthly_tuitions")
}
```

`Student` gets a new back-relation field `monthlyTuitions MonthlyTuition[]`.
`Group` is **not** modified — `groupId` on `MonthlyTuition` is a plain
`String?` used only to remember which group a payment was recorded from; it
carries no Prisma relation and no cascade behavior.

**No pre-generation.** Rows are created lazily, only when a payment is
actually recorded. For any student/subject/month that has no row yet, the
API reports a virtual `PENDING` entry computed on the fly from
`Student.subjects` (amountDue) — never persisted until money is recorded.
This avoids creating thousands of empty rows for a full academic year across
all students.

## Amount resolution

For a given student and subject key, `amountDue` is resolved in this order:

1. `Student.subjects[subjectKey]` (the price set at inscription — source of
   truth, matches what `SoutienInscriptionForm` already collects).
2. If missing, fall back to `Pricing` lookup (`category=SOUTIEN`,
   `level=Student.schoolLevel`, `subject=<label matching subjectKey>`).
3. If still not found, `amountDue = 0` (staff can override the amount as a
   partial payment note; this is an edge case, not the common path).

## Backend

New module `src/modules/tuitions` (`tuitions.service.ts`,
`tuitions.controller.ts`, `tuitions.routes.ts`), mounted at `/api/tuitions`
and `/tuitions` (matching the existing dual-mount pattern in `src/app.ts`).
Role-gated `ADMIN` + `SECRETARY`, same as `payments.routes.ts`.

Helper: `getAcademicMonths(academicYear?: string): string[]` returns the 10
`"YYYY-MM"` strings from September to June, derived from
`Settings.academicYear` (format `"2025-2026"`) when available, else the
current calendar year's Sept–June.

Endpoints:

- `GET /tuitions/group/:groupId?month=YYYY-MM`
  Loads the group's students. For each student, resolves the subject key
  from `group.subject` (normalized the same way `SoutienInscriptionForm`
  normalizes keys) and returns one row per student: `{ student, subjectKey,
  subjectLabel, amountDue, amountPaid, status, month }`, merging any
  existing `MonthlyTuition` row with the virtual-pending default.

- `GET /tuitions/student/:studentId`
  Returns a grid: subjects from `Student.subjects` (rows) × the 10 academic
  months (columns), each cell merged the same way as above.

- `POST /tuitions/mark`
  Body: `{ studentId, subjectKey, subjectLabel, groupId?, month, amountPaid,
  method, note? }`. Upserts the `MonthlyTuition` row on
  `[studentId, subjectKey, month]`. Computes
  `delta = amountPaid - existingAmountPaid`; if `delta > 0`, calls the
  existing `createPayment` flow for that delta (creating a `Payment` +
  `INCOME` `Transaction`, category `"Mensualité Soutien"`, description
  `"Mensualité <subjectLabel> <month> - <student>"`), so Finance stays
  consistent. Sets `status`: `PAID` if `amountPaid >= amountDue` (and
  `amountDue > 0`), `PARTIAL` if `0 < amountPaid < amountDue`, else
  `PENDING`.

**Out of scope / explicit limitation:** there is no "undo" endpoint. If
staff need to correct a mistaken payment, they use the existing
Finance → Paiements/Transactions screens directly, same as every other
payment already recorded in the app (there's no delete endpoint for
`Payment` today either). Recording a *lower* amount than before is not
supported via this screen (no negative delta); corrections go through
Finance.

## Frontend

New page `frontend/app/admin/soutien-scolaire/mensualite/page.tsx`, plus
`frontend/lib/services/tuitions.ts` wrapping the three endpoints above.

Two tabs:

- **Par Groupe** — select a SOUTIEN `Group` (dropdown, via
  `groupsService.getAll('SOUTIEN')`) and a month (dropdown of the 10
  academic months, default = current month if in range). Renders a table:
  Élève | Matière | Montant dû | Montant payé (editable number input) |
  Statut (badge) | action button "Enregistrer". Mirrors the layout used by
  the existing Présence page (`frontend/app/admin/presence/page.tsx`) for
  familiarity.

- **Par Élève** — search input calling `searchStudents(query)` (existing
  service, already used elsewhere), a dropdown of matches to pick one.
  Once picked, renders a grid: subjects (rows) × Sept..Juin (columns).
  Each cell shows the status color (green = payé, orange = partiel, red =
  impayé/pending) and amount; clicking a cell opens a small inline form
  (amount, method, optional note) that calls `POST /tuitions/mark`.

Status colors/badges: `PENDING` → red "Impayé", `PARTIAL` → orange
"Partiel", `PAID` → green "Payé" — consistent with the green/red badge
language already used in `soutien-scolaire/page.tsx`.

**Sidebar:** add `{ label: 'Mensualités', path:
'/admin/soutien-scolaire/mensualite' }` to the admin `soutien` submenu in
`frontend/components/Sidebar.tsx` (after `'Etat Soutien'`). Admin-only for
this pass — the secretary submenu is not touched (not requested).

## Not building in this pass

- No receipt/print flow for mensualité payments (existing `Payment`
  receipt flow can be reused later if asked).
- No automated reminders/notifications for unpaid months.
- No bulk "mark whole group as paid" action.
- No changes to `Group` model or the inscription form.
