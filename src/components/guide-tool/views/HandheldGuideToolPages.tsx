import type { FC, KeyboardEvent, ReactNode, RefObject } from 'react';
import { GUIDE_CHAT_MAX_LENGTH, LocalizeText, localizeWithFallback } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { Checkbox } from '../../../common/Checkbox';
import { HtmlContent } from '../../../common/HtmlContent';
import { HandheldActionBar, HandheldBackButton, HandheldPageButton } from '../../../common/handheld/HandheldPageParts';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { guideRequestTitle, guideRequestTypeText } from './guideRequestTexts';

/*
 * The pages of the guide tool on a phone (HandheldLeftovers.css). Each desktop view of the tool keeps its packets and
 * state and, on a phone, hands its data and handlers to its page here; GuideToolView puts the page in one sheet.
 */

/** A page of the guide sheet: what scrolls, and optionally the bar of actions under it. */
const GuidePage: FC<{ testId: string; actions?: ReactNode; children?: ReactNode; className?: string }> = ({
    testId,
    actions = null,
    children = null,
    className = ''
}) => (
    <NativeTextTree>
        <div className={`octane-handheld-page__detail octane-handheld-guide__page ${className}`.trim()} data-testid={testId}>
            <div className="octane-handheld-page__scroll">{children}</div>
            {actions && <HandheldActionBar>{actions}</HandheldActionBar>}
        </div>
    </NativeTextTree>
);

/** The request a session is about: its title, its type and the user's own words. */
const RequestCard: FC<{ description: string; requestType: number }> = ({ description, requestType }) => (
    <div className="octane-handheld-page__card octane-handheld-guide__request">
        <span className="octane-handheld-page__title">{guideRequestTitle(requestType)}</span>
        <span className="octane-handheld-page__muted">{guideRequestTypeText(requestType)}</span>
        <span className="octane-handheld-guide__quote">{description}</span>
    </div>
);

// ---------------------------------------------------------------- menu

export interface HandheldGuideMenuPageProps {
    isOnDuty: boolean;
    queues: { key: string; label: string; checked: boolean; onChange: (value: boolean) => void }[];
    counts: string[];
    talentEnabled: boolean;
    onToggleDuty: () => void;
    onForum: () => void;
    onTalent: () => void;
}

/** The helper's start page: the duty switch as a row, the queues to take, who is on duty, the forum and the talents. */
export const HandheldGuideMenuPage: FC<HandheldGuideMenuPageProps> = ({ isOnDuty, queues, counts, talentEnabled, onToggleDuty, onForum, onTalent }) => (
    <GuidePage testId="guide-page-menu">
        <BaseButton
            aria-checked={isOnDuty}
            aria-label={LocalizeText('guide.help.guide.tool.yourstatus')}
            className="octane-handheld-page__row octane-handheld-guide__duty"
            data-on={isOnDuty}
            role="switch"
            type="button"
            onClick={onToggleDuty}
        >
            <span className="octane-handheld-page__row-text">
                <span className="octane-handheld-page__row-hint">{LocalizeText('guide.help.guide.tool.yourstatus')}</span>
                <span className="octane-handheld-page__row-title">{LocalizeText(`guide.help.guide.tool.duty.${isOnDuty ? 'on' : 'off'}`)}</span>
            </span>
            <span aria-hidden="true" className="octane-handheld-page__switch" />
        </BaseButton>
        <div className="octane-handheld-page__heading">{LocalizeText('guide.help.guide.tool.tickettypeselection.caption')}</div>
        {queues.map((queue) => (
            <label key={queue.key} className="octane-handheld-page__row" data-disabled={isOnDuty ? '' : undefined}>
                <Checkbox checked={queue.checked} disabled={isOnDuty} onCheckedChange={queue.onChange} />
                <span className="octane-handheld-page__row-text">{queue.label}</span>
            </label>
        ))}
        {isOnDuty && (
            <div className="octane-handheld-page__muted octane-handheld-guide__locked">
                {localizeWithFallback('octane.handheld.leftovers.guide_queues_locked', 'Go off duty to change what you help with.')}
            </div>
        )}
        <div className="octane-handheld-page__card octane-handheld-guide__counts">
            {counts.map((count, index) => (
                // The counts carry the hotel's own markup (bold numbers).
                // biome-ignore lint/suspicious/noArrayIndexKey: the counts are lines of text in the caller's fixed order and carry no id.
                <HtmlContent key={index} html={count} policy="text" />
            ))}
        </div>
        <div className="octane-handheld-guide__links">
            <HandheldPageButton disabled onClick={onForum}>
                {LocalizeText('guide.help.guide.tool.forum.link')}
            </HandheldPageButton>
            <HandheldPageButton disabled={!talentEnabled} testId="guide-talent" onClick={onTalent}>
                {LocalizeText('guide.help.guide.tool.skill.link')}
            </HandheldPageButton>
        </div>
    </GuidePage>
);

// ---------------------------------------------------------------- a request offered to the helper

export const HandheldGuideAcceptPage: FC<{ description: string; requestType: number; countdown: ReactNode; onAccept: () => void; onSkip: () => void }> = ({
    description,
    requestType,
    countdown,
    onAccept,
    onSkip
}) => (
    <GuidePage
        actions={
            <>
                <HandheldPageButton testId="guide-skip" tone="danger" onClick={onSkip}>
                    {LocalizeText('guide.help.request.guide.accept.skip.link')}
                </HandheldPageButton>
                <HandheldPageButton testId="guide-accept" tone="primary" onClick={onAccept}>
                    {LocalizeText('guide.help.request.guide.accept.accept.button')}
                </HandheldPageButton>
            </>
        }
        testId="guide-page-accept"
    >
        <RequestCard description={description} requestType={requestType} />
        {countdown}
    </GuidePage>
);

// ---------------------------------------------------------------- the chat of a session

export interface HandheldGuideChatLine {
    key: string;
    own: boolean;
    name: string;
    figure: string;
    messages: { key: string; text: string; roomId: number }[];
}

export interface HandheldGuideOngoingPageProps {
    isGuide: boolean;
    partnerName: string;
    lines: HandheldGuideChatLine[];
    isTyping: boolean;
    messageText: string;
    placeholder: string;
    resolveLabel: string;
    endRef: RefObject<HTMLDivElement>;
    canReport: boolean;
    onMessageText: (text: string) => void;
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
    onSend: () => void;
    onVisit: () => void;
    onInvite: () => void;
    onReport: () => void;
    onResolve: () => void;
    onVisitRoom: (roomId: number) => void;
}

/**
 * A running session: the helper's visit / invite or the helper's name, the chat as bubbles, the field (16 px) with Say
 * pinned under it (the sheet ends above the keyboard, so the field rides on it) and the button that ends the session.
 */
export const HandheldGuideOngoingPage: FC<HandheldGuideOngoingPageProps> = (props) => {
    const { isGuide, partnerName, lines, isTyping, messageText, placeholder, resolveLabel, endRef, canReport } = props;

    return (
        <NativeTextTree>
            <div className="octane-handheld-page__detail octane-handheld-guide__page is-chat" data-testid="guide-page-ongoing">
                <div className="octane-handheld-guide__strip">
                    {isGuide ? (
                        <>
                            <HandheldPageButton testId="guide-visit" onClick={props.onVisit}>
                                {LocalizeText('guide.help.request.guide.ongoing.visit.button')}
                            </HandheldPageButton>
                            <HandheldPageButton testId="guide-invite" onClick={props.onInvite}>
                                {LocalizeText('guide.help.request.guide.ongoing.invite.button')}
                            </HandheldPageButton>
                        </>
                    ) : (
                        <span className="octane-handheld-page__row-text">
                            <span className="octane-handheld-page__row-title">{partnerName}</span>
                            <span className="octane-handheld-page__row-hint">{LocalizeText('guide.help.request.user.ongoing.guide.desc')}</span>
                        </span>
                    )}
                    <span className="octane-handheld-page__spacer" />
                    <HandheldPageButton disabled={!canReport} testId="guide-report" tone="quiet" onClick={props.onReport}>
                        {LocalizeText('guide.help.common.report.link')}
                    </HandheldPageButton>
                    {/* On its side the end of the session sits up here, so the chat keeps the height of the bar. */}
                    <HandheldPageButton className="octane-handheld-guide__resolve-side" testId="guide-resolve-side" tone="primary" onClick={props.onResolve}>
                        {resolveLabel}
                    </HandheldPageButton>
                </div>
                <div className="octane-handheld-guide__chat" data-testid="guide-chat">
                    {lines.map((line) => (
                        <div key={line.key} className="octane-handheld-guide__line" data-own={line.own}>
                            <span className="octane-handheld-guide__avatar">
                                <LayoutAvatarImageView headOnly direction={line.own ? 4 : 2} figure={line.figure} />
                            </span>
                            <div className="octane-handheld-guide__bubble">
                                <span className="octane-handheld-guide__name">{line.name}</span>
                                {line.messages.map((message) =>
                                    message.roomId ? (
                                        <BaseButton
                                            key={message.key}
                                            className="octane-handheld-guide__room"
                                            type="button"
                                            onClick={() => props.onVisitRoom(message.roomId)}
                                        >
                                            {message.text}
                                        </BaseButton>
                                    ) : (
                                        <span key={message.key} className="octane-handheld-guide__message">
                                            {message.text}
                                        </span>
                                    )
                                )}
                            </div>
                        </div>
                    ))}
                    {isTyping && <div className="octane-handheld-guide__typing">{LocalizeText('guide.help.common.typing')}</div>}
                    <div ref={endRef} />
                </div>
                <div className="octane-handheld-guide__composer">
                    <input
                        aria-label={placeholder}
                        className="octane-handheld-page__input"
                        data-testid="guide-input"
                        enterKeyHint="send"
                        maxLength={GUIDE_CHAT_MAX_LENGTH}
                        placeholder={placeholder}
                        type="text"
                        value={messageText}
                        onChange={(event) => props.onMessageText(event.target.value)}
                        onKeyDown={props.onKeyDown}
                    />
                    <HandheldPageButton disabled={!messageText.length} testId="guide-send" tone="primary" onClick={props.onSend}>
                        {LocalizeText('widgets.chatinput.say')}
                    </HandheldPageButton>
                </div>
                <HandheldActionBar>
                    <HandheldPageButton testId="guide-resolve" tone="primary" onClick={props.onResolve}>
                        {resolveLabel}
                    </HandheldPageButton>
                </HandheldActionBar>
            </div>
        </NativeTextTree>
    );
};

// ---------------------------------------------------------------- the user's side

export const HandheldGuideCreatePage: FC<{ text: string; maxLength: number; canSend: boolean; onText: (text: string) => void; onSend: () => void }> = ({
    text,
    maxLength,
    canSend,
    onText,
    onSend
}) => (
    <GuidePage
        actions={
            <HandheldPageButton disabled={!canSend} testId="guide-create-send" tone="primary" onClick={onSend}>
                {LocalizeText('guide.help.request.user.create.input.button')}
            </HandheldPageButton>
        }
        testId="guide-page-create"
    >
        <div className="octane-handheld-page__text">{LocalizeText('guide.help.request.user.create.help')}</div>
        <label className="octane-handheld-page__field">
            <textarea
                className="octane-handheld-page__textarea"
                data-testid="guide-create-text"
                maxLength={maxLength}
                placeholder={LocalizeText('guide.help.request.user.create.input.help')}
                value={text}
                onChange={(event) => onText(event.target.value)}
            />
            <span className="octane-handheld-page__field-hint octane-handheld-guide__counter">{`${text.length} / ${maxLength}`}</span>
        </label>
    </GuidePage>
);

export const HandheldGuidePendingPage: FC<{ description: string; requestType: number; waitingText: string; onCancel: () => void }> = ({
    description,
    requestType,
    waitingText,
    onCancel
}) => (
    <GuidePage
        actions={
            <HandheldPageButton testId="guide-cancel" tone="danger" onClick={onCancel}>
                {LocalizeText('guide.help.request.user.pending.cancel.button')}
            </HandheldPageButton>
        }
        testId="guide-page-pending"
    >
        <RequestCard description={description} requestType={requestType} />
        <div className="octane-handheld-page__card">
            <span className="octane-handheld-page__title">{LocalizeText('guide.help.request.user.pending.info.title')}</span>
            <span className="octane-handheld-page__text">{LocalizeText('guide.help.request.user.pending.info.message')}</span>
            <span className="octane-handheld-page__note">{waitingText}</span>
        </div>
    </GuidePage>
);

export const HandheldGuideFeedbackPage: FC<{ userName: string; canReport: boolean; onReport: () => void; onFeedback: (recommend: boolean) => void }> = ({
    userName,
    canReport,
    onReport,
    onFeedback
}) => {
    const hasHelper = !!userName && userName.length > 0;

    return (
        <GuidePage
            actions={
                hasHelper ? (
                    <>
                        <div className="octane-handheld-guide__question">{LocalizeText('guide.help.request.user.feedback.question')}</div>
                        <HandheldPageButton testId="guide-feedback-no" tone="danger" onClick={() => onFeedback(false)}>
                            {LocalizeText('guide.help.request.user.feedback.negative.button')}
                        </HandheldPageButton>
                        <HandheldPageButton testId="guide-feedback-yes" tone="primary" onClick={() => onFeedback(true)}>
                            {LocalizeText('guide.help.request.user.feedback.positive.button')}
                        </HandheldPageButton>
                    </>
                ) : null
            }
            testId="guide-page-feedback"
        >
            <div className="octane-handheld-page__card octane-handheld-guide__partner">
                <span className="octane-handheld-page__row-text">
                    <span className="octane-handheld-page__row-title">{userName}</span>
                    <span className="octane-handheld-page__row-hint">{LocalizeText('guide.help.request.user.feedback.guide.desc')}</span>
                </span>
                <HandheldPageButton disabled={!canReport} testId="guide-report" tone="quiet" onClick={onReport}>
                    {LocalizeText('guide.help.common.report.link')}
                </HandheldPageButton>
            </div>
            <div className="octane-handheld-page__card">
                <span className="octane-handheld-page__title">{LocalizeText('guide.help.request.user.feedback.closed.title')}</span>
                <span className="octane-handheld-page__text">{LocalizeText('guide.help.request.user.feedback.closed.desc')}</span>
            </div>
        </GuidePage>
    );
};

/** The end of a request without more to do: thanks, no helpers, something went wrong. */
export const HandheldGuideMessagePage: FC<{ testId: string; title?: string; text: string; actions?: ReactNode }> = ({
    testId,
    title,
    text,
    actions = null
}) => (
    <GuidePage actions={actions} testId={testId}>
        <div className="octane-handheld-page__card octane-handheld-guide__message-card">
            {title && <span className="octane-handheld-page__title">{title}</span>}
            <span className="octane-handheld-page__text">{text}</span>
        </div>
    </GuidePage>
);

export interface HandheldGuideReportPageProps {
    message: string;
    showError: boolean;
    onMessage: (text: string) => void;
    onSubmit: () => void;
    onClose: () => void;
}

/** Reporting the partner of a session: a page over the session with Back (the desktop's cancel link). */
export const HandheldGuideReportPage: FC<HandheldGuideReportPageProps> = ({ message, showError, onMessage, onSubmit, onClose }) => (
    <GuidePage
        actions={
            <HandheldPageButton testId="guide-report-send" tone="primary" onClick={onSubmit}>
                {localizeWithFallback('guide.help.request.user.create.input.button', 'Send')}
            </HandheldPageButton>
        }
        testId="guide-page-report"
    >
        <HandheldBackButton onClick={onClose} />
        <span className="octane-handheld-page__title">{localizeWithFallback('guide.help.request.emergency.title', 'Emergency help request')}</span>
        <div className="octane-handheld-page__text">
            {localizeWithFallback('guide.help.request.emergency.desc', 'Tell us what happened. The more details you give, the quicker we can help you.')}
        </div>
        {showError && (
            <div className="octane-handheld-page__note is-error" role="alert">
                {localizeWithFallback('guide.help.request.emergency.desc.error', 'The description cannot be empty.')}
            </div>
        )}
        <textarea
            aria-label={localizeWithFallback('guide.help.request.emergency.input.empty', 'Describe what happened')}
            aria-invalid={showError}
            className="octane-handheld-page__textarea"
            data-testid="guide-report-text"
            placeholder={localizeWithFallback('guide.help.request.emergency.input.empty', 'Describe what happened')}
            value={message}
            onChange={(event) => onMessage(event.target.value)}
        />
        <div className="octane-handheld-page__note is-tip">
            {localizeWithFallback('guide.help.request.emergency.help.title', 'An emergency help request is only meant for urgent problems.')}
        </div>
    </GuidePage>
);

// ---------------------------------------------------------------- the guardians' chat review

export const HandheldGuardianAcceptPage: FC<{
    countdown: ReactNode;
    image: string;
    title: string;
    type: string;
    description: string;
    acceptLabel: string;
    skipLabel: string;
    onAccept: () => void;
    onSkip: () => void;
}> = (props) => (
    <GuidePage
        actions={
            <>
                <HandheldPageButton testId="guardian-skip" tone="danger" onClick={props.onSkip}>
                    {props.skipLabel}
                </HandheldPageButton>
                <HandheldPageButton testId="guardian-accept" tone="primary" onClick={props.onAccept}>
                    {props.acceptLabel}
                </HandheldPageButton>
            </>
        }
        testId="guide-page-review-accept"
    >
        <div className="octane-handheld-guide__countdown">{props.countdown}</div>
        <div className="octane-handheld-page__card octane-handheld-guide__review">
            <img alt="" className="octane-handheld-guide__review-image" draggable={false} src={props.image} />
            <span className="octane-handheld-page__title">{props.title}</span>
            <span className="octane-handheld-page__muted">{props.type}</span>
            <span className="octane-handheld-page__text">{props.description}</span>
        </div>
    </GuidePage>
);

export interface HandheldGuardianVote {
    key: string;
    label: string;
    hint: string;
    image: string;
    onVote: () => void;
}

export interface HandheldGuardianLogLine {
    key: string;
    suspect: boolean;
    name: string;
    image: string;
    text: string;
}

export const HandheldGuardianVotePage: FC<{
    countdown: ReactNode;
    waiting: boolean;
    subtitle: string;
    time: string | null;
    waitingText: string;
    waitingIcon: ReactNode;
    lines: HandheldGuardianLogLine[];
    question: string;
    votes: HandheldGuardianVote[];
    closeLabel: string;
    onClose: () => void;
}> = (props) => (
    <GuidePage
        actions={
            <>
                <div className="octane-handheld-guide__question">{props.question}</div>
                <div className="octane-handheld-guide__votes">
                    {props.votes.map((vote) => (
                        <BaseButton
                            key={vote.key}
                            aria-label={`${vote.label}: ${vote.hint}`}
                            className="octane-handheld-guide__vote"
                            data-testid={`guardian-vote-${vote.key}`}
                            disabled={props.waiting}
                            type="button"
                            onClick={vote.onVote}
                        >
                            <img alt="" draggable={false} src={vote.image} />
                            <span>{vote.label}</span>
                        </BaseButton>
                    ))}
                </div>
                <HandheldPageButton testId="guardian-undecided" onClick={props.onClose}>
                    {props.closeLabel}
                </HandheldPageButton>
            </>
        }
        className="is-review"
        testId="guide-page-review-vote"
    >
        <div className="octane-handheld-guide__review-head">
            <span className="octane-handheld-page__text">
                {props.subtitle}
                {props.time && <span className="octane-handheld-page__muted">{` ${props.time}`}</span>}
            </span>
            <span className="octane-handheld-guide__countdown">{props.countdown}</span>
        </div>
        {props.waiting ? (
            <div className="octane-handheld-page__card octane-handheld-guide__waiting">
                <span className="octane-handheld-page__text">{props.waitingText}</span>
                {props.waitingIcon}
            </div>
        ) : (
            <div className="octane-handheld-guide__log" data-testid="guardian-log">
                {props.lines.map((line) => (
                    <div key={line.key} className="octane-handheld-guide__log-line" data-suspect={line.suspect}>
                        <img alt="" draggable={false} src={line.image} />
                        <span className="octane-handheld-guide__bubble">
                            <span className="octane-handheld-guide__name">{line.name}</span>
                            <span className="octane-handheld-guide__message">{line.text}</span>
                        </span>
                    </div>
                ))}
            </div>
        )}
    </GuidePage>
);

export const HandheldGuardianResultsPage: FC<{
    final: boolean;
    verdict: ReactNode;
    waitingTitle: string;
    waitingText: string;
    heading: string;
    rows: { key: string; own: boolean; text: string; icon: ReactNode }[];
    ownLabel: string;
    footer: string;
    closeLabel: string;
    onClose: () => void;
}> = (props) => (
    <GuidePage
        actions={
            <HandheldPageButton testId="guardian-close" onClick={props.onClose}>
                {props.closeLabel}
            </HandheldPageButton>
        }
        testId="guide-page-review-results"
    >
        {props.final ? (
            <div className="octane-handheld-page__card octane-handheld-guide__verdict">{props.verdict}</div>
        ) : (
            <div className="octane-handheld-page__card">
                <span className="octane-handheld-page__title">{props.waitingTitle}</span>
                <span className="octane-handheld-page__text">{props.waitingText}</span>
            </div>
        )}
        <div className="octane-handheld-page__heading">{props.heading}</div>
        <div className="octane-handheld-page__card octane-handheld-guide__results">
            {props.rows.map((row) => (
                <div key={row.key} className="octane-handheld-guide__result" data-own={row.own}>
                    {row.icon}
                    <span className="octane-handheld-page__text">{row.text}</span>
                    {row.own && <span className="octane-handheld-quests__chip is-accepted">{props.ownLabel}</span>}
                </div>
            ))}
        </div>
        <div className={`octane-handheld-page__text${props.final ? ' octane-handheld-guide__thanks' : ''}`}>{props.footer}</div>
    </GuidePage>
);
