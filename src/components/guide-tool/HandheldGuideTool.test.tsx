/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import type { IGuardianChatReviewState } from '../../hooks';
import { useHandheldStore } from '../../state/handheldStore';

const hooks = vi.hoisted(() => ({
    messageHandlers: new Map<unknown, (event: unknown) => void>(),
    uiHandlers: new Map<string, (event: unknown) => void>(),
    review: null as { review: Partial<IGuardianChatReviewState>; accept: Mock; skip: Mock; vote: Mock; close: Mock } | null,
    simpleAlert: null as Mock | null,
    sent: [] as { packet: string; args: unknown[] }[]
}));

vi.mock('../../api', async () => {
    const actual = await vi.importActual<typeof import('../../api')>('../../api');

    return {
        ...actual,
        GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
        LocalizeText: (key: string) => key,
        localizeWithFallback: (_key: string, fallback: string) => fallback,
        guardianText: (key: string) => key,
        SendMessageComposer: (composer: { packet: string; args: unknown[] }) => hooks.sent.push(composer),
        TryVisitRoom: vi.fn()
    };
});

vi.mock('../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../hooks')>('../../hooks');

    return {
        ...actual,
        useGuardianChatReview: () => hooks.review,
        useGuideSessionTyping: () => ({ restart: () => undefined }),
        useNotificationActions: () => ({ simpleAlert: hooks.simpleAlert }),
        useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
            hooks.messageHandlers.set(type, handler);
        },
        useUiEvent: (type: string, handler: (event: unknown) => void) => {
            hooks.uiHandlers.set(type, handler);
        }
    };
});

vi.mock('../../common', async () => {
    const actual = await vi.importActual<typeof import('../../common')>('../../common');

    return { ...actual, LayoutAvatarImageView: () => <i /> };
});

// The packets of the guide tool, as plain classes that keep what they were given.
vi.mock('@octane/renderer', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@octane/renderer');
    const names = [
        'GuideOnDutyStatusMessageEvent',
        'GuideSessionAttachedMessageEvent',
        'GuideSessionStartedMessageEvent',
        'GuideSessionEndedMessageEvent',
        'GuideSessionMessageMessageEvent',
        'GuideSessionDetachedMessageEvent',
        'GuideSessionErrorMessageEvent',
        'GuideSessionGuideDecidesMessageComposer',
        'GuideSessionCreateMessageComposer',
        'GuideSessionRequesterCancelsMessageComposer',
        'GuideSessionFeedbackMessageComposer',
        'GuideSessionReportMessageComposer',
        'GuideSessionResolvedMessageComposer',
        'GuideSessionInviteRequesterMessageComposer',
        'GuideSessionGetRequesterRoomMessageComposer',
        'GuideSessionMessageMessageComposer',
        'GuideSessionOnDutyUpdateMessageComposer',
        'GuideSessionRequesterRoomMessageEvent',
        'GuideSessionPartnerIsTypingMessageEvent',
        'GuideSessionInvitedToGuideRoomMessageEvent'
    ];
    const extra: Record<string, unknown> = {};

    for (const name of names)
        if (!(name in actual))
            extra[name] = class {
                static packet = name;
                packet = name;
                args: unknown[];
                constructor(...args: unknown[]) {
                    this.args = args;
                }
            };

    return { ...actual, ...extra };
});

import * as Renderer from '@octane/renderer';
import { GetSessionDataManager } from '@octane/renderer';
import { GuideSessionState } from '../../api';
import { GuideToolEvent } from '../../events';
import { GuideToolView } from './GuideToolView';

const fire = (name: string, parser: unknown) => {
    const handler = hooks.messageHandlers.get((Renderer as Record<string, unknown>)[name]);

    if (!handler) throw new Error(`no listener for ${name}`);

    act(() => handler({ getParser: () => parser }));
};

const packets = (name: string) => hooks.sent.filter((packet) => packet.packet === name).map((packet) => packet.args);

const phone = (orientation: 'portrait' | 'landscape' = 'portrait') => act(() => useHandheldStore.setState({ layout: { active: true, orientation } }));

const open = () => {
    render(<GuideToolView />);
    act(() => hooks.uiHandlers.get(GuideToolEvent.SHOW_GUIDE_TOOL)?.({ type: GuideToolEvent.SHOW_GUIDE_TOOL }));
    hooks.sent.length = 0;
};

beforeEach(() => {
    // jsdom has no scrolling; the chat scrolls its last line into view.
    Element.prototype.scrollIntoView = vi.fn();
    hooks.sent.length = 0;
    hooks.messageHandlers.clear();
    hooks.uiHandlers.clear();
    hooks.simpleAlert = vi.fn();
    hooks.review = { review: { state: null }, accept: vi.fn(), skip: vi.fn(), vote: vi.fn(), close: vi.fn() };
    vi.mocked(GetSessionDataManager).mockReturnValue({ userId: 1, userName: 'Lotte', figure: 'hd-1' } as unknown as ReturnType<typeof GetSessionDataManager>);
});

afterEach(() => {
    cleanup();
    vi.mocked(GetSessionDataManager).mockReset();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('the guide tool on a phone', () => {
    it('is a sheet whose menu has the duty switch as a row, and asks for a queue first', () => {
        phone();
        open();

        expect(document.querySelector('.octane-handheld-sheet.octane-handheld-guide')).toBeTruthy();
        expect(document.querySelector('.octane-guide-tool')).toBeNull();
        expect(screen.getByTestId('guide-page-menu')).toBeTruthy();

        fireEvent.click(screen.getByRole('switch'));

        expect(hooks.simpleAlert).toHaveBeenCalledTimes(1);
        expect(packets('GuideSessionOnDutyUpdateMessageComposer')).toEqual([]);

        fireEvent.click(screen.getAllByRole('checkbox')[1]);
        fireEvent.click(screen.getByRole('switch'));

        expect(packets('GuideSessionOnDutyUpdateMessageComposer')).toEqual([[true, false, true, false]]);
        expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
        // On duty the queues are fixed, as on the desktop.
        expect(screen.getAllByRole('checkbox')[0].getAttribute('aria-disabled')).toBe('true');
    });

    it('offers a request to the helper with accept and skip, and hides the close button meanwhile', () => {
        phone();
        open();
        fire('GuideOnDutyStatusMessageEvent', { onDuty: true, guidesOnDuty: 1, helpersOnDuty: 1, guardiansOnDuty: 0 });
        fire('GuideSessionAttachedMessageEvent', { asGuide: true, helpRequestDescription: 'Help me', roleSpecificWaitTime: 2 });

        expect(screen.getByTestId('guide-page-accept').textContent).toContain('Help me');
        expect(document.querySelector('.octane-handheld-guide.is-locked')).toBeTruthy();

        fireEvent.click(screen.getByTestId('guide-accept'));
        fireEvent.click(screen.getByTestId('guide-skip'));

        expect(packets('GuideSessionGuideDecidesMessageComposer')).toEqual([[true], [false]]);
    });

    it('runs a session as a chat page: say, visit, invite, report and resolve', () => {
        phone();
        open();
        fire('GuideOnDutyStatusMessageEvent', { onDuty: true, guidesOnDuty: 1, helpersOnDuty: 1, guardiansOnDuty: 0 });
        fire('GuideSessionStartedMessageEvent', { requesterUserId: 7, requesterName: 'Piet', requesterFigure: 'hd-2' });
        fire('GuideSessionMessageMessageEvent', { senderId: 7, chatMessage: 'Hi!' });

        expect(screen.getByTestId('guide-chat').textContent).toContain('Hi!');

        fireEvent.change(screen.getByTestId('guide-input'), { target: { value: 'Hello Piet' } });
        fireEvent.click(screen.getByTestId('guide-send'));
        fireEvent.click(screen.getByTestId('guide-visit'));
        fireEvent.click(screen.getByTestId('guide-invite'));

        expect(packets('GuideSessionMessageMessageComposer')).toEqual([['Hello Piet']]);
        expect(packets('GuideSessionGetRequesterRoomMessageComposer')).toHaveLength(1);
        expect(packets('GuideSessionInviteRequesterMessageComposer')).toHaveLength(1);
        expect((screen.getByTestId('guide-input') as HTMLInputElement).value).toBe('');

        // The report is a page over the session; Back keeps the session as it was.
        fireEvent.change(screen.getByTestId('guide-input'), { target: { value: 'half a line' } });
        fireEvent.click(screen.getByTestId('guide-report'));
        fireEvent.click(screen.getByTestId('guide-report-send'));

        expect(screen.getByRole('alert')).toBeTruthy();
        expect(packets('GuideSessionReportMessageComposer')).toEqual([]);

        fireEvent.click(screen.getByTestId('handheld-page-back'));

        expect((screen.getByTestId('guide-input') as HTMLInputElement).value).toBe('half a line');

        fireEvent.click(screen.getByTestId('guide-report'));
        fireEvent.change(screen.getByTestId('guide-report-text'), { target: { value: 'rude' } });
        fireEvent.click(screen.getByTestId('guide-report-send'));

        expect(packets('GuideSessionReportMessageComposer')).toEqual([['rude']]);
        expect(screen.queryByTestId('guide-page-report')).toBeNull();

        fireEvent.click(screen.getByTestId('guide-resolve'));

        expect(packets('GuideSessionResolvedMessageComposer')).toHaveLength(1);
    });

    it('puts the sheet aside to show the room and brings it back from the bar', () => {
        phone();
        open();

        fireEvent.click(screen.getByTestId('guide-show-room'));

        expect(document.querySelector('.draggable-window[data-handheld-peeked]')).toBeTruthy();

        fireEvent.click(document.querySelector('.octane-handheld-peek-bar__button'));

        expect(document.querySelector('.draggable-window[data-handheld-peeked]')).toBeNull();
    });

    it('brings the sheet back from the bar when a request arrives', () => {
        phone();
        open();
        fire('GuideOnDutyStatusMessageEvent', { onDuty: true, guidesOnDuty: 1, helpersOnDuty: 1, guardiansOnDuty: 0 });
        fireEvent.click(screen.getByTestId('guide-show-room'));

        expect(document.querySelector('.draggable-window[data-handheld-peeked]')).toBeTruthy();

        fire('GuideSessionAttachedMessageEvent', { asGuide: true, helpRequestDescription: 'Help me', roleSpecificWaitTime: 2 });

        expect(document.querySelector('.draggable-window[data-handheld-peeked]')).toBeNull();
        expect(screen.getByTestId('guide-page-accept')).toBeTruthy();
    });

    it('lets a user ask for help, wait and give feedback with the same packets', () => {
        phone();
        open();
        act(() => hooks.uiHandlers.get(GuideToolEvent.CREATE_HELP_REQUEST)?.({ type: GuideToolEvent.CREATE_HELP_REQUEST }));

        expect(screen.getByTestId('guide-create-send')).toBeDisabled();

        fireEvent.change(screen.getByTestId('guide-create-text'), { target: { value: 'How do I build a room?' } });
        fireEvent.click(screen.getByTestId('guide-create-send'));

        expect(packets('GuideSessionCreateMessageComposer')).toEqual([[1, 'How do I build a room?']]);

        fire('GuideSessionAttachedMessageEvent', { asGuide: false, helpRequestDescription: 'How do I build a room?', roleSpecificWaitTime: 3 });
        fireEvent.click(screen.getByTestId('guide-cancel'));

        expect(packets('GuideSessionRequesterCancelsMessageComposer')).toHaveLength(1);

        fire('GuideSessionStartedMessageEvent', { guideUserId: 9, guideName: 'Henk', guideFigure: 'hd-3' });
        fire('GuideSessionEndedMessageEvent', { endReason: 1 });
        fireEvent.click(screen.getByTestId('guide-feedback-yes'));

        expect(packets('GuideSessionFeedbackMessageComposer')).toEqual([[true]]);

        fire('GuideSessionDetachedMessageEvent', {});
        expect(screen.getByTestId('guide-page-thanks')).toBeTruthy();
    });

    it('closes a request that was cancelled while waiting, without asking about a helper', () => {
        phone();
        open();
        fire('GuideSessionAttachedMessageEvent', { asGuide: false, helpRequestType: 1, helpRequestDescription: 'Help', roleSpecificWaitTime: 3 });
        fire('GuideSessionDetachedMessageEvent', {});
        fire('GuideSessionEndedMessageEvent', { endReason: 1 });

        expect(screen.queryByTestId('guide-page-feedback')).toBeNull();
        expect(document.querySelector('.octane-handheld-sheet')).toBeNull();
    });

    it('is the one being helped in their own session, also for a guide on duty, and keeps it when asked again', () => {
        phone();
        open();
        fire('GuideOnDutyStatusMessageEvent', { onDuty: true, guidesOnDuty: 1, helpersOnDuty: 1, guardiansOnDuty: 0 });
        fire('GuideSessionAttachedMessageEvent', { asGuide: false, helpRequestType: 1, helpRequestDescription: 'Help', roleSpecificWaitTime: 3 });
        fire('GuideSessionStartedMessageEvent', { guideUserId: 9, guideName: 'Henk', guideFigure: 'hd-3', requesterUserId: 1, requesterName: 'Lotte' });

        expect(screen.queryByTestId('guide-visit')).toBeNull();
        expect(document.body.textContent).toContain('Henk');

        act(() => hooks.uiHandlers.get(GuideToolEvent.CREATE_HELP_REQUEST)?.({ type: GuideToolEvent.CREATE_HELP_REQUEST }));
        expect(screen.getByTestId('guide-chat')).toBeTruthy();
    });

    it('offers to send the request again when the helper lost the connection', () => {
        phone();
        open();
        fire('GuideSessionAttachedMessageEvent', { asGuide: false, helpRequestType: 1, helpRequestDescription: 'Help', roleSpecificWaitTime: 3 });
        fire('GuideSessionStartedMessageEvent', { guideUserId: 9, guideName: 'Henk', guideFigure: 'hd-3' });
        fire('GuideSessionEndedMessageEvent', { endReason: 0 });
        fireEvent.click(screen.getByTestId('guide-resubmit'));

        expect(packets('GuideSessionCreateMessageComposer')).toEqual([[1, 'Help']]);
    });

    it('shows a chat review as pages: vote, then the results with a close', () => {
        phone();
        hooks.review = {
            review: {
                state: GuideSessionState.GUARDIAN_CHAT_REVIEW_VOTE,
                countdownSeconds: 30,
                countdownId: 1,
                record: { incidentTime: null, lines: [{ userIndex: 0, messages: ['bad words'] }] },
                ownVote: -2,
                statuses: [],
                winningVote: -2
            },
            accept: vi.fn(),
            skip: vi.fn(),
            vote: vi.fn(),
            close: vi.fn()
        };
        render(<GuideToolView />);

        expect(screen.getByTestId('guardian-log').textContent).toContain('bad words');
        expect(document.querySelector('.octane-handheld-guide.is-locked')).toBeTruthy();

        fireEvent.click(screen.getByTestId('guardian-vote-very_bad'));
        fireEvent.click(screen.getByTestId('guardian-undecided'));

        expect(hooks.review.vote).toHaveBeenCalledWith(2);
        expect(hooks.review.close).toHaveBeenCalledTimes(1);
    });

    it('keeps the desktop frames when not on a phone', () => {
        open();

        expect(document.querySelector('.octane-guide-tool')).toBeTruthy();
        expect(document.querySelector('.octane-handheld-sheet')).toBeNull();
    });
});
