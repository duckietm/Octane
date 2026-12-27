import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../../state/handheldStore';

const promote = vi.hoisted(() => ({ send: vi.fn() }));

const messages = vi.hoisted(() => new Map<unknown, (event: unknown) => void>());

vi.mock('../../../../../hooks/events', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => messages.set(type, handler)
}));

vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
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

const { RoomAdErrorEvent, RoomEventEvent } = await import('@octane/renderer');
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
        expect(screen.getByRole('button', { name: 'navigator.eventsettings.edit' })).toBeEnabled();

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
        expect(setIsEditingPromote).not.toHaveBeenCalled();
        act(() => messages.get(RoomEventEvent)?.({}));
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

    it.each([true, false])('shows filtered words at their field and stays open (phone: %s)', (isPhone) => {
        const setIsEditingPromote = vi.fn();

        if (isPhone) phone();
        render(<RoomPromoteEditWidgetView eventDescription="Dance" eventId={7} eventName="Party" setIsEditingPromote={setIsEditingPromote} />);

        fireEvent.click(screen.getByRole('button', { name: 'navigator.eventsettings.edit' }));
        act(() => messages.get(RoomAdErrorEvent)?.({ getParser: () => ({ errorCode: 1, filteredText: 'bobba' }) }));
        act(() => messages.get(RoomEventEvent)?.({}));

        expect(screen.getByRole('alert')).toHaveTextContent('Forbidden words were filtered!');
        expect(screen.getByPlaceholderText('navigator.eventsettings.desc')).toHaveValue('bobba');
        expect(setIsEditingPromote).not.toHaveBeenCalled();
    });

    it.each([true, false])('needs only a name, takes 25 and 100 characters and keeps a longer name whole (phone: %s)', (isPhone) => {
        const longName = 'An older event with a much longer name';

        if (isPhone) phone();
        render(<RoomPromoteEditWidgetView eventDescription="" eventId={7} eventName={longName} setIsEditingPromote={vi.fn()} />);

        const name = screen.getByPlaceholderText('navigator.eventsettings.name');

        expect(name).toHaveValue(longName);
        expect(name).toHaveAttribute('maxlength', '25');
        expect(screen.getByPlaceholderText('navigator.eventsettings.desc')).toHaveAttribute('maxlength', '100');

        fireEvent.click(screen.getByRole('button', { name: 'navigator.eventsettings.edit' }));
        expect(promote.send).toHaveBeenCalledTimes(1);

        fireEvent.change(name, { target: { value: ' ' } });
        fireEvent.click(screen.getByRole('button', { name: 'navigator.eventsettings.edit' }));
        expect(promote.send).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('alert')).toHaveTextContent('Please give your event a name.');
    });
});
