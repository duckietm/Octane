/* @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as explorer from '../../api/wired/variablesExplorer';
import type * as webApi from '../../api/wired/variablesWebApi';

vi.mock('../../api', async (orig) => {
    const actual = await orig<Record<string, unknown>>();
    const actualExplorer = await vi.importActual<typeof explorer>('../../api/wired/variablesExplorer');
    const actualWebApi = await vi.importActual<typeof webApi>('../../api/wired/variablesWebApi');

    return {
        ...actual,
        ...actualExplorer,
        ...actualWebApi,
        GetWebApiHotels: () => [{ name: 'Main hotel', url: 'https://main.example' }],
        localizeWithFallback: (_key: string, fallback: string, names?: string[], values?: string[]) =>
            (names ?? []).reduce((text, name, index) => text.replace(`%${name}%`, values?.[index] ?? ''), fallback)
    };
});

import { useHandheldStore } from '../../state/handheldStore';
import { VariablesExplorerBulkDeleteView } from './VariablesExplorerBulkDeleteView';
import { VariablesExplorerConnectView } from './VariablesExplorerConnectView';
import { VariablesExplorerMainView } from './VariablesExplorerMainView';

const phone = (active: boolean) => act(() => useHandheldStore.setState({ layout: { active, orientation: 'portrait' } as never }));

describe('Variables Explorer on a phone', () => {
    beforeEach(() => {
        if (!document.getElementById('draggable-windows-container')) {
            const container = document.createElement('div');

            container.id = 'draggable-windows-container';
            document.body.appendChild(container);
        }
        phone(true);
    });

    afterEach(() => {
        cleanup();
        phone(false);
    });

    it('asks for the typed name before clearing a variable, in a centred card', () => {
        const onConfirm = vi.fn();
        const onCancel = vi.fn();

        render(<VariablesExplorerBulkDeleteView busy={false} variableName="score" onCancel={onCancel} onConfirm={onConfirm} />);

        const card = screen.getByTestId('explorer-bulk-delete-card');
        const remove = screen.getByTestId('explorer-bulk-delete');

        expect(remove).toBeDisabled();
        fireEvent.change(within(card).getByRole('textbox', { name: 'Variable name' }), { target: { value: 'score' } });
        expect(remove).not.toBeDisabled();
        fireEvent.click(remove);
        expect(onConfirm).toHaveBeenCalledTimes(1);

        fireEvent.click(within(card).getByRole('button', { name: 'Cancel' }));
        expect(onCancel).toHaveBeenCalled();
    });

    it('checks the connect form as the desktop does', () => {
        const onConnected = vi.fn();

        render(<VariablesExplorerConnectView prefill={null} onClose={vi.fn()} onConnected={onConnected} />);

        expect(document.querySelector('.octane-explorer-phone')).not.toBeNull();
        fireEvent.click(screen.getByTestId('explorer-open'));
        expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
        expect(onConnected).not.toHaveBeenCalled();
    });

    it('drives the variable type from the explorer, and clears through the bulk delete card', () => {
        const onDisconnect = vi.fn();

        render(
            <VariablesExplorerMainView
                connection={{ hotelUrl: 'https://main.example', roomId: 1234, readKey: 'r'.repeat(43), writeKey: 'w'.repeat(43) }}
                initialVariables={[
                    { name: 'score', scope: 'user', hasValue: true, textConnected: false },
                    { name: 'height', scope: 'furni', hasValue: true, textConnected: false }
                ]}
                onClose={vi.fn()}
                onDisconnect={onDisconnect}
            />
        );

        expect(screen.getByTestId('explorer-connection')).toHaveTextContent('Main hotel · Room 1234');
        expect(screen.getByText('score')).toBeInTheDocument();
        expect(screen.queryByText('height')).toBeNull();

        // The type chips are the explorer's own state, not the creator tools'.
        fireEvent.click(screen.getByTestId('wired-choice-furni'));
        expect(screen.getByText('height')).toBeInTheDocument();
        expect(screen.queryByText('score')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
        expect(onDisconnect).toHaveBeenCalledTimes(1);
    });

    it('leaves the desktop windows as they are off the phone', () => {
        phone(false);
        render(<VariablesExplorerBulkDeleteView busy={false} variableName="score" onCancel={vi.fn()} onConfirm={vi.fn()} />);

        expect(screen.queryByTestId('explorer-bulk-delete-card')).toBeNull();
        expect(document.querySelector('.octane-variables-explorer-window')).not.toBeNull();
    });
});
