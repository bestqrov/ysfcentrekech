import { Language, LANGUAGE_IDS, LANGUAGES } from '@/lib/certificateTexts';

export default function LanguagePicker({ value, onChange }: { value: Language; onChange: (l: Language) => void }) {
    return (
        <div role="group" aria-label="Langue de l'attestation" className="grid grid-cols-3 gap-2">
            {LANGUAGE_IDS.map(l => (
                <button key={l} type="button" aria-pressed={value === l} onClick={() => onChange(l)}
                    className={`py-2 px-1 rounded-lg border font-semibold text-sm ${value === l ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>{LANGUAGES[l].label}</button>
            ))}
        </div>
    );
}
