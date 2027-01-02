import { amountOf, dateOf, subjectsOf } from '../../utils/validate';
import { Request, Response } from 'express';
import {
    createStudent,
    getAllStudents,
    getStudentById,
    updateStudent,
    deleteStudent,
    getRemovedStudents,
    getStudentAnalytics,
} from './students.service';
import { enrollExisting, findDossiers } from './dossier.service';
import { sendSuccess, sendError } from '../../utils/response';
import { AuthRequest } from '../../middlewares/auth.middleware';

export const match = async (req: Request, res: Response): Promise<void> => {
    try {
        const text = (v: unknown) => (typeof v === 'string' ? v : undefined);
        const { name, surname, phone, parentPhone, cin } = req.query;
        sendSuccess(res, await findDossiers({ name: text(name), surname: text(surname), phone: text(phone), parentPhone: text(parentPhone), cin: text(cin) }));
    } catch (error: any) {
        sendError(res, error.message, 'Failed to search the students', 500);
    }
};

export const enroll = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { department, subjects, pack, inscriptionFee, amountPaid } = req.body;
        const fee = Number(inscriptionFee ?? 0), paid = Number(amountPaid ?? 0);
        if (!subjects || typeof subjects !== 'object' || Array.isArray(subjects) || !Number.isFinite(fee) || fee < 0 || !Number.isFinite(paid)) {
            sendError(res, 'Données invalides', 'Validation error', 400);
            return;
        }
        // Only what was filled in: an empty box does not erase the dossier
        const person: any = {};
        for (const k of ['name', 'surname', 'phone', 'address', 'birthPlace', 'parentName', 'parentPhone', 'parentRelation', 'schoolLevel', 'currentSchool', 'photo']) {
            if (typeof req.body[k] === 'string' && req.body[k].trim()) person[k] = req.body[k];
        }
        if (person.parentName) person.fatherName = person.parentName;
        if (person.schoolLevel) person.schoolYear = ['PRIMAIRE', 'COLLEGE', 'LYCEE'].includes(person.schoolLevel) ? req.body.schoolYear || null : null;
        const result = await enrollExisting(req.params.id, {
            department: department === 'COMMUNICATION' ? 'COMMUNICATION' : 'SOUTIEN',
            subjects, pack: pack === true, inscriptionFee: fee, amountPaid: paid, person, by: req.user?.name,
        });
        sendSuccess(res, result, 'Dossier modifié', 200);
    } catch (error: any) {
        sendError(res, error.message, error.message, 400);
    }
};

export const create = async (req: Request, res: Response): Promise<void> => {
    try {
        const {
            name, surname, phone, email, cin, address, birthDate,
            birthPlace, fatherName, motherName, schoolLevel, schoolYear, currentSchool, subjects, photo,
            parentName, parentPhone, parentRelation
        } = req.body;

        // Validate required fields
        if (!name || !surname) {
            sendError(res, 'Name and surname are required', 'Validation error', 400);
            return;
        }

        // One person = one dossier: the forms then offer to complete the existing one
        const [known] = (await findDossiers({ name, surname, phone, parentPhone, cin })).filter(d => d.sure);
        if (known) {
            const who = `${known.name} ${known.surname === '.' ? '' : known.surname}`.trim();
            res.status(409).json({ success: false, error: `${who} a déjà un dossier`, message: `${who} a déjà un dossier (inscrit le ${known.createdAt.toLocaleDateString('fr-FR')}).`, existing: known });
            return;
        }

        const studentData: any = { name, surname };
        if (phone) studentData.phone = phone;
        if (email) studentData.email = email;
        if (cin) studentData.cin = cin;
        if (address) studentData.address = address;
        if (birthDate) studentData.birthDate = dateOf(birthDate);
        if (birthPlace) studentData.birthPlace = birthPlace;
        if (fatherName) studentData.fatherName = fatherName;
        if (motherName) studentData.motherName = motherName;
        if (schoolLevel) studentData.schoolLevel = schoolLevel;
        if (currentSchool) studentData.currentSchool = currentSchool;
        if (schoolYear) studentData.schoolYear = schoolYear;
        if (subjects) studentData.subjects = subjectsOf(subjects);
        if (photo) studentData.photo = photo;
        // 0 is a real fee: student already registered ("Déjà inscrit"), the registration is still recorded
        if (req.body.inscriptionFee !== undefined && req.body.inscriptionFee !== null) {
            const fee = Number(req.body.inscriptionFee);
            if (!Number.isFinite(fee) || fee < 0) {
                sendError(res, 'Invalid registration fee', "Frais d'inscription invalides", 400);
                return;
            }
            studentData.inscriptionFee = fee;
        }
        if (req.body.pack === true) studentData.pack = true;
        if (req.body.amountPaid) studentData.amountPaid = amountOf(req.body.amountPaid);
        if (req.body.department === 'COMMUNICATION') studentData.department = 'COMMUNICATION';
        if (parentName) studentData.parentName = parentName;
        if (parentPhone) studentData.parentPhone = parentPhone;
        if (parentRelation) studentData.parentRelation = parentRelation;

        const student = await createStudent(studentData);

        sendSuccess(res, student, 'Student created successfully', 201);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to create student', 400);
    }
};

export const getAll = async (req: Request, res: Response): Promise<void> => {
    try {
        const students = await getAllStudents();
        sendSuccess(res, students, 'Students retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve students', 500);
    }
};

export const getById = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const student = await getStudentById(id);
        sendSuccess(res, student, 'Student retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve student', 404);
    }
};

export const update = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const {
            name, surname, phone, email, cin, address, birthDate,
            birthPlace, fatherName, motherName, schoolLevel, schoolYear, currentSchool, subjects, photo,
            parentName, parentPhone, parentRelation
        } = req.body;

        const updateData: any = {};
        if (name) updateData.name = name;
        if (surname) updateData.surname = surname;
        if (phone !== undefined) updateData.phone = phone;
        if (email !== undefined) updateData.email = email;
        if (cin !== undefined) updateData.cin = cin;
        if (address !== undefined) updateData.address = address;
        if (birthDate) updateData.birthDate = dateOf(birthDate);
        if (birthPlace !== undefined) updateData.birthPlace = birthPlace;
        if (fatherName !== undefined) updateData.fatherName = fatherName;
        if (motherName !== undefined) updateData.motherName = motherName;
        if (schoolLevel !== undefined) updateData.schoolLevel = schoolLevel;
        if (currentSchool !== undefined) updateData.currentSchool = currentSchool;
        if (schoolYear !== undefined) updateData.schoolYear = schoolYear || null;
        // A class only exists for Primaire (CP…), Collège (1 ASC…) and Lycée (Tronc Commun…)
        if (schoolLevel !== undefined && !['PRIMAIRE', 'COLLEGE', 'LYCEE'].includes(schoolLevel)) updateData.schoolYear = null;
        if (subjects !== undefined) updateData.subjects = subjectsOf(subjects);
        if (photo !== undefined) updateData.photo = photo;
        if (parentName !== undefined) updateData.parentName = parentName;
        if (parentPhone !== undefined) updateData.parentPhone = parentPhone;
        if (parentRelation !== undefined) updateData.parentRelation = parentRelation;

        const student = await updateStudent(id, updateData);

        sendSuccess(res, student, 'Student updated successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to update student', 400);
    }
};

export const getRemoved = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        sendSuccess(res, await getRemovedStudents(), 'Removed students', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve removed students', 500);
    }
};

export const remove = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        if (req.user?.role === 'SECRETARY') {
            const student: any = await getStudentById(id);
            const soutien = student.inscriptions.some((i: any) => i.type === 'SOUTIEN') || Object.keys(student.subjects || {}).length > 0;
            if (soutien) {
                sendError(res, 'Permission denied', "Seul l'administrateur peut supprimer un élève du soutien", 403);
                return;
            }
        }
        const result = await deleteStudent(id, req.query.purge === 'true' && req.user?.role !== 'SECRETARY');
        sendSuccess(res, result, 'Student deleted successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to delete student', 404);
    }
};

export const getAnalytics = async (req: Request, res: Response): Promise<void> => {
    try {
        const analytics = await getStudentAnalytics();
        sendSuccess(res, analytics, 'Analytics retrieved successfully', 200);
    } catch (error: any) {
        sendError(res, error.message, 'Failed to retrieve analytics', 500);
    }
};
