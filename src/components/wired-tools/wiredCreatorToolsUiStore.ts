import { createOctaneStore } from '../../state/createOctaneStore';
import { createEmptyMonitorSnapshot } from './WiredCreatorTools.helpers';
import type {
    InspectionElementType,
    InspectionFurniSelection,
    InspectionUserSelection,
    ManagedHolder,
    ManagedVariable,
    MonitorSnapshot,
    VariableHighlightOverlay,
    VariablesElementType,
    WiredToolsTab
} from './WiredCreatorTools.types';

type MonitorSeverityFilter = 'ALL' | 'ERROR' | 'WARNING';
type Updater<T> = T | ((prev: T) => T);

const apply = <T>(prev: T, next: Updater<T>): T => (typeof next === 'function' ? (next as (p: T) => T)(prev) : next);

interface WiredCreatorToolsUiState {
    isVisible: boolean;
    activeTab: WiredToolsTab;
    inspectionType: InspectionElementType;
    variablesType: VariablesElementType;

    isMonitorHistoryOpen: boolean;
    isMonitorInfoOpen: boolean;
    isArrayInspectorOpen: boolean;
    isSelfDonationOpen: boolean;

    monitorHistorySeverityFilter: MonitorSeverityFilter;
    monitorHistoryTypeFilter: string;

    /**
     * Latest snapshot pushed by the server through `WiredMonitorDataEvent`.
     * Held in the store (rather than `useState`) so it survives remount
     * — e.g. closing and reopening the panel between two server pushes
     * keeps the last-known stats visible instead of flashing back to the
     * empty snapshot.
     */
    monitorSnapshot: MonitorSnapshot;

    /** What the inspection tab looks at: the furni or the user picked in the room, of the chosen type only. */
    selectedFurni: InspectionFurniSelection | null;
    selectedUser: InspectionUserSelection | null;
    /** "Keep selected": a click in the room does not change what is inspected. */
    keepSelected: boolean;

    /**
     * Variable highlight feature: the toggle UI flag (`isActive`) plus
     * the computed screen-space overlays the parent's effect populates
     * from `WiredSelectionVisualizer` + `GetRoomObjectScreenLocation`.
     * Stored together so a panel close/reopen cycle keeps the active
     * highlight visible instead of re-toggling from scratch.
     */
    isVariableHighlightActive: boolean;
    variableHighlightOverlays: VariableHighlightOverlay[];

    /** The variable shown in the Variables tab per type; empty until the catalogue picks the first one. */
    selectedVariableKeys: Record<VariablesElementType, string>;

    /** The room log window, and how often it was asked for: each request loads page 1 again and raises it. */
    isRoomLogsOpen: boolean;
    roomLogsRequest: number;

    /** The variable the "Variable Management" window lists; it stays when the menu shows another one or closes. */
    managedVariable: ManagedVariable | null;
    managedVariableRequest: number;

    /** The holder the detail window shows, with the variable it was opened from. */
    managedHolder: ManagedHolder | null;
    managedHolderRequest: number;

    setIsVisible: (next: Updater<boolean>) => void;
    setActiveTab: (next: WiredToolsTab) => void;
    setInspectionType: (next: InspectionElementType) => void;
    setVariablesType: (next: VariablesElementType) => void;

    setIsMonitorHistoryOpen: (next: boolean) => void;
    setIsMonitorInfoOpen: (next: boolean) => void;
    setIsArrayInspectorOpen: (next: boolean) => void;
    openRoomLogs: () => void;
    closeRoomLogs: () => void;
    openManagedVariable: (next: ManagedVariable) => void;
    closeManagedVariable: () => void;
    openManagedHolder: (next: ManagedHolder) => void;
    closeManagedHolder: () => void;
    /** The room was left: the menu and every window of it close, and nothing of the room is kept. */
    leaveRoom: () => void;
    setIsSelfDonationOpen: (next: boolean) => void;

    setMonitorHistorySeverityFilter: (next: MonitorSeverityFilter) => void;
    setMonitorHistoryTypeFilter: (next: string) => void;

    setMonitorSnapshot: (next: MonitorSnapshot) => void;
    /** AIR's room stats packet (1891) arrives on its own; it replaces only `monitorSnapshot.roomStats`. */
    setMonitorRoomStats: (next: MonitorSnapshot['roomStats']) => void;
    /** AIR's error list (15) arrives on its own; it replaces only `monitorSnapshot.errors`. */
    setMonitorErrorLogs: (next: MonitorSnapshot['errors']) => void;
    resetMonitorSnapshot: () => void;

    setSelectedFurni: (next: InspectionFurniSelection | null) => void;
    setSelectedUser: (next: InspectionUserSelection | null) => void;
    setKeepSelected: (next: boolean) => void;

    setIsVariableHighlightActive: (next: Updater<boolean>) => void;
    setVariableHighlightOverlays: (next: VariableHighlightOverlay[]) => void;

    setSelectedVariableKeys: (next: Updater<Record<VariablesElementType, string>>) => void;
}

export const useWiredCreatorToolsUiStore = createOctaneStore<WiredCreatorToolsUiState>()((set) => ({
    isVisible: false,
    activeTab: 'monitor',
    inspectionType: 'furni',
    variablesType: 'furni',

    isMonitorHistoryOpen: false,
    isMonitorInfoOpen: false,
    isArrayInspectorOpen: false,
    isRoomLogsOpen: false,
    isSelfDonationOpen: false,

    monitorHistorySeverityFilter: 'ALL',
    monitorHistoryTypeFilter: 'ALL',

    monitorSnapshot: createEmptyMonitorSnapshot(),

    selectedFurni: null,
    selectedUser: null,
    keepSelected: false,

    isVariableHighlightActive: false,
    variableHighlightOverlays: [],

    selectedVariableKeys: { furni: '', user: '', global: '', context: '' },

    roomLogsRequest: 0,
    managedVariable: null,
    managedVariableRequest: 0,
    managedHolder: null,
    managedHolderRequest: 0,

    setIsVisible: (next) => set((state) => ({ isVisible: apply(state.isVisible, next) })),
    setActiveTab: (next) => set({ activeTab: next }),
    setInspectionType: (next) => set((state) => (state.inspectionType === next ? {} : { inspectionType: next, selectedFurni: null, selectedUser: null })),
    setVariablesType: (next) => set({ variablesType: next }),

    setIsMonitorHistoryOpen: (next) => set({ isMonitorHistoryOpen: next }),
    setIsMonitorInfoOpen: (next) => set({ isMonitorInfoOpen: next }),
    setIsArrayInspectorOpen: (next) => set({ isArrayInspectorOpen: next }),
    openRoomLogs: () => set((state) => ({ isRoomLogsOpen: true, roomLogsRequest: state.roomLogsRequest + 1 })),
    closeRoomLogs: () => set({ isRoomLogsOpen: false }),
    openManagedVariable: (next) => set((state) => ({ managedVariable: next, managedVariableRequest: state.managedVariableRequest + 1 })),
    closeManagedVariable: () => set({ managedVariable: null }),
    openManagedHolder: (next) => set((state) => ({ managedHolder: next, managedHolderRequest: state.managedHolderRequest + 1 })),
    closeManagedHolder: () => set({ managedHolder: null }),
    leaveRoom: () =>
        set({
            isVisible: false,
            isMonitorHistoryOpen: false,
            isMonitorInfoOpen: false,
            isArrayInspectorOpen: false,
            isRoomLogsOpen: false,
            isSelfDonationOpen: false,
            managedVariable: null,
            managedHolder: null,
            selectedFurni: null,
            selectedUser: null,
            keepSelected: false,
            isVariableHighlightActive: false,
            variableHighlightOverlays: [],
            monitorSnapshot: createEmptyMonitorSnapshot()
        }),
    setIsSelfDonationOpen: (next) => set({ isSelfDonationOpen: next }),

    setMonitorHistorySeverityFilter: (next) => set({ monitorHistorySeverityFilter: next }),
    setMonitorHistoryTypeFilter: (next) => set({ monitorHistoryTypeFilter: next }),

    // The monitor packet (5101) carries neither the room stats nor the error list, so a new snapshot keeps the last ones.
    setMonitorSnapshot: (next) =>
        set((state) => ({
            monitorSnapshot: {
                ...next,
                roomStats: next.roomStats ?? state.monitorSnapshot.roomStats,
                errors: next.errors?.length ? next.errors : state.monitorSnapshot.errors
            }
        })),
    setMonitorRoomStats: (next) => set((state) => ({ monitorSnapshot: { ...state.monitorSnapshot, roomStats: next } })),
    setMonitorErrorLogs: (next) => set((state) => ({ monitorSnapshot: { ...state.monitorSnapshot, errors: [...(next ?? [])] } })),
    resetMonitorSnapshot: () => set({ monitorSnapshot: createEmptyMonitorSnapshot() }),

    setSelectedFurni: (next) => set({ selectedFurni: next }),
    setSelectedUser: (next) => set({ selectedUser: next }),
    setKeepSelected: (next) => set({ keepSelected: next }),

    setIsVariableHighlightActive: (next) => set((state) => ({ isVariableHighlightActive: apply(state.isVariableHighlightActive, next) })),
    setVariableHighlightOverlays: (next) => set({ variableHighlightOverlays: next }),

    setSelectedVariableKeys: (next) => set((state) => ({ selectedVariableKeys: apply(state.selectedVariableKeys, next) }))
}));
