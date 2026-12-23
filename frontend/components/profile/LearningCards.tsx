'use client';

import api from '@/lib/api';
import { Card, dateLabel } from './ProfileUI';

const KIND_STYLE: Record<string, string> = {
    POSITIVE: 'bg-green-50 border-green-100 text-green-800',
    NEUTRAL: 'bg-gray-50 border-gray-100 text-gray-700',
    WARNING: 'bg-amber-50 border-amber-100 text-amber-800',
};

// Course materials, contrôles (grades) and teacher remarks
export default function LearningCards({ learning, token, theme }: { learning: any; token: string; theme: any }) {
    const fileUrl = (id: string) => `${api.defaults.baseURL || ''}/public/student/${encodeURIComponent(token)}/material/${id}`;
    return (
        <>
            <Card title="📝 Contrôles et notes">
                {learning.exams.length === 0 ? <p className="text-sm text-gray-500">Aucun contrôle pour le moment.</p> : (
                    <div className="divide-y divide-gray-100">
                        {learning.exams.map((e: any) => {
                            const good = e.score !== null && e.score >= e.maxScore / 2;
                            return (
                                <div key={e.id} className="py-2.5 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-gray-900 truncate">{e.title}</p>
                                        <p className="text-xs text-gray-500">{e.subject} · {dateLabel(e.date)}{e.average !== null ? ` · moyenne de la classe ${e.average}/${e.maxScore}` : ''}</p>
                                        {e.comment && <p className="text-xs text-gray-600 mt-0.5">💬 {e.comment}</p>}
                                    </div>
                                    <span className={`shrink-0 text-lg font-black px-3 py-1 rounded-xl ${e.score === null ? 'bg-gray-50 text-gray-400' : good ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                                        {e.score === null ? '—' : e.score}<span className="text-xs font-semibold">/{e.maxScore}</span>
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </Card>

            <Card title="📚 Cours partagés">
                {learning.materials.length === 0 ? <p className="text-sm text-gray-500">Aucun cours partagé pour le moment.</p> : (
                    <div className="space-y-2">
                        {learning.materials.map((m: any) => (
                            <a key={m.id} href={m.kind === 'LINK' ? m.url : fileUrl(m.id)} target="_blank" rel="noopener noreferrer"
                                className="flex items-center gap-3 rounded-2xl border border-gray-100 p-3 hover:bg-gray-50">
                                <span className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ background: theme.soft }}>{m.kind === 'LINK' ? '🔗' : '📄'}</span>
                                <span className="min-w-0">
                                    <span className="block font-semibold text-gray-900 truncate">{m.title}</span>
                                    <span className="block text-xs text-gray-500 truncate">{m.subject} · {dateLabel(m.createdAt)}{m.authorName ? ` · ${m.authorName}` : ''}</span>
                                </span>
                            </a>
                        ))}
                    </div>
                )}
            </Card>

            {learning.remarks.length > 0 && (
                <Card title="💬 Remarques des professeurs">
                    <div className="space-y-2">
                        {learning.remarks.map((r: any) => (
                            <div key={r.id} className={`rounded-2xl border p-3 ${KIND_STYLE[r.kind] || KIND_STYLE.NEUTRAL}`}>
                                <p className="text-sm">{r.text}</p>
                                <p className="text-[11px] opacity-70 mt-1">{[r.author, r.subject, dateLabel(r.createdAt)].filter(Boolean).join(' · ')}</p>
                            </div>
                        ))}
                    </div>
                </Card>
            )}
        </>
    );
}

