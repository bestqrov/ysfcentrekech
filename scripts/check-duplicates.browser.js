// Students list for Excel + duplicate check. READ ONLY: one GET /api/students, nothing is changed.
// Use: log in as admin, open Élèves, F12 > Console, paste this whole file, Enter.
(async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) { alert('Connectez-vous d’abord comme admin.'); return; }
    const res = await fetch('/api/students', { method: 'GET', headers: { Authorization: 'Bearer ' + token } });
    if (!res.ok) { alert('Lecture impossible (' + res.status + '). Reconnectez-vous.'); return; }
    const students = (await res.json()).data || [];

    // Accents, case, punctuation and the order Nom / Prénom are ignored
    const words = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim().split(' ').filter(Boolean);
    const nameKey = s => words(`${s.name} ${s.surname === '.' ? '' : s.surname}`).sort().join(' ');
    const phone = v => { const d = String(v || '').replace(/\D/g, '').replace(/^(00)?212/, '').replace(/^0+/, ''); return d.length >= 8 ? d : ''; };
    const phonesOf = s => [...new Set([phone(s.parentPhone), phone(s.phone)].filter(Boolean))];
    const distance = (a, b) => {
        let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
        for (let i = 1; i <= a.length; i++) {
            const row = [i];
            for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = row;
        }
        return prev[b.length];
    };

    const list = students.map(s => ({ s, key: nameKey(s), phones: phonesOf(s), level: 0, with: [] }));
    const LABEL = { 3: 'DOUBLON (même nom et téléphone)', 2: 'À VÉRIFIER (même nom)', 1: 'À VÉRIFIER (nom proche, même téléphone)', 0: '' };
    const pairs = { 1: 0, 2: 0, 3: 0 };
    const parent = list.map((_, i) => i);
    const root = i => { while (parent[i] !== i) i = parent[i]; return i; };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (!a.key || !b.key) continue;
        const samePhone = a.phones.some(p => b.phones.includes(p));
        const level = a.key === b.key ? (samePhone ? 3 : 2) : (samePhone && distance(a.key, b.key) <= 2 ? 1 : 0);
        if (!level) continue;
        pairs[level]++;
        a.level = Math.max(a.level, level); b.level = Math.max(b.level, level);
        parent[root(j)] = root(i);
    }

    const numbers = new Map();
    list.forEach((x, i) => { if (x.level) { const r = root(i); if (!numbers.has(r)) numbers.set(r, numbers.size + 1); x.group = numbers.get(r); } });
    list.sort((a, b) => (a.group || 1e9) - (b.group || 1e9) || a.key.localeCompare(b.key));

    const date = d => d ? new Date(d).toLocaleString('fr-FR') : '';
    const cols = [
        ['Contrôle', x => LABEL[x.level]], ['N° doublon', x => x.group || ''],
        ['Prénom', x => x.s.name], ['Nom', x => x.s.surname === '.' ? '' : x.s.surname],
        ['Niveau', x => x.s.schoolLevel], ['Classe', x => x.s.schoolYear],
        ['Téléphone parent', x => x.s.parentPhone], ['Téléphone élève', x => x.s.phone],
        ['Parent', x => x.s.parentName], ['Établissement', x => x.s.currentSchool],
        ['Matières (DH)', x => Object.entries(x.s.subjects || {}).map(([k, p]) => `${k.replace(/^com_/, 'Communication ').replace(/_/g, ' ')}: ${p}`).join(', ')],
        ['Ajouté le', x => date(x.s.createdAt)],
    ];
    // Text only: phones keep their 0 and nothing typed in a name runs as a formula
    const cell = v => {
        const t = String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim();
        if (/^0\d+$/.test(t)) return `="${t}"`;
        return `"${(/^[=+\-@]/.test(t) ? "'" : '') + t.replace(/"/g, '""')}"`;
    };
    const text = [cols.map(c => cell(c[0])), ...list.map(x => cols.map(c => cell(c[1](x))))].map(r => r.join('\t')).join('\r\n');
    // UTF-16 with tabs: Excel opens it in columns, accents and Arabic included, in every language
    const buffer = new Uint16Array(text.length + 1);
    buffer[0] = 0xfeff;
    for (let i = 0; i < text.length; i++) buffer[i + 1] = text.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([buffer], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'eleves-controle-doublons.csv';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);

    alert(`${students.length} élèves lus.\n\nDoublons sûrs : ${pairs[3]}\nMême nom, à vérifier : ${pairs[2]}\nNom proche et même téléphone : ${pairs[1]}\n\nFichier téléchargé : eleves-controle-doublons.csv`);
})();
