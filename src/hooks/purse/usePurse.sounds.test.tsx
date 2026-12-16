/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    sounds: [] as string[],
    handlers: new Map<unknown, (event: unknown) => void>()
}));

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    PlaySound: (name: string) => h.sounds.push(name),
    SendMessageComposer: () => {},
    GetRenamedSwitch: () => true
}));
vi.mock('@octane/renderer', async (importOriginal) => {
    class Composer {}

    return {
        ...(await importOriginal<object>()),
        ActivityPointNotificationMessageEvent: class {},
        UserCreditsEvent: class {},
        UserCurrencyComposer: Composer,
        UserCurrencyEvent: class {},
        UserSubscriptionComposer: Composer,
        UserSubscriptionEvent: class {},
        UserSubscriptionParser: class {}
    };
});
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => h.handlers.set(type, handler)
}));
vi.mock('@/state/useSharedHook', () => ({
    registerSharedHook: () => {},
    useSharedHook: (hook: () => unknown) => hook(),
    createSharedFieldsHook: (hook: () => unknown) => () => hook()
}));

import { ActivityPointNotificationMessageEvent, UserCreditsEvent } from '@octane/renderer';
import { SoundNames } from '../../api';
import { usePurse } from './usePurse';

const emit = (type: unknown, parser: object) => act(() => h.handlers.get(type)?.({ getParser: () => parser }));

describe('usePurse sounds', () => {
    afterEach(() => {
        h.sounds.length = 0;
        h.handlers.clear();
    });

    it('plays each purse sound once under StrictMode', () => {
        renderHook(() => usePurse(), { wrapper: StrictMode });

        emit(UserCreditsEvent, { credits: '120' });
        emit(UserCreditsEvent, { credits: '120' });
        emit(ActivityPointNotificationMessageEvent, { type: 0, amount: 30 });

        // One credits sound (the second message changes nothing) and one duckets sound.
        expect(h.sounds).toEqual([SoundNames.CREDITS, SoundNames.DUCKETS]);
    });
});
