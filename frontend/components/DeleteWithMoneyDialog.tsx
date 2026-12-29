'use client';

import { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { dh } from '@/lib/installments';

interface Props {
    title: string;
    name: string;                               // who / what is deleted
    getMoney: () => Promise<number>;            // money received and still counted
    lockedMessage?: string;                     // money cannot be taken out here: says why
    onConfirm: (removeMoney: boolean) => Promise<void>;
    onClose: () => void;
}

// Asks before deleting, and says what happens to the money already received
export default function DeleteWithMoneyDialog({ title, name, getMoney, lockedMessage, onConfirm, onClose }: Props) {
    const [money, setMoney] = useState<number | null>(null);
    const [remove, setRemove] = useState(!lockedMessage);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        getMoney().then(setMoney).catch(() => setError('Impossible de lire les paiements, réessayez.'));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const confirm = async () => {
        setBusy(true);
        setError('');
        try {
            await onConfirm(remove && !!money);
            onClose();
        } catch (e: any) {
            setError(e?.response?.data?.error || e?.response?.data?.message || 'Suppression impossible, réessayez.');
            setBusy(false);
        }
    };

    const amount = dh(money || 0);
    const options = [
        { value: true, label: 'Erreur de saisie ou argent rendu', text: `${amount} seront retirés du tableau de bord et des Transactions. Définitif.` },
        { value: false, label: "L'argent a bien été reçu", text: `${amount} restent dans les comptes et dans Reçus.` },
    ];

    return (
        <div onClick={e => e.stopPropagation()}>
            <Modal isOpen onClose={() => !busy && onClose()} title={title} size="sm" footer={
                <>
                    <button onClick={onClose} disabled={busy} className="px-4 py-2 rounded-lg border bg-white text-gray-700 hover:bg-gray-50">Annuler</button>
                    <button onClick={confirm} disabled={busy || money === null} className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 inline-flex items-center gap-2 disabled:opacity-60">
                        {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        {!money || lockedMessage ? 'Supprimer' : remove ? `Supprimer et retirer ${amount}` : `Supprimer et garder ${amount}`}
                    </button>
                </>
            }>
                <div className="space-y-3 text-sm text-gray-700">
                    <p className="font-semibold text-gray-900 text-base">{name}</p>
                    {error && <p className="p-3 rounded-lg bg-red-50 text-red-700">{error}</p>}
                    {money === null ? !error && <Loader2 className="animate-spin text-gray-400" size={20} />
                        : !money ? <p>Aucun paiement enregistré : les montants ne changent pas.</p>
                        : lockedMessage ? <p className="p-3 rounded-lg bg-amber-50 text-amber-800">{amount} déjà reçus. {lockedMessage}</p>
                        : <>
                            <p>{amount} déjà reçus. Que faire de ce montant ?</p>
                            {options.map(o => (
                                <label key={String(o.value)} className={`flex gap-3 p-3 rounded-lg border cursor-pointer ${remove === o.value ? 'border-red-400 bg-red-50' : 'border-gray-200'}`}>
                                    <input type="radio" name="money" className="mt-1" checked={remove === o.value} onChange={() => setRemove(o.value)} />
                                    <span><span className="block font-semibold text-gray-900">{o.label}</span>{o.text}</span>
                                </label>
                            ))}
                        </>}
                </div>
            </Modal>
        </div>
    );
}
