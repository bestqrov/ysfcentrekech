import { copyrightLine, PLATFORM_NAME } from '@/lib/platform';

export const AUTH_FIELD = 'w-full px-4 py-3.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none text-base';
export const AUTH_BUTTON = 'w-full py-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50';

// Frame of the pages opened without being logged in (activation, password)
export default function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <main className="safe-top min-h-[100dvh] flex flex-col bg-white text-slate-900 px-6">
            <div className="w-full max-w-md m-auto py-8">
                <img src="/assets/arwaeduc-logo.webp" alt={PLATFORM_NAME} width={800} height={431} className="mx-auto w-52 h-auto" />
                <h1 className="mt-6 mb-5 text-2xl font-bold text-center">{title}</h1>
                {children}
            </div>
            <p className="pb-4 text-center text-[11px] text-slate-500">{copyrightLine()}</p>
        </main>
    );
}
