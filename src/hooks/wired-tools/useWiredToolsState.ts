import { useSharedHook } from '@/state/useSharedHook';
import { useWiredToolsStore } from './useWiredToolsStore';

/**
 * Read-only slice of the Wired tools store: account preferences,
 * room-settings flags, variable definitions / assignments, plus the
 * two derived 'should show X button' booleans.
 *
 * Components that only need to render Wired state subscribe through
 * this hook so it's easy to grep for read-only consumers vs. the
 * imperative ones (which use useWiredToolsActions).
 */
export const useWiredToolsState = () => {
    return useSharedHook(useWiredToolsStore, (state) => ({
        accountPreferences: state.accountPreferences,
        roomSettings: state.roomSettings,
        showInspectButton: state.showInspectButton,
        showToolbarButton: state.showToolbarButton,
        userVariableDefinitions: state.userVariableDefinitions,
        userVariableAssignments: state.userVariableAssignments,
        furniVariableDefinitions: state.furniVariableDefinitions,
        furniVariableAssignments: state.furniVariableAssignments,
        roomVariableDefinitions: state.roomVariableDefinitions,
        roomVariableAssignments: state.roomVariableAssignments,
        contextVariableDefinitions: state.contextVariableDefinitions,
        areUserVariablesLoaded: state.areUserVariablesLoaded
    }));
};
