import {
    RoomEngineEvent,
    RoomId,
    RoomSessionEvent,
    WiredUICloseEvent,
    WiredUIConfigurationEvent,
    WiredUIData,
    WiredUIGetConfigurationComposer,
    WiredUIInputComposer,
    WiredUIInputResultEvent,
    WiredUIOpenConfigurationEvent,
    WiredUIShowEvent,
    WiredUIUpdateConfigurationComposer,
    WiredUIUpdateResultEvent
} from '@octane/renderer';
import { SendMessageComposer } from '../../api/octane/SendMessageComposer';
import { type IWiredUIWindowData, toWiredUIWindowData, WIRED_UI_TYPE } from '../../api/wired/WiredUI';
import { useMessageEvent, useOctaneEvent } from '../events';
import { useWiredUIStore } from './wiredUIStore';

/** AIR sendInput: sends the input when the window may take it (value is always "" in AIR; reserved). */
export const sendWiredUIInput = (furniId: number, inputName: string, value = ''): boolean => {
    if (!inputName) return false;

    const begun = useWiredUIStore.getState().beginInput(furniId, inputName);

    if (!begun) return false;

    SendMessageComposer(new WiredUIInputComposer(furniId, begun.requestId, inputName, value));

    return true;
};

/** AIR saveConfiguration: sends the editor's draft as a WiredUIData (type 5 has no window group). */
export const saveWiredUIConfiguration = (draft: IWiredUIWindowData): void => {
    const state = useWiredUIStore.getState();

    if (state.saving || !state.configuration || state.configuration.furniId !== draft.furniId) return;

    const plain = toWiredUIWindowData(draft);
    const data = Object.assign(new WiredUIData(), plain, {
        windowGroup: plain.type === WIRED_UI_TYPE.CUTSCENE ? '' : plain.windowGroup,
        options: plain.options.map((option) => ({ ...option })),
        keys: [...plain.keys]
    });

    state.startSave(draft.furniId);
    SendMessageComposer(new WiredUIUpdateConfigurationComposer(data));
};

/** Feeds the Wired UI store from its packets and clears it with the room (AIR WiredUIController). */
export const useWiredUIEvents = () => {
    useMessageEvent<WiredUIOpenConfigurationEvent>(WiredUIOpenConfigurationEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        useWiredUIStore.getState().requestConfiguration(parser.furniId);
        SendMessageComposer(new WiredUIGetConfigurationComposer(parser.furniId));
    });

    useMessageEvent<WiredUIConfigurationEvent>(WiredUIConfigurationEvent, (event) => {
        const data = event.getParser()?.data;

        if (data) useWiredUIStore.getState().applyConfiguration(data);
    });

    useMessageEvent<WiredUIUpdateResultEvent>(WiredUIUpdateResultEvent, (event) => {
        const parser = event.getParser();

        if (parser) useWiredUIStore.getState().applyUpdateResult(parser.furniId, parser.errorCode);
    });

    useMessageEvent<WiredUIShowEvent>(WiredUIShowEvent, (event) => {
        const data = event.getParser()?.data;

        if (data) useWiredUIStore.getState().showWindow(data);
    });

    useMessageEvent<WiredUICloseEvent>(WiredUICloseEvent, (event) => {
        const parser = event.getParser();

        if (parser) useWiredUIStore.getState().closeWindow(parser.furniId);
    });

    useMessageEvent<WiredUIInputResultEvent>(WiredUIInputResultEvent, (event) => {
        const parser = event.getParser();

        if (parser) useWiredUIStore.getState().completeInput(parser.furniId, parser.requestId, parser.result === 0);
    });

    // AIR clear() on leaving the room: every window and the editor go; the counter and the acknowledgement stay.
    useOctaneEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, (event) => useWiredUIStore.getState().clearRoom(event.session?.roomId));
    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.DISPOSED, (event) => {
        if (!RoomId.isRoomPreviewerId(event.roomId)) useWiredUIStore.getState().clearRoom(event.roomId);
    });
};
