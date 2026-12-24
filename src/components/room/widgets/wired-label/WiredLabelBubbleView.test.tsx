/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock('@octane/renderer', () => ({
    GetRoomEngine: () => null,
    RoomObjectCategory: { FLOOR: 10, WALL: 20 },
    WiredLabelSaveTextComposer: class {
        constructor(
            public furniId: number,
            public text: string
        ) {}
    }
}));
vi.mock('../../../../api', () => ({
    AddAnimationTickerCallback: () => () => undefined,
    GetRoomObjectBounds: () => null,
    GetRoomObjectScreenLocation: () => null,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.send
}));

import { WiredLabelBubbleView } from './WiredLabelBubbleView';

const onActivate = vi.fn();
const bubble = (text: string, open = true) => (
    <WiredLabelBubbleView
        canModify
        hovered={false}
        label={{ furnitureId: 5, text, alwaysOpen: false } as never}
        open={open}
        roomId={1}
        stackOrder={3}
        onActivate={onActivate}
        onClose={vi.fn()}
    />
);
const field = () => screen.getByRole('textbox', { hidden: true }) as HTMLTextAreaElement;
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const sent = () => mocks.send.mock.calls.map(([composer]) => composer.text);

describe('WiredLabelBubbleView', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it("takes another player's text while only focused, and the blur does not put the old text back", () => {
        const { rerender } = render(bubble('old'));

        field().focus();
        rerender(bubble('changed by another'));
        expect(field()).toHaveValue('changed by another');

        field().blur();
        rerender(bubble('changed by another', false));
        expect(sent()).toEqual([]);
    });

    it('keeps an own draft while it is being typed and saves that one', () => {
        const { rerender } = render(bubble('old'));

        field().focus();
        type('mine');
        rerender(bubble('changed by another'));
        expect(field()).toHaveValue('mine');

        field().blur();
        expect(sent()).toEqual(['mine']);
    });

    it('takes the server text once the draft was sent', () => {
        const { rerender } = render(bubble('old'));

        field().focus();
        type('mine');
        field().blur();
        field().focus();
        rerender(bubble('filtered'));

        expect(field()).toHaveValue('filtered');
        field().blur();
        expect(sent()).toEqual(['mine']);
    });

    it('asks to be on top when clicked or focused', () => {
        render(bubble('old'));

        fireEvent.pointerDown(field());
        expect(onActivate).toHaveBeenCalledTimes(1);
        field().focus();
        expect(onActivate).toHaveBeenCalledTimes(2);
    });
});
