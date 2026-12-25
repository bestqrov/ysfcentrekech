// Students removed by the centre whose payments are kept (students.service.ts).
// Records created before the field existed do not have it at all, hence isSet.
export const notArchived = { OR: [{ archivedAt: null }, { archivedAt: { isSet: false } }] };
