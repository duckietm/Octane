import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../../state/handheldStore';

const promote = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    LocalizeText: (key: string) => key,
    SendMessageComposer: promote.send
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    EditEventMessageComposer: class {
        public readonly kind = 'edit';
        public constructor(public readonly args: unknown[] = []) {}
    },
    CancelEventMessageComposer: class {
        public readonly kind = 'cancel';
        public constructor(public readonly id: number) {}
    }
}));

const { RoomPromoteEditWidgetView } = await import('./RoomPromoteEditWidgetView');
const { HandheldRoomPromoteEditView } = await import('./HandheldRoomPromoteEditView');

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

describe('room event editor on a phone', () => {
    beforeEach(() => promote.send.mockClear());

    afterEach(() => {
        cleanup();
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    it('renders the fields and hands every action to its handler', () => {
        const handlers = { onName: vi.fn(), onDescription: vi.fn(), onSave: vi.fn(), onEnd: vi.fn(), onClose: vi.fn() };

        render(<HandheldRoomPromoteEditView description="" name="Party" {...handlers} />);

        expect(screen.getByRole('dialog', { name: 'navigator.eventsettings.editcaption' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'navigator.eventsettings.edit' })).toBeDisabled();

        fireEvent.change(screen.getByRole('textbox', { name: 'navigator.eventsettings.name' }), { target: { value: 'Disco' } });
        expect(handlers.onName).toHaveBeenCalledWith('Disco');
        fireEvent.change(screen.getByRole('textbox', { name: 'navigator.eventsettings.desc' }), { target: { value: 'Dance' } });
        expect(handlers.onDescription).toHaveBeenCalledWith('Dance');

        fireEvent.click(screen.getByRole('button', { name: 'End event' }));
        expect(handlers.onEnd).toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(handlers.onClose).toHaveBeenCalled();
    });

    it('takes the phone branch and sends the edit and the end as the desktop does', () => {
        const setIsEditingPromote = vi.fn();

        phone();
        render(<RoomPromoteEditWidgetView eventDescription="Dance" eventId={7} eventName="Party" setIsEditingPromote={setIsEditingPromote} />);

        expect(screen.getByTestId('handheld-room-promote-edit')).toBeInTheDocument();
        fireEvent.change(screen.getByRole('textbox', { name: 'navigator.eventsettings.name' }), { target: { value: 'Disco' } });
        fireEvent.click(screen.getByRole('button', { name: 'navigator.eventsettings.edit' }));

        expect(promote.send).toHaveBeenCalledTimes(1);
        expect(promote.send.mock.calls[0][0]).toMatchObject({ kind: 'edit' });
        expect(setIsEditingPromote).toHaveBeenLastCalledWith(false);

        fireEvent.click(screen.getByRole('button', { name: 'End event' }));
        expect(promote.send).toHaveBeenCalledTimes(2);
        expect(promote.send.mock.calls[1][0]).toMatchObject({ kind: 'cancel', id: 7 });

        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(setIsEditingPromote).toHaveBeenCalledTimes(3);
    });

    it('keeps the desktop window when not on a phone', () => {
        render(<RoomPromoteEditWidgetView eventDescription="Dance" eventId={7} eventName="Party" setIsEditingPromote={vi.fn()} />);

        expect(screen.queryByTestId('handheld-room-promote-edit')).toBeNull();
        expect(screen.getByRole('button', { name: 'navigator.eventsettings.edit' })).toBeInTheDocument();
    });
});
