/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FriendsRoomInviteView } from './FriendsListRoomInviteView';

const simpleAlert = vi.hoisted(() => vi.fn());

vi.mock('../../../../hooks', () => ({ useNotificationActions: () => ({ simpleAlert }) }));

describe('FriendsRoomInviteView', () => {
    afterEach(cleanup);

    it('sends with Enter, asks for a text first and holds 120 characters like AIR', () => {
        const sendRoomInvite = vi.fn();

        render(<FriendsRoomInviteView selectedFriendsIds={[1]} sendRoomInvite={sendRoomInvite} onCloseClick={vi.fn()} />);

        const field = screen.getByRole('textbox');

        expect(field).toHaveAttribute('maxlength', '120');

        fireEvent.keyDown(field, { key: 'Enter' });
        expect(simpleAlert).toHaveBeenCalledTimes(1);
        expect(sendRoomInvite).not.toHaveBeenCalled();

        fireEvent.change(field, { target: { value: 'come over' } });
        fireEvent.keyDown(field, { key: 'Enter' });
        expect(sendRoomInvite).toHaveBeenCalledWith('come over');
    });
});
