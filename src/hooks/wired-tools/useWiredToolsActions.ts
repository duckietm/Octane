import { useSharedHook } from '@/state/useSharedHook';
import { useWiredToolsStore } from './useWiredToolsStore';

/**
 * Imperative slice of the Wired tools store: state-mutating actions
 * (assignXxx / removeXxx / updateXxx) plus the link-event openers
 * (openMonitor / openInspectionForFurni / openInspectionForUser) and
 * the persistence helpers (saveRoomSettings, updateAccountPreferences,
 * requestUserVariables).
 *
 * Stays separate from useWiredToolsState so components that only need
 * to trigger Wired actions don't have to pull in the full state shape.
 */
export const useWiredToolsActions = () => {
    return useSharedHook(useWiredToolsStore, (state) => ({
        updateAccountPreferences: state.updateAccountPreferences,
        setPlayTestMode: state.setPlayTestMode,
        togglePlayTestMode: state.togglePlayTestMode,
        updateWiredWhisperDisabled: state.updateWiredWhisperDisabled,
        saveRoomSettings: state.saveRoomSettings,
        saveRoomTimezone: state.saveRoomTimezone,
        reloadRoomWired: state.reloadRoomWired,
        rollbackRoomWired: state.rollbackRoomWired,
        requestUserVariables: state.requestUserVariables,
        assignUserVariable: state.assignUserVariable,
        removeUserVariable: state.removeUserVariable,
        updateUserVariableValue: state.updateUserVariableValue,
        assignFurniVariable: state.assignFurniVariable,
        removeFurniVariable: state.removeFurniVariable,
        clearVariableForAllHolders: state.clearVariableForAllHolders,
        updateFurniVariableValue: state.updateFurniVariableValue,
        updateRoomVariableValue: state.updateRoomVariableValue,
        openMonitor: state.openMonitor,
        openInspectionForFurni: state.openInspectionForFurni,
        openInspectionForUser: state.openInspectionForUser
    }));
};
