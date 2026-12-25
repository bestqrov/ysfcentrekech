import { rootPrisma } from '../config/database';
import { currentCentreId } from '../config/tenant';

// One continuous series per centre for every receipt. Starts at 1001: receipts
// printed before had a random number between 000 and 999. The increment is done
// by the database, so two receipts made at the same moment never share a number.
const FIRST = 1000;

export const nextReceiptNo = async (): Promise<number | null> => {
    const centreId = currentCentreId();
    if (!centreId) return null;
    const res: any = await rootPrisma.$runCommandRaw({
        findAndModify: 'centres',
        query: { _id: { $oid: centreId } },
        update: { $inc: { receiptSeq: 1 } },
        new: true,
        fields: { receiptSeq: 1 },
    });
    const seq = Number(res?.value?.receiptSeq);
    return seq > 0 ? FIRST + seq : null;
};
