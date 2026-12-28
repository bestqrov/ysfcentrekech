import { RotateCcw } from 'lucide-react';
import { styleKeyOf } from '@/lib/certificateStyles';
import TextStyleControl from './TextStyleControl';
import { dirOf, Language, TextField, textProblem } from '@/lib/certificateTexts';

interface Props { id: string; field: TextField; language: Language; value: string; original: string; style?: string; originalStyle?: string; onFocus?: () => void; onChange: (value: string) => void; onStyle: (style: string) => void }

// One printed text, with a way back to the original
export default function CertificateTextInput({ id, field, language, value, original, style = '', originalStyle = '', onFocus, onChange, onStyle }: Props) {
    const problem = textProblem(field, value);
    return (
        <div>
            <div className="flex items-center justify-between gap-2 min-h-[24px]">
                <label htmlFor={id} className="text-sm font-semibold text-gray-700">{field.label}</label>
                {(value !== original || style !== originalStyle) && (
                    <button type="button" onClick={() => { onFocus?.(); onChange(original); if (style !== originalStyle) onStyle(originalStyle); }} aria-label={`Rétablir : ${field.label}`} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"><RotateCcw size={12} /> Rétablir</button>
                )}
            </div>
            <input id={id} dir={dirOf(language)} value={value} maxLength={field.max} onFocus={onFocus} onChange={e => onChange(e.target.value)} aria-invalid={!!problem}
                placeholder="(rien ne sera imprimé)" className={`w-full px-3 py-2 border rounded-lg bg-white ${problem ? 'border-red-500' : 'border-gray-300'}`} />
            {styleKeyOf(field.key) && <div className="mt-1.5"><TextStyleControl label={field.label} value={style} onFocus={onFocus} onChange={onStyle} /></div>}
            {problem && <p className="mt-1 text-xs text-red-700">{problem}</p>}
        </div>
    );
}
