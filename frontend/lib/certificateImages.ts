import api from './api';
import type { Certificate } from './certificates';

export interface CertificateImage { id: string; name: string; data: string; archived: boolean }

export const imagesService = {
    list: async (): Promise<CertificateImage[]> => (await api.get('/certificates/images')).data.data || [],
    add: async (name: string, data: string): Promise<CertificateImage> => (await api.post('/certificates/images', { name, data })).data.data,
    remove: async (id: string) => { await api.delete(`/certificates/images/${id}`); },
};

// Certificates come with the id of their picture only
export const withImages = (list: Certificate[], images: CertificateImage[]): Certificate[] => list.map(c => ({ ...c, image: images.find(i => i.id === c.imageId)?.data }));

const SIDE = 640; // enough for 5 cm on paper

// Any picture the browser can read, reduced and without its empty transparent borders
export const readImage = async (file: File): Promise<string> => {
    if (!file.type.startsWith('image/')) throw new Error('Choisissez une image (PNG, JPG, WebP ou SVG)');
    if (file.size > 15 * 1024 * 1024) throw new Error('Image trop lourde (15 Mo maximum)');
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode().catch(() => { throw new Error("Impossible de lire cette image"); });
        const w = img.naturalWidth || SIDE, h = img.naturalHeight || SIDE;
        const scale = Math.min(1, SIDE / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const g = canvas.getContext('2d')!;
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, canvas.width, canvas.height);
        const { data } = g.getImageData(0, 0, canvas.width, canvas.height);
        let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
            if (data[(y * canvas.width + x) * 4 + 3] > 8) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
        }
        if (right < 0) throw new Error('Cette image est vide');
        const cut = document.createElement('canvas');
        cut.width = right - left + 1;
        cut.height = bottom - top + 1;
        cut.getContext('2d')!.drawImage(canvas, left, top, cut.width, cut.height, 0, 0, cut.width, cut.height);
        return cut.toDataURL('image/webp', 0.9); // a browser without WebP gives a PNG
    } finally {
        URL.revokeObjectURL(url);
    }
};
