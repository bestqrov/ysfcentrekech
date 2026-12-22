# Mensualité (Soutien Scolaire) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Mensualités" section under Soutien Scolaire that lets Admin/Secretary track and record each student's monthly per-subject tuition payments (paid/partial/unpaid), browsable by group or by student search.

**Architecture:** New `MonthlyTuition` Prisma model (rows created lazily, only when a payment is recorded — never pre-generated). New backend module `src/modules/tuitions` exposing group-view, student-grid, and mark-payment endpoints; marking a payment reuses the existing `createPayment` flow so Finance stays consistent. New frontend page with two tabs (Par Groupe / Par Élève) plus a sidebar link.

**Tech Stack:** Express + Prisma (MongoDB) backend, Next.js (App Router) + Tailwind frontend. No test framework exists in this repo (no jest/vitest/test files anywhere) — verification in this plan is manual: `curl` against the running dev server for backend tasks, and browser checks via the `run` skill for frontend tasks. Each task's "verify" step replaces the automated test step you'd otherwise expect.

Reference spec: `docs/superpowers/specs/2026-09-23-mensualite-soutien-scolaire-design.md`

---

### Task 1: Prisma model — `MonthlyTuition`

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add the enum and model**

Open `prisma/schema.prisma`. Find the `Student` model (starts at line 42) and add a back-relation field right after the existing `attendances  Attendance[]` line (line 67):

```prisma
  attendances  Attendance[]
  monthlyTuitions MonthlyTuition[]
```

Then, after the closing brace of the `Pricing` model (end of file, after line 255), append:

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
  groupId      String?       // plain reference (informational only, no Prisma relation)
  subjectKey   String        // normalized key, matches a key in Student.subjects
  subjectLabel String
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

- [ ] **Step 2: Generate the Prisma client and push the schema**

Run:
```bash
npx prisma generate
npx prisma db push
```
Expected: both commands exit 0. `db push` reports `monthly_tuitions` collection in sync (MongoDB creates collections lazily, so this mostly just validates the schema and regenerates the client).

- [ ] **Step 3: Verify the client exposes the new model**

Run:
```bash
node -e "const {PrismaClient}=require('@prisma/client'); const p=new PrismaClient(); console.log(typeof p.monthlyTuition.findMany)"
```
Expected output: `function`

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma
git commit -m "feat: add MonthlyTuition model for soutien scolaire tracking"
```

---

### Task 2: Backend service — `tuitions.service.ts`

**Files:**
- Create: `src/modules/tuitions/tuitions.service.ts`

- [ ] **Step 1: Write the service file**

```typescript
import prisma from '../../config/database';
import { createPayment } from '../payments/payments.service';

export const normalizeSubjectKey = (label: string): string =>
    label
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/\s+/g, '_');

export const getAcademicMonths = (academicYear?: string): string[] => {
    let startYear: number;
    if (academicYear && /^\d{4}-\d{4}$/.test(academicYear)) {
        startYear = parseInt(academicYear.split('-')[0], 10);
    } else {
        const now = new Date();
        // If we're in Jan-Aug, the academic year started the previous September.
        startYear = now.getMonth() < 8 ? now.getFullYear() - 1 : now.getFullYear();
    }

    const months: string[] = [];
    // September (month index 8) of startYear through June (month index 5) of startYear+1
    for (let i = 0; i < 10; i++) {
        const monthIndex = (8 + i) % 12; // 8=Sep ... 11=Dec, 0=Jan ... 5=Jun
        const year = monthIndex >= 8 ? startYear : startYear + 1;
        months.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}`);
    }
    return months;
};

const resolveAmountDue = async (student: any, subjectKey: string, subjectLabel: string): Promise<number> => {
    const subjects = (student.subjects || {}) as Record<string, number>;
    if (subjects[subjectKey] !== undefined) return Number(subjects[subjectKey]) || 0;

    if (student.schoolLevel) {
        const pricing = await prisma.pricing.findFirst({
            where: {
                category: 'SOUTIEN',
                level: student.schoolLevel,
                subject: subjectLabel,
                active: true,
            },
        });
        if (pricing) return pricing.price;
    }

    return 0;
};

interface TuitionRow {
    studentId: string;
    student: { id: string; name: string; surname: string };
    groupId?: string | null;
    subjectKey: string;
    subjectLabel: string;
    month: string;
    amountDue: number;
    amountPaid: number;
    status: 'PENDING' | 'PARTIAL' | 'PAID';
}

const toRow = (
    student: any,
    subjectKey: string,
    subjectLabel: string,
    month: string,
    groupId: string | null,
    amountDue: number,
    existing: { amountPaid: number; status: 'PENDING' | 'PARTIAL' | 'PAID' } | undefined
): TuitionRow => ({
    studentId: student.id,
    student: { id: student.id, name: student.name, surname: student.surname },
    groupId,
    subjectKey,
    subjectLabel,
    month,
    amountDue,
    amountPaid: existing?.amountPaid ?? 0,
    status: existing?.status ?? 'PENDING',
});

export const getGroupTuitionStatus = async (groupId: string, month: string): Promise<TuitionRow[]> => {
    const group = await prisma.group.findUnique({
        where: { id: groupId },
        include: { students: true },
    });
    if (!group) throw new Error('Group not found');
    if (!group.subject) throw new Error('Group has no subject configured');

    const subjectLabel = group.subject;
    const subjectKey = normalizeSubjectKey(subjectLabel);

    const existingRows = await prisma.monthlyTuition.findMany({
        where: {
            month,
            subjectKey,
            studentId: { in: group.students.map((s) => s.id) },
        },
    });
    const existingByStudent = new Map(existingRows.map((r) => [r.studentId, r]));

    const rows: TuitionRow[] = [];
    for (const student of group.students) {
        const amountDue = await resolveAmountDue(student, subjectKey, subjectLabel);
        rows.push(toRow(student, subjectKey, subjectLabel, month, groupId, amountDue, existingByStudent.get(student.id)));
    }
    return rows;
};

export const getStudentTuitionGrid = async (studentId: string, academicYear?: string): Promise<TuitionRow[]> => {
    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new Error('Student not found');

    const subjects = (student.subjects || {}) as Record<string, number>;
    const subjectKeys = Object.keys(subjects);
    if (subjectKeys.length === 0) return [];

    const months = getAcademicMonths(academicYear);

    const existingRows = await prisma.monthlyTuition.findMany({
        where: { studentId, subjectKey: { in: subjectKeys }, month: { in: months } },
    });
    const existingByKey = new Map(existingRows.map((r) => [`${r.subjectKey}::${r.month}`, r]));

    const rows: TuitionRow[] = [];
    for (const subjectKey of subjectKeys) {
        const amountDue = Number(subjects[subjectKey]) || 0;
        for (const month of months) {
            rows.push(
                toRow(student, subjectKey, subjectKey, month, null, amountDue, existingByKey.get(`${subjectKey}::${month}`))
            );
        }
    }
    return rows;
};

interface MarkPaymentData {
    studentId: string;
    subjectKey: string;
    subjectLabel: string;
    groupId?: string | null;
    month: string;
    amountPaid: number;
    method: string;
    note?: string;
}

export const markTuitionPayment = async (data: MarkPaymentData) => {
    const { studentId, subjectKey, subjectLabel, groupId, month, amountPaid, method, note } = data;

    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new Error('Student not found');

    const amountDue = await resolveAmountDue(student, subjectKey, subjectLabel);

    const existing = await prisma.monthlyTuition.findUnique({
        where: { studentId_subjectKey_month: { studentId, subjectKey, month } },
    });

    const previousPaid = existing?.amountPaid ?? 0;
    const delta = amountPaid - previousPaid;
    if (delta <= 0) {
        throw new Error('Le nouveau montant doit être supérieur au montant déjà payé');
    }

    const status = amountPaid >= amountDue && amountDue > 0 ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'PENDING';

    const record = await prisma.monthlyTuition.upsert({
        where: { studentId_subjectKey_month: { studentId, subjectKey, month } },
        create: {
            studentId,
            subjectKey,
            subjectLabel,
            groupId: groupId || null,
            month,
            amountDue,
            amountPaid,
            status,
            method,
            note,
            paymentDate: new Date(),
        },
        update: {
            amountPaid,
            status,
            method,
            note,
            paymentDate: new Date(),
        },
    });

    await createPayment({
        studentId,
        amount: delta,
        method,
        note: `Mensualité ${subjectLabel} - ${month}${note ? ` (${note})` : ''}`,
    });

    return record;
};
```

- [ ] **Step 2: Verify it compiles**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors referencing `tuitions.service.ts`.

- [ ] **Step 3: Commit**

```bash
git add src/modules/tuitions/tuitions.service.ts
git commit -m "feat: add tuitions service for monthly soutien payment tracking"
```

---

### Task 3: Backend controller + routes

**Files:**
- Create: `src/modules/tuitions/tuitions.controller.ts`
- Create: `src/modules/tuitions/tuitions.routes.ts`
- Modify: `src/app.ts`

- [ ] **Step 1: Write the controller**

```typescript
import { Request, Response } from 'express';
import {
    getGroupTuitionStatus,
    getStudentTuitionGrid,
    markTuitionPayment,
} from './tuitions.service';
import { sendSuccess, sendError } from '../../utils/response';

export const getByGroup = async (req: Request, res: Response): Promise<void> => {
    try {
        const { groupId } = req.params;
        const { month } = req.query;
        if (!month || typeof month !== 'string') {
            sendError(res, 'month query param (YYYY-MM) is required', 'Validation error', 400);
            return;
        }
        const rows = await getGroupTuitionStatus(groupId, month);
        sendSuccess(res, rows, 'Group tuition status retrieved successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve group tuition status', 400);
    }
};

export const getByStudent = async (req: Request, res: Response): Promise<void> => {
    try {
        const { studentId } = req.params;
        const { academicYear } = req.query;
        const rows = await getStudentTuitionGrid(studentId, academicYear as string | undefined);
        sendSuccess(res, rows, 'Student tuition grid retrieved successfully');
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve student tuition grid', 400);
    }
};

export const mark = async (req: Request, res: Response): Promise<void> => {
    try {
        const { studentId, subjectKey, subjectLabel, groupId, month, amountPaid, method, note } = req.body;

        if (!studentId || !subjectKey || !subjectLabel || !month || amountPaid === undefined || !method) {
            sendError(
                res,
                'studentId, subjectKey, subjectLabel, month, amountPaid and method are required',
                'Validation error',
                400
            );
            return;
        }

        const record = await markTuitionPayment({
            studentId,
            subjectKey,
            subjectLabel,
            groupId,
            month,
            amountPaid: Number(amountPaid),
            method,
            note,
        });
        sendSuccess(res, record, 'Tuition payment recorded successfully', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to record tuition payment', 400);
    }
};
```

- [ ] **Step 2: Write the routes**

```typescript
import { Router } from 'express';
import { getByGroup, getByStudent, mark } from './tuitions.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleMiddleware } from '../../middlewares/role.middleware';

const router = Router();

router.use(authMiddleware);
router.use(roleMiddleware('ADMIN', 'SECRETARY'));

router.get('/group/:groupId', getByGroup);
router.get('/student/:studentId', getByStudent);
router.post('/mark', mark);

export default router;
```

- [ ] **Step 3: Mount the routes in `src/app.ts`**

Add the import next to the other module route imports (after line 19, `import transactionsRoutes from './modules/transactions/transactions.routes';`):

```typescript
import tuitionsRoutes from './modules/tuitions/tuitions.routes';
```

Add the mounts next to the matching `transactions` mounts — after line 58 (`apiRouter.use('/transactions', transactionsRoutes);`):

```typescript
apiRouter.use('/tuitions', tuitionsRoutes);
```

And after line 75 (`app.use('/transactions', transactionsRoutes);`):

```typescript
app.use('/tuitions', tuitionsRoutes);
```

- [ ] **Step 4: Verify it compiles and boots**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors.

Start the dev server in the background and confirm the route is registered:
```bash
npm run dev &
sleep 3
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/tuitions/group/000000000000000000000000?month=2025-09
```
Expected: `401` (auth middleware rejects the unauthenticated request — this confirms the route exists and the middleware chain runs, rather than a 404). Then stop the background server (`kill %1` or `fg` + Ctrl-C).

- [ ] **Step 5: Commit**

```bash
git add src/modules/tuitions/tuitions.controller.ts src/modules/tuitions/tuitions.routes.ts src/app.ts
git commit -m "feat: expose tuitions API endpoints"
```

---

### Task 4: Frontend service — `tuitions.ts`

**Files:**
- Create: `frontend/lib/services/tuitions.ts`

- [ ] **Step 1: Write the service**

```typescript
import api from '../api';

export interface TuitionRow {
    studentId: string;
    student: { id: string; name: string; surname: string };
    groupId?: string | null;
    subjectKey: string;
    subjectLabel: string;
    month: string;
    amountDue: number;
    amountPaid: number;
    status: 'PENDING' | 'PARTIAL' | 'PAID';
}

export const tuitionsService = {
    getByGroup: async (groupId: string, month: string): Promise<TuitionRow[]> => {
        const response = await api.get(`/tuitions/group/${groupId}`, { params: { month } });
        return response.data.data;
    },

    getByStudent: async (studentId: string): Promise<TuitionRow[]> => {
        const response = await api.get(`/tuitions/student/${studentId}`);
        return response.data.data;
    },

    mark: async (data: {
        studentId: string;
        subjectKey: string;
        subjectLabel: string;
        groupId?: string | null;
        month: string;
        amountPaid: number;
        method: string;
        note?: string;
    }): Promise<TuitionRow> => {
        const response = await api.post('/tuitions/mark', data);
        return response.data.data;
    },
};
```

- [ ] **Step 2: Verify it compiles**

Run:
```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors referencing `tuitions.ts`.

- [ ] **Step 3: Commit**

```bash
git add frontend/lib/services/tuitions.ts
git commit -m "feat: add frontend tuitions service"
```

---

### Task 5: Frontend — academic months helper

**Files:**
- Create: `frontend/lib/academicMonths.ts`

- [ ] **Step 1: Write the helper (mirrors the backend logic in Task 2, used to build the month dropdown and grid columns)**

```typescript
const MONTH_LABELS: Record<string, string> = {
    '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
    '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
    '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre',
};

export function getAcademicMonths(): string[] {
    const now = new Date();
    const startYear = now.getMonth() < 8 ? now.getFullYear() - 1 : now.getFullYear();

    const months: string[] = [];
    for (let i = 0; i < 10; i++) {
        const monthIndex = (8 + i) % 12;
        const year = monthIndex >= 8 ? startYear : startYear + 1;
        months.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}`);
    }
    return months;
}

export function formatMonth(month: string): string {
    const [year, m] = month.split('-');
    return `${MONTH_LABELS[m] || m} ${year}`;
}

export function getCurrentAcademicMonth(): string {
    const months = getAcademicMonths();
    const now = new Date();
    const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return months.includes(current) ? current : months[0];
}
```

- [ ] **Step 2: Verify it compiles**

Run:
```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors referencing `academicMonths.ts`.

- [ ] **Step 3: Commit**

```bash
git add frontend/lib/academicMonths.ts
git commit -m "feat: add academic months helper for mensualité UI"
```

---

### Task 6: Frontend — "Par Groupe" tab component

**Files:**
- Create: `frontend/components/mensualite/GroupTuitionTab.tsx`

- [ ] **Step 1: Write the component**

```tsx
'use client';

import { useEffect, useState } from 'react';
import { groupsService } from '@/lib/services/groups';
import { tuitionsService, TuitionRow } from '@/lib/services/tuitions';
import { getAcademicMonths, formatMonth, getCurrentAcademicMonth } from '@/lib/academicMonths';
import Button from '@/components/Button';

interface Group {
    id: string;
    name: string;
    subject?: string;
    level?: string;
}

const STATUS_STYLES: Record<TuitionRow['status'], { label: string; className: string }> = {
    PAID: { label: 'Payé', className: 'bg-green-100 text-green-700' },
    PARTIAL: { label: 'Partiel', className: 'bg-orange-100 text-orange-700' },
    PENDING: { label: 'Impayé', className: 'bg-red-100 text-red-700' },
};

export default function GroupTuitionTab() {
    const [groups, setGroups] = useState<Group[]>([]);
    const [groupId, setGroupId] = useState('');
    const [month, setMonth] = useState(getCurrentAcademicMonth());
    const [rows, setRows] = useState<TuitionRow[]>([]);
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        groupsService.getAll('SOUTIEN').then(setGroups).catch(() => setError('Impossible de charger les groupes'));
    }, []);

    useEffect(() => {
        if (!groupId) {
            setRows([]);
            return;
        }
        setLoading(true);
        setError('');
        tuitionsService
            .getByGroup(groupId, month)
            .then((data) => {
                setRows(data);
                setDrafts(Object.fromEntries(data.map((r) => [r.studentId, String(r.amountPaid)])));
            })
            .catch((err) => setError(err.response?.data?.message || 'Impossible de charger les paiements'))
            .finally(() => setLoading(false));
    }, [groupId, month]);

    const handleSave = async (row: TuitionRow) => {
        const value = Number(drafts[row.studentId]);
        if (isNaN(value) || value <= row.amountPaid) {
            setError('Le montant doit être supérieur au montant déjà payé');
            return;
        }
        setError('');
        try {
            const updated = await tuitionsService.mark({
                studentId: row.studentId,
                subjectKey: row.subjectKey,
                subjectLabel: row.subjectLabel,
                groupId,
                month,
                amountPaid: value,
                method: 'Cash',
            });
            setRows((prev) => prev.map((r) => (r.studentId === row.studentId ? { ...r, ...updated } : r)));
        } catch (err: any) {
            setError(err.response?.data?.message || "Échec de l'enregistrement");
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-4">
                <select
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg"
                >
                    <option value="">Sélectionner un groupe</option>
                    {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.name} {g.subject ? `(${g.subject})` : ''}
                        </option>
                    ))}
                </select>
                <select
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg"
                >
                    {getAcademicMonths().map((m) => (
                        <option key={m} value={m}>
                            {formatMonth(m)}
                        </option>
                    ))}
                </select>
            </div>

            {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg">{error}</div>}
            {loading && <p className="text-gray-500">Chargement...</p>}

            {!loading && groupId && rows.length === 0 && (
                <p className="text-gray-500 text-center py-8">Aucun élève dans ce groupe</p>
            )}

            {rows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="w-full border-collapse">
                        <thead>
                            <tr className="bg-gray-100">
                                <th className="border border-gray-200 p-3 text-left">Élève</th>
                                <th className="border border-gray-200 p-3 text-left">Matière</th>
                                <th className="border border-gray-200 p-3 text-right">Montant dû</th>
                                <th className="border border-gray-200 p-3 text-right">Montant payé</th>
                                <th className="border border-gray-200 p-3 text-center">Statut</th>
                                <th className="border border-gray-200 p-3 text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white">
                            {rows.map((row) => (
                                <tr key={row.studentId}>
                                    <td className="border border-gray-200 p-3">
                                        {row.student.name} {row.student.surname}
                                    </td>
                                    <td className="border border-gray-200 p-3">{row.subjectLabel}</td>
                                    <td className="border border-gray-200 p-3 text-right">{row.amountDue} DH</td>
                                    <td className="border border-gray-200 p-3 text-right">
                                        <input
                                            type="number"
                                            value={drafts[row.studentId] ?? ''}
                                            onChange={(e) =>
                                                setDrafts((prev) => ({ ...prev, [row.studentId]: e.target.value }))
                                            }
                                            className="w-24 px-2 py-1 border border-gray-300 rounded text-right"
                                        />
                                    </td>
                                    <td className="border border-gray-200 p-3 text-center">
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[row.status].className}`}>
                                            {STATUS_STYLES[row.status].label}
                                        </span>
                                    </td>
                                    <td className="border border-gray-200 p-3 text-center">
                                        <Button size="sm" onClick={() => handleSave(row)}>
                                            Enregistrer
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
```

- [ ] **Step 2: Verify it compiles**

Run:
```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors referencing `GroupTuitionTab.tsx`.

- [ ] **Step 3: Commit**

```bash
git add frontend/components/mensualite/GroupTuitionTab.tsx
git commit -m "feat: add Par Groupe tab for mensualité tracking"
```

---

### Task 7: Frontend — "Par Élève" tab component

**Files:**
- Create: `frontend/components/mensualite/StudentTuitionTab.tsx`

- [ ] **Step 1: Write the component**

Note: `searchStudents()` in `frontend/lib/services/students.ts` calls `/students?search=...`, but the backend `getAllStudents` ignores the `search` query param today and always returns every student — so this component fetches the full list once via `getStudents()` and filters client-side instead of relying on that no-op backend filter.

```tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import { getStudents } from '@/lib/services/students';
import { tuitionsService, TuitionRow } from '@/lib/services/tuitions';
import { formatMonth } from '@/lib/academicMonths';

interface StudentOption {
    id: string;
    name: string;
    surname: string;
}

const STATUS_STYLES: Record<TuitionRow['status'], { label: string; className: string }> = {
    PAID: { label: 'Payé', className: 'bg-green-100 text-green-700 border-green-300' },
    PARTIAL: { label: 'Partiel', className: 'bg-orange-100 text-orange-700 border-orange-300' },
    PENDING: { label: 'Impayé', className: 'bg-red-50 text-red-600 border-red-200' },
};

export default function StudentTuitionTab() {
    const [allStudents, setAllStudents] = useState<StudentOption[]>([]);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<StudentOption | null>(null);
    const [rows, setRows] = useState<TuitionRow[]>([]);
    const [editing, setEditing] = useState<TuitionRow | null>(null);
    const [amountInput, setAmountInput] = useState('');
    const [method, setMethod] = useState('Cash');
    const [error, setError] = useState('');

    useEffect(() => {
        getStudents().then(setAllStudents).catch(() => setError('Impossible de charger les élèves'));
    }, []);

    const matches = useMemo(() => {
        if (!query.trim()) return [];
        const q = query.toLowerCase();
        return allStudents
            .filter((s) => `${s.name} ${s.surname}`.toLowerCase().includes(q))
            .slice(0, 8);
    }, [query, allStudents]);

    const loadGrid = (studentId: string) => {
        tuitionsService
            .getByStudent(studentId)
            .then(setRows)
            .catch((err) => setError(err.response?.data?.message || 'Impossible de charger les paiements'));
    };

    const handlePick = (student: StudentOption) => {
        setSelected(student);
        setQuery(`${student.name} ${student.surname}`);
        loadGrid(student.id);
    };

    const subjectKeys = useMemo(() => Array.from(new Set(rows.map((r) => r.subjectKey))), [rows]);
    const months = useMemo(() => Array.from(new Set(rows.map((r) => r.month))), [rows]);

    const cellFor = (subjectKey: string, month: string) => rows.find((r) => r.subjectKey === subjectKey && r.month === month);

    const openEditor = (row: TuitionRow) => {
        setEditing(row);
        setAmountInput(String(row.amountPaid));
        setError('');
    };

    const handleSubmit = async () => {
        if (!editing) return;
        const value = Number(amountInput);
        if (isNaN(value) || value <= editing.amountPaid) {
            setError('Le montant doit être supérieur au montant déjà payé');
            return;
        }
        try {
            await tuitionsService.mark({
                studentId: editing.studentId,
                subjectKey: editing.subjectKey,
                subjectLabel: editing.subjectLabel,
                month: editing.month,
                amountPaid: value,
                method,
            });
            setEditing(null);
            if (selected) loadGrid(selected.id);
        } catch (err: any) {
            setError(err.response?.data?.message || "Échec de l'enregistrement");
        }
    };

    return (
        <div className="space-y-4">
            <div className="relative max-w-md">
                <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setSelected(null);
                        setRows([]);
                    }}
                    placeholder="Rechercher un élève par nom..."
                    className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg"
                />
                {!selected && matches.length > 0 && (
                    <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                        {matches.map((s) => (
                            <button
                                key={s.id}
                                onClick={() => handlePick(s)}
                                className="w-full text-left px-4 py-2 hover:bg-gray-50"
                            >
                                {s.name} {s.surname}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg">{error}</div>}

            {selected && rows.length === 0 && (
                <p className="text-gray-500 text-center py-8">Cet élève n'a aucune matière enregistrée</p>
            )}

            {rows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="w-full border-collapse text-sm">
                        <thead>
                            <tr className="bg-gray-100">
                                <th className="border border-gray-200 p-2 text-left">Matière</th>
                                {months.map((m) => (
                                    <th key={m} className="border border-gray-200 p-2 text-center">
                                        {formatMonth(m)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="bg-white">
                            {subjectKeys.map((key) => (
                                <tr key={key}>
                                    <td className="border border-gray-200 p-2 font-medium">
                                        {rows.find((r) => r.subjectKey === key)?.subjectLabel || key}
                                    </td>
                                    {months.map((m) => {
                                        const cell = cellFor(key, m);
                                        if (!cell) return <td key={m} className="border border-gray-200 p-2" />;
                                        return (
                                            <td key={m} className="border border-gray-200 p-1 text-center">
                                                <button
                                                    onClick={() => openEditor(cell)}
                                                    className={`w-full px-2 py-1 rounded border text-xs font-medium ${STATUS_STYLES[cell.status].className}`}
                                                >
                                                    {STATUS_STYLES[cell.status].label}
                                                    <div>{cell.amountPaid}/{cell.amountDue} DH</div>
                                                </button>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {editing && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-sm w-full mx-4 space-y-4">
                        <h3 className="font-bold text-lg">
                            {editing.subjectLabel} — {formatMonth(editing.month)}
                        </h3>
                        <p className="text-sm text-gray-500">
                            Déjà payé: {editing.amountPaid} DH / Dû: {editing.amountDue} DH
                        </p>
                        <div>
                            <label className="block text-sm font-medium mb-1">Nouveau montant payé (total)</label>
                            <input
                                type="number"
                                value={amountInput}
                                onChange={(e) => setAmountInput(e.target.value)}
                                className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Méthode</label>
                            <select
                                value={method}
                                onChange={(e) => setMethod(e.target.value)}
                                className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg"
                            >
                                <option value="Cash">Espèces</option>
                                <option value="Virement">Virement</option>
                                <option value="Chèque">Chèque</option>
                            </select>
                        </div>
                        {error && <p className="text-red-600 text-sm">{error}</p>}
                        <div className="flex gap-3">
                            <button
                                onClick={() => setEditing(null)}
                                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg"
                            >
                                Annuler
                            </button>
                            <button
                                onClick={handleSubmit}
                                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg"
                            >
                                Enregistrer
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
```

- [ ] **Step 2: Verify it compiles**

Run:
```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors referencing `StudentTuitionTab.tsx`.

- [ ] **Step 3: Commit**

```bash
git add frontend/components/mensualite/StudentTuitionTab.tsx
git commit -m "feat: add Par Élève tab for mensualité tracking"
```

---

### Task 8: Frontend — page + sidebar link

**Files:**
- Create: `frontend/app/admin/soutien-scolaire/mensualite/page.tsx`
- Modify: `frontend/components/Sidebar.tsx:66-71`

- [ ] **Step 1: Write the page**

```tsx
'use client';

import { useState } from 'react';
import GroupTuitionTab from '@/components/mensualite/GroupTuitionTab';
import StudentTuitionTab from '@/components/mensualite/StudentTuitionTab';

export default function MensualitePage() {
    const [tab, setTab] = useState<'group' | 'student'>('group');

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Mensualités Soutien Scolaire</h1>
                <p className="text-gray-500 mt-1">Suivi des paiements mensuels par matière</p>
            </div>

            <div className="flex gap-2 border-b border-gray-200">
                <button
                    onClick={() => setTab('group')}
                    className={`px-4 py-2 font-medium border-b-2 -mb-px ${
                        tab === 'group' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500'
                    }`}
                >
                    Par Groupe
                </button>
                <button
                    onClick={() => setTab('student')}
                    className={`px-4 py-2 font-medium border-b-2 -mb-px ${
                        tab === 'student' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500'
                    }`}
                >
                    Par Élève
                </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                {tab === 'group' ? <GroupTuitionTab /> : <StudentTuitionTab />}
            </div>
        </div>
    );
}
```

- [ ] **Step 2: Add the sidebar link**

In `frontend/components/Sidebar.tsx`, find the admin `soutien` submenu (lines 66-71):

```typescript
      submenu: [
        { label: 'Etat Soutien', path: '/admin/soutien-scolaire' },
        { label: 'Students', path: '/admin/students' },
        { label: 'Inscriptions', path: '/admin/inscriptions' },
        { label: 'Groups', path: '/admin/groups' },
      ]
```

Replace with:

```typescript
      submenu: [
        { label: 'Etat Soutien', path: '/admin/soutien-scolaire' },
        { label: 'Mensualités', path: '/admin/soutien-scolaire/mensualite' },
        { label: 'Students', path: '/admin/students' },
        { label: 'Inscriptions', path: '/admin/inscriptions' },
        { label: 'Groups', path: '/admin/groups' },
      ]
```

- [ ] **Step 3: Verify it compiles**

Run:
```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/app/admin/soutien-scolaire/mensualite/page.tsx frontend/components/Sidebar.tsx
git commit -m "feat: add mensualité page and sidebar link"
```

---

### Task 9: End-to-end manual verification

**Files:** none (verification only)

- [ ] **Step 1: Start both servers**

Use the `run` skill (or manually):
```bash
npm run dev &
cd frontend && npm run dev &
```

- [ ] **Step 2: Log in as Admin in the browser, open DevTools console to watch for errors**

Navigate to `http://localhost:3001` (or whatever port the frontend dev server prints), log in, and open the Sidebar → Soutien Scolaire → confirm "Mensualités" is listed.

- [ ] **Step 3: Test the Par Groupe flow**

Click "Mensualités". On the "Par Groupe" tab: pick a SOUTIEN group that has at least one enrolled student and a `subject` set, pick a month. Confirm the table lists the group's students with the correct subject, `amountDue` matching the student's `subjects` price (or 0 if not set), status "Impayé". Enter an amount less than `amountDue` in the input and click "Enregistrer" — confirm the row updates to "Partiel" with the new amount. Enter a higher amount (>= amountDue) and save again — confirm it becomes "Payé".

- [ ] **Step 4: Verify the Finance side-effect**

Navigate to `/admin/finance/paiements` — confirm two new `Payment` entries appear for that student (one per "Enregistrer" click, for the delta amounts), each with a note starting with "Mensualité". Navigate to `/admin/finance/transactions` — confirm matching `INCOME` transactions with category "Paiement Scolarité".

- [ ] **Step 5: Test the Par Élève flow**

Switch to "Par Élève". Type part of a student's name in the search box, confirm a dropdown of matches appears, pick one. Confirm the grid renders with one row per subject the student has in `Student.subjects` and one column per academic month (Sept → Juin). Click a cell, confirm the modal opens showing "Déjà payé" and "Dû". Enter a higher amount, submit, confirm the modal closes and the cell updates its status/amount without a full page reload.

- [ ] **Step 6: Test the error path**

Try to submit a lower amount than what's already paid (either tab) — confirm an inline error message appears ("Le montant doit être supérieur au montant déjà payé") and no request succeeds silently.

- [ ] **Step 7: Stop the dev servers**

```bash
kill %1 %2
```

No commit for this task — it's verification only. If any step surfaces a bug, fix it in the relevant task's file and amend that task's commit (or add a small follow-up commit), then re-run this task.

---

## Self-Review Notes

- **Spec coverage:** Task 1 covers the data model section. Tasks 2-3 cover all three backend endpoints and the lazy-row/amount-resolution/delta-payment rules from the spec. Tasks 4-8 cover the frontend service, both tabs, the page, and the sidebar link. Task 9 covers the explicit "out of scope" items are indeed absent (no undo endpoint, no bulk actions) by simply not building them.
- **Known deviation from spec text:** the spec said "search input calling `searchStudents(query)`" — Task 7 documents why that's swapped for a client-side filter over `getStudents()` (the backend ignores the `search` param today; discovered during planning, not a regression).
- **No test framework:** confirmed via repo inspection (no jest/vitest config, no `*.test.ts` files) — every task substitutes `tsc --noEmit` (compile-time check) plus a manual curl/browser verification step instead of automated tests.
