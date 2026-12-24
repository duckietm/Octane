import { GetSessionDataManager } from '@octane/renderer';
import { GetAllowedCameraPhotoUrl } from '../camera/CameraPhotoUrl';
import type { IPhotoData } from '../room/widgets/IPhotoData';
import type { FurnitureItem } from './FurnitureItem';

/** A photo's stored data, or null when it is not valid JSON (a broken item must not stop the viewer). */
export const parsePhotoData = (data: string): IPhotoData | null => {
    if (!data) return null;

    try {
        const parsed = JSON.parse(data);

        return parsed && typeof parsed === 'object' ? (parsed as IPhotoData) : null;
    } catch {
        return null;
    }
};

/** A photo: a wall item whose picture comes from its own data (the furni data's external image). */
export const isPhotoItem = (item: Pick<FurnitureItem, 'isWallItem' | 'type'> | null): boolean =>
    !!item?.isWallItem && !!GetSessionDataManager()?.getWallItemData?.(item.type)?.isExternalImage;

/** The picture and the message of a photo in the inventory or a trade; empty for one without data. */
export const getInventoryPhoto = (item: Pick<FurnitureItem, 'stuffData'> | null): { url: string; message: string } => {
    const photo = parsePhotoData(item?.stuffData?.getLegacyString() ?? '');

    return {
        url: photo ? GetAllowedCameraPhotoUrl((photo.w ?? '').replace('_small.png', '.png')) : '',
        message: typeof photo?.m === 'string' ? photo.m.trim() : ''
    };
};
