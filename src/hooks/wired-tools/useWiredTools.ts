import { useSharedHookFields } from '@/state/useSharedHook';
import { useWiredToolsStore } from './useWiredToolsStore';

export type WiredToolsValue = ReturnType<typeof useWiredToolsStore>;

/**
 * The Wired tools store, state and actions together. Name the fields you read
 * (`useWiredTools('roomSettings')`) and the caller re-renders only when one of
 * them changes; without names it gets everything and re-renders on every change
 * (a variable value moving in the room included). `useWiredToolsState` and
 * `useWiredToolsActions` are the fixed read-only / imperative slices.
 */
export function useWiredTools(): WiredToolsValue;
export function useWiredTools<K extends keyof WiredToolsValue>(...keys: [K, ...K[]]): Pick<WiredToolsValue, K>;
export function useWiredTools<K extends keyof WiredToolsValue>(...keys: K[]): WiredToolsValue | Pick<WiredToolsValue, K> {
    return useSharedHookFields(useWiredToolsStore, keys);
}
