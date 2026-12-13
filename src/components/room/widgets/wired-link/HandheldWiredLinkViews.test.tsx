/* @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const actions = vi.hoisted(() => ({
    saveWiredLink: vi.fn(),
    clearWiredLinkConnection: vi.fn(),
    createWiredLinkNetwork: vi.fn(),
    requestWiredLinkConnections: vi.fn(),
    setWiredLinkReceiveLocal: vi.fn(),
    renameWiredLinkNetwork: vi.fn(),
    deleteWiredLinkNetwork: vi.fn(),
    visitWiredLinkRoom: vi.fn(),
    showConfirm: vi.fn()
}));

vi.mock('../../../../hooks/rooms/widgets/useWiredLinkActions', () => actions);
vi.mock('../../../../hooks', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    useNotificationActions: () => ({ showConfirm: actions.showConfirm })
}));

import { useWiredLinkStore } from '../../../../hooks/rooms/widgets/useWiredLinkState';
import { useHandheldStore } from '../../../../state/handheldStore';
import { WiredLinkConnectionsView } from './WiredLinkConnectionsView';
import { WiredLinkView } from './WiredLinkView';

const phone = (active: boolean) => act(() => useHandheldStore.setState({ layout: { active, orientation: 'portrait' } as never }));

describe('WIRED Link on a phone', () => {
    beforeEach(() => {
        for (const action of Object.values(actions)) action.mockReset();
        if (!document.getElementById('draggable-windows-container')) {
            const container = document.createElement('div');

            container.id = 'draggable-windows-container';
            document.body.appendChild(container);
        }
        useWiredLinkStore.setState({
            networks: [
                { id: 'a', name: 'Arcade', connectionCount: 3, linkedInCurrentRoom: true },
                { id: 'b', name: 'Quests', connectionCount: 1, linkedInCurrentRoom: false }
            ],
            selectedNetworkId: 'a',
            receiveLocal: true,
            status: null,
            connections: {
                networkId: 'a',
                loading: false,
                errorCode: 0,
                connections: [{ roomName: 'Arcade hall', roomId: 1234, furniId: 99001, receiveLocal: true }]
            }
        } as never);
        phone(true);
    });

    afterEach(() => {
        cleanup();
        phone(false);
    });

    it('lists the networks as cards with the desktop actions', () => {
        render(<WiredLinkView />);

        const [arcade, quests] = screen.getAllByTestId('wired-link-network');

        expect(within(arcade).getByText('Connected')).toBeInTheDocument();
        fireEvent.click(within(quests).getByRole('button', { name: 'Connect' }));
        expect(actions.saveWiredLink).toHaveBeenCalledWith('b', true);
        fireEvent.click(within(quests).getByRole('button', { name: 'Manage' }));
        expect(actions.requestWiredLinkConnections).toHaveBeenCalledWith('b');

        fireEvent.change(screen.getByRole('textbox', { name: 'New network:' }), { target: { value: 'Lobby' } });
        fireEvent.click(screen.getByTestId('wired-link-create'));
        expect(actions.createWiredLinkNetwork).toHaveBeenCalledWith('Lobby');

        fireEvent.click(screen.getByTestId('wired-link-clear'));
        expect(actions.clearWiredLinkConnection).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('checkbox'));
        expect(actions.setWiredLinkReceiveLocal).toHaveBeenCalledWith(false);
    });

    it("shows a network's rooms as a page with visit, rename and delete", () => {
        render(<WiredLinkConnectionsView />);

        const row = screen.getByTestId('wired-link-connection');

        expect(row).toHaveTextContent('Arcade hall');
        fireEvent.click(within(row).getByRole('button', { name: 'Visit' }));
        expect(actions.visitWiredLinkRoom).toHaveBeenCalledWith(1234);

        fireEvent.change(screen.getByRole('textbox', { name: 'Network name' }), { target: { value: 'Arcade 2' } });
        fireEvent.click(screen.getByTestId('wired-link-rename'));
        expect(actions.renameWiredLinkNetwork).toHaveBeenCalledWith('a', 'Arcade 2');

        fireEvent.click(screen.getByTestId('wired-link-delete'));
        expect(actions.showConfirm).toHaveBeenCalledTimes(1);
        actions.showConfirm.mock.calls[0][1]();
        expect(actions.deleteWiredLinkNetwork).toHaveBeenCalledWith('a');
    });

    it('keeps the desktop window off the phone', () => {
        phone(false);
        render(<WiredLinkView />);

        expect(screen.queryAllByTestId('wired-link-network')).toHaveLength(0);
        expect(document.querySelector('.octane-wired-link')).not.toBeNull();
    });
});
