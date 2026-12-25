import { GetRoomEngine, RoomEngineTriggerWidgetEvent, RoomObjectCategory, RoomObjectVariable } from '@octane/renderer';
import { useState } from 'react';
import { getCameraPhotoCreatorId, type IPhotoData } from '../../../../api';
import { parsePhotoData } from '../../../../api/inventory/InventoryPhoto';
import { useOctaneEvent } from '../../../events';
import { useFurniAddedEvent, useFurniRemovedEvent } from '../../engine';
import { useRoom } from '../../useRoom';

export interface IPhotoCreator {
    id: number;
    name: string;
}

/**
 * Who took the photo. Official data names the creator (`n`, id `s`); our server stores the room id in `s`, so the id
 * comes from the file name (`<userId>_<ts>.png`) first. Photos from before the server stored the name have none: it is
 * then taken from the owner fields or the wall item's owner, when that is the same user.
 */
export const getPhotoCreator = (photo: IPhotoData, ownerId: number = 0, ownerName: string = ''): IPhotoCreator => {
    if (!photo) return { id: 0, name: '' };

    const fileCreatorId = getCameraPhotoCreatorId(photo.w);

    if (photo.n) return { id: fileCreatorId || Number(photo.s ?? photo.oi ?? 0) || 0, name: photo.n };

    const namedOwnerId = Number(photo.oi ?? 0) || 0;

    if (photo.o && namedOwnerId && (!fileCreatorId || fileCreatorId === namedOwnerId)) return { id: namedOwnerId, name: photo.o };

    const id = fileCreatorId || namedOwnerId;

    return { id, name: id && id === ownerId ? (ownerName ?? '') : '' };
};

/** Official: browsing goes through the wall items of the clicked item's type only, as they hang there now. */
const collectPhotos = (roomId: number, type: string, removedObjectId: number = -1) => {
    const datas: IPhotoData[] = [];
    const objectIds: number[] = [];

    for (const object of GetRoomEngine().getRoomObjects(roomId, RoomObjectCategory.WALL) ?? []) {
        if (object.type !== type || object.id === removedObjectId) continue;

        const data = parsePhotoData(object.model.getValue<string>(RoomObjectVariable.FURNITURE_DATA));

        if (!data) continue;

        datas.push(data);
        objectIds.push(object.id);
    }

    return { datas, objectIds };
};

const useFurnitureExternalImageWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [category, setCategory] = useState(-1);
    const [photoType, setPhotoType] = useState('');
    const [currentPhotoIndex, setCurrentPhotoIndex] = useState(-1);
    const [currentPhotos, setCurrentPhotos] = useState<IPhotoData[]>([]);
    // The wall item behind each photo, in the same order: report and remove act on the one shown.
    const [currentObjectIds, setCurrentObjectIds] = useState<number[]>([]);
    const { roomSession = null } = useRoom('roomSession');

    const onClose = () => {
        setObjectId(-1);
        setCategory(-1);
        setPhotoType('');
        setCurrentPhotoIndex(-1);
        setCurrentPhotos([]);
        setCurrentObjectIds([]);
    };

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(RoomEngineTriggerWidgetEvent.REQUEST_EXTERNAL_IMAGE, (event) => {
        const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

        if (!roomObject) return;

        const { datas, objectIds } = collectPhotos(roomSession?.roomId ?? event.roomId, roomObject.type);

        // The photo that was clicked: by its wall item first, then by its photo id.
        let index = objectIds.indexOf(event.objectId);

        if (index < 0) {
            const roomObjectPhotoData = parsePhotoData(roomObject.model.getValue<string>(RoomObjectVariable.FURNITURE_DATA));

            index = roomObjectPhotoData ? datas.findIndex((data) => data.u === roomObjectPhotoData.u) : -1;
        }

        // A clicked item without readable photo data has nothing to show.
        if (index < 0) {
            onClose();
            return;
        }

        setObjectId(event.objectId);
        setCategory(event.category);
        setPhotoType(roomObject.type);
        setCurrentPhotos(datas);
        setCurrentObjectIds(objectIds);
        setCurrentPhotoIndex(index);
    });

    const shownObjectId = currentObjectIds[currentPhotoIndex] ?? objectId;

    /** AIR rebuilds the list at every step: photos hung or taken down meanwhile count at once. */
    const showPhoto = (step: number, removedObjectId: number = -1) => {
        const { datas, objectIds } = collectPhotos(roomSession?.roomId ?? 0, photoType, removedObjectId);

        if (!datas.length) {
            onClose();
            return;
        }

        const index = objectIds.indexOf(shownObjectId);
        const start = index >= 0 ? index : Math.min(currentPhotoIndex, datas.length - 1);

        setCurrentPhotos(datas);
        setCurrentObjectIds(objectIds);
        setCurrentPhotoIndex((start + step + datas.length) % datas.length);
    };

    const isOpen = objectId !== -1 && category !== -1;

    useFurniAddedEvent(isOpen, (event) => {
        if (event.category === category) showPhoto(0);
    });

    useFurniRemovedEvent(isOpen, (event) => {
        if (event.category !== category) return;

        if (event.id === shownObjectId) onClose();
        else showPhoto(0, event.id);
    });

    return { objectId, currentPhotoIndex, browse: showPhoto, currentPhotos, currentObjectIds, onClose };
};

export const useFurnitureExternalImageWidget = useFurnitureExternalImageWidgetState;
