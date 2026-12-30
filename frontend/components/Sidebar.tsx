'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  FileText,
  Settings,
  LogOut,
  ChevronDown,
  X,
  Building,
  DatabaseBackup,
  Calendar
} from 'lucide-react';
import { Award, AlertCircle, ScanLine, Megaphone, CalendarDays, Wallet, UserPlus, Receipt, Layers, Briefcase, BarChart3, ArrowLeftRight, Banknote, Tag, UserCheck, CalendarHeart, Languages, PlusCircle, BookOpen, Moon } from 'lucide-react';
import { useState, useEffect, Suspense } from 'react';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import useAuthStore from '@/store/useAuthStore';
import useUiStore from '@/store/useUiStore';
import { copyrightLine, PLATFORM_EMAIL } from '@/lib/platform';
import { sectionForPath, hasPermission } from '@/lib/secretaryPermissions';

interface SidebarProps {
  currentPath: string;
  role?: 'ADMIN' | 'SECRETARY' | 'SUPER_ADMIN';
}

// Reports the page's query string (?type=, ?dept=) to the menu, also when a page
// changes it itself (tabs). In its own Suspense boundary for the static export.
function SearchWatcher({ onChange }: { onChange: (search: string) => void }) {
  const params = useSearchParams();
  const value = params.toString();
  useEffect(() => { onChange(value ? `?${value}` : ''); }, [value, onChange]);
  return null;
}

// Pages without a menu entry
const OTHER_TITLES: Record<string, string> = {
  'students/import': 'Importer des élèves',
  'students/register': 'Registre des élèves',
  'formation-pro/nouvelle-formations': 'Formations',
  recu: 'Reçu',
};

export function Sidebar({ currentPath, role }: SidebarProps) {
  const router = useRouter();
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);
  const { profile } = useSchoolProfile();
  const [adminName, setAdminName] = useState('Utilisateur');
  // Below lg the menu is a sheet opened by the "Plus" button of the bottom bar
  const { menuOpen: isMobileMenuOpen, setMenuOpen: setIsMobileMenuOpen, setPage } = useUiStore();

  const user = useAuthStore(state => state.user);
  const effectiveRole = role || user?.role || 'ADMIN';

  useEffect(() => {
    if (user) {
      setAdminName(`${user.name} ${user.surname || ''}`.trim());
    }
  }, [currentPath, user]);

  const toggleMenu = (menu: string) => {
    setExpandedMenus(prev =>
      prev.includes(menu)
        ? prev.filter(m => m !== menu)
        : [...prev, menu]
    );
  };

  // Menu by department: the pages every department shares first, then one
  // section per department (Soutien scolaire, Communication, Formation Pro)
  // with only its own pages, then organisation, money and set-up.
  // `section` starts a heading in the menu (collapsible, remembered).
  const c = (border: string, text: string) => ({ activeColor: `bg-[#334155]/50 ${border}`, iconColor: text });
  const adminMenuItems = [
    ...(user?.role === 'SUPER_ADMIN' ? [{ id: 'comptes', label: 'Comptes et accès', icon: Building, path: '/comptes', ...c('border-[#FBBF24]', 'text-[#FBBF24]') }, { id: 'sauvegardes', label: 'Sauvegardes', icon: DatabaseBackup, path: '/sauvegardes', ...c('border-[#FBBF24]', 'text-[#FBBF24]') }] : []),
    // Dashboard on its own at the top (always visible, opened after login)
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard, path: '/admin', ...c('border-[#60A5FA]', 'text-[#60A5FA]') },
    // ---- Shared by all departments ----
    { section: 'Au quotidien', id: 'pointage', label: 'Pointage (cartes)', icon: ScanLine, path: '/admin/pointage', ...c('border-[#F97316]', 'text-[#F97316]') },
    { id: 'presence', label: 'Présence', icon: Calendar, path: '/admin/presence', ...c('border-[#F472B6]', 'text-[#F472B6]') },
    { id: 'presence-profs', label: 'Présence profs', icon: UserCheck, path: '/admin/presence-professeurs', ...c('border-[#4ADE80]', 'text-[#4ADE80]') },
    { id: 'impayes', label: 'Impayés', icon: AlertCircle, path: '/admin/impayes', ...c('border-[#F87171]', 'text-[#F87171]') },
    { id: 'recus', label: 'Reçus', icon: Receipt, path: '/admin/finance/recu', ...c('border-[#2DD4BF]', 'text-[#2DD4BF]') },
    // ---- Soutien scolaire ----
    { section: 'Soutien scolaire', id: 'soutien-eleves', label: 'Élèves', icon: GraduationCap, path: '/admin/students', ...c('border-[#A5B4FC]', 'text-[#A5B4FC]') },
    { id: 'soutien-inscription', label: 'Nouvelle inscription', icon: UserPlus, path: '/admin/inscriptions', ...c('border-[#818CF8]', 'text-[#818CF8]') },
    { id: 'soutien-mensualites', label: 'Mensualités', icon: Wallet, path: '/admin/soutien-scolaire/mensualite', ...c('border-[#34D399]', 'text-[#34D399]') },
    { id: 'soutien-groupes', label: 'Groupes', icon: Layers, path: '/admin/groups', ...c('border-[#818CF8]', 'text-[#818CF8]') },
    { id: 'etat-soutien', label: 'État du soutien', icon: BarChart3, path: '/admin/soutien-scolaire', ...c('border-[#34D399]', 'text-[#34D399]') },
    // ---- Communication (languages) ----
    { section: 'Communication', id: 'com-eleves', label: 'Élèves', icon: GraduationCap, path: '/admin/students?dept=COMMUNICATION', ...c('border-[#22D3EE]', 'text-[#22D3EE]') },
    { id: 'com-inscription', label: 'Nouvelle inscription', icon: UserPlus, path: '/admin/communication/inscription', ...c('border-[#22D3EE]', 'text-[#22D3EE]') },
    { id: 'com-mensualites', label: 'Mensualités', icon: Wallet, path: '/admin/soutien-scolaire/mensualite?type=COMMUNICATION', ...c('border-[#22D3EE]', 'text-[#22D3EE]') },
    { id: 'com-groupes', label: 'Groupes de langues', icon: Languages, path: '/admin/groups?type=COMMUNICATION', ...c('border-[#22D3EE]', 'text-[#22D3EE]') },
    // ---- Formation Pro ----
    { section: 'Formation Pro', id: 'fp-inscrits', label: 'Inscrits & état', icon: Briefcase, path: '/admin/formation-pro', ...c('border-[#C084FC]', 'text-[#C084FC]') },
    { id: 'fp-inscription', label: 'Nouvelle inscription', icon: UserPlus, path: '/admin/formation-pro/inscription', ...c('border-[#C084FC]', 'text-[#C084FC]') },
    { id: 'fp-attestations', label: 'Attestations', icon: Award, path: '/admin/formation-pro/attestations', ...c('border-[#C084FC]', 'text-[#C084FC]') },
    { id: 'fp-new', label: 'Nouvelle formation', icon: PlusCircle, path: '/admin/formation-pro/new', ...c('border-[#C084FC]', 'text-[#C084FC]') },
    { id: 'fp-groupes', label: 'Groupes de formation', icon: Layers, path: '/admin/groups?type=FORMATION', ...c('border-[#C084FC]', 'text-[#C084FC]') },
    // ---- Organisation ----
    { section: 'Organisation', id: 'emploi-du-temps', label: 'Emploi du temps', icon: CalendarDays, path: '/admin/emploi-du-temps', ...c('border-[#A78BFA]', 'text-[#A78BFA]') },
    { id: 'notifications', label: 'Notifications', icon: Megaphone, path: '/admin/notifications', ...c('border-[#38BDF8]', 'text-[#38BDF8]') },
    { id: 'vacances', label: 'Vacances & fêtes', icon: CalendarHeart, path: '/admin/vacances', ...c('border-[#FB7185]', 'text-[#FB7185]') },
    { id: 'documents', label: 'Documents', icon: FileText, path: '/admin/documents', ...c('border-[#22D3EE]', 'text-[#22D3EE]') },
    // ---- Money ----
    { section: 'Finance', id: 'transactions', label: 'Transactions', icon: ArrowLeftRight, path: '/admin/finance/transactions', ...c('border-[#4ADE80]', 'text-[#4ADE80]') },
    { id: 'salaires', label: 'Salaires', icon: Banknote, path: '/admin/finance/paiements', ...c('border-[#FACC15]', 'text-[#FACC15]') },
    { id: 'prix', label: 'Prix', icon: Tag, path: '/admin/finance/prix', ...c('border-[#F472B6]', 'text-[#F472B6]') },
    // ---- Set up once ----
    {
      section: 'Administration', id: 'personnel', label: 'Personnel', icon: Users, ...c('border-[#FB923C]', 'text-[#FB923C]'),
      submenu: [
        { label: 'Professeurs', path: '/admin/teachers' },
        { label: 'Secrétaires', path: '/admin/secretaire' },
        { label: 'Utilisateurs', path: '/admin/users' },
      ]
    },
    { id: 'salles', label: 'Salles', icon: Building, path: '/admin/finance/salles', ...c('border-[#FBBF24]', 'text-[#FBBF24]') },
    { id: 'settings', label: 'Paramètres', icon: Settings, path: '/admin/settings', ...c('border-[#9CA3AF]', 'text-[#9CA3AF]') },
  ];

  /* Secretary Menu Items (same layout; filtered by her permissions below) */
  const secretaryMenuItems = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard, path: '/secretary', ...c('border-[#60A5FA]', 'text-[#60A5FA]') },
    { section: 'Au quotidien', id: 'pointage', label: 'Pointage (cartes)', icon: ScanLine, path: '/secretary/pointage', ...c('border-[#F97316]', 'text-[#F97316]') },
    { id: 'impayes', label: 'Impayés', icon: AlertCircle, path: '/secretary/impayes', ...c('border-[#F87171]', 'text-[#F87171]') },
    { id: 'recus', label: 'Reçus', icon: Receipt, path: '/secretary/recus', ...c('border-[#2DD4BF]', 'text-[#2DD4BF]') },
    { section: 'Soutien scolaire', id: 'soutien-eleves', label: 'Élèves', icon: GraduationCap, path: '/secretary/students', ...c('border-[#A5B4FC]', 'text-[#A5B4FC]') },
    { id: 'soutien-inscription', label: 'Nouvelle inscription', icon: UserPlus, path: '/secretary/inscriptions', ...c('border-[#818CF8]', 'text-[#818CF8]') },
    { id: 'soutien-mensualites', label: 'Mensualités', icon: Wallet, path: '/secretary/soutien-scolaire/mensualite', ...c('border-[#34D399]', 'text-[#34D399]') },
    { section: 'Communication', id: 'com-eleves', label: 'Élèves', icon: GraduationCap, path: '/secretary/students?dept=COMMUNICATION', ...c('border-[#22D3EE]', 'text-[#22D3EE]') },
    { id: 'com-inscription', label: 'Nouvelle inscription', icon: UserPlus, path: '/secretary/communication/inscription', ...c('border-[#22D3EE]', 'text-[#22D3EE]') },
    { id: 'com-mensualites', label: 'Mensualités', icon: Wallet, path: '/secretary/soutien-scolaire/mensualite?type=COMMUNICATION', ...c('border-[#22D3EE]', 'text-[#22D3EE]') },
    { section: 'Formation Pro', id: 'fp-inscrits', label: 'Inscrits & paiements', icon: Briefcase, path: '/secretary/formation-pro', ...c('border-[#C084FC]', 'text-[#C084FC]') },
    { id: 'fp-inscription', label: 'Nouvelle inscription', icon: UserPlus, path: '/secretary/formation-pro/inscription', ...c('border-[#C084FC]', 'text-[#C084FC]') },
    { section: 'Organisation', id: 'emploi-du-temps', label: 'Emploi du temps', icon: CalendarDays, path: '/secretary/emploi-du-temps', ...c('border-[#A78BFA]', 'text-[#A78BFA]') },
  ];

  // A secretary only sees the sections the admin opened for her
  const allowedSecretaryItems = secretaryMenuItems
    .map((item: any) => {
      const allowed = (path: string) => {
        const section = sectionForPath(path);
        return !section || hasPermission(user?.permissions, section.key);
      };
      if (item.submenu) {
        const submenu = item.submenu.filter((sub: any) => allowed(sub.path));
        return submenu.length ? { ...item, submenu } : null;
      }
      return allowed(item.path) ? item : null;
    })
    .filter(Boolean) as typeof secretaryMenuItems;
  // When the first item of a section is hidden, the next visible one carries the heading
  let lastSection: string | undefined;
  secretaryMenuItems.forEach((item: any) => {
    if (item.section) lastSection = item.section;
    const shown = allowedSecretaryItems.find((x: any) => x.id === item.id) as any;
    if (shown && lastSection && !allowedSecretaryItems.some((x: any) => x.section === lastSection)) shown.section = lastSection;
  });

  // Query string of the page (?type=COMMUNICATION…): several menu entries share one page
  const [search, setSearch] = useState('');
  const pathMatches = (path: string) => {
    const [base, query] = path.split('?');
    if (base !== currentPath) return false;
    const want = new URLSearchParams(query || ''), have = new URLSearchParams(search);
    return ['type', 'dept'].every(k => (want.get(k) || '') === (have.get(k) || ''));
  };

  const menuItems = (effectiveRole === 'ADMIN' || effectiveRole === 'SUPER_ADMIN') ? adminMenuItems : allowedSecretaryItems;

  // Collapsible menu sections (Au quotidien, Organisation…), remembered on this device
  const SECTIONS_KEY = 'menu-collapsed-sections';
  const [collapsedSections, setCollapsedSections] = useState<string[]>([]);
  useEffect(() => {
    try { setCollapsedSections(JSON.parse(localStorage.getItem(SECTIONS_KEY) || '[]')); } catch { /* ignore */ }
  }, []);
  const toggleSection = (name: string) => setCollapsedSections(prev => {
    const next = prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name];
    localStorage.setItem(SECTIONS_KEY, JSON.stringify(next));
    return next;
  });
  // Section of each menu entry (an entry belongs to the last heading above it)
  let currentSection = '';
  const sectionOf = menuItems.map((item: any) => (currentSection = item.section || currentSection));
  // Going to a page opens its section again
  useEffect(() => {
    const i = menuItems.findIndex((item: any) => isActive(item));
    const name = i >= 0 ? sectionOf[i] : '';
    if (name) setCollapsedSections(prev => prev.includes(name) ? prev.filter(n => n !== name) : prev);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPath]);

  // Open the submenu that holds the current page (e.g. Finance on /admin/finance/prix)
  useEffect(() => {
    const parent = menuItems.find((item: any) => item.submenu?.some((sub: any) => sub.path === currentPath));
    if (parent) setExpandedMenus(prev => prev.includes(parent.id) ? prev : [...prev, parent.id]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPath]);

  const handleNavigation = (path: string) => {
    setSearch(path.includes('?') ? path.slice(path.indexOf('?')) : '');
    router.push(path);
    setIsMobileMenuOpen(false);
  };

  const toggleDark = () => {
    const dark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('app-theme', dark ? 'dark' : 'light');
  };

  const handleLogout = () => {
    useAuthStore.getState().logout();
  };

  const isActive = (item: any) => {
    if (item.path) return pathMatches(item.path);
    if (item.submenu) return item.submenu.some((sub: any) => pathMatches(sub.path));
    return false;
  };

  // Name of the page for the top bar on phones
  let activeIndex = menuItems.findIndex((item: any) => isActive(item));
  // e.g. ?dept=ALL has no entry of its own: same page, whatever the query
  if (activeIndex < 0) activeIndex = menuItems.findIndex((item: any) => item.path === currentPath);
  const activeItem: any = menuItems[activeIndex];
  const title = activeItem ? activeItem.submenu?.find((sub: any) => pathMatches(sub.path))?.label || activeItem.label : OTHER_TITLES[currentPath.split('/').slice(2).join('/')] || '';
  const section = activeIndex >= 0 ? sectionOf[activeIndex] || '' : '';
  useEffect(() => { setPage({ title, section }); }, [title, section, setPage]);
  useEffect(() => () => setIsMobileMenuOpen(false), [setIsMobileMenuOpen]);

  return (
    <>
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <Suspense fallback={null}><SearchWatcher onChange={setSearch} /></Suspense>
      <aside className={`
        app-sidebar fixed lg:static inset-x-0 bottom-0 z-40 shrink-0
        max-lg:h-[88dvh] max-lg:rounded-t-3xl max-lg:overflow-hidden lg:w-72 text-slate-300
        flex flex-col border-r border-[#334155]/50 lg:shadow-2xl
        transition-all duration-300
        ${isMobileMenuOpen ? 'translate-y-0 shadow-2xl' : 'max-lg:translate-y-full max-lg:invisible'}
      `}
        style={{
          // Menu colour from Paramètres › Thème (defaults in globals.css)
          background: 'radial-gradient(circle at 0% 0%, var(--sb-bg-2) 0%, var(--sb-bg) 100%)'
        }}
      >
        <div className="p-4">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 shadow-inner backdrop-blur-sm">
            {profile.logo ? (
              <div className="w-10 h-10 bg-white rounded-xl p-1.5 shadow-sm flex-shrink-0">
                <img src={profile.logo} alt="Logo" className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20 flex-shrink-0">
                <GraduationCap size={20} className="text-white" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="font-bold text-white truncate text-sm">
                {profile.schoolName}
              </h1>
              <p className="text-xs text-slate-400 font-medium truncate mt-0.5">
                {effectiveRole === 'SUPER_ADMIN' ? 'Maintenance (Super Admin)' : (effectiveRole === 'SECRETARY' ? 'Secrétaire' : (profile.director || 'Administrateur'))}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              className="lg:hidden -mr-1 p-3 rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="Fermer le menu"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-3 space-y-0.5 scrollbar-hide">
          {menuItems.map((item: any, index: number) => {
            const active = isActive(item);
            const activeClass = active
              ? `${item.activeColor.split(' ')[0]} text-white shadow-md border-r-4 ${item.activeColor.split(' ')[1].replace('border-', 'border-')}`
              : 'text-slate-400 hover:bg-white/5 hover:text-white';

            return (
              <li key={item.id} className="list-none">
                {item.section && (
                  <button
                    type="button"
                    onClick={() => toggleSection(item.section)}
                    className={`menu-section w-full flex items-center justify-between px-4 py-1 mb-1 text-[12px] font-extrabold uppercase tracking-wider rounded-md hover:bg-white/5 ${index === 0 ? 'mt-1' : 'mt-3'}`}
                  >
                    <span>{item.section}</span>
                    <ChevronDown size={14} className={`transition-transform duration-200 ${collapsedSections.includes(item.section) ? '-rotate-90' : ''}`} />
                  </button>
                )}
                {collapsedSections.includes(sectionOf[index]) ? null : item.submenu ? (
                  <div>
                    <button
                      onClick={() => toggleMenu(item.id)}
                      className={`
                        w-full flex items-center justify-between px-3 py-2 rounded-lg transition-all duration-200 group
                        ${active || expandedMenus.includes(item.id)
                          ? 'bg-white/5 text-white'
                          : 'text-slate-400 hover:bg-white/5 hover:text-white'
                        }
                      `}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`p-1.5 rounded-lg transition-colors ${active || expandedMenus.includes(item.id) ? 'bg-white/10' : 'bg-white/5'}`}>
                          <item.icon size={16} className={active || expandedMenus.includes(item.id) ? item.iconColor : 'text-slate-500'} />
                        </div>
                        <span className="font-semibold text-sm">{item.label}</span>
                      </div>
                      <ChevronDown
                        size={14}
                        className={`text-slate-500 transition-transform duration-200 ${expandedMenus.includes(item.id) ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {expandedMenus.includes(item.id) && (
                      <ul className="ml-[2.75rem] border-l-2 border-dashed border-[#334155] pl-3 py-0.5">
                        {item.submenu.map((sub: any) => {
                          const isSubActive = currentPath === sub.path;
                          return (
                            <li key={sub.path}>
                              <button
                                onClick={() => handleNavigation(sub.path)}
                                className={`
                                  w-full text-left px-3 py-1.5 rounded-lg text-sm transition-all duration-200 relative
                                  ${isSubActive
                                    ? 'text-white font-bold bg-white/10'
                                    : 'text-slate-500 hover:text-white'
                                  }
                                `}
                              >
                                {isSubActive && (
                                  <span className={`absolute -left-[19px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ${item.iconColor.replace('text-', 'bg-')}`}></span>
                                )}
                                {sub.label}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={() => handleNavigation(item.path!)}
                    className={`
                      w-full flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all duration-200 group relative overflow-hidden
                      ${activeClass}
                    `}
                  >
                    <div className={`p-1.5 rounded-lg transition-colors ${active ? 'bg-white/10' : 'bg-white/5 group-hover:bg-white/10'}`}>
                      <item.icon size={16} className={active ? item.iconColor : 'text-slate-500 group-hover:text-slate-300 transition-transform'} />
                    </div>
                    <span className="font-semibold text-sm">{item.label}</span>
                  </button>
                )}
              </li>
            );
          })}
        </nav>

        <div className="sidebar-foot p-3 border-t border-[#334155]/50">
          {/* In the top bar on large screens */}
          <div className="lg:hidden grid grid-cols-2 gap-2 mb-2 text-sm font-semibold">
            <a href="/guide/guide-youmed.pdf" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/5 text-slate-300"><BookOpen size={16} /> Guide</a>
            <button type="button" onClick={toggleDark} className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/5 text-slate-300"><Moon size={16} /> Mode sombre</button>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/5 text-red-400 hover:bg-red-500/10 transition-all group shadow-sm border border-white/5"
          >
            <LogOut size={16} className="group-hover:-translate-x-1 transition-transform" />
            <span className="font-semibold text-sm">Déconnexion</span>
          </button>
          <p className="lg:hidden mt-2 text-center text-[11px] text-slate-400">{copyrightLine()}<br /><a href={`mailto:${PLATFORM_EMAIL}`}>{PLATFORM_EMAIL}</a></p>
        </div>
      </aside>
    </>
  );
}
