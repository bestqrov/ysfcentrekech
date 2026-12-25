// Number shown on a receipt: given once by the server (one series per centre, from
// 1001) and stored, so a reprint always carries the same number. Older records have
// none: the end of their id is used, which never changes either.
export const receiptNumberOf = (record: { id?: string; receiptNo?: number | null } | null | undefined): string =>
    record?.receiptNo ? `N° ${record.receiptNo}` : `N° ${String(record?.id || '').slice(-6).toUpperCase()}`;
