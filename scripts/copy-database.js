// Copies the whole database to another MongoDB (new cluster or new user).
//   node scripts/copy-database.js
// It asks for the two addresses: they are not written anywhere. The old database is
// only read. The new one must be empty: nothing is ever overwritten.
const readline = require('readline');
const { MongoClient } = require('mongodb');

const rl = readline.createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();
const ask = async (text) => { process.stdout.write(text + '\n> '); return String((await lines.next()).value || '').trim().replace(/^["']|["']$/g, ''); };
const nameIn = (url) => decodeURIComponent((/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/.exec(url) || [])[1] || '');
const stop = (text) => { throw Object.assign(new Error(text), { plain: true }); };
const listOf = async (db) => (await db.listCollections({ type: 'collection' }).toArray()).filter(c => !c.name.startsWith('system.'));

(async () => {
    const from = await ask('Old DATABASE_URL (copy it from Coolify):');
    const to = await ask('New DATABASE_URL (from Atlas > Connect > Drivers):');
    if (![from, to].every(u => /^mongodb(\+srv)?:\/\//.test(u))) stop('An address must start with mongodb:// or mongodb+srv://');
    const name = nameIn(from), newName = nameIn(to) || name;
    if (!name) stop('The old address has no database name after the host (…mongodb.net/NAME?…)');
    const host = (u) => u.replace(/^mongodb(\+srv)?:\/\//, '').replace(/^.*@/, '').split(/[/?]/)[0];
    if (host(from) === host(to) && name === newName) stop('Both addresses are the same database');

    const a = new MongoClient(from, { serverSelectionTimeoutMS: 15000 }), b = new MongoClient(to, { serverSelectionTimeoutMS: 15000 });
    try {
        await a.connect(); await b.connect();
        const src = a.db(name), dst = b.db(newName);
        const collections = await listOf(src);
        if (!collections.length) stop(`The old database "${name}" is empty: check the name in the address`);
        for (const c of await listOf(dst)) if (await dst.collection(c.name).countDocuments({}, { limit: 1 })) stop(`The new database "${newName}" already holds data (${c.name}): nothing was copied`);

        let bad = 0;
        for (const { name: c } of collections) {
            // promoteValues: numbers keep their exact type
            const cursor = src.collection(c).find({}, { promoteValues: false, batchSize: 50 });
            let batch = [];
            const flush = async () => { if (batch.length) await dst.collection(c).insertMany(batch); batch = []; };
            for await (const doc of cursor) { batch.push(doc); if (batch.length === 50) await flush(); }
            await flush();
            const indexes = (await src.collection(c).indexes()).filter(i => i.name !== '_id_').map(({ v, ns, ...i }) => i);
            if (indexes.length) await dst.collection(c).createIndexes(indexes);
            const [x, y] = await Promise.all([src.collection(c).countDocuments(), dst.collection(c).countDocuments()]);
            if (x !== y) bad++;
            console.log(`${x === y ? 'OK ' : 'BAD'} ${c}: ${x} -> ${y}`);
        }
        if (bad) stop('Some counts differ: stop the app, empty the new database and start again');
        console.log(`\nDone. In Coolify, DATABASE_URL must contain the name "/${newName}" after the host.`);
    } finally { await a.close(); await b.close(); }
})().then(() => process.exit(0), e => {
    // Never print an address: it holds the password
    console.error('\nStopped: ' + String(e.message).replace(/\/\/[^@\s]*@/g, '//***@'));
    process.exit(1);
});
