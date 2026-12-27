import {
    FurnitureMannequinSaveLookComposer,
    FurnitureMannequinSaveNameComposer,
    FurnitureMultiStateComposer,
    GetAvatarRenderManager,
    GetRoomEngine,
    HabboClubLevelEnum,
    RoomEngineTriggerWidgetEvent,
    RoomObjectVariable
} from '@octane/renderer';
import { useState } from 'react';
import { MannequinUtilities, SendMessageComposer } from '../../../../api';
import { getSavableMannequinName } from '../../../../api/room/mannequinName';
import { useOctaneEvent } from '../../../events';
import { useFurniRemovedEvent } from '../../engine';

const useFurnitureMannequinWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [category, setCategory] = useState(-1);
    const [figure, setFigure] = useState(null);
    const [gender, setGender] = useState(null);
    const [clubLevel, setClubLevel] = useState(HabboClubLevelEnum.NO_CLUB);
    const [name, setName] = useState(null);
    const [savedName, setSavedName] = useState<string | null>(null);

    const onClose = () => {
        setObjectId(-1);
        setCategory(-1);
        setFigure(null);
        setGender(null);
        setName(null);
        setSavedName(null);
    };

    const saveFigure = () => {
        if (objectId === -1) return;

        SendMessageComposer(new FurnitureMannequinSaveLookComposer(objectId));

        onClose();
    };

    const wearFigure = () => {
        if (objectId === -1) return;

        SendMessageComposer(new FurnitureMultiStateComposer(objectId));

        onClose();
    };

    const saveName = () => {
        if (objectId === -1) return;

        // Every blur used to send the name, also unchanged or one the emulator throws away (under 3 or over 15).
        const savable = getSavableMannequinName(name);

        if (savable === null) {
            setName(savedName);

            return;
        }

        if (savable === savedName) return;

        SendMessageComposer(new FurnitureMannequinSaveNameComposer(objectId, savable));
        setSavedName(savable);
    };

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(RoomEngineTriggerWidgetEvent.REQUEST_MANNEQUIN, (event) => {
        const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

        if (!roomObject) return;

        const model = roomObject.model;
        const figure = model.getValue<string>(RoomObjectVariable.FURNITURE_MANNEQUIN_FIGURE) || null;
        const gender = model.getValue<string>(RoomObjectVariable.FURNITURE_MANNEQUIN_GENDER) || null;
        const figureContainer = GetAvatarRenderManager().createFigureContainer(figure);
        const figureClubLevel = GetAvatarRenderManager().getFigureClubLevel(figureContainer, gender, MannequinUtilities.MANNEQUIN_CLOTHING_PART_TYPES);

        setObjectId(event.objectId);
        setCategory(event.category);
        setFigure(figure);
        setGender(gender);
        setClubLevel(figureClubLevel);
        const currentName = model.getValue<string>(RoomObjectVariable.FURNITURE_MANNEQUIN_NAME) || null;

        setName(currentName);
        setSavedName(currentName);
    });

    useFurniRemovedEvent(objectId !== -1 && category !== -1, (event) => {
        if (event.id !== objectId || event.category !== category) return;

        onClose();
    });

    return { objectId, figure, gender, clubLevel, name, setName, saveFigure, wearFigure, saveName, onClose };
};

export const useFurnitureMannequinWidget = useFurnitureMannequinWidgetState;
