/* @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    sent: [] as unknown[],
    handlers: new Map<string, (event: unknown) => void>(),
    confirm: null as null | { ok: () => void; cancel: () => void }
}));

vi.mock('@octane/renderer', () => {
    const names = [
        'CallForHelpDisabledNotifyMessageEvent',
        'CallForHelpPendingCallsDeletedMessageEvent',
        'CallForHelpPendingCallsMessageEvent',
        'CallForHelpReplyMessageEvent',
        'CallForHelpResultMessageEvent',
        'DeletePendingCallsForHelpMessageComposer',
        'GetGuideReportingStatusMessageComposer',
        'GetPendingCallsForHelpMessageComposer',
        'GuideReportingStatusMessageEvent',
        'GuideTicketCreationResultMessageEvent',
        'GuideTicketResolutionMessageEvent',
        'IssueCloseNotificationMessageEvent',
        'SanctionStatusEvent'
    ];

    return Object.fromEntries(
        names.map((name) => [
            name,
            class {
                static packet = name;
                packet = name;
            }
        ])
    );
});
vi.mock('../../api', () => ({
    CallForHelpResult: { TOO_MANY_PENDING_CALLS_CODE: 1, HAS_ABUSIVE_CALL_CODE: 2 },
    creationResultCode: () => '',
    GetCloseReasonKey: () => '',
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    LocalizeText: (key: string) => key,
    localizeWithFallback: (key: string) => key,
    NotificationAlertType: {},
    ReportState: {},
    ReportType: {},
    reportingStatusCode: () => '',
    resolutionCode: () => '',
    SendMessageComposer: (composer: unknown) => state.sent.push(composer)
}));
vi.mock('../events', () => ({
    useMessageEvent: (type: { packet: string }, handler: (event: unknown) => void) => state.handlers.set(type.packet, handler)
}));
vi.mock('../notification', () => ({
    useNotificationActions: () => ({
        simpleAlert: vi.fn(),
        showConfirm: (_text: string, ok: () => void, cancel: () => void) => {
            state.confirm = { ok, cancel };
        }
    })
}));
vi.mock('@/state/useSharedHook', () => ({
    createSharedFieldsHook: (hook: () => unknown) => () => hook(),
    registerSharedHook: vi.fn(),
    useSharedHook: (hook: () => unknown) => hook()
}));

const { useHelp } = await import('./useHelp');

const fire = (packet: string, parser: unknown = {}) => act(() => state.handlers.get(packet)({ getParser: () => parser }));

afterEach(() => {
    state.sent.length = 0;
});

const report = { packet: 'report' } as never;

describe('a report while an earlier one is still open', () => {
    it('is sent again once after the user has the earlier one deleted', () => {
        const { result } = renderHook(() => useHelp('sendReport'));

        act(() => result.current.sendReport(report));
        fire('CallForHelpPendingCallsMessageEvent', { count: 1, pendingCalls: [{ message: 'old' }] });
        act(() => state.confirm.ok());
        fire('CallForHelpPendingCallsDeletedMessageEvent');
        fire('CallForHelpPendingCallsDeletedMessageEvent');

        expect(state.sent.filter((entry) => entry === report)).toHaveLength(2);
    });

    it('is dropped when the user keeps the earlier one, and not repeated once the server took it', () => {
        const { result } = renderHook(() => useHelp('sendReport'));

        act(() => result.current.sendReport(report));
        fire('CallForHelpPendingCallsMessageEvent', { count: 1, pendingCalls: [{ message: 'old' }] });
        act(() => state.confirm.cancel());
        act(() => state.confirm.ok());
        fire('CallForHelpPendingCallsDeletedMessageEvent');
        expect(state.sent.filter((entry) => entry === report)).toHaveLength(1);

        act(() => result.current.sendReport(report));
        fire('CallForHelpResultMessageEvent', { resultType: 0, messageText: 'thanks' });
        act(() => state.confirm.ok());
        fire('CallForHelpPendingCallsDeletedMessageEvent');
        expect(state.sent.filter((entry) => entry === report)).toHaveLength(2);
    });
});
