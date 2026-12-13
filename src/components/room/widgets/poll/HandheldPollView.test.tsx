import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../state/handheldStore';

const h = vi.hoisted(() => ({
    handlers: {} as Record<string, (event: unknown) => void>,
    startPoll: vi.fn(),
    rejectPoll: vi.fn(),
    answerPoll: vi.fn(),
    showConfirm: vi.fn(),
    simpleAlert: vi.fn()
}));

vi.mock('../../../../hooks', async () => ({
    ...(await vi.importActual<typeof import('../../../../hooks')>('../../../../hooks')),
    usePollActions: () => ({ startPoll: h.startPoll, rejectPoll: h.rejectPoll, answerPoll: h.answerPoll }),
    useNotificationActions: () => ({ simpleAlert: h.simpleAlert, showConfirm: h.showConfirm }),
    useUiEvent: (type: string, handler: (event: unknown) => void) => {
        h.handlers[type] = handler;
    }
}));

import { RoomWidgetPollUpdateEvent } from '../../../../api';
import { HandheldPollOfferView, HandheldPollQuestionView } from './HandheldPollView';
import { PollWidgetView } from './PollWidgetView';

const phone = (orientation: 'portrait' | 'landscape' = 'portrait') => act(() => useHandheldStore.setState({ layout: { active: true, orientation } }));

const questionProps = {
    groupName: 'poll-1-2',
    startMessage: 'Our survey',
    questionText: 'Which colour?',
    choices: ['Red', 'Blue'],
    isChoice: true,
    multi: false,
    selected: [] as number[],
    text: '',
    maxLength: 255,
    pageNumber: 1,
    pageCount: 3
};

describe('HandheldPollOfferView', () => {
    afterEach(cleanup);

    it('shows the offer and answers it from its three pills and the close button', () => {
        const onAccept = vi.fn();
        const onReject = vi.fn();
        const onLater = vi.fn();

        render(<HandheldPollOfferView headline="Our poll" starting={false} summary="Tell us" onAccept={onAccept} onLater={onLater} onReject={onReject} />);

        const card = screen.getByTestId('handheld-poll-offer');
        expect(within(card).getByRole('dialog')).toBeTruthy();
        expect(card).toHaveTextContent('Our poll');
        expect(card).toHaveTextContent('Tell us');

        fireEvent.click(screen.getByRole('button', { name: 'OK' }));
        fireEvent.click(screen.getByRole('button', { name: 'Later' }));
        fireEvent.click(screen.getByRole('button', { name: 'Cancel...' }));
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));

        expect(onAccept).toHaveBeenCalledTimes(1);
        expect(onLater).toHaveBeenCalledTimes(1);
        expect(onReject).toHaveBeenCalledTimes(2);
    });

    it('waits while the poll is starting', () => {
        render(<HandheldPollOfferView headline="" starting summary="" onAccept={vi.fn()} onLater={vi.fn()} onReject={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Cancel...' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Later' })).not.toBeDisabled();
    });
});

describe('HandheldPollQuestionView', () => {
    afterEach(cleanup);

    it('picks an answer from its row and sends or cancels', () => {
        const onToggle = vi.fn();
        const onSubmit = vi.fn();
        const onCancel = vi.fn();

        render(<HandheldPollQuestionView {...questionProps} selected={[1]} onCancel={onCancel} onSubmit={onSubmit} onText={vi.fn()} onToggle={onToggle} />);

        expect(screen.getByTestId('handheld-poll-question')).toHaveTextContent('Question 1/3');
        expect(screen.getByRole('radio', { name: 'Blue' })).toHaveAttribute('aria-checked', 'true');

        fireEvent.click(screen.getByRole('radio', { name: 'Red' }));
        expect(onToggle).toHaveBeenCalledWith(0);

        fireEvent.click(screen.getByRole('button', { name: 'OK' }));
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('offers check boxes for a question with several answers', () => {
        const onToggle = vi.fn();

        render(<HandheldPollQuestionView {...questionProps} multi onCancel={vi.fn()} onSubmit={vi.fn()} onText={vi.fn()} onToggle={onToggle} />);

        fireEvent.click(screen.getByRole('checkbox', { name: 'Blue' }));
        expect(onToggle).toHaveBeenCalledWith(1);
    });

    it('takes a written answer and sends it with Enter', () => {
        const onText = vi.fn();
        const onSubmit = vi.fn();

        render(
            <HandheldPollQuestionView
                {...questionProps}
                choices={[]}
                isChoice={false}
                onCancel={vi.fn()}
                onSubmit={onSubmit}
                onText={onText}
                onToggle={vi.fn()}
            />
        );

        const field = screen.getByRole('textbox', { name: 'Which colour?' });
        fireEvent.change(field, { target: { value: 'Green' } });
        fireEvent.keyDown(field, { key: 'Enter' });

        expect(onText).toHaveBeenCalledWith('Green');
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });
});

describe('PollWidgetView on a phone', () => {
    afterEach(() => {
        cleanup();
        for (const spy of [h.startPoll, h.rejectPoll, h.answerPoll, h.showConfirm]) spy.mockClear();
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    it('shows the offer as a phone card and starts or turns down the poll', () => {
        phone();
        render(<PollWidgetView />);
        act(() => h.handlers[RoomWidgetPollUpdateEvent.OFFER]({ id: 9, headline: 'Our poll', summary: 'Tell us' }));

        expect(screen.getByTestId('handheld-poll-offer')).toBeTruthy();
        expect(document.querySelector('.octane-widget-poll')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'OK' }));
        expect(h.startPoll).toHaveBeenCalledWith(9);
        expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();
    });

    it('answers a question and sends it through the desktop logic', () => {
        phone('landscape');
        render(<PollWidgetView />);
        act(() =>
            h.handlers[RoomWidgetPollUpdateEvent.CONTENT]({
                id: 5,
                startMessage: 'Survey',
                endMessage: '',
                npsPoll: false,
                questionArray: [
                    {
                        questionId: 11,
                        questionType: 1,
                        questionText: 'Pick one',
                        questionChoices: [
                            { value: 'a', choiceText: 'A', choiceType: 0 },
                            { value: 'b', choiceText: 'B', choiceType: 0 }
                        ],
                        children: []
                    }
                ]
            })
        );

        fireEvent.click(screen.getByRole('radio', { name: 'B' }));
        fireEvent.click(screen.getByRole('button', { name: 'OK' }));
        expect(h.answerPoll).toHaveBeenCalledWith(5, 11, ['b']);
    });

    it('asks before leaving a question', () => {
        phone();
        render(<PollWidgetView />);
        act(() =>
            h.handlers[RoomWidgetPollUpdateEvent.CONTENT]({
                id: 5,
                questionArray: [{ questionId: 11, questionType: 3, questionText: 'Why?', questionChoices: [], children: [] }]
            })
        );

        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(h.showConfirm).toHaveBeenCalledTimes(1);
    });

    it('keeps the desktop window off the phone', () => {
        render(<PollWidgetView />);
        act(() => h.handlers[RoomWidgetPollUpdateEvent.OFFER]({ id: 3, headline: 'Desk', summary: '' }));

        expect(screen.queryByTestId('handheld-poll-offer')).toBeNull();
        expect(document.querySelector('.octane-widget-poll')).not.toBeNull();
    });
});
