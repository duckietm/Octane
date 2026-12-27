import {
    CompetitionEntrySubmitResultEvent,
    CompetitionVotingInfoMessageEvent,
    CreateLinkEvent,
    FurnitureFloorAddEvent,
    FurnitureFloorRemoveEvent,
    FurnitureWallAddEvent,
    FurnitureWallRemoveEvent,
    GetGuestRoomResultEvent,
    GetSessionDataManager,
    RoomCompetitionInitMessageComposer,
    RoomSettingsSavedEvent,
    SubmitRoomToCompetitionMessageComposer,
    VoteForRoomMessageComposer
} from '@octane/renderer';
import { type FC, useEffect, useRef, useState } from 'react';
import { GetConfigurationValue, localizeWithFallback, SendMessageComposer, VisitDesktop } from '../../../../api';
import {
    COMPETITION_SUBMIT_DONE,
    COMPETITION_SUBMIT_MISSING_FURNI,
    COMPETITION_SUBMIT_ROOM_TOO_OLD,
    COMPETITION_VOTE_CAST,
    type CompetitionLink,
    getCompetitionLink,
    plainCompetitionText,
    splitCompetitionText
} from '../../../../api/room/roomCompetition';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useMessageEvent, useRoom, useRoomEnterOnce } from '../../../../hooks';

type CompetitionMode = 'submit' | 'vote';

interface CompetitionState {
    mode: CompetitionMode;
    goalCode: string;
    result: number;
    votesLeft: number;
    canVote: boolean;
    required: { name: string; missing: boolean }[];
}

const HIDE_KEY = 'octane.roomcompetition.hidden';

/** Level 0 of the submit packet: only look at the room again. */
const SUBMIT_LEVEL_REFRESH = 0;

/** Decorating a room changes many furni at once: the server is asked once per second at most. */
export const COMPETITION_REFRESH_MS = 1000;

const todayKey = () => new Date().toISOString().slice(0, 10);

const isHiddenToday = (mode: CompetitionMode) => {
    try {
        return window.localStorage.getItem(`${HIDE_KEY}.${mode}`) === todayKey();
    } catch {
        return false;
    }
};

const hideToday = (mode: CompetitionMode) => {
    try {
        window.localStorage.setItem(`${HIDE_KEY}.${mode}`, todayKey());
    } catch {
        // Private mode: it just shows again next time.
    }
};

/** Next submit level for each submit result: rules accepted, ask to submit, confirm. */
const NEXT_SUBMIT_LEVEL: Record<number, number> = { 6: 1, 1: 2, 2: 3 };

export const RoomCompetitionView: FC = () => {
    const [state, setState] = useState<CompetitionState>(null);
    const { roomSession = null } = useRoom('roomSession');
    const isFirstRoomEnter = useRoomEnterOnce();
    const refreshTimerRef = useRef<ReturnType<typeof setTimeout>>(null);
    const refreshGoal = state?.mode === 'submit' ? state.goalCode : null;

    /** The room changed while the bar says what it still needs: ask how it stands now. */
    const onRoomChanged = () => {
        if (refreshGoal === null || refreshTimerRef.current) return;

        refreshTimerRef.current = setTimeout(() => {
            refreshTimerRef.current = null;
            SendMessageComposer(new SubmitRoomToCompetitionMessageComposer(refreshGoal, SUBMIT_LEVEL_REFRESH));
        }, COMPETITION_REFRESH_MS);
    };

    useMessageEvent<FurnitureFloorAddEvent>(FurnitureFloorAddEvent, onRoomChanged);
    useMessageEvent<FurnitureFloorRemoveEvent>(FurnitureFloorRemoveEvent, onRoomChanged);
    useMessageEvent<FurnitureWallAddEvent>(FurnitureWallAddEvent, onRoomChanged);
    useMessageEvent<FurnitureWallRemoveEvent>(FurnitureWallRemoveEvent, onRoomChanged);
    useMessageEvent<RoomSettingsSavedEvent>(RoomSettingsSavedEvent, onRoomChanged);

    useEffect(() => {
        if (refreshGoal === null) return;

        return () => {
            if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);

            refreshTimerRef.current = null;
        };
    }, [refreshGoal]);

    useMessageEvent<GetGuestRoomResultEvent>(GetGuestRoomResultEvent, (event) => {
        const parser = event.getParser();

        if (!parser.roomEnter || !roomSession || parser.data.roomId !== roomSession.roomId) return;
        // A room info refresh is not an entry: it used to reset the competition and ask for it again.
        if (!isFirstRoomEnter(parser.data.roomId)) return;

        setState(null);
        SendMessageComposer(new RoomCompetitionInitMessageComposer());
    });

    useMessageEvent<CompetitionEntrySubmitResultEvent>(CompetitionEntrySubmitResultEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.result === COMPETITION_SUBMIT_ROOM_TOO_OLD || isHiddenToday('submit')) return;

        setState({
            mode: 'submit',
            goalCode: parser.goalCode,
            result: parser.result,
            votesLeft: 0,
            canVote: false,
            required: (parser.requiredFurnis ?? []).map((name) => ({ name, missing: parser.isMissing(name) }))
        });
    });

    useMessageEvent<CompetitionVotingInfoMessageEvent>(CompetitionVotingInfoMessageEvent, (event) => {
        const parser = event.getParser();

        if (!parser || isHiddenToday('vote')) return;

        setState({
            mode: 'vote',
            goalCode: parser.goalCode,
            result: parser.resultCode,
            votesLeft: parser.votesRemaining,
            canVote: parser.isVotingAllowedForUser,
            required: []
        });
    });

    if (!state) return null;

    const competitionName = localizeWithFallback(`roomcompetition.${state.goalCode}.name`, state.goalCode);
    const textKey = (part: string) =>
        state.mode === 'submit'
            ? `roomcompetition.${part}.submit.${state.result}`
            : state.canVote
              ? `roomcompetition.${part}.vote`
              : `roomcompetition.${part}.vote.${state.result}`;
    const isVoteCast = state.mode === 'vote' && state.result === COMPETITION_VOTE_CAST;
    const caption = plainCompetitionText(
        localizeWithFallback(
            textKey('caption'),
            isVoteCast
                ? localizeWithFallback('octane.roomcompetition.voted', 'You voted for this room. Thank you!')
                : localizeWithFallback(`roomcompetition.caption.${state.mode}`, competitionName),
            ['competition_name'],
            [competitionName]
        )
    );
    const info = splitCompetitionText(localizeWithFallback(textKey('info'), ''));
    const link = getCompetitionLink(state.mode, state.result);
    const nextLevel = NEXT_SUBMIT_LEVEL[state.result];

    const onAction = () => {
        if (state.mode === 'vote') {
            SendMessageComposer(new VoteForRoomMessageComposer(state.goalCode));

            return;
        }

        if (state.result === COMPETITION_SUBMIT_DONE) {
            setState(null);

            return;
        }

        if (nextLevel !== undefined) SendMessageComposer(new SubmitRoomToCompetitionMessageComposer(state.goalCode, nextLevel));
    };

    const showButton = state.mode === 'vote' ? state.canVote && state.votesLeft > 0 : nextLevel !== undefined || state.result === COMPETITION_SUBMIT_DONE;
    const buttonText =
        state.mode === 'vote'
            ? localizeWithFallback('roomcompetition.button.vote', 'Vote')
            : localizeWithFallback(`roomcompetition.button.submit.${state.result}`, 'OK');

    const openLink = (target: CompetitionLink) => {
        switch (target) {
            case 'catalog': {
                const page = GetConfigurationValue<string>(`competition.${state.goalCode}.catalogPage`, '');

                return CreateLinkEvent(page ? `catalog/open/${page}` : 'catalog/open');
            }
            case 'talent':
                return CreateLinkEvent('talent/open/current');
            case 'hotel':
                return VisitDesktop();
        }
    };

    const close = (forToday: boolean) => {
        if (forToday) hideToday(state.mode);
        setState(null);
    };

    return (
        <NativeTextTree>
            <div className="octane-room-competition absolute top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-105 max-w-[calc(100vw-16px)] rounded-md bg-[rgba(34,34,30,0.92)] text-white px-3 py-2 shadow-lg">
                <div className="flex items-start gap-2">
                    <div className="grow min-w-0">
                        <div className="font-bold text-[13px]">{caption}</div>
                        {info.length > 0 && (
                            <div className="text-[11px] opacity-80 mt-0.5">
                                {info.map((part) =>
                                    part.linked && link ? (
                                        <BaseButton
                                            key={part.start}
                                            className="inline underline bg-transparent border-0 p-0 text-white cursor-pointer text-[11px]"
                                            onClick={() => openLink(link)}
                                        >
                                            {part.text}
                                        </BaseButton>
                                    ) : (
                                        <span key={part.start}>{part.text}</span>
                                    )
                                )}
                            </div>
                        )}
                        {state.mode === 'submit' && state.result === COMPETITION_SUBMIT_MISSING_FURNI && state.required.length > 0 && (
                            <div className="mt-1 text-[11px]">
                                <div className="opacity-80">
                                    {plainCompetitionText(localizeWithFallback('roomcompetition.buttoninfo.submit.3', 'You still need:'))}
                                </div>
                                <ul className="mt-0.5">
                                    {state.required.map((furni) => (
                                        <li key={furni.name} className={furni.missing ? 'text-[#ffb3ad]' : 'text-[#a8e6a1]'}>
                                            {furni.missing ? '✗' : '✓'}{' '}
                                            {GetSessionDataManager().getFloorItemDataByName(furni.name)?.name ??
                                                GetSessionDataManager().getWallItemDataByName(furni.name)?.name ??
                                                furni.name}
                                        </li>
                                    ))}
                                </ul>
                                <BaseButton
                                    className="mt-1 underline bg-transparent border-0 p-0 text-white cursor-pointer text-[11px]"
                                    type="button"
                                    onClick={() => SendMessageComposer(new SubmitRoomToCompetitionMessageComposer(state.goalCode, SUBMIT_LEVEL_REFRESH))}
                                >
                                    {localizeWithFallback('generic.refresh', 'Refresh')}
                                </BaseButton>
                            </div>
                        )}
                        {state.mode === 'vote' && (state.canVote || isVoteCast) && (
                            <div className="text-[11px] opacity-80 mt-0.5">
                                {plainCompetitionText(
                                    localizeWithFallback(
                                        'roomcompetition.buttoninfo.vote',
                                        `${state.votesLeft} votes left for today`,
                                        ['votes'],
                                        [state.votesLeft.toString()]
                                    )
                                )}
                            </div>
                        )}
                    </div>
                    <BaseButton
                        className="bg-transparent border-0 text-white opacity-70 hover:opacity-100 cursor-pointer"
                        type="button"
                        aria-label={localizeWithFallback('generic.close', 'Close')}
                        onClick={() => close(false)}
                    >
                        ✕
                    </BaseButton>
                </div>
                <div className="flex items-center justify-between mt-2 gap-2">
                    <BaseButton
                        className="bg-transparent border-0 p-0 text-[11px] underline text-white opacity-70 hover:opacity-100 cursor-pointer"
                        type="button"
                        onClick={() => close(true)}
                    >
                        {localizeWithFallback('roomcompetition.dontshowagain.dontshow', "Don't show me this again today")}
                    </BaseButton>
                    {showButton && (
                        <BaseButton
                            className="rounded bg-[#3c8a1e] hover:bg-[#4aa526] px-3 py-1 text-[12px] font-bold text-white border-0 cursor-pointer"
                            type="button"
                            onClick={onAction}
                        >
                            {buttonText}
                        </BaseButton>
                    )}
                </div>
            </div>
        </NativeTextTree>
    );
};
