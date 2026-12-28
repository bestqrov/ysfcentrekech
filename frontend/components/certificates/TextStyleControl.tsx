import { Minus, Plus } from 'lucide-react';
import { FONTS, FontId, makeStyle, SIZE, readStyle } from '@/lib/certificateStyles';

export function FontSelect({ label, value, onChange, onFocus }: { label: string; value: FontId | ''; onChange: (font: FontId | '') => void; onFocus?: () => void }) {
    const options = (script: string) => (Object.keys(FONTS) as FontId[]).filter(f => FONTS[f].script === script).map(f => <option key={f} value={f}>{FONTS[f].label}</option>);
    return (
        <select aria-label={`Police : ${label}`} value={value} onFocus={onFocus} onChange={e => onChange(e.target.value as FontId | '')} className="min-w-0 flex-1 px-2 py-1.5 border border-gray-300 rounded-lg text-sm bg-white">
            <option value="">Police d&apos;origine</option>
            <optgroup label="Arabe">{options('arabic')}</optgroup>
            <optgroup label="Français, anglais">{options('latin')}</optgroup>
        </select>
    );
}

// Font and size of one printed text
export default function TextStyleControl({ label, value, onChange, onFocus }: { label: string; value?: string; onChange: (value: string) => void; onFocus?: () => void }) {
    const { font, size } = readStyle(value);
    const step = (by: number) => { onFocus?.(); onChange(makeStyle(font, Math.min(SIZE.max, Math.max(SIZE.min, size + by)))); };
    const button = 'w-8 h-8 flex items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-40';
    return (
        <div className="flex items-center gap-1.5">
            <FontSelect label={label} value={font} onFocus={onFocus} onChange={f => onChange(makeStyle(f, size))} />
            <button type="button" aria-label={`Réduire : ${label}`} disabled={size <= SIZE.min} onClick={() => step(-SIZE.step)} className={button}><Minus size={14} /></button>
            <span className="w-11 text-center text-sm tabular-nums text-gray-700">{size}%</span>
            <button type="button" aria-label={`Agrandir : ${label}`} disabled={size >= SIZE.max} onClick={() => step(SIZE.step)} className={button}><Plus size={14} /></button>
        </div>
    );
}
