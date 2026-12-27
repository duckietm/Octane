import { GetRoomEngine, RoomControllerLevel, RoomEngineTriggerWidgetEvent, RoomObjectVariable } from '@octane/renderer';
import { useRef, useState } from 'react';
import { GetRoomSession, IsAnyRoomController, IsOwnerOfFurniture } from '../../../../api';
import { clampStickieText } from '../../../../api/room/stickieText';
import { useOctaneEvent } from '../../../events';
import { useFurniRemovedEvent } from '../../engine';

/** The server refuses a second save of a note within 100 ms; a little more keeps two saves apart on a slow line too. */
const SAVE_INTERVAL_MS = 150;

interface StickieNote {
    objectId: number;
    category: number;
    color: string;
    text: string;
}

const NO_NOTE: StickieNote = { objectId: -1, category: -1, color: '0', text: '' };

const useFurnitureStickieWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [category, setCategory] = useState(-1);
    const [color, setColor] = useState('0');
    const [text, setText] = useState('');
    const [type, setType] = useState('');
    const [canModify, setCanModify] = useState(false);
    /** AIR: writing needs rights in the room only; the colours and the bin belong to the owners. */
    const [canWrite, setCanWrite] = useState(false);

    /** The open note as it was last edited: two edits in one click (leaving the text, picking a colour) build on each other. */
    const noteRef = useRef<StickieNote>(NO_NOTE);
    const unsavedRef = useRef<StickieNote[]>([]);
    const savedAtRef = useRef(0);
    const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const send = (note: StickieNote) => {
        savedAtRef.current = Date.now();
        GetRoomEngine().modifyRoomObjectData(note.objectId, note.category, note.color, note.text);
    };

    const sendUnsaved = () => {
        saveTimerRef.current = null;

        const note = unsavedRef.current.shift();

        if (!note) return;

        send(note);

        if (unsavedRef.current.length) saveTimerRef.current = setTimeout(sendUnsaved, SAVE_INTERVAL_MS);
    };

    /** Saves at once, or as soon as the server takes another save; what waits is sent as it was edited last, also after the note is closed. */
    const save = (change: Partial<StickieNote>) => {
        const note = { ...noteRef.current, ...change };

        noteRef.current = note;

        const wait = savedAtRef.current + SAVE_INTERVAL_MS - Date.now();

        if (wait <= 0 && saveTimerRef.current === null) {
            send(note);

            return;
        }

        unsavedRef.current = [...unsavedRef.current.filter((unsaved) => unsaved.objectId !== note.objectId), note];

        if (saveTimerRef.current === null) saveTimerRef.current = setTimeout(sendUnsaved, wait);
    };

    const dropUnsaved = (id: number) => {
        unsavedRef.current = unsavedRef.current.filter((unsaved) => unsaved.objectId !== id);
    };

    const onClose = () => {
        noteRef.current = NO_NOTE;
        setObjectId(-1);
        setCategory(-1);
        setColor('0');
        setText('');
        setType('');
        setCanModify(false);
        setCanWrite(false);
    };

    const updateColor = (newColor: string) => {
        if (newColor === noteRef.current.color) return;

        setColor(newColor);

        save({ color: newColor });
    };

    const updateText = (rawText: string) => {
        // A note over the server's limit is refused (and logged as a scripter), so the shown text never saved.
        const newText = clampStickieText(rawText);

        setText(newText);

        save({ text: newText });
    };

    const trash = () => {
        dropUnsaved(objectId);
        GetRoomEngine().deleteRoomObject(objectId, category);
    };

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(RoomEngineTriggerWidgetEvent.REQUEST_STICKIE, (event) => {
        const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

        if (!roomObject) return;

        const data = roomObject.model.getValue<string>(RoomObjectVariable.FURNITURE_ITEMDATA) ?? '';

        if (data.length < 6) return;

        let color: string = null;
        let text: string = null;

        if (data.indexOf(' ') > 0) {
            color = data.slice(0, data.indexOf(' '));
            text = data.slice(data.indexOf(' ') + 1, data.length);
        } else {
            color = data;
        }

        noteRef.current = { objectId: event.objectId, category: event.category, color: color || '0', text: text || '' };
        setObjectId(event.objectId);
        setCategory(event.category);
        setColor(color || '0');
        setText(text || '');
        setType(roomObject.type || 'post_it');
        const session = GetRoomSession();
        const isController = session.isRoomOwner || IsAnyRoomController() || IsOwnerOfFurniture(roomObject);

        setCanModify(isController);
        setCanWrite(isController || session.controllerLevel >= RoomControllerLevel.GUEST);
    });

    useFurniRemovedEvent(objectId !== -1 && category !== -1, (event) => {
        if (event.id !== objectId || event.category !== category) return;

        dropUnsaved(objectId);
        onClose();
    });

    return { objectId, color, text, type, canModify, canWrite, updateColor, updateText, trash, onClose };
};

export const useFurnitureStickieWidget = useFurnitureStickieWidgetState;
