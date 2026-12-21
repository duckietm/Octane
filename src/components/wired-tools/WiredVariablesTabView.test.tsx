import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ButtonHTMLAttributes, PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

vi.mock('../../common', () => ({
    Button: ({ children, ...props }: PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>>) => (
        <button type="button" {...props}>
            {children}
        </button>
    ),
    Text: ({ children }: PropsWithChildren) => <span>{children}</span>
}));

vi.mock('./WiredCreatorTools.constants', () => ({
    VARIABLES_ELEMENTS: []
}));

const uiState = {
    variablesType: 'user',
    setVariablesType: vi.fn(),
    isVariableHighlightActive: false,
    setIsVariableHighlightActive: vi.fn()
};

vi.mock('./wiredCreatorToolsUiStore', () => ({
    useWiredCreatorToolsUiStore: (selector: (state: typeof uiState) => unknown) => selector(uiState)
}));

import { WiredVariablesTabView } from './WiredVariablesTabView';

const renderTab = (overrides: Partial<Parameters<typeof WiredVariablesTabView>[0]> = {}) =>
    render(
        <WiredVariablesTabView
            variablePickerDefinitions={[]}
            selectedVariableDefinition={null}
            onPickVariable={vi.fn()}
            canVariableHighlight={false}
            variableManageCanOpen={false}
            onOpenManagePanel={vi.fn()}
            arrayInspectorCanOpen={false}
            onOpenArrayInspector={vi.fn()}
            canVariableClear={false}
            onClearVariable={vi.fn()}
            selectedVariableProperties={[]}
            selectedVariableTextValues={[]}
            {...overrides}
        />
    );

describe('WiredVariablesTabView', () => {
    afterEach(cleanup);

    it('offers a clear button next to manage, disabled until a variable of yours is picked', () => {
        renderTab();

        const clear = screen.getByRole('button', { name: 'Clear this variable' });
        expect(clear).toBeDisabled();
    });

    it('asks the parent to clear the picked variable from every holder', () => {
        const onClearVariable = vi.fn();

        renderTab({ canVariableClear: true, onClearVariable });

        fireEvent.click(screen.getByRole('button', { name: 'Clear this variable' }));

        expect(onClearVariable).toHaveBeenCalledTimes(1);
    });

    it('can be driven from outside the creator tools store, as the web api explorer does', () => {
        const onVariablesTypeChange = vi.fn();

        renderTab({
            variablesType: 'global',
            onVariablesTypeChange,
            variableElements: [
                { key: 'user', label: 'User', icon: '' },
                { key: 'global', label: 'Global', icon: '' }
            ],
            showHighlight: false,
            showArrayInspector: false
        });

        expect(screen.queryByRole('button', { name: 'Highlight' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Contents' })).toBeNull();

        fireEvent.click(screen.getByLabelText('User'));

        expect(onVariablesTypeChange).toHaveBeenCalledWith('user');
        expect(uiState.setVariablesType).not.toHaveBeenCalled();
    });

    it('offers the web api explorer when the creator tools pass an opener', () => {
        const onOpenWebApiExplorer = vi.fn();

        renderTab({ onOpenWebApiExplorer });
        fireEvent.click(screen.getByRole('button', { name: 'Web API explorer' }));

        expect(onOpenWebApiExplorer).toHaveBeenCalledTimes(1);
    });
});
