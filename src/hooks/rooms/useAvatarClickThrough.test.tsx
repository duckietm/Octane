import { GetRoomEngine } from '@octane/renderer';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SharedHookRegistry } from '@/state/useSharedHook';
import { useAvatarClickThrough } from './useAvatarClickThrough';

const engine = { avatarClickThrough: false };

const Toggle = () => {
    const [enabled, setEnabled] = useAvatarClickThrough();

    return (
        <button type="button" onClick={() => setEnabled(!enabled)}>
            {enabled ? 'on' : 'off'}
        </button>
    );
};

const mount = () =>
    render(
        <SharedHookRegistry fallback={null}>
            <Toggle />
        </SharedHookRegistry>
    );

describe('useAvatarClickThrough', () => {
    beforeEach(() => {
        engine.avatarClickThrough = false;
        vi.mocked(GetRoomEngine).mockReturnValue(engine as never);
    });

    it('is off until the player turns it on, and tells the room engine each time', async () => {
        mount();

        const button = await screen.findByRole('button');

        expect(button).toHaveTextContent('off');
        expect(engine.avatarClickThrough).toBe(false);

        act(() => button.click());

        await waitFor(() => expect(engine.avatarClickThrough).toBe(true));
        expect(screen.getByRole('button')).toHaveTextContent('on');

        act(() => screen.getByRole('button').click());

        await waitFor(() => expect(engine.avatarClickThrough).toBe(false));
    });
});
