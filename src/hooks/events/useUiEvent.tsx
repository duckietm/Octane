import type { OctaneEvent } from '@octane/renderer';
import { UI_EVENT_DISPATCHER } from '../../api';
import { useEventDispatcher } from './useEventDispatcher';

export const useUiEvent = <T extends OctaneEvent>(type: string | string[], handler: (event: T) => void, enabled: boolean = true) =>
    useEventDispatcher<T>(type, UI_EVENT_DISPATCHER, handler, enabled);
