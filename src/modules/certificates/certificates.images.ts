import prisma from '../../config/database';

// Pictures printed next to the logo (flag, badge of a language or training…)
const MAX_IMAGES = 60;
const MAX_LENGTH = 900_000; // the browser already reduces them, see frontend/lib/certificateImages.ts

export const listImages = () => prisma.certificateImage.findMany({ orderBy: { createdAt: 'asc' } });

export const addImage = async (body: any) => {
    const name = String(body?.name ?? '').replace(/\s+/g, ' ').trim();
    if (!name) throw new Error("Le nom de l'image est requis");
    if (name.length > 40) throw new Error("Le nom de l'image est trop long (40 caractères maximum)");
    const data = body?.data;
    if (typeof data !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(data)) throw new Error('Image invalide (PNG, JPG ou WebP)');
    if (data.length > MAX_LENGTH) throw new Error('Image trop lourde');
    if ((await prisma.certificateImage.count({ where: { archived: false } })) >= MAX_IMAGES) throw new Error(`${MAX_IMAGES} images maximum. Supprimez-en d'abord.`);
    return prisma.certificateImage.create({ data: { name, data } });
};

// Kept, but no longer proposed, when a certificate needs it to be printed again
export const removeImage = async (id: string) => {
    if (!/^[0-9a-f]{24}$/.test(id) || !(await prisma.certificateImage.findUnique({ where: { id } }))) throw new Error('Image introuvable');
    if (await prisma.certificate.count({ where: { imageId: id } })) await prisma.certificateImage.update({ where: { id }, data: { archived: true } });
    else await prisma.certificateImage.delete({ where: { id } });
};

export const checkImageId = async (value: unknown): Promise<string | null> => {
    if (!value) return null;
    const id = String(value);
    if (!/^[0-9a-f]{24}$/.test(id) || !(await prisma.certificateImage.count({ where: { id, archived: false } }))) throw new Error('Image introuvable');
    return id;
};
