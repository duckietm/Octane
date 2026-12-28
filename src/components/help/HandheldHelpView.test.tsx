import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';

const state = vi.hoisted(() => ({
    sent: [] as { name: string; args: unknown[] }[],
    links: [] as string[],
    help: {} as Record<string, unknown>,
    chatHistory: [] as unknown[],
    cfhCategories: [] as unknown[],
    guardians: false,
    handlers: new Map<unknown, (event: unknown) => void>(),
    ui: new Map<string, (event: unknown) => void>(),
    habboWay: { habboWayPage: -1, bookletPage: -1, quiz: null } as Record<string, unknown>
}));

vi.mock('@octane/renderer', async (orig) => {
    const composer = (name: string) =>
        class {
            public name = name;
            public args: unknown[];

            constructor(...args: unknown[]) {
                this.args = args;
            }
        };

    return {
        ...(await orig<Record<string, unknown>>()),
        RoomObjectType: { USER: 1 },
        MyReportStatusData: { APPEAL_NONE: 0 },
        AppealReportMessageComposer: composer('AppealReport'),
        CallForHelpMessageComposer: composer('CallForHelp'),
        ChangeUserNameMessageComposer: composer('ChangeUserName'),
        ChatReviewSessionCreateMessageComposer: composer('ChatReviewSessionCreate'),
        CheckUserNameMessageComposer: composer('CheckUserName'),
        CheckUserNameResultMessageEvent: class {},
        GetCfhStatusMessageComposer: composer('GetCfhStatus'),
        GetMyReportsStatusMessageComposer: composer('GetMyReportsStatus'),
        MyReportsStatusMessageEvent: class {},
        UserNameChangeMessageEvent: class {}
    };
});

vi.mock('../../api', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    // Question 1 of the quiz has two answers; every other text is its key.
    LocalizeText: (key: string) => (/^quiz\.HabboWay1\.answer\.1\.[01]$/.test(key) ? `Answer ${key.slice(-1)}` : key),
    localizeWithFallback: (_key: string, fallback: string, parameters: string[] = null, values: string[] = null) => {
        let text = fallback;

        (parameters ?? []).forEach((parameter, index) => {
            text = text.replace(`%${parameter}%`, values?.[index] ?? '');
        });

        return text;
    },
    GetConfigurationValue: (key: string, fallback: unknown) => (key === 'guides.enabled' ? true : fallback),
    ChatEntryPlainText: (entry: { message: string }) => entry.message,
    CreateLinkEvent: (link: string) => state.links.push(link),
    SendMessageComposer: (composer: { name: string; args: unknown[] }) => state.sent.push({ name: composer.name, args: composer.args })
}));

vi.mock('../../hooks', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    isGuardiansEnabled: () => state.guardians,
    useHelp: () => state.help,
    useNotificationActions: () => ({ simpleAlert: vi.fn() }),
    useChatHistory: () => ({ chatHistory: state.chatHistory, messengerHistory: [] }),
    useFriendsState: () => ({ friends: [] }),
    useMessenger: () => ({ messageThreads: [] }),
    useModTools: () => ({ cfhCategories: state.cfhCategories }),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => state.handlers.set(type, handler),
    useUiEvent: (type: string, handler: (event: unknown) => void) => state.ui.set(type, handler),
    useHabboWay: () => state.habboWay
}));

const { HelpView } = await import('./HelpView');
const { HelpIndexView } = await import('./views/HelpIndexView');
const { MyReportsStatusView } = await import('./views/MyReportsStatusView');
const { NameChangeView } = await import('./views/name-change/NameChangeView');
const renderer = await import('@octane/renderer');

const chat = (id: number, webId: number, name: string, message: string) => ({ id, webId, name, look: 'hd-180-1', message, type: 1, entityType: 1, roomId: 5 });
const blank = { reportedUserId: -1, reportedChats: [], cfhCategory: -1, cfhTopic: -1, roomId: -1, roomName: '', message: '' };

/** The last setActiveReport call, applied to `previous` when it was an updater. */
const lastReport = (setActiveReport: ReturnType<typeof vi.fn>, previous: object = {}) => {
    const value = setActiveReport.mock.calls.at(-1)[0];

    return typeof value === 'function' ? value(previous) : value;
};

const handheld = (orientation: 'portrait' | 'landscape' = 'portrait') => useHandheldStore.setState({ layout: { active: true, orientation } });

beforeEach(() => {
    const container = document.createElement('div');

    container.id = 'draggable-windows-container';
    document.body.appendChild(container);
    handheld();
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    useHandheldStore.setState({ layout: DESKTOP_LAYOUT });
    state.sent.length = 0;
    state.links.length = 0;
    state.guardians = false;
    state.handlers.clear();
    state.ui.clear();
    state.habboWay = { habboWayPage: -1, bookletPage: -1, quiz: null };
});

describe('the phone help centre', () => {
    it('starts the same reports and sends the same requests as the desktop rows', () => {
        const setActiveReport = vi.fn();

        state.help = { setActiveReport, startBullyReport: vi.fn() };
        render(<HelpIndexView />);

        fireEvent.click(screen.getByTestId('help-bully'));
        expect(lastReport(setActiveReport)).toMatchObject({ reportType: 6, currentStep: 0, leaveRoom: false });

        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByText('Get help now!'));
        expect(lastReport(setActiveReport)).toMatchObject({ reportType: 1, currentStep: 0, leaveRoom: true });

        fireEvent.click(screen.getByTestId('help-sanction'));
        fireEvent.click(screen.getByTestId('help-my-reports'));
        expect(state.sent.map((entry) => entry.name)).toEqual(['GetCfhStatus', 'GetMyReportsStatus']);
        expect(state.sent[0].args).toEqual([false]);

        fireEvent.click(screen.getByTestId('help-faq'));
        fireEvent.click(screen.getByTestId('help-safety'));
        expect(state.links).toEqual(['habbopages/help', 'help/safetybooklet', 'help/hide']);
    });

    it('asks the Guardians first for a bully report when they are on', () => {
        const startBullyReport = vi.fn();
        const setActiveReport = vi.fn();

        state.guardians = true;
        state.help = { setActiveReport, startBullyReport };
        render(<HelpIndexView />);
        fireEvent.click(screen.getByTestId('help-bully'));

        expect(startBullyReport).toHaveBeenCalledTimes(1);
        expect(setActiveReport).not.toHaveBeenCalled();
    });

    it('keeps the desktop help centre when the phone layout is off', () => {
        useHandheldStore.setState({ layout: DESKTOP_LAYOUT });
        state.help = { setActiveReport: vi.fn() };
        const { container } = render(<HelpIndexView />);

        expect(container.querySelector('.octane-help-index')).toBeTruthy();
        expect(screen.queryByTestId('help-index')).toBeNull();
    });
});

describe('the phone report flow', () => {
    it('picks a user as a finger-sized row and moves on to the messages, with the step shown', () => {
        const setActiveReport = vi.fn();

        state.chatHistory = [chat(1, 7, 'Alice', 'hi'), chat(2, 8, 'Bob', 'go away')];
        state.help = { activeReport: { ...blank, reportType: 1, currentStep: 0 }, setActiveReport };
        render(<HelpView />);

        expect(screen.getByTestId('help-steps').textContent).toContain('Step 1 of 5');
        expect((screen.getByTestId('help-step-next') as HTMLButtonElement).disabled).toBe(true);

        fireEvent.click(screen.getByTestId('help-user-8'));
        fireEvent.click(screen.getByTestId('help-step-next'));

        expect(lastReport(setActiveReport, { currentStep: 0 })).toMatchObject({ reportedUserId: 8, currentStep: 1 });
    });

    it('sends a Guardians bully report straight from the user, as one step', () => {
        const setActiveReport = vi.fn();

        state.guardians = true;
        state.chatHistory = [chat(2, 8, 'Bob', 'go away')];
        state.help = { activeReport: { ...blank, reportType: 6, currentStep: 0 }, setActiveReport };
        render(<HelpView />);

        expect(screen.getByTestId('help-steps').textContent).toContain('Step 1 of 1');
        fireEvent.click(screen.getByTestId('help-user-8'));
        fireEvent.click(screen.getByTestId('help-step-next'));

        expect(state.sent).toEqual([{ name: 'ChatReviewSessionCreate', args: [8, 5] }]);
        expect(setActiveReport).toHaveBeenCalledWith(null);
    });

    it('ticks messages with their checks and hands the picked ones on', () => {
        const setActiveReport = vi.fn();

        state.chatHistory = [chat(2, 8, 'Bob', 'go away'), chat(3, 8, 'Bob', 'I know where you live')];
        state.help = { activeReport: { ...blank, reportType: 1, currentStep: 1, reportedUserId: 8 }, setActiveReport };
        render(<HelpView />);

        fireEvent.click(screen.getAllByRole('checkbox')[1]);
        fireEvent.click(screen.getByTestId('help-step-next'));

        const next = lastReport(setActiveReport, {});

        expect(next.currentStep).toBe(2);
        expect(next.reportedChats.map((entry: { id: number }) => entry.id)).toEqual([3]);

        fireEvent.click(screen.getByText('Select another user'));
        expect(lastReport(setActiveReport, {})).toMatchObject({ reportedUserId: -1, currentStep: 0 });
    });

    it('opens a category as radio rows, can go back to the categories, and hands the topic on', () => {
        const setActiveReport = vi.fn();

        state.cfhCategories = [
            { name: 'sexual', topics: [{ id: 11 }] },
            { name: 'bullying', topics: [{ id: 21 }, { id: 22 }] }
        ];
        state.help = { activeReport: { ...blank, reportType: 4, currentStep: 2, roomId: 3 }, setActiveReport };
        render(<HelpView />);

        expect(screen.getByTestId('help-steps').textContent).toContain('Step 1 of 3');
        fireEvent.click(screen.getByText('help.cfh.reason.sexual'));
        fireEvent.click(screen.getByTestId('help-change-category'));
        fireEvent.click(screen.getByText('help.cfh.reason.bullying'));
        fireEvent.click(screen.getByRole('radio', { name: 'help.cfh.topic.22' }));
        fireEvent.click(screen.getByTestId('help-step-next'));

        expect(lastReport(setActiveReport, {})).toMatchObject({ cfhCategory: 1, cfhTopic: 22, currentStep: 3 });
    });

    it('needs 15 characters before the description goes on', () => {
        const setActiveReport = vi.fn();

        state.help = { activeReport: { ...blank, reportType: 1, currentStep: 3 }, setActiveReport };
        render(<HelpView />);

        const next = screen.getByTestId('help-step-next') as HTMLButtonElement;

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'too short' } });
        expect(next.disabled).toBe(true);
        expect(screen.getByText('At least 15 characters (9 so far)')).toBeTruthy();

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'this is long enough' } });
        fireEvent.click(next);
        expect(lastReport(setActiveReport, {})).toMatchObject({ message: 'this is long enough', currentStep: 4 });
    });

    it('asks who reports something unlawful, and only then goes on', () => {
        const setActiveReport = vi.fn();

        state.cfhCategories = [{ name: 'unlawful_activity', topics: [{ id: 40 }] }];
        state.help = {
            activeReport: { ...blank, reportType: 1, currentStep: 3, cfhCategory: 0, cfhTopic: 40, message: 'this is long enough' },
            setActiveReport
        };
        render(<HelpView />);

        const next = screen.getByTestId('help-step-next') as HTMLButtonElement;

        fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Test 1' } });
        fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'test@example.com' } });
        expect(next.disabled).toBe(true);

        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(next);
        expect(lastReport(setActiveReport, {})).toMatchObject({ reporter: { name: 'Test 1', email: 'test@example.com', confirmed: true }, currentStep: 4 });
    });

    it('sends the same call for help from the summary', () => {
        const setActiveReport = vi.fn();

        state.help = {
            sendReport: (composer: { name: string; args: unknown[] }) => state.sent.push({ name: composer.name, args: composer.args }),
            activeReport: {
                ...blank,
                reportType: 1,
                currentStep: 4,
                reportedUserId: 8,
                reportedChats: [chat(2, 8, 'Bob', 'go away')],
                cfhTopic: 22,
                message: 'He is mean to me all day'
            },
            setActiveReport
        };
        render(<HelpView />);

        expect(screen.getByText('Bob')).toBeTruthy();
        fireEvent.click(screen.getByTestId('help-report-send'));

        expect(state.sent).toEqual([{ name: 'CallForHelp', args: ['He is mean to me all day', 22, 8, 5, [8, 'go away']] }]);
        expect(setActiveReport).toHaveBeenCalledWith(null);
        expect(state.links).toEqual(['help/hide']);
    });
});

describe('the phone status cards', () => {
    it('lists my reports as cards and appeals the one closed without action', () => {
        state.help = {};
        render(<MyReportsStatusView />);
        act(() =>
            state.handlers.get(renderer.MyReportsStatusMessageEvent)({
                getParser: () => ({
                    reports: [
                        { id: 4, creationTime: 1, closeTime: 5, sanctioned: false, appealStatus: 0, reportedAccountName: 'Bob', userMessage: 'mean' },
                        { id: 5, creationTime: 1, closeTime: 0, sanctioned: false, appealStatus: 0, reportedAccountName: 'Eve', userMessage: 'scam' }
                    ]
                })
            })
        );

        expect(screen.getByText('Pending')).toBeTruthy();
        expect(screen.getAllByText('Appeal')).toHaveLength(1);
        fireEvent.click(screen.getByText('Appeal'));
        expect(state.sent).toEqual([{ name: 'AppealReport', args: [4] }]);
    });

    it('checks a name, offers the suggestions as chips and confirms it', () => {
        render(<NameChangeView />);
        act(() => state.ui.get('HC_NAME_CHANGE_INIT')({}));

        fireEvent.click(screen.getByText('tutorial.name_change.change'));
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Alice' } });
        fireEvent.click(screen.getByText('tutorial.name_change.check'));
        expect(state.sent).toEqual([{ name: 'CheckUserName', args: ['Alice'] }]);

        act(() => state.handlers.get(renderer.CheckUserNameResultMessageEvent)({ getParser: () => ({ resultCode: 5, nameSuggestions: ['Alice1'] }) }));
        fireEvent.click(screen.getByText('Alice1'));
        expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('Alice1');

        fireEvent.click(screen.getByText('tutorial.name_change.check'));
        act(() => state.handlers.get(renderer.CheckUserNameResultMessageEvent)({ getParser: () => ({ resultCode: 0, nameSuggestions: [] }) }));
        fireEvent.click(screen.getByText('tutorial.name_change.pick'));
        fireEvent.click(screen.getByText('generic.ok'));

        expect(state.sent.at(-1)).toEqual({ name: 'ChangeUserName', args: ['Alice1'] });
    });
});

describe('the phone Habbo Way', () => {
    it('pages through the booklet and starts the quiz from its last page', () => {
        const setHabboWayPage = vi.fn();
        const startQuiz = vi.fn();

        state.help = {};
        state.habboWay = { habboWayPage: 0, setHabboWayPage, bookletPage: -1, quiz: null, startQuiz };
        const { rerender } = render(<HelpView />);

        expect(screen.queryByTestId('help-pager-previous')).toBeNull();
        fireEvent.click(screen.getByTestId('help-pager-next'));
        expect(setHabboWayPage).toHaveBeenLastCalledWith(1);

        state.habboWay = { ...state.habboWay, habboWayPage: 99 };
        rerender(<HelpView />);
        fireEvent.click(screen.getByTestId('help-start-quiz'));
        expect(startQuiz).toHaveBeenCalledWith('HabboWay1');
    });

    it('answers a question with a big radio row and only then goes on', () => {
        const selectAnswer = vi.fn();
        const moveQuestion = vi.fn();
        const quiz = {
            quizCode: 'HabboWay1',
            questionIds: [1, 2],
            current: 0,
            page: 1,
            answers: [null, null],
            answerOrders: [[1, 0]],
            wrongQuestionIds: [],
            submitted: false
        };

        state.help = {};
        state.habboWay = { habboWayPage: -1, bookletPage: -1, quiz, selectAnswer, moveQuestion, reviewQuiz: vi.fn(), closeQuiz: vi.fn() };
        render(<HelpView />);

        expect(screen.getByTestId('help-quiz-progress')).toBeTruthy();
        expect((screen.getByTestId('help-quiz-next') as HTMLButtonElement).disabled).toBe(true);
        fireEvent.click(screen.getAllByRole('radio')[0]);
        expect(selectAnswer).toHaveBeenCalledWith(1);
    });
});
