import {
    AddLinkEventTracker,
    GetSessionDataManager,
    GuideOnDutyStatusMessageEvent,
    GuideSessionAttachedMessageEvent,
    GuideSessionCreateMessageComposer,
    GuideSessionDetachedMessageEvent,
    GuideSessionEndedMessageEvent,
    GuideSessionErrorMessageEvent,
    GuideSessionGetRequesterRoomMessageComposer,
    GuideSessionInvitedToGuideRoomMessageEvent,
    GuideSessionMessageMessageEvent,
    GuideSessionOnDutyUpdateMessageComposer,
    GuideSessionPartnerIsTypingMessageEvent,
    GuideSessionStartedMessageEvent,
    type ILinkEventTracker,
    PerkAllowancesMessageEvent,
    PerkEnum,
    RemoveLinkEventTracker
} from '@octane/renderer';
import { type FC, type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
    appendGuideToolMessage,
    GetConfigurationValue,
    GuideSessionState,
    GuideToolMessage,
    type GuideToolMessageGroup,
    guardianText,
    isSafeExternalUrl,
    LocalizeText,
    localizeWithFallback,
    SendMessageComposer
} from '../../api';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_PAN_ONLY_SCALE } from '../../api/handheld/handheldWindowFit';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { DraggableWindow } from '../../common/draggable-window';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { GuideToolEvent } from '../../events';
import { useGuardianChatReview, useGuideIdleOffDuty, useMessageEvent, useNotificationActions, useUiEvent } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { GuardianChatReviewAcceptView } from './views/GuardianChatReviewAcceptView';
import { GuardianChatReviewResultsView } from './views/GuardianChatReviewResultsView';
import { GuardianChatReviewVoteView } from './views/GuardianChatReviewVoteView';
import { GuideToolAcceptView } from './views/GuideToolAcceptView';
import { GuideToolMenuView } from './views/GuideToolMenuView';
import { GuideToolOngoingView } from './views/GuideToolOngoingView';
import { GuideToolReportView } from './views/GuideToolReportView';
import { GuideToolUserCreateRequestView } from './views/GuideToolUserCreateRequestView';
import { GuideToolUserFeedbackView } from './views/GuideToolUserFeedbackView';
import { GuideToolUserNoHelpersView } from './views/GuideToolUserNoHelpersView';
import { GuideToolUserPendingView } from './views/GuideToolUserPendingView';
import { GuideToolUserSomethingWrogView } from './views/GuideToolUserSomethingWrogView';
import { GuideToolUserThanksView } from './views/GuideToolUserThanksView';

type GuideSessionRole = 'guide' | 'user' | null;

/** The kind of request: 0 and 2 are tours through the hotel, 1 asks for instructions. */
const GUIDE_REQUEST_INSTRUCTIONS = 1;
/** The end reason of a session whose other side lost the connection. */
const GUIDE_SESSION_DISCONNECTED = 0;

export const GuideToolView: FC = () => {
    const [isVisible, setIsVisible] = useState<boolean>(false);
    const [headerText, setHeaderText] = useState<string>(LocalizeText('guide.help.guide.tool.title'));
    const [noCloseButton, setNoCloseButton] = useState<boolean>(false);
    const [sessionState, setSessionState] = useState<string>(GuideSessionState.GUIDE_TOOL_MENU);

    const [isOnDuty, setIsOnDuty] = useState<boolean>(false);
    const isOnDutyRef = useRef(false);
    isOnDutyRef.current = isOnDuty;
    const [isHandlingBullyReports, setIsHandlingBullyReports] = useState<boolean>(false);
    const [isHandlingGuideRequests, setIsHandlingGuideRequests] = useState<boolean>(false);
    const [isHandlingHelpRequests, setIsHandlingHelpRequests] = useState<boolean>(false);

    const [helpersOnDuty, setHelpersOnDuty] = useState<number>(0);
    const [guidesOnDuty, setGuidesOnDuty] = useState<number>(0);
    const [guardiansOnDuty, setGuardiansOnDuty] = useState<number>(0);

    const [userRequest, setUserRequest] = useState<string>('');

    const [helpRequestDescription, setHelpRequestDescription] = useState<string>(null);
    const [helpRequestAverageTime, setHelpRequestAverageTime] = useState<number>(0);

    const [ongoingUserId, setOngoingUserId] = useState<number>(0);
    const [ongoingUsername, setOngoingUsername] = useState<string>(null);
    const [ongoingFigure, setOngoingFigure] = useState<string>(null);
    const [ongoingIsTyping, setOngoingIsTyping] = useState<boolean>(false);
    const [ongoingMessageGroups, setOngoingMessageGroups] = useState<GuideToolMessageGroup[]>([]);
    const [helpRequestType, setHelpRequestType] = useState<number>(GUIDE_REQUEST_INSTRUCTIONS);
    const [requestCount, setRequestCount] = useState(0);
    /** The side this user has in the session, whether or not they are on duty: a guide can ask for help too. */
    const [sessionRole, setSessionRole] = useState<GuideSessionRole>(null);
    const [isReporting, setIsReporting] = useState<boolean>(false);
    const [canJudgeChatReviews, setCanJudgeChatReviews] = useState<boolean>(true);
    // Phone layout: the sheet put aside to see the room (a visit during a session), brought back from the bar at the top.
    const [isAside, setIsAside] = useState<boolean>(false);
    const isHandheld = useIsHandheld();

    const { simpleAlert = null, showConfirm = null } = useNotificationActions();
    const { review, accept: acceptReview, skip: skipReview, vote: voteReview, close: closeReview } = useGuardianChatReview();

    // A review offered to the guardian opens the guide tool on it, as AIR opens the chat review window.
    useEffect(() => {
        if (!review.state) return;

        setIsVisible(true);
        // Something to answer is never left behind the phone's peek bar.
        setIsAside(false);
    }, [review.state]);

    // Closed means put back: the tool opens as a sheet again, not as the peek bar it was left as.
    useEffect(() => {
        if (!isVisible) setIsAside(false);
    }, [isVisible]);

    useGuideIdleOffDuty(isOnDuty && !sessionRole && !review.state, () => {
        setIsOnDuty(false);
        SendMessageComposer(new GuideSessionOnDutyUpdateMessageComposer(false, false, false, false));
    });

    const isMenuOpen = isVisible && sessionState === GuideSessionState.GUIDE_TOOL_MENU && !sessionRole;
    const askOnDutyCounts = useEffectEvent(() =>
        SendMessageComposer(
            new GuideSessionOnDutyUpdateMessageComposer(
                isOnDuty,
                isOnDuty && isHandlingGuideRequests,
                isOnDuty && isHandlingHelpRequests,
                isOnDuty && isHandlingBullyReports
            )
        )
    );

    useEffect(() => {
        if (isMenuOpen) askOnDutyCounts();
    }, [isMenuOpen]);

    const clearSession = () => {
        setSessionRole(null);
        setOngoingUserId(0);
        setOngoingUsername(null);
        setOngoingFigure(null);
        setOngoingIsTyping(false);
        setOngoingMessageGroups([]);
    };

    /** The helper lost the connection: the same request goes out again. */
    const resubmitRequest = () => SendMessageComposer(new GuideSessionCreateMessageComposer(helpRequestType, helpRequestDescription ?? ''));

    const updateSessionState = useCallback((newState: string, replacement?: string) => {
        // A new session page (a request to accept, a chat that started or ended) shows itself on a phone.
        setIsAside(false);

        switch (newState) {
            case GuideSessionState.GUIDE_TOOL_MENU:
                setHeaderText(LocalizeText('guide.help.guide.tool.title'));
                setNoCloseButton(false);
                break;
            case GuideSessionState.GUIDE_ACCEPT:
                setHeaderText(LocalizeText('guide.help.request.guide.accept.title'));
                setNoCloseButton(true);
                break;
            case GuideSessionState.GUIDE_ONGOING:
                setHeaderText(LocalizeText('guide.help.request.guide.ongoing.title', ['name'], [replacement]));
                setNoCloseButton(true);
                break;
            case GuideSessionState.USER_CREATE:
                setHeaderText(LocalizeText('guide.help.request.user.create.title'));
                setNoCloseButton(false);
                break;
            case GuideSessionState.USER_PENDING:
                setHeaderText(LocalizeText('guide.help.request.user.pending.title'));
                setNoCloseButton(true);
                break;
            case GuideSessionState.USER_ONGOING:
                setHeaderText(LocalizeText('guide.help.request.user.ongoing.title', ['name'], [replacement]));
                setNoCloseButton(true);
                break;
            case GuideSessionState.USER_FEEDBACK:
                setHeaderText(LocalizeText('guide.help.request.user.feedback.title'));
                setNoCloseButton(true);
                break;
            case GuideSessionState.USER_THANKS:
                setHeaderText(LocalizeText('guide.help.request.user.thanks.title'));
                setNoCloseButton(false);
                break;
            case GuideSessionState.USER_NO_HELPERS:
                setHeaderText(LocalizeText('guide.help.request.no_tour_guides.heading'));
                setNoCloseButton(false);
                break;
            case GuideSessionState.USER_GUIDE_DISCONNECTED:
            case GuideSessionState.USER_SOMETHING_WRONG:
                setHeaderText(LocalizeText('guide.help.request.user.guide.disconnected.error.heading'));
                setNoCloseButton(false);
                break;
        }

        setSessionState(newState);
        setIsVisible(true);
    }, []);

    const onGuideToolEvent = useCallback(
        (event: GuideToolEvent) => {
            switch (event.type) {
                case GuideToolEvent.SHOW_GUIDE_TOOL:
                    setIsVisible(true);
                    return;
                case GuideToolEvent.HIDE_GUIDE_TOOL:
                    setIsVisible(false);
                    return;
                case GuideToolEvent.TOGGLE_GUIDE_TOOL:
                    setIsVisible((value) => !value);
                    return;
                case GuideToolEvent.CREATE_HELP_REQUEST:
                    if (sessionRole) {
                        setIsAside(false);
                        setIsVisible(true);
                        return;
                    }

                    updateSessionState(GuideSessionState.USER_CREATE);
                    return;
            }
        },
        [updateSessionState, sessionRole]
    );

    useUiEvent(GuideToolEvent.SHOW_GUIDE_TOOL, onGuideToolEvent);
    useUiEvent(GuideToolEvent.HIDE_GUIDE_TOOL, onGuideToolEvent);
    useUiEvent(GuideToolEvent.TOGGLE_GUIDE_TOOL, onGuideToolEvent);
    useUiEvent(GuideToolEvent.CREATE_HELP_REQUEST, onGuideToolEvent);

    useMessageEvent<PerkAllowancesMessageEvent>(PerkAllowancesMessageEvent, (event) => {
        const parser = event.getParser();

        setCanJudgeChatReviews(parser.isAllowed(PerkEnum.JUDGE_CHAT_REVIEWS));

        if (!parser.isAllowed(PerkEnum.USE_GUIDE_TOOL) && isOnDuty) {
            setIsOnDuty(false);
            SendMessageComposer(new GuideSessionOnDutyUpdateMessageComposer(false, false, false, false));
        }
    });

    useMessageEvent<GuideOnDutyStatusMessageEvent>(GuideOnDutyStatusMessageEvent, (event) => {
        const parser = event.getParser();

        setIsOnDuty(parser.onDuty);
        setGuidesOnDuty(parser.guidesOnDuty);
        setHelpersOnDuty(parser.helpersOnDuty);
        setGuardiansOnDuty(parser.guardiansOnDuty);
    });

    useMessageEvent<GuideSessionAttachedMessageEvent>(GuideSessionAttachedMessageEvent, (event) => {
        const parser = event.getParser();

        setHelpRequestDescription(parser.helpRequestDescription);
        setHelpRequestAverageTime(parser.roleSpecificWaitTime);
        setHelpRequestType(parser.helpRequestType ?? GUIDE_REQUEST_INSTRUCTIONS);
        setRequestCount((count) => count + 1);

        if (parser.asGuide && isOnDuty) {
            setSessionRole('guide');
            updateSessionState(GuideSessionState.GUIDE_ACCEPT);
        }

        if (!parser.asGuide) {
            setSessionRole('user');
            updateSessionState(GuideSessionState.USER_PENDING);
        }
    });

    useMessageEvent<GuideSessionStartedMessageEvent>(GuideSessionStartedMessageEvent, (event) => {
        const parser = event.getParser();
        const asGuide = sessionRole ? sessionRole === 'guide' : isOnDuty;

        setSessionRole(asGuide ? 'guide' : 'user');

        if (asGuide) {
            setOngoingUserId(parser.requesterUserId);
            setOngoingUsername(parser.requesterName);
            setOngoingFigure(parser.requesterFigure);
            updateSessionState(GuideSessionState.GUIDE_ONGOING, parser.requesterName);

            if (helpRequestType !== GUIDE_REQUEST_INSTRUCTIONS)
                showConfirm?.(
                    LocalizeText('guide.help.request.join.room.summary', ['name'], [parser.requesterName]),
                    () => SendMessageComposer(new GuideSessionGetRequesterRoomMessageComposer()),
                    null,
                    null,
                    null,
                    LocalizeText('guide.help.request.join.room.title')
                );
        } else {
            setOngoingUserId(parser.guideUserId);
            setOngoingUsername(parser.guideName);
            setOngoingFigure(parser.guideFigure);
            updateSessionState(GuideSessionState.USER_ONGOING, parser.guideName);
        }
    });

    useMessageEvent<GuideSessionPartnerIsTypingMessageEvent>(GuideSessionPartnerIsTypingMessageEvent, (event) => {
        const parser = event.getParser();

        setOngoingIsTyping(parser.isTyping);
    });

    useMessageEvent<GuideSessionMessageMessageEvent>(GuideSessionMessageMessageEvent, (event) => {
        const parser = event.getParser();

        // As an updater: two messages handled in one frame both see the list with the other one in it. The values are
        // read now, as the parser is reused by the next packet before the updater runs.
        const senderId = parser.senderId;
        const message = new GuideToolMessage(parser.chatMessage);

        setOngoingMessageGroups((groups) => appendGuideToolMessage(groups, senderId, message));
    });

    useMessageEvent<GuideSessionInvitedToGuideRoomMessageEvent>(GuideSessionInvitedToGuideRoomMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.roomId !== 0) {
            const guideId = sessionRole === 'guide' ? GetSessionDataManager().userId : ongoingUserId;

            const invite = new GuideToolMessage(parser.roomName, parser.roomId);

            setOngoingMessageGroups((groups) => appendGuideToolMessage(groups, guideId, invite));
        }
    });

    useMessageEvent<GuideSessionEndedMessageEvent>(GuideSessionEndedMessageEvent, (event) => {
        if (!sessionRole) return;

        if (sessionRole === 'guide') {
            clearSession();
            updateSessionState(GuideSessionState.GUIDE_TOOL_MENU);
        } else if (sessionState === GuideSessionState.USER_PENDING) {
            clearSession();
            processAction('close');
        } else if (event.getParser()?.endReason === GUIDE_SESSION_DISCONNECTED) {
            clearSession();
            updateSessionState(GuideSessionState.USER_GUIDE_DISCONNECTED);
        } else {
            updateSessionState(GuideSessionState.USER_FEEDBACK);
        }
    });

    useMessageEvent<GuideSessionErrorMessageEvent>(GuideSessionErrorMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.errorCode <= 1 && sessionRole !== 'guide') clearSession();

        // SOMETHING_WRONG_REQUEST = 0, NO_HELPERS_AVAILABLE = 1, NO_GUARDIANS_AVAILABLE = 2 / 3

        switch (parser.errorCode) {
            case 0:
                updateSessionState(GuideSessionState.USER_SOMETHING_WRONG);
                break;
            case 1:
                updateSessionState(GuideSessionState.USER_NO_HELPERS);
                break;
            case 2:
            case 3:
                // AIR setStateClosedWithNotification: the bully report went to the moderators instead.
                simpleAlert(
                    guardianText('guide.bully.request.error.not_enough_guardians.message'),
                    null,
                    null,
                    null,
                    guardianText('guide.bully.request.error.not_enough_guardians.title')
                );
                break;
        }
    });

    useMessageEvent<GuideSessionDetachedMessageEvent>(GuideSessionDetachedMessageEvent, () => {
        if (!sessionRole) return;

        clearSession();
        setIsReporting(false);

        if (sessionRole === 'guide') updateSessionState(GuideSessionState.GUIDE_TOOL_MENU);
        else if (sessionState === GuideSessionState.USER_FEEDBACK) updateSessionState(GuideSessionState.USER_THANKS);
        else processAction('close');
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'tour':
                        // Official HabboHelp.requestGuide: a tour request (type 0) with the tour text.
                        if (!GetConfigurationValue<boolean>('guides.enabled') || sessionRole) return;

                        SendMessageComposer(new GuideSessionCreateMessageComposer(0, LocalizeText('guide.help.request.tour.description')));
                        return;
                }
            },
            eventUrlPrefix: 'help/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [sessionRole]);

    const processAction = useCallback(
        (action: string) => {
            switch (action) {
                case 'close':
                    setIsVisible(false);
                    setIsReporting(false);
                    setUserRequest('');
                    setSessionState(GuideSessionState.GUIDE_TOOL_MENU);
                    return;
                case 'toggle_duty': {
                    if (!isHandlingBullyReports && !isHandlingGuideRequests && !isHandlingHelpRequests) {
                        simpleAlert(
                            LocalizeText('guide.help.guide.tool.noqueueselected.message'),
                            null,
                            null,
                            null,
                            LocalizeText('guide.help.guide.tool.noqueueselected.caption'),
                            null
                        );
                        return;
                    }

                    // Toggled from a ref, not inside a state updater: an updater may run twice (StrictMode).
                    const wasOnDuty = isOnDutyRef.current;
                    isOnDutyRef.current = !wasOnDuty;
                    setIsOnDuty(!wasOnDuty);
                    SendMessageComposer(
                        new GuideSessionOnDutyUpdateMessageComposer(
                            !wasOnDuty,
                            wasOnDuty ? false : isHandlingGuideRequests,
                            wasOnDuty ? false : isHandlingHelpRequests,
                            wasOnDuty ? false : isHandlingBullyReports
                        )
                    );

                    return;
                }
                case 'forum_link': {
                    const url: string = GetConfigurationValue<string>('group.homepage.url', '').replace(
                        '%groupid%',
                        String(GetConfigurationValue<number>('guide.help.alpha.groupid', 0))
                    );
                    // A hotel without a group homepage set opened an empty tab; only a web URL is opened.
                    if (isSafeExternalUrl(url)) window.open(url, '_blank', 'noopener,noreferrer');
                    return;
                }
            }
        },
        [isHandlingBullyReports, isHandlingGuideRequests, isHandlingHelpRequests, simpleAlert]
    );

    if (!isVisible) return null;

    /**
     * Phone layout: the tool is one sheet in the phone's own look (HandheldLeftovers.css) whose pages are the session's states;
     * the views hand their data and packets to their phone pages. While a session must not be left (accept, chat, pending,
     * feedback) the close button is hidden as on the desktop; the eye puts the sheet aside to see the room.
     */
    const renderHandheldSheet = (title: string, locked: boolean, onClose: () => void, page: ReactNode) => {
        const showRoom = localizeWithFallback('octane.handheld.window.peek', 'Show the room');

        return (
            <NativeTextTree>
                <DraggableWindow
                    handheldSheet
                    handheldPeek={isAside ? { label: title, forced: true, onReturn: () => setIsAside(false) } : undefined}
                    uniqueKey="guide-tool"
                >
                    <HandheldSheetFrame
                        className={`octane-handheld-page octane-handheld-guide${locked ? ' is-locked' : ''}`}
                        headerExtra={
                            <BaseButton
                                aria-label={showRoom}
                                className="octane-handheld-sheet__caption-button octane-handheld-guide__look"
                                data-testid="guide-show-room"
                                onClick={() => setIsAside(true)}
                            >
                                <svg aria-hidden="true" viewBox="0 0 16 16">
                                    <path d="M1.5 8 C3.5 4.5 5.6 3 8 3 C10.4 3 12.5 4.5 14.5 8 C12.5 11.5 10.4 13 8 13 C5.6 13 3.5 11.5 1.5 8 Z" />
                                    <circle cx="8" cy="8" r="2.2" />
                                </svg>
                            </BaseButton>
                        }
                        icon="icon-me-helper-tool"
                        title={title}
                        onClose={() => {
                            setIsAside(false);
                            onClose();
                        }}
                    >
                        <div className="octane-handheld-page__layout">{page}</div>
                    </HandheldSheetFrame>
                </DraggableWindow>
            </NativeTextTree>
        );
    };

    if (review.state) {
        const reviewHeader: Record<string, string> = {
            [GuideSessionState.GUARDIAN_CHAT_REVIEW_ACCEPT]: 'guide.bully.request.guide.accept.title',
            [GuideSessionState.GUARDIAN_CHAT_REVIEW_WAIT_FOR_VOTERS]: 'guide.bully.request.guide.vote.title',
            [GuideSessionState.GUARDIAN_CHAT_REVIEW_VOTE]: 'guide.bully.request.guide.vote.title',
            [GuideSessionState.GUARDIAN_CHAT_REVIEW_WAIT_FOR_RESULTS]: 'guide.bully.request.guide.results.title',
            [GuideSessionState.GUARDIAN_CHAT_REVIEW_RESULTS]: 'guide.bully.request.guide.results.final.title'
        };
        // Only the two result windows have a close button (AIR openWindow(..., true)).
        const reviewClosable =
            review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_WAIT_FOR_RESULTS || review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_RESULTS;
        const reviewPage = (
            <>
                {review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_ACCEPT && (
                    <GuardianChatReviewAcceptView
                        countdownId={review.countdownId}
                        countdownSeconds={review.countdownSeconds}
                        onAccept={acceptReview}
                        onSkip={skipReview}
                    />
                )}
                {(review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_WAIT_FOR_VOTERS || review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_VOTE) && (
                    <GuardianChatReviewVoteView
                        countdownId={review.countdownId}
                        countdownSeconds={review.countdownSeconds}
                        record={review.record}
                        waiting={review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_WAIT_FOR_VOTERS}
                        onClose={closeReview}
                        onVote={voteReview}
                    />
                )}
                {(review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_WAIT_FOR_RESULTS ||
                    review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_RESULTS) && (
                    <GuardianChatReviewResultsView
                        final={review.state === GuideSessionState.GUARDIAN_CHAT_REVIEW_RESULTS}
                        ownVote={review.ownVote}
                        statuses={review.statuses}
                        winningVote={review.winningVote}
                        onClose={closeReview}
                    />
                )}
            </>
        );

        if (isHandheld) return renderHandheldSheet(guardianText(reviewHeader[review.state]), !reviewClosable, closeReview, reviewPage);

        return (
            <NativeTextTree>
                <OctaneCardView
                    handheldScale={HANDHELD_PAN_ONLY_SCALE}
                    handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                    uniqueKey="guide-tool-review"
                    className="octane-guide-tool octane-guardian-review"
                    theme="primary-slim"
                >
                    <OctaneCardHeaderView headerText={guardianText(reviewHeader[review.state])} noCloseButton={!reviewClosable} onCloseClick={closeReview} />
                    <OctaneCardContentView className="text-black">{reviewPage}</OctaneCardContentView>
                </OctaneCardView>
            </NativeTextTree>
        );
    }

    // AIR offers "report" in the ongoing windows of both sides and in the user's feedback window.
    const canReport = [GuideSessionState.GUIDE_ONGOING, GuideSessionState.USER_ONGOING, GuideSessionState.USER_FEEDBACK].includes(sessionState);
    const sessionPage = (
        <>
            {sessionState === GuideSessionState.GUIDE_TOOL_MENU && (
                <GuideToolMenuView
                    canJudgeChatReviews={canJudgeChatReviews}
                    guardiansOnDuty={guardiansOnDuty}
                    guidesOnDuty={guidesOnDuty}
                    helpersOnDuty={helpersOnDuty}
                    isHandlingBullyReports={isHandlingBullyReports}
                    isHandlingGuideRequests={isHandlingGuideRequests}
                    isHandlingHelpRequests={isHandlingHelpRequests}
                    isOnDuty={isOnDuty}
                    processAction={processAction}
                    setIsHandlingBullyReports={setIsHandlingBullyReports}
                    setIsHandlingGuideRequests={setIsHandlingGuideRequests}
                    setIsHandlingHelpRequests={setIsHandlingHelpRequests}
                />
            )}
            {sessionState === GuideSessionState.GUIDE_ACCEPT && (
                <GuideToolAcceptView
                    requestId={requestCount}
                    requestType={helpRequestType}
                    helpRequestAverageTime={helpRequestAverageTime}
                    helpRequestDescription={helpRequestDescription}
                />
            )}
            {[GuideSessionState.GUIDE_ONGOING, GuideSessionState.USER_ONGOING].includes(sessionState) && (
                <GuideToolOngoingView
                    isGuide={sessionRole === 'guide'}
                    isTyping={ongoingIsTyping}
                    messageGroups={ongoingMessageGroups}
                    userFigure={ongoingFigure}
                    userId={ongoingUserId}
                    userName={ongoingUsername}
                    onReport={() => setIsReporting(true)}
                />
            )}
            {sessionState === GuideSessionState.USER_CREATE && <GuideToolUserCreateRequestView setUserRequest={setUserRequest} userRequest={userRequest} />}
            {sessionState === GuideSessionState.USER_PENDING && (
                <GuideToolUserPendingView
                    requestType={helpRequestType}
                    helpRequestAverageTime={helpRequestAverageTime}
                    helpRequestDescription={helpRequestDescription}
                />
            )}
            {sessionState === GuideSessionState.USER_FEEDBACK && <GuideToolUserFeedbackView userName={ongoingUsername} onReport={() => setIsReporting(true)} />}
            {sessionState === GuideSessionState.USER_GUIDE_DISCONNECTED && <GuideToolUserSomethingWrogView onResubmit={resubmitRequest} />}
            {sessionState === GuideSessionState.USER_THANKS && <GuideToolUserThanksView />}
            {sessionState === GuideSessionState.USER_NO_HELPERS && <GuideToolUserNoHelpersView />}
            {sessionState === GuideSessionState.USER_SOMETHING_WRONG && <GuideToolUserSomethingWrogView />}
        </>
    );

    // On a phone the report is a page of the sheet over the session (Back returns to it).
    if (isHandheld)
        return renderHandheldSheet(
            headerText,
            noCloseButton,
            () => processAction('close'),
            <>
                {isReporting && canReport && <GuideToolReportView onClose={() => setIsReporting(false)} />}
                {/* The session stays mounted under the report, so a half-typed line is kept. */}
                <div className="octane-handheld-guide__session" hidden={isReporting && canReport}>
                    {sessionPage}
                </div>
            </>
        );

    return (
        <NativeTextTree>
            {isReporting && canReport && <GuideToolReportView onClose={() => setIsReporting(false)} />}
            <OctaneCardView
                handheldScale={HANDHELD_PAN_ONLY_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                uniqueKey="guide-tool"
                className="octane-guide-tool"
                theme="primary-slim"
            >
                <OctaneCardHeaderView headerText={headerText} noCloseButton={noCloseButton} onCloseClick={() => processAction('close')} />
                <OctaneCardContentView className="text-black">{sessionPage}</OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
