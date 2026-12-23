import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { SharedHookRegistry } from '@/state/useSharedHook';
import { useRoomWheelZoom } from './useRoomWheelZoom';

const Toggle = () => {
    const [enabled, setEnabled] = useRoomWheelZoom();

    return (
        <button type="button" onClick={() => setEnabled(!enabled)}>
            {enabled ? 'on' : 'off'}
        </button>
    );
};

const Reader = () => {
    const [enabled] = useRoomWheelZoom();

    return <output>{enabled ? 'zooms' : 'turns'}</output>;
};

describe('useRoomWheelZoom', () => {
    beforeEach(() => window.localStorage.clear());

    it('is off until the player turns it on, and every reader sees the choice', async () => {
        render(
            <SharedHookRegistry fallback={null}>
                <Toggle />
                <Reader />
            </SharedHookRegistry>
        );

        const button = await screen.findByRole('button');

        expect(button).toHaveTextContent('off');
        expect(screen.getByRole('status')).toHaveTextContent('turns');

        act(() => button.click());

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('zooms'));
        await waitFor(() => expect(window.localStorage.getItem('roomWheelZoom')).toContain('true'));
    });
});
