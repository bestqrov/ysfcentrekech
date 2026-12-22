import api from '../api';

export interface Room {
    id: string;
    name: string;
    capacity: number;
    type: 'Classroom' | 'Lab' | 'Library' | 'Auditorium';
    status: 'active' | 'maintenance';
    equipments: string[];
}

export type RoomInput = Omit<Room, 'id'>;

export const roomsService = {
    getAll: async (): Promise<Room[]> => (await api.get('/rooms')).data.data || [],
    create: async (data: RoomInput): Promise<Room> => (await api.post('/rooms', data)).data.data,
    update: async (id: string, data: Partial<RoomInput>): Promise<Room> => (await api.put(`/rooms/${id}`, data)).data.data,
    remove: async (id: string): Promise<void> => { await api.delete(`/rooms/${id}`); },
};
