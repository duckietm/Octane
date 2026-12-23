/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultLeaderboardConfig } from '../../../../api/wired/WiredLeaderboard';
import { useWiredLeaderboardStore } from '../../../../hooks/wired/wiredLeaderboardStore';

vi.mock('../../../../api', () => ({
    AddAnimationTickerCallback: () => () => undefined,
    GetRoomTileScreenLocation: () => ({ x: 100, y: 100, scale: 1 }),
    GetUserProfile: vi.fn(),
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));
vi.mock('../../../../common', () => ({ LayoutAvatarImageView: () => null }));
vi.mock('../../../../hooks', async () => ({
    useRoom: () => ({ roomSession: { roomId: 1 } }),
    useWiredLeaderboardEvents: () => undefined,
    useWiredLeaderboardStore: (await import('../../../../hooks/wired/wiredLeaderboardStore')).useWiredLeaderboardStore
}));

import { WiredLeaderboardOverlayView } from './WiredLeaderboardOverlayView';

const store = () => useWiredLeaderboardStore.getState();
const descriptor = {
    overlayId: 3,
    revision: 1,
    title: 'Scores',
    description: '',
    columns: defaultLeaderboardConfig(1, 1).columns,
    choices: [
        { variableId: 'user:1', displayName: 'Old coins' },
        { variableId: 'user:2', displayName: 'Wins' }
    ],
    defaultVariableId: 'user:1',
    pageSizeOption: 0,
    tileX: 1,
    tileY: 1,
    offsetX: 0,
    altitude: 0
};
const draft = { ...defaultLeaderboardConfig(1, 1), title: 'Draft', offsetX: 0, altitude: 0 };
const pointer = (type: string, target: EventTarget, x: number, y: number, pointerId = 4) =>
    act(() => {
        const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y });

        Object.defineProperty(event, 'pointerId', { value: pointerId });
        Object.defineProperty(event, 'pointerType', { value: 'touch' });
        target.dispatchEvent(event);
    });

describe('WiredLeaderboardOverlayView while the box is edited', () => {
    beforeEach(() => act(() => store().clear()));
    afterEach(cleanup);

    it('the published board shows the names and variables of the editor as they change', () => {
        act(() => store().applySnapshot([descriptor as never]));
        render(<WiredLeaderboardOverlayView />);
        expect(screen.getByText('Scores: Old coins')).toBeInTheDocument();

        act(() => {
            store().beginEdit(3, draft);
            store().setEditChoices([
                { variableId: 'user:1', displayName: 'New coins' },
                { variableId: 'user:2', displayName: 'Wins' }
            ]);
        });
        expect(screen.getByText('Draft: New coins')).toBeInTheDocument();

        act(() => store().endEdit());
        expect(screen.getByText('Scores: Old coins')).toBeInTheDocument();
    });

    it('an unpublished board names its first variable and lists the others', () => {
        render(<WiredLeaderboardOverlayView />);
        act(() => {
            store().beginEdit(0, draft);
            store().setEditChoices([
                { variableId: 'user:1', displayName: 'Coins' },
                { variableId: 'user:2', displayName: 'Wins' }
            ]);
        });

        expect(screen.getByText('Draft: Coins')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Select variable:' }));
        expect(screen.getByRole('button', { name: 'Wins' })).toBeInTheDocument();
    });

    it('drags from anywhere on the board but its buttons, by touch too', () => {
        render(<WiredLeaderboardOverlayView />);
        act(() => store().beginEdit(0, draft));

        pointer('pointerdown', screen.getByText('No entries yet'), 0, 0);
        pointer('pointermove', window, 90, 90, 5);
        expect(store().editDraft).toMatchObject({ offsetX: 0, altitude: 0 });
        pointer('pointermove', window, 10, -6);
        expect(store().editDraft).toMatchObject({ offsetX: 10, altitude: 6 });
        pointer('pointerup', window, 10, -6);
        pointer('pointermove', window, 20, 0);
        expect(store().editDraft).toMatchObject({ offsetX: 10, altitude: 6 });

        pointer('pointerdown', screen.getByRole('button', { name: '>' }), 0, 0);
        pointer('pointermove', window, 9, 0);
        expect(store().editDraft).toMatchObject({ offsetX: 10, altitude: 6 });
    });
});
