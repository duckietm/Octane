/* @vitest-environment jsdom */

import { act, cleanup, render } from '@testing-library/react';
import { type ReactNode, useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Every button label is drawn 6 px per character: enough to show whether the buttons and the window make room for a longer (translated) label.
const CHAR = 6;

const state = vi.hoisted(() => ({
    texts: new Map<string, string>(),
    handlers: new Map<unknown, (event: unknown) => void>(),
    frameWidth: 0,
    buttons: new Map<string, { width: number }>()
}));

vi.mock('@octane/renderer', () => ({
    CreateLinkEvent: () => undefined,
    GetConfiguration: () => ({ getValue: (_key: string, fallback: unknown) => fallback }),
    GetModeratorUserInfoMessageComposer: class {},
    ModeratorUserInfoEvent: class {}
}));
vi.mock('../../../api', () => ({
    SendMessageComposer: () => undefined,
    OpenUrl: () => undefined,
    isHousekeepingEnabled: () => false,
    localizeWithFallback: (key: string, fallback: string) => state.texts.get(key) ?? fallback
}));
vi.mock('../../../hooks', () => ({
    useHasPermission: () => false,
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => state.handlers.set(type, handler),
    useRoomUserListSnapshot: () => []
}));
vi.mock('../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));
vi.mock('../native/NativeWindowShell', () => ({ NativeWindowShell: ({ children }: { children?: ReactNode }) => <>{children}</> }));
vi.mock('../../../common/native-text/NativeTextTree', () => ({ NativeTextTree: ({ children }: { children?: ReactNode }) => <>{children}</> }));
vi.mock('../native/NativeWindow0', () => ({
    Native0Frame: ({ width, children }: { width: number; children?: ReactNode }) => {
        state.frameWidth = width;
        return <div>{children}</div>;
    },
    Native0Border: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    Native0Text: () => null,
    Native0Button: ({ label, width, onLabelWidth }: { label: string; width: number; onLabelWidth?: (width: number) => void }) => {
        state.buttons.set(label, { width });
        useEffect(() => onLabelWidth?.(label.length * CHAR), [label, onLabelWidth]);
        return null;
    }
}));

import { type ModeratorInitData, ModeratorUserInfoEvent } from '@octane/renderer';
import { UserInfoView } from './UserInfoView';

const settings = { alertPermission: true, chatlogsPermission: true } as unknown as ModeratorInitData;

const renderWindow = (texts: Record<string, string>) => {
    state.texts = new Map(Object.entries(texts));
    state.buttons.clear();

    render(
        <UserInfoView
            settings={settings}
            userId={7}
            x={0}
            y={0}
            onClose={() => undefined}
            onOpenChatlog={() => undefined}
            onOpenModAction={() => undefined}
            onOpenRecords={() => undefined}
            onOpenRoomVisits={() => undefined}
            onOpenSendMessage={() => undefined}
        />
    );
    act(() =>
        state.handlers.get(ModeratorUserInfoEvent)?.({
            getParser: () => ({ data: { userId: 7, userName: 'target', primaryEmailAddress: 'someone@example.com', sanctionAgeHours: 100 } })
        })
    );
};

describe('UserInfoView layout', () => {
    afterEach(cleanup);

    it('makes every button wide enough for its label and grows the window by the same amount', () => {
        renderWindow({ 'modtools.native.refresh': 'Gegevens vernieuwen' });

        const widths = [...state.buttons.values()].map((button) => button.width);
        const buttonWidth = widths[0];

        expect(new Set(widths).size).toBe(1);
        for (const label of state.buttons.keys()) expect(label.length * CHAR).toBeLessThanOrEqual(buttonWidth - 6);
        expect(buttonWidth).toBe('Gegevens vernieuwen'.length * CHAR + 10);
        expect(state.frameWidth).toBe(292 + buttonWidth - 80);
    });

    it('keeps AIR size when every label fits', () => {
        renderWindow({ 'modtools.native.refresh': 'Refresh' });

        expect([...state.buttons.values()].every((button) => button.width === Math.max(80, 'Send Message'.length * CHAR + 10))).toBe(true);
        expect(state.frameWidth).toBe(292 + Math.max(0, 'Send Message'.length * CHAR + 10 - 80));
    });
});
