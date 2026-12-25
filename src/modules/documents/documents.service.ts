import prisma from '../../config/database';
import { notArchived } from '../../utils/archived';

export const getStudentsForDocuments = async () => {
    const students = await prisma.student.findMany({
        where: notArchived,
        include: {
            inscriptions: {
                orderBy: {
                    date: 'desc'
                }
            },
            payments: {
                orderBy: {
                    date: 'desc'
                }
            },
            // Mensualités, so the Fiche de Suivi can fill each month from what
            // was actually paid for it (not from the date money came in).
            monthlyTuitions: {
                where: { amountPaid: { gt: 0 } },
                orderBy: [{ month: 'asc' }, { subjectLabel: 'asc' }]
            }
        },
        orderBy: {
            createdAt: 'desc'
        }
    });

    return students;
};

export const getStudentDocument = async (studentId: string) => {
    const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: {
            inscriptions: {
                orderBy: {
                    date: 'desc'
                }
            },
            payments: {
                orderBy: {
                    date: 'desc'
                }
            },
            // Mensualités, so the Fiche de Suivi can fill each month from what
            // was actually paid for it (not from the date money came in).
            monthlyTuitions: {
                where: { amountPaid: { gt: 0 } },
                orderBy: [{ month: 'asc' }, { subjectLabel: 'asc' }]
            }
        }
    });

    if (!student) {
        throw new Error('Student not found');
    }

    return student;
};
