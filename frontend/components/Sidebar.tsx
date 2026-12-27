'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  FileText,
  Settings,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Building,
  Calendar
} from 'lucide-react';
import { AlertCircle, ScanLine, Megaphone, CalendarDays, Wallet, UserPlus, Receipt, Layers, Briefcase, BarChart3, ArrowLeftRight, Banknote, Tag, UserCheck, CalendarHeart, Languages } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import useAuthStore from '@/store/useAuthStore';
import { sectionForPath, hasPermission } from '@/lib/secretaryPermissions';

interface SidebarProps {
  currentPath: string;
  role?: 'ADMIN' | 'SECRETARY' | 'SUPER_ADMIN';
}

export function Sidebar({ currentPath, role }: SidebarProps) {
  const router = useRouter();
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);
  const { profile } = useSchoolProfile();
  const [adminName, setAdminName] = useState('Utilisateur');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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

  // Menu ordered by how often each page is used: the reception's daily work
  // first, then organisation, then the pages opened now and then.
  // `section` starts a heading in the menu.
  const adminMenuItems = [
    // Dashboard on its own at the top (always visible, opened after login)
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard, path: '/admin', activeColor: 'bg-[#334155]/50 border-[#60A5FA]', iconColor: 'text-[#60A5FA]' },
    { section: 'Au quotidien', id: 'pointage', label: 'Pointage (cartes)', icon: ScanLine, path: '/admin/pointage', activeColor: 'bg-[#334155]/50 border-[#F97316]', iconColor: 'text-[#F97316]' },
    { id: 'mensualites', label: 'Mensualités', icon: Wallet, path: '/admin/soutien-scolaire/mensualite', activeColor: 'bg-[#334155]/50 border-[#34D399]', iconColor: 'text-[#34D399]' },
    { id: 'impayes', label: 'Impayés', icon: AlertCircle, path: '/admin/impayes', activeColor: 'bg-[#334155]/50 border-[#F87171]', iconColor: 'text-[#F87171]' },
    { id: 'inscription', label: 'Nouvelle inscription', icon: UserPlus, path: '/admin/inscriptions', activeColor: 'bg-[#334155]/50 border-[#818CF8]', iconColor: 'text-[#818CF8]' },
    { id: 'eleves', label: 'Élèves', icon: GraduationCap, path: '/admin/students', activeColor: 'bg-[#334155]/50 border-[#A5B4FC]', iconColor: 'text-[#A5B4FC]' },
    { id: 'presence', label: 'Présence', icon: Calendar, path: '/admin/presence', activeColor: 'bg-[#334155]/50 border-[#F472B6]', iconColor: 'text-[#F472B6]' },
    { id: 'presence-profs', label: 'Présence profs', icon: UserCheck, path: '/admin/presence-professeurs', activeColor: 'bg-[#334155]/50 border-[#4ADE80]', iconColor: 'text-[#4ADE80]' },
    { id: 'recus', label: 'Reçus', icon: Receipt, path: '/admin/finance/recu', activeColor: 'bg-[#334155]/50 border-[#2DD4BF]', iconColor: 'text-[#2DD4BF]' },
    // ---- Organisation ----
    { section: 'Organisation', id: 'emploi-du-temps', label: 'Emploi du temps', icon: CalendarDays, path: '/admin/emploi-du-temps', activeColor: 'bg-[#334155]/50 border-[#A78BFA]', iconColor: 'text-[#A78BFA]' },
    { id: 'groupes', label: 'Groupes', icon: Layers, path: '/admin/groups', activeColor: 'bg-[#334155]/50 border-[#818CF8]', iconColor: 'text-[#818CF8]' },
    { id: 'notifications', label: 'Notifications', icon: Megaphone, path: '/admin/notifications', activeColor: 'bg-[#334155]/50 border-[#38BDF8]', iconColor: 'text-[#38BDF8]' },
    { id: 'vacances', label: 'Vacances & fêtes', icon: CalendarHeart, path: '/admin/vacances', activeColor: 'bg-[#334155]/50 border-[#FB7185]', iconColor: 'text-[#FB7185]' },
    {
      id: 'formation', label: 'Formation Pro', icon: Briefcase, activeColor: 'bg-[#334155]/50 border-[#C084FC]', iconColor: 'text-[#C084FC]',
      submenu: [
        { label: 'Inscrits & état', path: '/admin/formation-pro' },
        { label: 'Nouvelle inscription', path: '/admin/formation-pro/inscription' },
        { label: 'Nouvelle formation', path: '/admin/formation-pro/new' },
        { label: 'Groupes de formation', path: '/admin/groups?type=FORMATION' },
      ]
    },
    {
      id: 'communication', label: 'Communication', icon: Languages, activeColor: 'bg-[#334155]/50 border-[#22D3EE]', iconColor: 'text-[#22D3EE]',
      submenu: [
        { label: 'Nouvelle inscription', path: '/admin/communication/inscription' },
        { label: 'Groupes de langues', path: '/admin/groups?type=COMMUNICATION' },
      ]
    },
    { id: 'documents', label: 'Documents', icon: FileText, path: '/admin/documents', activeColor: 'bg-[#334155]/50 border-[#22D3EE]', iconColor: 'text-[#22D3EE]' },
    // ---- Money ----
    { section: 'Finance', id: 'etat-soutien', label: 'État du soutien', icon: BarChart3, path: '/admin/soutien-scolaire', activeColor: 'bg-[#334155]/50 border-[#34D399]', iconColor: 'text-[#34D399]' },
    { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight, path: '/admin/finance/transactions', activeColor: 'bg-[#334155]/50 border-[#4ADE80]', iconColor: 'text-[#4ADE80]' },
    { id: 'salaires', label: 'Salaires', icon: Banknote, path: '/admin/finance/paiements', activeColor: 'bg-[#334155]/50 border-[#FACC15]', iconColor: 'text-[#FACC15]' },
    { id: 'prix', label: 'Prix', icon: Tag, path: '/admin/finance/prix', activeColor: 'bg-[#334155]/50 border-[#F472B6]', iconColor: 'text-[#F472B6]' },
    // ---- Set up once ----
    {
      section: 'Administration', id: 'personnel', label: 'Personnel', icon: Users, activeColor: 'bg-[#334155]/50 border-[#FB923C]', iconColor: 'text-[#FB923C]',
      submenu: [
        { label: 'Professeurs', path: '/admin/teachers' },
        { label: 'Secrétaires', path: '/admin/secretaire' },
        { label: 'Utilisateurs', path: '/admin/users' },
      ]
    },
    { id: 'salles', label: 'Salles', icon: Building, path: '/admin/finance/salles', activeColor: 'bg-[#334155]/50 border-[#FBBF24]', iconColor: 'text-[#FBBF24]' },
    { id: 'settings', label: 'Paramètres', icon: Settings, path: '/admin/settings', activeColor: 'bg-[#334155]/50 border-[#9CA3AF]', iconColor: 'text-[#9CA3AF]' },
  ];

  /* Secretary Menu Items (same order; filtered by her permissions below) */
  const secretaryMenuItems = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard, path: '/secretary', activeColor: 'bg-[#334155]/50 border-[#60A5FA]', iconColor: 'text-[#60A5FA]' },
    { section: 'Au quotidien', id: 'pointage', label: 'Pointage (cartes)', icon: ScanLine, path: '/secretary/pointage', activeColor: 'bg-[#334155]/50 border-[#F97316]', iconColor: 'text-[#F97316]' },
    { id: 'mensualites', label: 'Mensualités', icon: Wallet, path: '/secretary/soutien-scolaire/mensualite', activeColor: 'bg-[#334155]/50 border-[#34D399]', iconColor: 'text-[#34D399]' },
    { id: 'impayes', label: 'Impayés', icon: AlertCircle, path: '/secretary/impayes', activeColor: 'bg-[#334155]/50 border-[#F87171]', iconColor: 'text-[#F87171]' },
    { id: 'inscription', label: 'Nouvelle inscription', icon: UserPlus, path: '/secretary/inscriptions', activeColor: 'bg-[#334155]/50 border-[#818CF8]', iconColor: 'text-[#818CF8]' },
    { id: 'eleves', label: 'Élèves', icon: GraduationCap, path: '/secretary/students', activeColor: 'bg-[#334155]/50 border-[#A5B4FC]', iconColor: 'text-[#A5B4FC]' },
    { id: 'recus', label: 'Reçus', icon: Receipt, path: '/secretary/recus', activeColor: 'bg-[#334155]/50 border-[#2DD4BF]', iconColor: 'text-[#2DD4BF]' },
    {
      section: 'Organisation', id: 'formation', label: 'Formation Pro', icon: Briefcase, activeColor: 'bg-[#334155]/50 border-[#C084FC]', iconColor: 'text-[#C084FC]',
      submenu: [
        { label: 'Inscrits & paiements', path: '/secretary/formation-pro' },
        { label: 'Nouvelle inscription', path: '/secretary/formation-pro/inscription' },
      ]
    },
    {
      id: 'communication', label: 'Communication', icon: Languages, activeColor: 'bg-[#334155]/50 border-[#22D3EE]', iconColor: 'text-[#22D3EE]',
      submenu: [
        { label: 'Nouvelle inscription', path: '/secretary/communication/inscription' },
      ]
    },
    { id: 'emploi-du-temps', label: 'Emploi du temps', icon: CalendarDays, path: '/secretary/emploi-du-temps', activeColor: 'bg-[#334155]/50 border-[#A78BFA]', iconColor: 'text-[#A78BFA]' },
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
    router.push(path);
    setIsMobileMenuOpen(false);
  };

  const handleLogout = () => {
    useAuthStore.getState().logout();
  };

  const isActive = (item: any) => {
    if (item.path) return currentPath === item.path;
    if (item.submenu) return item.submenu.some((sub: any) => currentPath === sub.path);
    return false;
  };

  return (
    <>
      <button
        onClick={() => setIsMobileMenuOpen(true)}
        className="app-sidebar-toggle lg:hidden fixed top-2.5 left-3 z-30 p-3 rounded-xl text-white shadow-lg border border-[#334155]"
        style={{ background: 'var(--sb-bg)' }}
        aria-label="Ouvrir le menu"
      >
        <Menu size={20} />
      </button>

      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <aside className={`
        app-sidebar fixed lg:static inset-y-0 left-0 z-40 shrink-0
        w-72 max-w-[85vw] text-slate-300
        flex flex-col border-r border-[#334155]/50 lg:shadow-2xl
        transition-transform duration-300 ease-spring
        ${isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'}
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
              className="lg:hidden -mr-1 p-2 rounded-lg text-slate-300 hover:bg-white/10"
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

        <div className="p-3 border-t border-[#334155]/50">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/5 text-red-400 hover:bg-red-500/10 transition-all group shadow-sm border border-white/5"
          >
            <LogOut size={16} className="group-hover:-translate-x-1 transition-transform" />
            <span className="font-semibold text-sm">Déconnexion</span>
          </button>
        </div>
      </aside>
    </>
  );
}
