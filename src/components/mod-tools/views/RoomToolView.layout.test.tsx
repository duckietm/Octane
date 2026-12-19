/* @vitest-environment jsdom */

import { cleanup, render } from '@testing-library/react';
import { type ReactNode, useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Every text and button label is drawn 6 px per character: wide enough to show whether the layout makes room for longer (translated) texts.
const CHAR = 6;

const state = vi.hoisted(() => ({
    texts: new Map<string, string>(),
    frameWidth: 0,
    texts0: [] as { text: string; x: number; y: number; width: number }[],
    buttons: [] as { label: string; x: number; width: number }[],
    boxes: [] as number[]
}));

vi.mock('@octane/renderer', () => ({
    CreateLinkEvent: () => undefined,
    GetConfiguration: () => ({ getValue: (_key: string, fallback: unknown) => fallback }),
    GetModeratorRoomInfoMessageComposer: class {},
    ModerateRoomMessageComposer: class {},
    ModeratorActionMessageComposer: class {},
    ModeratorRoomInfoEvent: class {}
}));
vi.mock('../../../api', () => ({
    isBlankModMessage: (message: string) => message.trim().length === 0,
    isHousekeepingEnabled: () => false,
    MOD_TOOL_MESSAGE_MAX_LENGTH: 1000,
    localizeWithFallback: (key: string, fallback: string) => state.texts.get(key) ?? fallback,
    OpenUrl: () => undefined,
    SendMessageComposer: () => undefined,
    TryVisitRoom: () => undefined
}));
vi.mock('../../../hooks', () => ({
    showModAlert: () => undefined,
    useHasPermission: () => false,
    useMessageEvent: () => undefined,
    useModWindowTrackerStore: (select: (store: { resize: () => void }) => unknown) => select({ resize: () => undefined })
}));
vi.mock('../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));
vi.mock('../handheld/HandheldModRoomToolView', () => ({ HandheldModRoomToolView: () => null }));
vi.mock('../native/NativeWindowShell', () => ({ NativeWindowShell: ({ children }: { children?: ReactNode }) => <>{children}</> }));
vi.mock('../../../common/native-text/NativeTextTree', () => ({ NativeTextTree: ({ children }: { children?: ReactNode }) => <>{children}</> }));
vi.mock('../native/NativeWindow0', () => ({
    Native0Frame: ({ width, children }: { width: number; children?: ReactNode }) => {
        state.frameWidth = width;
        return <div>{children}</div>;
    },
    Native0Border: ({ width, children }: { width: number; children?: ReactNode }) => {
        state.boxes.push(width);
        return <div>{children}</div>;
    },
    Native0Text: ({
        text,
        x,
        y,
        width,
        onSize
    }: {
        text: string;
        x: number;
        y: number;
        width: number;
        onSize?: (size: { width: number; height: number }) => void;
    }) => {
        state.texts0.push({ text, x, y, width });
        useEffect(() => onSize?.({ width: text.length * CHAR + 4, height: 14 }), [text, onSize]);
        return null;
    },
    Native0Button: ({ label, x, width, onLabelWidth }: { label: string; x: number; width: number; onLabelWidth?: (width: number) => void }) => {
        state.buttons.push({ label, x, width });
        useEffect(() => onLabelWidth?.(label.length * CHAR), [label, onLabelWidth]);
        return null;
    },
    Native0Checkbox: () => null,
    Native0Input: () => null,
    Native0Dropmenu: () => null
}));

import type { ModeratorInitData } from '@octane/renderer';
import { RoomToolView } from './RoomToolView';

const DUTCH: Record<string, string> = {
    'octane.mod_tools.room_owner': 'Kamereigenaar:',
    'octane.mod_tools.users_in_room': 'Gebruikers in de kamer:',
    'octane.mod_tools.owner_in_room': 'Eigenaar in de kamer:',
    'octane.mod_tools.has_event': 'Heeft evenement:',
    'octane.mod_tools.enter_room': 'Kamer binnen',
    'octane.mod_tools.edit_in_hk': 'Bewerken in HK',
    'octane.mod_tools.send_caution': 'Waarschuwing sturen',
    'octane.mod_tools.send_message': 'Bericht sturen',
    'modtools.native.refresh': 'Vernieuwen'
};

const renderTool = (texts: Record<string, string>) => {
    state.texts = new Map(Object.entries(texts));
    state.texts0 = [];
    state.buttons = [];
    state.boxes = [];

    render(
        <RoomToolView
            currentRoomId={0}
            roomId={7}
            settings={{ roomMessageTemplates: [], chatlogsPermission: true } as unknown as ModeratorInitData}
            x={0}
            y={0}
            onClose={() => undefined}
            onOpenChatlog={() => undefined}
            onOpenUserInfo={() => undefined}
        />
    );

    // the last render is the laid out one
    const last = <T,>(list: T[], count: number) => list.slice(-count);

    return { texts: last(state.texts0, state.texts0.length), buttons: last(state.buttons, 5), boxWidth: state.boxes[state.boxes.length - 1] };
};

const drawnWidth = (text: string) => text.length * CHAR + 4;

describe('RoomToolView layout', () => {
    afterEach(() => cleanup());

    it('keeps AIR geometry for texts that fit it', () => {
        const { buttons } = renderTool({});

        expect(state.frameWidth).toBe(240);
        expect(buttons.map((button) => [button.x, button.width])).toEqual([
            [155, 70],
            [155, 70],
            [155, 70],
            [0, 97],
            [131, 97]
        ]);
    });

    it('grows the window so translated labels neither overlap their values nor run out of their buttons', () => {
        const { texts, buttons, boxWidth } = renderTool(DUTCH);

        expect(state.frameWidth).toBeGreaterThan(240);

        for (const button of buttons) {
            expect(button.label.length * CHAR).toBeLessThanOrEqual(button.width - 6);
        }

        const infoButtons = buttons.slice(0, 3);

        for (const button of infoButtons) expect(button.x + button.width).toBeLessThanOrEqual(boxWidth);

        const [caution, message] = buttons.slice(3);

        expect(caution.x + caution.width).toBeLessThan(message.x);
        expect(message.x + message.width).toBeLessThanOrEqual(state.frameWidth - 12);

        // each value starts after the widest label of its column and ends before the buttons
        const label = (text: string) => texts.findLast((entry) => entry.text === text);
        const usersLabel = label('Gebruikers in de kamer:');
        const count = texts.findLast((entry) => entry.y === usersLabel.y && entry.text === '18');

        expect(count.x).toBeGreaterThanOrEqual(usersLabel.x + drawnWidth(usersLabel.text));
        expect(count.x + 24).toBeLessThanOrEqual(infoButtons[0].x);

        const ownerLabel = label('Kamereigenaar:');
        const owner = texts.findLast((entry) => entry.text === 'sulka');

        expect(owner.x).toBeGreaterThanOrEqual(ownerLabel.x + drawnWidth(ownerLabel.text));
        expect(owner.x + owner.width).toBeLessThanOrEqual(infoButtons[0].x);

        const refresh = label('Vernieuwen');

        expect(refresh.x + drawnWidth(refresh.text)).toBeLessThanOrEqual(state.frameWidth - 12);
    });
});
