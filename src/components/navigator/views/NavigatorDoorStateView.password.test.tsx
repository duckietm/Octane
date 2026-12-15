/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DoorStateType } from '../../../api';
import { NavigatorDoorStateView } from './NavigatorDoorStateView';

const { door } = vi.hoisted(() => ({ door: { snapshot: null as unknown } }));

vi.mock('../../../hooks', () => ({ useDoorState: () => ({ snapshot: door.snapshot, setSnapshot: vi.fn(), reset: vi.fn() }) }));
vi.mock('../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));

const passwordRoom = (roomId: number) => ({ state: DoorStateType.START_PASSWORD, roomInfo: { roomId, roomName: `Room ${roomId}` } });

describe('NavigatorDoorStateView password', () => {
    afterEach(cleanup);

    it('does not offer the password of one room to the next', () => {
        door.snapshot = passwordRoom(1);
        const { rerender } = render(<NavigatorDoorStateView />);
        const field = () => document.querySelector<HTMLInputElement>('input[type="password"]');

        fireEvent.change(field(), { target: { value: 'secret' } });
        expect(field().value).toBe('secret');

        door.snapshot = passwordRoom(2);
        rerender(<NavigatorDoorStateView />);

        expect(field().value).toBe('');
        expect(screen.getByText('Room 2')).toBeTruthy();
    });
});
