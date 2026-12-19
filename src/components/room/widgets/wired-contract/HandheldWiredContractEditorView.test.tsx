/* @vitest-environment jsdom */
import type { IWiredContractContents } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectOption } from '../../../../test-utils/selectOption';

vi.mock('../../../../api', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    LocalizeText: (key: string, _params?: string[], replacements?: string[]) => (replacements?.length ? `${key}:${replacements.join(',')}` : key)
}));
vi.mock('../../../../common', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    OctaneCardView: ({ children }: PropsWithChildren) => <div data-testid="desktop-frame">{children}</div>,
    OctaneCardContentView: ({ children }: PropsWithChildren) => <div>{children}</div>,
    OctaneCardHeaderView: ({ headerText }: { headerText: string }) => <h1>{headerText}</h1>,
    LayoutFurniIconImageView: () => <span>furni icon</span>,
    LayoutFurniImageView: () => <span>furni image</span>
}));
vi.mock('../../../../common/native-text/NativeText', () => ({ NativeText: ({ text }: { text: string }) => <span>{text}</span> }));
vi.mock('../../../mod-tools/native/NativeSkin', () => ({ parseNativeSkin: () => ({}) }));
vi.mock('../../../mod-tools/native/NativeSkinView', () => ({ NativeSkinView: () => null }));

import { useHandheldStore } from '../../../../state/handheldStore';
import { WiredContractEditorView } from './WiredContractEditorView';
import { WiredContractElementEditorView } from './WiredContractElementEditorView';

const phone = (active: boolean) => act(() => useHandheldStore.setState({ layout: { active, orientation: 'portrait' } as never }));

const payment = (): IWiredContractContents => ({
    contractId: 42,
    contractType: 0,
    definition: { youGiveRule: [{ nodes: [{ type: 0, amount: 7, itemType: null }] }], youGetRule: null },
    paymentMode: 1,
    receiveText: 'A cookie',
    layoutType: 'generic',
    rewardCategory: 11,
    showDialog: false,
    rewardText: ''
});

const reward = (): IWiredContractContents => ({
    ...payment(),
    contractType: 2,
    definition: { youGiveRule: null, youGetRule: { nodes: [{ type: 0, amount: 5, itemType: null }] } }
});

const renderEditor = (contents: IWiredContractContents, onSave = vi.fn(), onClose = vi.fn(), canWrite = true) => {
    render(
        <WiredContractEditorView
            canWrite={canWrite}
            contents={contents}
            renderElementEditor={(_target, initial, apply, close) => (
                <div data-testid="element-editor">
                    <span>{initial ? 'edit' : 'add'}</span>
                    <button type="button" onClick={() => apply({ type: 0, amount: 3, itemType: null })}>
                        apply
                    </button>
                    <button type="button" onClick={close}>
                        close
                    </button>
                </div>
            )}
            saving={false}
            onClose={onClose}
            onSave={onSave}
        />
    );

    return { onSave, onClose };
};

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

describe('the wired contract editor on a phone', () => {
    it('is a sheet instead of the AIR frame, and saves the edited payment contract', () => {
        const { onSave } = renderEditor(payment());

        expect(screen.queryByTestId('desktop-frame')).toBeNull();
        expect(document.querySelector('.octane-handheld-staff-contract')).not.toBeNull();

        fireEvent.change(screen.getByRole('textbox', { name: 'wiredcontracts.payment_contract.receive_text' }), { target: { value: 'Two cookies' } });
        selectOption(screen.getByRole('combobox', { name: 'wiredcontracts.payment_contract.layout_type' }), 'wiredcontracts.payment_contract.layout_type.1');
        fireEvent.click(screen.getByRole('radio', { name: 'wiredcontracts.payment_contract.mode.0' }));

        expect(screen.getByRole('button', { name: 'wiredcontracts.payment_add_more' }).closest('fieldset')).toBeDisabled();

        fireEvent.click(screen.getByTestId('wired-contract-ready'));
        expect(onSave).toHaveBeenCalledWith({ ...payment(), paymentMode: 0, receiveText: 'Two cookies', layoutType: 'games' });
    });

    it('adds and removes rules and elements, and opens the element editor', () => {
        const { onSave } = renderEditor(payment());

        fireEvent.click(screen.getByRole('button', { name: 'wiredcontracts.payment_add_more' }));
        expect(screen.getAllByTestId('wired-contract-rule')).toHaveLength(2);
        fireEvent.click(within(screen.getAllByTestId('wired-contract-rule')[1]).getByRole('button', { name: 'wiredcontracts.payment_rule:' }));
        expect(screen.getAllByTestId('wired-contract-rule')).toHaveLength(1);

        const rule = screen.getByTestId('wired-contract-rule');
        expect(within(rule).getByText('7')).toBeInTheDocument();
        fireEvent.click(within(rule).getByRole('button', { name: 'wiredcontracts.add_element.title' }));
        expect(within(screen.getByTestId('element-editor')).getByText('add')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'apply' }));
        expect(screen.queryByTestId('element-editor')).toBeNull();

        fireEvent.click(within(rule).getAllByRole('button', { name: 'wiredcontracts.edit_element.title' })[0]);
        expect(within(screen.getByTestId('element-editor')).getByText('edit')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'close' }));

        fireEvent.click(within(rule).getAllByRole('button', { name: 'wiredcontracts.edit_element.title x' })[0]);
        fireEvent.click(screen.getByTestId('wired-contract-ready'));
        expect(onSave.mock.calls[0][0].definition.youGiveRule).toEqual([{ nodes: [{ type: 0, amount: 3, itemType: null }] }]);
    });

    it('edits the reward popup and cancels', () => {
        const { onSave, onClose } = renderEditor(reward());

        fireEvent.change(screen.getByRole('textbox', { name: 'wiredcontracts.reward_contract.reward_popup.text' }), { target: { value: 'Well done' } });
        fireEvent.click(screen.getByRole('checkbox', { name: 'wiredcontracts.reward_contract.reward_popup.show_by_default' }));
        fireEvent.click(screen.getByTestId('wired-contract-ready'));
        expect(onSave).toHaveBeenCalledWith({ ...reward(), rewardText: 'Well done', showDialog: true });

        fireEvent.click(screen.getByTestId('wired-contract-cancel'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('locks the editor without write rights', () => {
        renderEditor(payment(), vi.fn(), vi.fn(), false);

        expect(screen.getByTestId('wired-contract-ready')).toBeDisabled();
        expect(screen.getByRole('textbox', { name: 'wiredcontracts.payment_contract.receive_text' }).closest('fieldset')).toBeDisabled();
    });
});

describe('the contract element editor on a phone', () => {
    const candidates = [
        { itemType: { typeId: 10, isWallItem: false, legacyPosterId: '' }, code: 'throne', name: 'Throne', tradeable: true },
        { itemType: { typeId: 20, isWallItem: true, legacyPosterId: '' }, code: 'poster', name: 'Poster', tradeable: true }
    ] as never;

    it('picks a furni from the list and saves it as an element', () => {
        const onSave = vi.fn();

        render(<WiredContractElementEditorView canWrite candidates={candidates} initial={null} onClose={vi.fn()} onInvalid={vi.fn()} onSave={onSave} />);

        expect(screen.queryByTestId('desktop-frame')).toBeNull();
        fireEvent.click(screen.getByRole('radio', { name: 'wiredcontracts.element.type.1' }));
        fireEvent.change(screen.getByRole('searchbox', { name: 'wiredcontracts.element.itemtype.search' }), { target: { value: 'thr' } });
        expect(screen.getAllByRole('option')).toHaveLength(1);
        fireEvent.click(screen.getByRole('option', { name: /Throne/ }));
        expect(screen.getByRole('option', { name: /Throne/ })).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('textbox', { name: 'wiredcontracts.element.itemtype.furni_code' })).toHaveValue('throne');

        fireEvent.click(screen.getByTestId('wired-contract-ready'));
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ type: 1, amount: 1 }));
    });

    it('reports a refused element and closes on Cancel', () => {
        const onInvalid = vi.fn();
        const onClose = vi.fn();

        render(<WiredContractElementEditorView canWrite candidates={candidates} initial={null} onClose={onClose} onInvalid={onInvalid} onSave={vi.fn()} />);

        fireEvent.click(screen.getByRole('radio', { name: 'wiredcontracts.element.type.1' }));
        fireEvent.click(screen.getByTestId('wired-contract-ready'));
        expect(onInvalid).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByTestId('wired-contract-cancel'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
