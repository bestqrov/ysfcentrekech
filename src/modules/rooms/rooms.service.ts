import prisma from '../../config/database';

export interface RoomData {
    name?: string;
    capacity?: number;
    type?: string;
    status?: string;
    equipments?: string[];
}

const ROOM_TYPES = ['Classroom', 'Lab', 'Library', 'Auditorium'];
const ROOM_STATUSES = ['active', 'maintenance'];

// Keep only known fields with valid values
const clean = (data: any): RoomData => {
    const out: RoomData = {};
    if (typeof data.name === 'string') out.name = data.name.trim();
    if (data.capacity !== undefined) out.capacity = Math.max(0, parseInt(data.capacity, 10) || 0);
    if (ROOM_TYPES.includes(data.type)) out.type = data.type;
    if (ROOM_STATUSES.includes(data.status)) out.status = data.status;
    if (Array.isArray(data.equipments)) out.equipments = data.equipments.filter((e: any) => typeof e === 'string');
    return out;
};

export const getRooms = () => prisma.room.findMany({ orderBy: { name: 'asc' } });

export const createRoom = async (data: any) => {
    const room = clean(data);
    if (!room.name) throw new Error('Le nom de la salle est requis');
    return prisma.room.create({ data: { ...room, name: room.name, equipments: room.equipments || [] } });
};

export const updateRoom = async (id: string, data: any) => {
    const room = clean(data);
    if (room.name === '') throw new Error('Le nom de la salle est requis');
    return prisma.room.update({ where: { id }, data: room });
};

export const deleteRoom = (id: string) => prisma.room.delete({ where: { id } });
