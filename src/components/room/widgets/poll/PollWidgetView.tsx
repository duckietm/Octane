import type { IPollQuestion } from '@octane/renderer';
import { type FC, useState } from 'react';
import {
    buildPollAnswers,
    countPollPages,
    localizeWithFallback,
    NotificationAlertType,
    nextPollQuestion,
    POLL_CHOICE_NO_BRANCH,
    POLL_CURSOR_START,
    POLL_QUESTION_CHECKBOX,
    POLL_QUESTION_RADIO,
    type PollCursor,
    RoomWidgetPollUpdateEvent
} from '../../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import offerImage from '../../../../assets/images/poll/poll-prompt-offer.png';
import questionImage from '../../../../assets/images/poll/poll-prompt-question.png';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { useNotificationActions, usePollActions, useUiEvent } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldPollOfferView, HandheldPollQuestionView } from './HandheldPollView';

interface PollOffer {
    id: number;
    headline: string;
    summary: string;
    starting: boolean;
}

interface PollContent {
    id: number;
    startMessage: string;
    endMessage: string;
    questions: IPollQuestion[];
    npsPoll: boolean;
    pageCount: number;
    question: IPollQuestion;
    cursor: PollCursor;
}

const MAX_TEXT_ANSWER_LENGTH = 255;

export const PollWidgetView: FC = () => {
    const [offer, setOffer] = useState<PollOffer>(null);
    const [content, setContent] = useState<PollContent>(null);
    const [selected, setSelected] = useState<number[]>([]);
    const [text, setText] = useState('');
    const { startPoll, rejectPoll, answerPoll } = usePollActions();
    const { simpleAlert = null, showConfirm = null } = useNotificationActions();

    const thank = (endMessage: string) =>
        simpleAlert(
            endMessage || localizeWithFallback('poll.default.thanks', 'Thanks for your response.'),
            NotificationAlertType.DEFAULT,
            null,
            null,
            localizeWithFallback('poll_thanks_title', 'Thanks!')
        );

    const showQuestion = (next: PollContent, choiceType: number) => {
        const step = nextPollQuestion(next.questions, next.cursor, next.npsPoll, choiceType);

        setSelected([]);
        setText('');

        if (!step) {
            setContent(null);
            thank(next.endMessage);

            return;
        }

        setContent({ ...next, question: step.question, cursor: step.cursor });
    };

    useUiEvent<RoomWidgetPollUpdateEvent>(RoomWidgetPollUpdateEvent.OFFER, (event) => {
        if (content) return;

        setOffer({ id: event.id, headline: event.headline ?? '', summary: event.summary ?? '', starting: false });
    });

    useUiEvent<RoomWidgetPollUpdateEvent>(RoomWidgetPollUpdateEvent.ERROR, () => {
        setOffer(null);
        setContent(null);
        simpleAlert(
            localizeWithFallback('poll.error', 'The poll could not be loaded.'),
            NotificationAlertType.DEFAULT,
            null,
            null,
            localizeWithFallback('win_error', 'Error!')
        );
    });

    useUiEvent<RoomWidgetPollUpdateEvent>(RoomWidgetPollUpdateEvent.CONTENT, (event) => {
        const questions = event.questionArray ?? [];

        setOffer(null);
        showQuestion(
            {
                id: event.id,
                startMessage: event.startMessage ?? '',
                endMessage: event.endMessage ?? '',
                questions,
                npsPoll: !!event.npsPoll,
                pageCount: countPollPages(questions),
                question: null,
                cursor: POLL_CURSOR_START
            },
            POLL_CHOICE_NO_BRANCH
        );
    });

    const isHandheld = useIsHandheld();

    const acceptOffer = () => {
        if (!offer || offer.starting) return;

        setOffer({ ...offer, starting: true });
        startPoll(offer.id);
    };

    const rejectOffer = () => {
        if (!offer) return;

        rejectPoll(offer.id);
        setOffer(null);
    };

    // Closing without an answer sends nothing, like Habbo; the poll is offered again on the next visit.
    const cancelContent = () => {
        showConfirm(
            localizeWithFallback('poll_cancel_confirm_long', "Are you sure you want to stop answering the poll? You can't continue later."),
            () => setContent(null),
            null,
            null,
            null,
            localizeWithFallback('poll_cancel_confirm_title', 'Cancel poll')
        );
    };

    const toggleChoice = (index: number) => {
        if (!content) return;

        if (content.question.questionType === POLL_QUESTION_CHECKBOX) {
            setSelected((prev) => (prev.includes(index) ? prev.filter((value) => value !== index) : [...prev, index]));

            return;
        }

        setSelected([index]);
    };

    const submitAnswer = () => {
        if (!content?.question) return;

        const question = content.question;
        const answers = buildPollAnswers(question, selected, text);

        if (!answers.length || (answers.length === 1 && !answers[0].length)) {
            simpleAlert(
                localizeWithFallback('poll_alert_answer_missing', 'Please give an answer'),
                NotificationAlertType.DEFAULT,
                null,
                null,
                localizeWithFallback('win_error', 'Error!')
            );

            return;
        }

        answerPoll(content.id, question.questionId, answers);

        const choiceType =
            content.npsPoll && question.questionType === POLL_QUESTION_RADIO && selected.length
                ? (question.questionChoices[selected[0]]?.choiceType ?? POLL_CHOICE_NO_BRANCH)
                : POLL_CHOICE_NO_BRANCH;

        showQuestion(content, choiceType);
    };

    if (offer) {
        if (isHandheld) {
            return (
                <HandheldPollOfferView
                    headline={offer.headline}
                    starting={offer.starting}
                    summary={offer.summary}
                    onAccept={acceptOffer}
                    onLater={() => setOffer(null)}
                    onReject={rejectOffer}
                />
            );
        }

        return (
            <NativeTextTree>
                <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="octane-widget-poll octane-poll" theme="primary-slim">
                    <OctaneCardHeaderView headerText={localizeWithFallback('poll_offer_window', 'Poll')} onCloseClick={rejectOffer} />
                    <OctaneCardContentView gap={0} overflow="hidden">
                        <div className="octane-poll-header is-offer">
                            <img alt="" className="octane-poll-header__image is-offer" src={offerImage} draggable={false} />
                            <div className="octane-poll-header__headline">{offer.headline || localizeWithFallback('poll_offer_title', 'Poll')}</div>
                        </div>
                        <div className="octane-poll-body">{offer.summary || localizeWithFallback('poll.default.summary', "We'd like to ask something...")}</div>
                        <div className="octane-poll-footer">
                            <BaseButton className="octane-poll-link" disabled={offer.starting} type="button" onClick={rejectOffer}>
                                {localizeWithFallback('generic.cancel', 'Cancel')}...
                            </BaseButton>
                            <BaseButton className="octane-poll-link is-later" type="button" onClick={() => setOffer(null)}>
                                {localizeWithFallback('poll_offer_later', 'Later')}
                            </BaseButton>
                            <BaseButton className="octane-poll-ok" disabled={offer.starting} type="button" onClick={acceptOffer}>
                                {localizeWithFallback('generic.ok', 'OK')}
                            </BaseButton>
                        </div>
                    </OctaneCardContentView>
                </OctaneCardView>
            </NativeTextTree>
        );
    }

    if (!content?.question) return null;

    const question = content.question;
    const isChoice = question.questionType === POLL_QUESTION_RADIO || question.questionType === POLL_QUESTION_CHECKBOX;
    const pageNumber = Math.min(content.cursor.index + 1, Math.max(content.pageCount, 1));

    if (isHandheld) {
        return (
            <HandheldPollQuestionView
                choices={(question.questionChoices ?? []).map((choice) => choice.choiceText)}
                groupName={`poll-${content.id}-${question.questionId}`}
                isChoice={isChoice}
                maxLength={MAX_TEXT_ANSWER_LENGTH}
                multi={question.questionType === POLL_QUESTION_CHECKBOX}
                pageCount={content.pageCount}
                pageNumber={pageNumber}
                questionText={question.questionText}
                selected={selected}
                startMessage={content.startMessage}
                text={text}
                onCancel={cancelContent}
                onSubmit={submitAnswer}
                onText={setText}
                onToggle={toggleChoice}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="octane-widget-poll octane-poll" theme="primary-slim">
                <OctaneCardHeaderView headerText={localizeWithFallback('poll_question_title', 'Poll')} onCloseClick={cancelContent} />
                <OctaneCardContentView gap={0} overflow="hidden">
                    <div className="octane-poll-header">
                        <img alt="" className="octane-poll-header__image" src={questionImage} draggable={false} />
                        <div className="octane-poll-header__headline">{content.startMessage || localizeWithFallback('poll_question_headline', 'Poll')}</div>
                    </div>
                    <div className="octane-poll-body is-question">
                        <div className="octane-poll-question">{question.questionText}</div>
                        <div className="octane-poll-answers">
                            {isChoice &&
                                (question.questionChoices ?? []).map((choice, index) => (
                                    // biome-ignore lint/suspicious/noArrayIndexKey: an answer is its position in the question, which is what the selection holds
                                    // biome-ignore lint/a11y/noLabelWithoutControl: the control is the check box or the radio the label picks between
                                    <label key={index} className="octane-poll-answer">
                                        {question.questionType === POLL_QUESTION_CHECKBOX ? (
                                            <Checkbox checked={selected.includes(index)} onCheckedChange={() => toggleChoice(index)} />
                                        ) : (
                                            <Radio
                                                checked={selected.includes(index)}
                                                name={`poll-${content.id}-${question.questionId}`}
                                                onCheckedChange={() => toggleChoice(index)}
                                            />
                                        )}
                                        <span>{choice.choiceText}</span>
                                    </label>
                                ))}
                            {!isChoice && (
                                <input
                                    className="octane-poll-text"
                                    maxLength={MAX_TEXT_ANSWER_LENGTH}
                                    type="text"
                                    value={text}
                                    onChange={(event) => setText(event.target.value)}
                                    onKeyDown={(event) => event.key === 'Enter' && submitAnswer()}
                                />
                            )}
                        </div>
                    </div>
                    <div className="octane-poll-footer">
                        <span className="octane-poll-number">
                            {localizeWithFallback(
                                'poll_question_number',
                                `Question ${pageNumber}/${content.pageCount}`,
                                ['number', 'count'],
                                [pageNumber.toString(), content.pageCount.toString()]
                            )}
                        </span>
                        <BaseButton className="octane-poll-link" type="button" onClick={cancelContent}>
                            {localizeWithFallback('generic.cancel', 'Cancel')}
                        </BaseButton>
                        <BaseButton className="octane-poll-ok" type="button" onClick={submitAnswer}>
                            {localizeWithFallback('generic.ok', 'OK')}
                        </BaseButton>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
