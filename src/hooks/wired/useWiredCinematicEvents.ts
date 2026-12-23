import {
    CinematicOperationsEvent,
    CinematicSpeechCompletedComposer,
    GetRoomEngine,
    RoomEngineEvent,
    RoomId,
    RoomSessionEvent,
    SkipCameraControlComposer
} from '@octane/renderer';
import { useEffect } from 'react';
import { RoomWidgetUpdateRoomObjectEvent } from '../../api';
import { SendMessageComposer } from '../../api/octane/SendMessageComposer';
import { GetRoomSession } from '../../api/octane/session/GetRoomSession';
import { CINEMATIC_CATEGORY, type CinematicEngineCall, type ICinematicApplyResult } from '../../api/wired/WiredCinematic';
import { useMessageEvent, useOctaneEvent, useUiEvent } from '../events';
import { useWiredCinematicStore } from './wiredCinematicStore';

/** The canvas the room view draws in; the cinematic camera drives it. */
const ROOM_CANVAS_ID = 1;

/** The room view exists (AIR initializeView): until then the operations wait. */
export const isCinematicViewReady = (roomId: number): boolean => {
    try {
        return !!GetRoomEngine()?.getRoomInstanceRenderingCanvas(roomId, ROOM_CANVAS_ID);
    } catch {
        return false;
    }
};

/** Is the speaker still there: a unit by its room index, a furni as a room object. */
export const cinematicSpeakerExists = (roomId: number, category: number, objectId: number): boolean => {
    try {
        if (category === CINEMATIC_CATEGORY.UNIT) return !!GetRoomSession()?.userDataManager?.getUserDataByIndex(objectId);

        return !!GetRoomEngine()?.getRoomObject(roomId, objectId, category);
    } catch {
        return false;
    }
};

/** Runs one room engine call of an operation. */
export const runCinematicEngineCall = (roomId: number, call: CinematicEngineCall): void => {
    const engine = GetRoomEngine();

    if (!engine) return;

    switch (call.kind) {
        case 'control':
            engine.setCinematicCameraControl(roomId, true);
            return;
        case 'permissions':
            engine.setCinematicCameraPermissions(roomId, call.permissions);
            return;
        case 'zoom':
            engine.zoomCinematicCamera(roomId, call.scale, call.durationMs);
            return;
        case 'stop':
            engine.stopCinematicCamera(roomId, call.zoomBackMs);
            return;
        case 'shake':
            engine.shakeCinematicCamera(roomId, call.strength, call.durationMs);
            return;
        case 'move':
            engine.moveCinematicCamera(roomId, call.x, call.y, call.z, call.durationMs, call.easing, call.targetCategory, call.targetId);
            return;
        case 'follow':
            engine.followCinematicObject(roomId, call.objectId, call.category);
            return;
    }
};

const runResult = (roomId: number, result: ICinematicApplyResult | null): void => {
    if (!result) return;

    for (const call of result.calls) runCinematicEngineCall(roomId, call);
    for (const completion of result.completions) SendMessageComposer(new CinematicSpeechCompletedComposer(roomId, completion.speechId, completion.result));
};

/** The skip button (AIR 628): no local release, the server answers with op 70. */
export const sendCinematicSkip = (): void => SendMessageComposer(new SkipCameraControlComposer());

/**
 * A bubble ended by Next (0), its time (1) or its speaker missing (2): 1992 once, never for a bubble already gone
 * (replaced or closed by wired).
 */
export const completeCinematicSpeech = (key: string, generation: number, result: number): boolean => {
    const state = useWiredCinematicStore.getState();
    const speechId = state.completeSpeech(key, generation);

    if (speechId === null) return false;

    SendMessageComposer(new CinematicSpeechCompletedComposer(state.roomId, speechId, result));

    return true;
};

const flushQueue = (): void => {
    const state = useWiredCinematicStore.getState();

    if (!state.queue.length || !isCinematicViewReady(state.roomId)) return;

    const roomId = state.roomId;

    runResult(
        roomId,
        state.flush(Date.now(), (category, objectId) => cinematicSpeakerExists(roomId, category, objectId))
    );
};

const resetRoom = (): void => {
    const state = useWiredCinematicStore.getState();

    // The room went away: its camera goes back at once (a no-op without the room).
    if (state.controlled && state.roomId >= 0) {
        try {
            GetRoomEngine()?.setCinematicCameraControl(state.roomId, false);
        } catch {
            // The engine may already be torn down: there is no camera to give back.
        }
    }

    state.reset();
};

/**
 * Feeds the cinematic store from the 848 packet (AIR CinematicCameraController): operations of the current room only,
 * queued until the room view exists, then applied in order with their engine calls. Speakers leaving cancel their
 * bubble; leaving the room clears everything. Mounted once with the room view.
 */
export const useWiredCinematicEvents = () => {
    const queued = useWiredCinematicStore((state) => state.queue.length > 0);

    useMessageEvent<CinematicOperationsEvent>(CinematicOperationsEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        const session = GetRoomSession();
        const roomId = parser.roomId;

        if (!session || session.roomId !== roomId) return;

        const result = useWiredCinematicStore
            .getState()
            .receive(roomId, parser.operations ?? [], isCinematicViewReady(roomId), Date.now(), (category, objectId) =>
                cinematicSpeakerExists(roomId, category, objectId)
            );

        runResult(roomId, result);
    });

    // Operations that came before the room view: tried again until it is there.
    useEffect(() => {
        if (!queued) return;

        flushQueue();

        const interval = window.setInterval(flushQueue, 100);

        return () => window.clearInterval(interval);
    }, [queued]);

    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.INITIALIZED, (event) => {
        if (!RoomId.isRoomPreviewerId(event.roomId)) flushQueue();
    });

    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.DISPOSED, (event) => {
        if (!RoomId.isRoomPreviewerId(event.roomId)) resetRoom();
    });

    useOctaneEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, () => resetRoom());

    useUiEvent<RoomWidgetUpdateRoomObjectEvent>([RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, RoomWidgetUpdateRoomObjectEvent.USER_REMOVED], (event) => {
        const state = useWiredCinematicStore.getState();

        if (event.roomId !== state.roomId) return;

        runResult(state.roomId, state.objectRemoved(event.category, event.id));
    });
};
