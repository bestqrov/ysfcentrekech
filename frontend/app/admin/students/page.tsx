'use client';
import StudentCardButton from '@/components/cards/StudentCardButton';
import { printCards } from '@/lib/printCards';
import api from '@/lib/api';
import { FileSpreadsheet, CreditCard as CreditCardIcon } from 'lucide-react';
import { useSchoolProfile as useSchoolProfileForCards } from '@/hooks/useSchoolProfile';
import ShareProfileButton from '@/components/profile/ShareProfileButton';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { DEPT_TABS, deptFromParam, inDepartment } from '@/lib/departments';
import {
    Plus,
    Search,
    Filter,
    MoreVertical,
    Download,
    Eye,
    Trash2,
    Users,
    GraduationCap,
    BookOpen,
    Edit,
    Phone,
    Mail,
    User as UserIcon,
    Shield,
    Calendar,
    ArrowRight
} from 'lucide-react';
import { getStudents, deleteStudent } from '@/lib/services/students';
import { groupsService } from '@/lib/services/groups'; // Adjust path if needed
import { changesOf } from '@/lib/dossier';
import AddStudentForm from '@/components/forms/AddStudentForm'; // Adjust path
import DeleteWithMoneyDialog from '@/components/DeleteWithMoneyDialog';
import RemovedWithMoney from '@/components/RemovedWithMoney';
import StudentCountsModal from '@/components/dashboard/StudentCountsModal';
import StudentGroupModal from '@/components/StudentGroupModal'; // Adjust path

// Élèves by department: ?dept=COMMUNICATION, ?dept=ALL, Soutien scolaire by default
export default function StudentsPage() {
    return (
        <Suspense fallback={null}>
            <StudentsPageContent />
        </Suspense>
    );
}

const BASE = '/admin/students';

function StudentsPageContent() {
    const router = useRouter();
    const params = useSearchParams();
    const dept = deptFromParam(params.get('dept'));
    const urlQuery = params.get('q') || ''; // ?q= from the search of the top bar (phones)
    const { profile: schoolProfileForCards } = useSchoolProfileForCards();
    const [students, setStudents] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState(urlQuery);
    useEffect(() => { if (urlQuery) setSearchQuery(urlQuery); }, [urlQuery]);
    const [filterLevel, setFilterLevel] = useState('ALL');
    const [showFilters, setShowFilters] = useState(false);

    // View Switching State
    const [isAddMode, setIsAddMode] = useState(false); // Replaces isModalOpen
    const [editingStudent, setEditingStudent] = useState<any | null>(null);

    const [deleting, setDeleting] = useState<any | null>(null);
    const [showCounts, setShowCounts] = useState(false);

    // Group Modal State (Keeping as modal for now)
    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
    const [selectedStudentForGroup, setSelectedStudentForGroup] = useState<any>(null);

    useEffect(() => {
        fetchStudents();
    }, []);

    const fetchStudents = async () => {
        setIsLoading(true);
        try {
            const data = await getStudents();
            setStudents(data);
        } catch (error) {
            console.error('Failed to fetch students:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleEdit = (student: any) => {
        setEditingStudent(student);
        setIsAddMode(true);
    };

    const handleOpenGroupModal = (student: any) => {
        setSelectedStudentForGroup(student);
        setIsGroupModalOpen(true);
    };

    const handleCloseAddView = () => {
        setIsAddMode(false);
        setEditingStudent(null);
    };

    const handleStudentAdded = () => {
        fetchStudents();
        handleCloseAddView();
    };

    const filteredStudents = students.filter(student => {
        const matchesSearch =
            student.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.parentName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.phone?.includes(searchQuery); // Phone might be number or string
        const matchesLevel = filterLevel === 'ALL' || student.schoolLevel === filterLevel;
        return matchesSearch && matchesLevel && inDepartment(student, dept);
    });

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Context Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                        {isAddMode
                            ? (editingStudent ? 'Modifier l\'Élève' : 'Nouvel Élève')
                            : dept === 'COMMUNICATION' ? 'Élèves · Communication' : dept === 'ALL' ? 'Tous les élèves' : 'Élèves · Soutien scolaire'
                        }
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">
                        {isAddMode
                            ? 'Remplissez les informations ci-dessous'
                            : 'Gérez les inscriptions et les dossiers scolaires'
                        }
                    </p>
                </div>

                {!isAddMode && (
                    <div className="flex gap-3">
                        <a href="/admin/students/import" className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-green-700 bg-green-50 hover:bg-green-100 border border-green-200 rounded-xl shadow-sm" title="Importer des élèves depuis un fichier Excel">
                            <FileSpreadsheet size={18} /> Importer (Excel)
                        </a>
                        <button
                            onClick={async () => {
                                if (!filteredStudents.length) return;
                                if (filteredStudents.length > 1 && !confirm(`Imprimer ${filteredStudents.length} carte(s) (élèves affichés) ?`)) return;
                                try {
                                    const res = await api.post('/cards', { ids: filteredStudents.map((s: any) => s.id) });
                                    await printCards(res.data?.data || [], schoolProfileForCards);
                                } catch { alert("Impossible de préparer les cartes"); }
                            }}
                            className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 rounded-xl shadow-sm"
                            title="Imprimer les cartes des élèves affichés (selon les filtres)"
                        >
                            <CreditCardIcon size={18} /> Cartes ({filteredStudents.length})
                        </button>
                        <button className="p-2.5 text-slate-600 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200 bg-white shadow-sm">
                            <Download size={20} />
                        </button>
                    </div>
                )}
            </div>

            {/* Statistics Row */}
            {!isAddMode && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 phone:gap-4">
                    <div className="bg-white dark:bg-slate-800 p-6 phone:p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Users size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500">Total Élèves</p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white">{students.filter(s => inDepartment(s, dept)).length}</p>
                        </div>
                        <button onClick={() => setShowCounts(true)} title="Voir par section et niveau" aria-label="Voir les élèves par section et niveau"
                            className="ml-auto p-2 rounded-full text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                            <Eye size={20} />
                        </button>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-6 phone:p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Shield size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500">Élèves Actifs</p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white">
                                {students.filter(s => s.active && inDepartment(s, dept)).length}
                            </p>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-6 phone:p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <GraduationCap size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500">Niveaux Gérés</p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white">3</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Main Content Area */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">

                {/* LIST VIEW */}
                {!isAddMode && (
                    <>
                        {/* One list per department (a student in both appears in both) */}
                        <div className="px-4 pt-4 flex flex-wrap gap-2">
                            {DEPT_TABS.map(([d, label]) => (
                                <button key={d} type="button" onClick={() => router.push(d === 'SOUTIEN' ? BASE : `${BASE}?dept=${d}`)}
                                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${dept === d ? (d === 'COMMUNICATION' ? 'bg-cyan-600 text-white' : d === 'SOUTIEN' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-white') : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
                                    {label} <span className="opacity-75">({students.filter(s => inDepartment(s, d)).length})</span>
                                </button>
                            ))}
                        </div>
                        {/* Filters Bar */}
                        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row gap-4">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                                <input
                                    type="text"
                                    placeholder="Rechercher par nom, email, téléphone..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border-none rounded-xl focus:ring-2 focus:ring-blue-500 transition-all"
                                />
                            </div>
                            <div className="flex gap-3">
                                <select
                                    value={filterLevel}
                                    onChange={(e) => setFilterLevel(e.target.value)}
                                    className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                                >
                                    <option value="ALL">Tous les niveaux</option>
                                    <option value="PRIMAIRE">Primaire</option>
                                    <option value="COLLEGE">Collège</option>
                                    <option value="LYCEE">Lycée</option>
                                    <option value="AUTRE">Autre</option>
                                </select>
                                <button
                                    onClick={() => setShowFilters(!showFilters)}
                                    className={`p-2 rounded-xl transition-colors ${showFilters ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                                >
                                    <Filter size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Table */}
                        <div className="overflow-x-auto">
                            <table className="table-cards w-full text-left">
                                <thead className="bg-slate-50/50 dark:bg-slate-900/50 text-slate-500 font-bold text-xs uppercase tracking-wider">
                                    <tr>
                                        <th className="px-6 phone:px-4 py-4 flex items-center gap-2">
                                            <UserIcon size={14} /> Étudiant
                                        </th>
                                        <th className="px-6 phone:px-4 py-4">
                                            <div className="flex items-center gap-2">
                                                <GraduationCap size={14} /> Niveau
                                            </div>
                                        </th>
                                        <th className="px-6 phone:px-4 py-4">
                                            <div className="flex items-center gap-2">
                                                <Users size={14} /> Tuteur & Contact
                                            </div>
                                        </th>
                                        <th className="px-6 phone:px-4 py-4">
                                            <div className="flex items-center gap-2">
                                                <Shield size={14} /> Statut
                                            </div>
                                        </th>
                                        <th className="px-6 phone:px-4 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                    {isLoading ? (
                                        <tr>
                                            <td colSpan={5} className="px-6 phone:px-4 py-8 text-center text-slate-500">
                                                <div className="flex justify-center items-center gap-3">
                                                    <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                                                    Chargement des données...
                                                </div>
                                            </td>
                                        </tr>
                                    ) : filteredStudents.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-6 phone:px-4 py-12 text-center text-slate-400">
                                                <div className="mx-auto w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-3">
                                                    <Search size={32} className="opacity-50" />
                                                </div>
                                                <p className="font-medium">Aucun élève trouvé</p>
                                                <p className="text-sm mt-1">Essayez de modifier vos filtres de recherche</p>
                                            </td>
                                        </tr>
                                    ) : filteredStudents.map((student) => (
                                        <tr key={student.id} className="hover:bg-blue-50/30 dark:hover:bg-slate-700/30 transition-all duration-200 group border-b border-slate-50 dark:border-slate-700/50">
                                            <td data-title className="px-6 phone:px-4 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className="relative">
                                                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-sm group-hover:scale-105 transition-transform">
                                                            {student.name?.charAt(0).toUpperCase() || '?'}
                                                        </div>
                                                        <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-slate-800 ${student.active ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-slate-900 dark:text-white text-base leading-tight">
                                                            {student.name || (
                                                                <button onClick={() => handleEdit(student)} className="text-slate-400 font-normal italic hover:text-blue-500 transition-colors">Non renseigné</button>
                                                            )} {student.surname}
                                                        </div>
                                                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                                                            <Mail size={12} className="text-slate-400" />
                                                            {student.email || (
                                                                <button onClick={() => handleEdit(student)} className="text-slate-300 dark:text-slate-600 italic hover:text-blue-500 transition-colors">Pas d'email</button>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-1">
                                                            <Calendar size={10} />
                                                            Inscrit le {new Date(student.createdAt).toLocaleDateString()}
                                                        </div>
                                                        {changesOf(student)[0] && (
                                                            <button onClick={() => handleEdit(student)} title={changesOf(student)[0].text} className="text-[10px] font-semibold text-blue-600 hover:underline mt-0.5">
                                                                Dossier modifié le {new Date(changesOf(student)[0].date).toLocaleDateString('fr-FR')}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label="Niveau" className="px-6 phone:px-4 py-5">
                                                <div className="flex flex-col gap-1.5 phone:items-end">
                                                    <span className={`inline-flex items-center px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-widest border-2 shadow-sm ${student.schoolLevel === 'LYCEE' ? 'bg-indigo-50 text-indigo-700 border-indigo-100 shadow-indigo-100/50' :
                                                            student.schoolLevel === 'COLLEGE' ? 'bg-emerald-50 text-emerald-700 border-emerald-100 shadow-emerald-100/50' :
                                                                student.schoolLevel === 'PRIMAIRE' ? 'bg-amber-50 text-amber-700 border-amber-100 shadow-amber-100/50' :
                                                                    'bg-slate-50 text-slate-400 border-slate-100 italic'
                                                        }`}>
                                                        {student.schoolLevel ? `${student.schoolLevel}${student.schoolYear ? ' · ' + student.schoolYear : ''}` : (
                                                            <button onClick={() => handleEdit(student)} className="hover:text-blue-500 transition-colors">Non renseigné</button>
                                                        )}
                                                    </span>
                                                    {student.subjects && Object.keys(student.subjects).length > 0 && (
                                                        <span className="text-[10px] text-indigo-500 font-bold flex items-center gap-1 ml-1 mt-1">
                                                            <BookOpen size={10} />
                                                            {Object.keys(student.subjects).length} Matière(s)
                                                            <span className="text-slate-300 mx-1">|</span>
                                                            {(() => {
                                                                let total = 0;
                                                                Object.values(student.subjects).forEach((val: any) => {
                                                                    if (typeof val === 'number') total += val;
                                                                });
                                                                return <span className="text-indigo-600 font-black">{total} MAD/m</span>;
                                                            })()}
                                                        </span>
                                                    )}
                                                    {student.subjects && Object.keys(student.subjects).some(k => k.startsWith('com_')) && (
                                                        <span className="inline-flex w-fit items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-100 ml-1">
                                                            Communication
                                                        </span>
                                                    )}
                                                    {student.cin && (
                                                        <span className="text-[10px] text-slate-400 font-medium ml-1">CIN: {student.cin}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td data-label="Tuteur & Contact" className="px-6 phone:px-4 py-5">
                                                <div className="bg-slate-50 dark:bg-slate-900/40 p-3 rounded-2xl border border-slate-100 dark:border-slate-700/50 inline-block min-w-[180px]">
                                                    <div className="flex items-center gap-2 mb-1.5">
                                                        <div className="w-6 h-6 rounded-lg bg-white dark:bg-slate-800 flex items-center justify-center shadow-sm">
                                                            <UserIcon size={12} className="text-blue-500" />
                                                        </div>
                                                        <span className="font-bold text-slate-900 dark:text-white text-sm">
                                                            {student.parentName || (
                                                                <button onClick={() => handleEdit(student)} className="text-slate-400 font-normal italic hover:text-blue-500 transition-colors">Non renseigné</button>
                                                            )}
                                                        </span>
                                                        {student.parentRelation && (
                                                            <span className="text-[10px] bg-blue-100 dark:bg-blue-900/30 px-1.5 py-0.5 rounded-md text-blue-600 font-black uppercase">
                                                                {student.parentRelation}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2 text-xs text-slate-500">
                                                        <Phone size={12} className="text-slate-400" />
                                                        <span className="font-medium">
                                                            {student.parentPhone || (
                                                                <button onClick={() => handleEdit(student)} className="text-slate-300 dark:text-slate-600 italic hover:text-blue-500 transition-colors">Pas de téléphone</button>
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label="Statut" className="px-6 phone:px-4 py-5">
                                                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider ${student.active
                                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                                    : 'bg-red-50 text-red-700 border border-red-100'
                                                    }`}>
                                                    <span className={`w-2 h-2 rounded-full animate-pulse ${student.active ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                                                    {student.active ? 'Actif' : 'Inactif'}
                                                </span>
                                            </td>
                                            <td data-label="Actions" className="px-6 phone:px-4 py-5 text-right">
                                                <div className="flex justify-end gap-1.5 group-hover:translate-x-[-4px] transition-transform">
                                                    <StudentCardButton studentId={student.id} name={`${student.name} ${student.surname || ''}`.trim()} />
                                                    <ShareProfileButton compact kind="student" id={student.id} name={`${student.name} ${student.surname || ''}`.trim()} phone={student.parentPhone || student.phone} />
                                                    <button
                                                        onClick={() => handleOpenGroupModal(student)}
                                                        className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all"
                                                        title="Assigner au groupe"
                                                    >
                                                        <ArrowRight size={18} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleEdit(student)}
                                                        className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-xl transition-all"
                                                        title="Modifier"
                                                    >
                                                        <Edit size={18} />
                                                    </button>
                                                    <button
                                                        onClick={() => setDeleting(student)}
                                                        className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"
                                                        title="Supprimer"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}

                {/* ADD/EDIT FORM VIEW (Replaces List View) */}
                {isAddMode && (
                    <div className="p-6 phone:p-4 md:p-8 animate-in slide-in-from-right-4 duration-300">
                        <div className="max-w-4xl mx-auto">
                            <div className="mb-8 flex items-center justify-between">
                                <div>
                                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                                        {editingStudent ? 'Modification du dossier' : 'Formulaire d\'inscription'}
                                    </h2>
                                    <p className="text-sm text-slate-500">
                                        Saisissez les informations personnelles et académiques
                                    </p>
                                </div>
                                <button
                                    onClick={handleCloseAddView}
                                    className="text-sm text-slate-500 hover:text-slate-900 underline underline-offset-4"
                                >
                                    Annuler et retour
                                </button>
                            </div>

                            <AddStudentForm
                                onSuccess={handleStudentAdded}
                                initialData={editingStudent}
                            // Pass any other necessary props to AddStudentForm if needed
                            />
                        </div>
                    </div>
                )}
            </div>

            {!isAddMode && <RemovedWithMoney kind="SOUTIEN" refresh={students} />}
            {deleting && <DeleteWithMoneyDialog title="Supprimer cet élève ?" name={`${deleting.name || ''} ${deleting.surname && deleting.surname !== '.' ? deleting.surname : ''}`.trim()}
                getMoney={async () => ((await api.get(`/students/${deleting.id}`)).data.data.payments || []).reduce((t: number, p: any) => t + (Number(p.amount) || 0), 0)}
                onConfirm={async removeMoney => { await deleteStudent(deleting.id, removeMoney); fetchStudents(); }}
                onClose={() => setDeleting(null)} />}
            {showCounts && <StudentCountsModal students={students} onClose={() => setShowCounts(false)} />}
            {/* Group Assignment Modal (Still a modal as it's a quick action) */}
            {isGroupModalOpen && (
                <StudentGroupModal
                    isOpen={isGroupModalOpen}
                    onClose={() => setIsGroupModalOpen(false)}
                    student={selectedStudentForGroup}
                    formation={!selectedStudentForGroup?.schoolLevel
                        ? selectedStudentForGroup?.inscriptions?.find((i: any) => i.type === 'FORMATION')?.category || null
                        : null}
                    onAssigned={fetchStudents}
                />
            )}
        </div>
    );
}
