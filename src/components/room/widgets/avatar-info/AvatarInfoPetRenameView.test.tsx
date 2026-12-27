import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AvatarInfoPet } from '../../../../api';
import { AvatarInfoPetRenameView, petRenameErrorText } from './AvatarInfoPetRenameView';

const mocks = vi.hoisted(() => ({ sendMessageComposer: vi.fn(), handler: null as null | ((event: unknown) => void) }));

vi.mock('@octane/renderer', () => ({
    PetRenameResultEvent: class {},
    RenamePetComposer: class {
        constructor(
            public readonly petId: number,
            public readonly name: string
        ) {}
    },
    RoomObjectCategory: { UNIT: 100 }
}));

vi.mock('../../../../api', () => ({
    GetBotSkillWindowPosition: () => ({ x: 0, y: 0 }),
    GetPetNameMaxLength: () => 15,
    GetRoomObjectBounds: () => null,
    GetRoomSession: () => null,
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.sendMessageComposer
}));

vi.mock('../../../../hooks', () => ({
    useMessageEvent: (_type: unknown, handler: (event: unknown) => void) => {
        mocks.handler = handler;
    }
}));

vi.mock('../../../../common', () => ({
    DraggableWindow: ({ children }: { children: ReactNode }) => <div data-testid="draggable">{children}</div>,
    DraggableWindowPosition: { NOTHING: 'NOTHING' }
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.handler = null;
});

const pet = { id: 30, roomIndex: 4, name: 'Rex' } as unknown as AvatarInfoPet;
const result = (petId: number, code: number) => ({ getParser: () => ({ petId, result: code }) });

describe('AvatarInfoPetRenameView', () => {
    it('sends the trimmed name and closes once the server took it', () => {
        const onClose = vi.fn();

        render(<AvatarInfoPetRenameView pet={pet} onClose={onClose} />);

        fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Max ' } });
        fireEvent.click(screen.getByRole('button', { name: 'save' }));

        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(1);
        expect(mocks.sendMessageComposer.mock.calls[0][0]).toMatchObject({ petId: 30, name: 'Max' });
        expect(onClose).not.toHaveBeenCalled();

        act(() => mocks.handler?.(result(99, 0)));
        expect(onClose).not.toHaveBeenCalled();

        act(() => mocks.handler?.(result(30, 0)));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('stays open and says why when the server refuses the name', () => {
        const onClose = vi.fn();

        render(<AvatarInfoPetRenameView pet={pet} onClose={onClose} />);

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ma x' } });
        fireEvent.click(screen.getByRole('button', { name: 'save' }));
        act(() => mocks.handler?.(result(30, 3)));

        expect(onClose).not.toHaveBeenCalled();
        expect(screen.getByRole('alert').textContent).toBe('That name has characters that are not allowed.');
    });

    it('closes without a packet when the name did not change, and refuses an empty one', () => {
        const onClose = vi.fn();

        render(<AvatarInfoPetRenameView pet={pet} onClose={onClose} />);

        fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
        fireEvent.click(screen.getByRole('button', { name: 'save' }));
        expect(screen.getByRole('alert').textContent).toBe('That name is too short.');

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Rex' } });
        fireEvent.click(screen.getByRole('button', { name: 'save' }));

        expect(mocks.sendMessageComposer).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('has a text for every result code', () => {
        expect(petRenameErrorText(0)).toBe('');
        for (const code of [1, 2, 3, 4, 5, 42]) expect(petRenameErrorText(code)).not.toBe('');
    });
});
