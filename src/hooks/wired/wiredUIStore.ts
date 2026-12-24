import { GetRoomSessionManager, GetSessionDataManager } from '@octane/renderer';
import { onSessionReset } from '../../api/octane/session/SessionLifecycle';
import {
    type IWiredUIWindowData,
    isSupportedWiredUIType,
    isWiredUIDialogType,
    toWiredUIWindowData,
    WIRED_UI_TYPE,
    wiredUIInputFinishesLocally,
    wiredUIInputHidesLocally
} from '../../api/wired/WiredUI';
import { createOctaneStore } from '../../state/createOctaneStore';

/** The account's UI flag for "Skip custom window warnings" (AIR SessionDataManager.setWiredUIWarningIgnored). */
export const WIRED_UI_WARNING_IGNORED_FLAG = 4;

/** Walking out on the open warning keeps that room's windows away for a minute. */
const UNANSWERED_WARNING_BLOCK_MS = 60_000;

/** A player window of one UI furni (AIR keeps one dialog object per furniId and reuses it for later shows). */
export interface IWiredUIWindow {
    data: IWiredUIWindowData;
    visible: boolean;
    /** The input in flight (types 0-2 and 5 take one at a time), 0 for none. */
    pendingRequestId: number;
    /** Bumped on every show, so a view starts again from the new data (a cutscene back on its first page). */
    showCount: number;
}

export type WiredUIState = {
    /** The UI furni whose configuration was asked for (AIR pendingOpenId), -1 for none. */
    pendingOpenId: number;
    /** The UI furni whose save was sent (AIR pendingSaveId), -1 for none. */
    pendingSaveId: number;
    /** The configuration being edited, null while the editor is closed. */
    configuration: IWiredUIWindowData | null;
    /** Bumped on every configuration packet, so the editor starts again from what the server sent. */
    configurationGeneration: number;
    saving: boolean;
    /** A refused save, to be shown as `wired.ui.error.<code>`; 0 for none. */
    errorCode: number;
    windows: Record<number, IWiredUIWindow>;
    /** AIR sendInput's counter: one per client session, starting at 1, never reset by a room change. */
    requestCounter: number;
    /** The full input identifiers some trigger of the room listens to (wired environment). */
    listenedInputs: string[];
    /** The room has player-made windows (wired environment): the safety warning shows on entry. */
    hasCustomInputUI: boolean;
    safetyOpen: boolean;
    /** The safety warning was acknowledged in this session; it never shows again until the next session. */
    safetyAcknowledged: boolean;
    /** The room left with the warning still open, 0 for none, and until when its windows stay away. */
    blockedRoomId: number;
    blockedUntil: number;
};

export type WiredUIActions = {
    requestConfiguration(furniId: number): void;
    applyConfiguration(data: Partial<IWiredUIWindowData>): boolean;
    startSave(furniId: number): void;
    applyUpdateResult(furniId: number, errorCode: number): boolean;
    clearError(): void;
    closeConfiguration(): void;
    showWindow(data: Partial<IWiredUIWindowData>): boolean;
    closeWindow(furniId: number): void;
    /**
     * AIR sendInput up to the send: takes the next request id (even for a dropped input), refuses an input the window
     * cannot take, and finishes it locally when the server does not listen to it. Null when nothing may be sent.
     */
    beginInput(furniId: number, inputName: string): { requestId: number; local: boolean } | null;
    completeInput(furniId: number, requestId: number, accepted: boolean): void;
    applyEnvironment(listenedInputs: readonly string[], hasCustomInputUI: boolean): void;
    clearEnvironment(): void;
    requestSafety(): void;
    acknowledgeSafety(): void;
    /** Leaving the room: every window and the editor go, an unacknowledged warning closes (and comes back next time). */
    clearRoom(roomId?: number): void;
    /** A new client session: everything, the request counter and the acknowledgement too. */
    reset(): void;
};

const INITIAL_STATE: WiredUIState = {
    pendingOpenId: -1,
    pendingSaveId: -1,
    configuration: null,
    configurationGeneration: 0,
    saving: false,
    errorCode: 0,
    windows: {},
    requestCounter: 0,
    listenedInputs: [],
    hasCustomInputUI: false,
    safetyOpen: false,
    safetyAcknowledged: false,
    blockedRoomId: 0,
    blockedUntil: 0
};

const withWindow = (windows: Record<number, IWiredUIWindow>, furniId: number, window: IWiredUIWindow) => ({ ...windows, [furniId]: window });

const isRoomBlocked = (state: WiredUIState): boolean =>
    !!state.blockedRoomId && Date.now() < state.blockedUntil && GetRoomSessionManager()?.getSession?.(-1)?.roomId === state.blockedRoomId;

/** The official Wired UI (AIR WiredUIController): the configuration editor, the player windows and the safety warning. */
export const useWiredUIStore = createOctaneStore<WiredUIState & WiredUIActions>()((set, get) => ({
    ...INITIAL_STATE,

    requestConfiguration: (furniId) => set({ pendingOpenId: furniId }),

    // AIR onConfiguration: only the furni that was asked for opens, and it replaces the open editor.
    applyConfiguration: (source) => {
        const data = toWiredUIWindowData(source);
        const state = get();

        if (data.furniId !== state.pendingOpenId || !isSupportedWiredUIType(data.type)) return false;

        set({
            pendingOpenId: -1,
            pendingSaveId: -1,
            configuration: data,
            configurationGeneration: state.configurationGeneration + 1,
            saving: false,
            errorCode: 0
        });

        return true;
    },

    startSave: (furniId) => set({ pendingSaveId: furniId, saving: true, errorCode: 0 }),

    // AIR onUpdateResult: the saved (or still asked for) furni; success closes the editor, a failure shows its code.
    applyUpdateResult: (furniId, errorCode) => {
        const state = get();

        if (furniId !== state.pendingSaveId && furniId !== state.pendingOpenId) return false;

        if (!errorCode) set({ pendingSaveId: -1, pendingOpenId: -1, saving: false, configuration: null, errorCode: 0 });
        else set({ pendingSaveId: -1, pendingOpenId: -1, saving: false, errorCode });

        return true;
    },

    clearError: () => set({ errorCode: 0 }),

    closeConfiguration: () => set({ configuration: null, pendingSaveId: -1, saving: false }),

    // AIR onShow: unsupported types are dropped; every type but the keyboard brings up the safety warning.
    showWindow: (source) => {
        const data = toWiredUIWindowData(source);

        if (!isSupportedWiredUIType(data.type) || isRoomBlocked(get())) return false;

        set((state) => ({
            windows: withWindow(state.windows, data.furniId, {
                data,
                visible: true,
                pendingRequestId: 0,
                showCount: (state.windows[data.furniId]?.showCount ?? 0) + 1
            })
        }));

        if (data.type !== WIRED_UI_TYPE.KEYBOARD) get().requestSafety();

        return true;
    },

    closeWindow: (furniId) =>
        set((state) => {
            const window = state.windows[furniId];

            if (!window?.visible) return state;

            return { windows: withWindow(state.windows, furniId, { ...window, visible: false, pendingRequestId: 0 }) };
        }),

    beginInput: (furniId, inputName) => {
        const requestId = get().requestCounter + 1;

        set({ requestCounter: requestId });

        const state = get();
        const window = state.windows[furniId];

        if (!window?.visible) return null;

        const keyboard = window.data.type === WIRED_UI_TYPE.KEYBOARD;

        // AIR beginInput: dialogs and cutscenes take one input at a time; the keyboard streams freely.
        if (!keyboard && window.pendingRequestId) return null;

        const local = wiredUIInputFinishesLocally(window.data, inputName, state.listenedInputs);

        if (keyboard) return { requestId, local };

        if (local) {
            const hide = wiredUIInputHidesLocally(window.data.type, inputName);

            set({ windows: withWindow(state.windows, furniId, { ...window, pendingRequestId: 0, visible: hide ? false : window.visible }) });
        } else {
            set({ windows: withWindow(state.windows, furniId, { ...window, pendingRequestId: requestId }) });
        }

        return { requestId, local };
    },

    // AIR completeInput: dialogs unlock (the server closes them), a cutscene hides on acceptance, the keyboard ignores it.
    completeInput: (furniId, requestId, accepted) =>
        set((state) => {
            const window = state.windows[furniId];

            if (!window || window.pendingRequestId !== requestId || !requestId) return state;

            if (isWiredUIDialogType(window.data.type)) return { windows: withWindow(state.windows, furniId, { ...window, pendingRequestId: 0 }) };

            if (window.data.type === WIRED_UI_TYPE.CUTSCENE)
                return { windows: withWindow(state.windows, furniId, { ...window, pendingRequestId: 0, visible: accepted ? false : window.visible }) };

            return state;
        }),

    applyEnvironment: (listenedInputs, hasCustomInputUI) => {
        set({ listenedInputs: [...(listenedInputs ?? [])], hasCustomInputUI: !!hasCustomInputUI });

        if (hasCustomInputUI) get().requestSafety();
    },

    clearEnvironment: () => set({ listenedInputs: [], hasCustomInputUI: false }),

    requestSafety: () =>
        set((state) => {
            if (state.safetyAcknowledged || state.safetyOpen || isRoomBlocked(state)) return state;
            if ((GetSessionDataManager()?.uiFlags ?? 0) & WIRED_UI_WARNING_IGNORED_FLAG) return state;

            return { safetyOpen: true };
        }),

    acknowledgeSafety: () => set({ safetyOpen: false, safetyAcknowledged: true }),

    clearRoom: (roomId = 0) =>
        set((state) => ({
            ...(state.safetyOpen && roomId ? { blockedRoomId: roomId, blockedUntil: Date.now() + UNANSWERED_WARNING_BLOCK_MS } : {}),
            windows: {},
            configuration: null,
            pendingOpenId: -1,
            pendingSaveId: -1,
            saving: false,
            errorCode: 0,
            safetyOpen: false
        })),

    reset: () => set((state) => ({ ...INITIAL_STATE, configurationGeneration: state.configurationGeneration }))
}));

onSessionReset(() => useWiredUIStore.getState().reset());
