import type { CertificateTexts } from '@/lib/certificateTexts';
import { FontId, makeStyle, readStyle, STYLE_KEYS } from '@/lib/certificateStyles';
import TextStyleControl, { FontSelect } from './TextStyleControl';

interface Props { texts: CertificateTexts; training: string; onChange: (change: Partial<CertificateTexts>) => void }

// What is not a sentence: one font for everything, the name, the training
export default function CommonStyles({ texts, training, onChange }: Props) {
    const fonts = new Set(STYLE_KEYS.map(k => readStyle(texts[k]).font));
    const setAll = (font: FontId | '') => onChange(Object.fromEntries(STYLE_KEYS.map(k => [k, makeStyle(font, readStyle(texts[k]).size)])));
    return (
        <fieldset className="min-w-0 space-y-3">
            <legend className="font-bold text-gray-900 mb-2">Polices et tailles</legend>
            <div>
                <p className="text-sm font-semibold text-gray-700 mb-1">Tous les textes</p>
                <div className="flex"><FontSelect label="Tous les textes" value={fonts.size === 1 ? Array.from(fonts)[0] : ''} onChange={setAll} /></div>
            </div>
            {([['nameStyle', 'Nom'], ['trainingStyle', training]] as const).map(([key, label]) => (
                <div key={key}>
                    <p className="text-sm font-semibold text-gray-700 mb-1">{label}</p>
                    <TextStyleControl label={label} value={texts[key]} onChange={v => onChange({ [key]: v })} />
                </div>
            ))}
            <p className="text-sm text-gray-600">Les polices et tailles de chaque titre et phrase se règlent sous son texte. Une ligne trop grande est réduite pour rester dans la page.</p>
        </fieldset>
    );
}
