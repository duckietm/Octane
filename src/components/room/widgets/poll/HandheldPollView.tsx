import type { FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import offerImage from '../../../../assets/images/poll/poll-prompt-offer.png';
import questionImage from '../../../../assets/images/poll/poll-prompt-question.png';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { Radio } from '../../../../common/Radio';

interface HandheldPollOfferViewProps {
    headline: string;
    summary: string;
    /** The poll was accepted and its questions are on their way: OK and Cancel wait. */
    starting: boolean;
    onAccept: () => void;
    onReject: () => void;
    onLater: () => void;
}

/**
 * A poll offered in the room, on a phone: a centred card (HandheldPlayerWidgets.css) with the desktop's picture,
 * headline and summary, and its three answers as 44 px pills (turn it down, later, OK). PollWidgetView keeps the
 * offer and sends the packets.
 */
export const HandheldPollOfferView: FC<HandheldPollOfferViewProps> = ({ headline, summary, starting, onAccept, onReject, onLater }) => (
    <HandheldCenterCard
        actions={
            <>
                <BaseButton className="octane-handheld-rx__button" disabled={starting} onClick={onReject}>
                    {localizeWithFallback('generic.cancel', 'Cancel')}...
                </BaseButton>
                <BaseButton className="octane-handheld-rx__button" onClick={onLater}>
                    {localizeWithFallback('poll_offer_later', 'Later')}
                </BaseButton>
                <BaseButton className="octane-handheld-rx__button is-primary" disabled={starting} onClick={onAccept}>
                    {localizeWithFallback('generic.ok', 'OK')}
                </BaseButton>
            </>
        }
        className="octane-handheld-poll"
        testId="handheld-poll-offer"
        title={localizeWithFallback('poll_offer_window', 'Poll')}
        onClose={onReject}
    >
        <div className="octane-handheld-poll__hero">
            <img alt="" className="octane-handheld-poll__image" draggable={false} src={offerImage} />
            <h4 className="octane-handheld-poll__headline">{headline || localizeWithFallback('poll_offer_title', 'Poll')}</h4>
        </div>
        <p className="octane-handheld-poll__text">{summary || localizeWithFallback('poll.default.summary', "We'd like to ask something...")}</p>
    </HandheldCenterCard>
);

interface HandheldPollQuestionViewProps {
    /** Names the radio group (the desktop's `poll-<poll>-<question>`). */
    groupName: string;
    startMessage: string;
    questionText: string;
    /** The choices' texts; empty for a question answered in words. */
    choices: readonly string[];
    isChoice: boolean;
    /** Several choices may be ticked (check boxes) instead of one (radios). */
    multi: boolean;
    selected: readonly number[];
    text: string;
    maxLength: number;
    pageNumber: number;
    pageCount: number;
    onToggle: (index: number) => void;
    onText: (text: string) => void;
    onSubmit: () => void;
    onCancel: () => void;
}

/**
 * One poll question on a phone: a centred card with the poll's headline, the page count, the question and its answers
 * as 48 px rows (a check box or a radio each, the whole row takes the finger) or a 16 px text field, then Cancel / OK.
 * PollWidgetView keeps the answers, the branching and the packets.
 */
export const HandheldPollQuestionView: FC<HandheldPollQuestionViewProps> = (props) => {
    const {
        groupName,
        startMessage,
        questionText,
        choices,
        isChoice,
        multi,
        selected,
        text,
        maxLength,
        pageNumber,
        pageCount,
        onToggle,
        onText,
        onSubmit,
        onCancel
    } = props;

    return (
        <HandheldCenterCard
            actions={
                <>
                    <BaseButton className="octane-handheld-rx__button" onClick={onCancel}>
                        {localizeWithFallback('generic.cancel', 'Cancel')}
                    </BaseButton>
                    <BaseButton className="octane-handheld-rx__button is-primary" onClick={onSubmit}>
                        {localizeWithFallback('generic.ok', 'OK')}
                    </BaseButton>
                </>
            }
            className="octane-handheld-poll"
            testId="handheld-poll-question"
            title={localizeWithFallback('poll_question_title', 'Poll')}
            onClose={onCancel}
        >
            <div className="octane-handheld-poll__hero">
                <img alt="" className="octane-handheld-poll__image" draggable={false} src={questionImage} />
                <div className="octane-handheld-poll__hero-text">
                    <h4 className="octane-handheld-poll__headline">{startMessage || localizeWithFallback('poll_question_headline', 'Poll')}</h4>
                    <span className="octane-handheld-poll__number">
                        {localizeWithFallback(
                            'poll_question_number',
                            `Question ${pageNumber}/${pageCount}`,
                            ['number', 'count'],
                            [pageNumber.toString(), pageCount.toString()]
                        )}
                    </span>
                </div>
            </div>
            <p className="octane-handheld-poll__question">{questionText}</p>
            {isChoice ? (
                <fieldset className="octane-handheld-poll__choices min-w-auto" aria-label={questionText}>
                    {choices.map((choice, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: an answer is its position in the question, which is what the selection holds
                        // biome-ignore lint/a11y/noLabelWithoutControl: the control is the check box or the radio the label picks between
                        <label key={index} className="octane-handheld-poll__choice" data-selected={selected.includes(index) || undefined}>
                            {multi ? (
                                <Checkbox checked={selected.includes(index)} onCheckedChange={() => onToggle(index)} />
                            ) : (
                                <Radio checked={selected.includes(index)} name={groupName} onCheckedChange={() => onToggle(index)} />
                            )}
                            <span className="octane-handheld-poll__choice-text">{choice}</span>
                        </label>
                    ))}
                </fieldset>
            ) : (
                <input
                    aria-label={questionText}
                    className="octane-handheld-rx__input"
                    enterKeyHint="send"
                    maxLength={maxLength}
                    type="text"
                    value={text}
                    onChange={(event) => onText(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && onSubmit()}
                />
            )}
        </HandheldCenterCard>
    );
};
