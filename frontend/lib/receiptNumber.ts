// Number shown on a receipt, e.g. "YMA ST 01/12/2026": given once by the server
// (src/utils/receiptNumber.ts) and stored, so a reprint always carries the same one.
// Receipts made before keep theirs: a plain number, or the end of their id.
export const receiptNumberOf = (record: { id?: string; receiptRef?: string | null; receiptNo?: number | null } | null | undefined): string =>
    `N° ${record?.receiptRef || record?.receiptNo || String(record?.id || '').slice(-6).toUpperCase()}`;
