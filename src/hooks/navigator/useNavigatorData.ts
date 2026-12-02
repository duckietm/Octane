import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { useNavigatorStore } from './useNavigatorStore';

export const useNavigatorData = () => {
    return useSharedHook(useNavigatorStore, (state) => ({
        categories: state.categories,
        eventCategories: state.eventCategories,
        topLevelContext: state.topLevelContext,
        topLevelContexts: state.topLevelContexts,
        navigatorSearches: state.navigatorSearches,
        navigatorData: state.navigatorData,
        liftedRooms: state.liftedRooms
    }));
};

registerSharedHook(useNavigatorStore);
