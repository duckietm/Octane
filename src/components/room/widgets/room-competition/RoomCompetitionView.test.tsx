/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    sent: [] as unknown[],
    links: [] as string[],
    config: {} as Record<string, string>,
    hotelView: 0,
    texts: {} as Record<string, string>
}));

vi.mock('@octane/renderer', () => {
    class Submit {
        constructor(
            public goal: string,
            public level: number
        ) {}
    }

    return {
        CompetitionEntrySubmitResultEvent: class {},
        CompetitionVotingInfoMessageEvent: class {},
        CreateLinkEvent: (link: string) => state.links.push(link),
        FurnitureFloorAddEvent: class {},
        FurnitureFloorRemoveEvent: class {},
        FurnitureWallAddEvent: class {},
        FurnitureWallRemoveEvent: class {},
        GetGuestRoomResultEvent: class {},
        GetSessionDataManager: () => ({ getFloorItemDataByName: () => null, getWallItemDataByName: () => null }),
        RoomCompetitionInitMessageComposer: class {},
        RoomSettingsSavedEvent: class {},
        SubmitRoomToCompetitionMessageComposer: Submit,
        VoteForRoomMessageComposer: class {}
    };
});
vi.mock('../../../../api', () => ({
    GetConfigurationValue: (key: string, fallback: string) => state.config[key] ?? fallback,
    localizeWithFallback: (key: string, fallback: string) => state.texts[key] ?? fallback,
    SendMessageComposer: (composer: unknown) => state.sent.push(composer),
    VisitDesktop: () => {
        state.hotelView++;
    }
}));
vi.mock('../../../../hooks', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => state.handlers.set(type, handler),
    useRoom: () => ({ roomSession: { roomId: 1 } }),
    useRoomEnterOnce: () => () => true
}));
vi.mock('../../../../common/native-text/NativeTextTree', () => ({ NativeTextTree: ({ children }: { children: unknown }) => children }));

import {
    CompetitionEntrySubmitResultEvent,
    CompetitionVotingInfoMessageEvent,
    FurnitureFloorAddEvent,
    FurnitureWallRemoveEvent,
    RoomSettingsSavedEvent
} from '@octane/renderer';
import { COMPETITION_REFRESH_MS, RoomCompetitionView } from './RoomCompetitionView';

const emit = (type: unknown, parser: unknown = {}) => act(() => state.handlers.get(type)?.({ getParser: () => parser }));
const submitResult = (result: number) =>
    emit(CompetitionEntrySubmitResultEvent, { goalCode: 'spring', result, requiredFurnis: ['chair'], isMissing: () => true });

beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    state.sent.length = 0;
    state.links.length = 0;
    state.config = {};
    state.hotelView = 0;
    state.texts = {};
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('RoomCompetitionView', () => {
    it('asks once how the room stands after furni changes and saved settings', () => {
        render(<RoomCompetitionView />);
        submitResult(3);

        emit(FurnitureFloorAddEvent);
        emit(FurnitureWallRemoveEvent);
        emit(RoomSettingsSavedEvent);
        expect(state.sent).toHaveLength(0);

        act(() => vi.advanceTimersByTime(COMPETITION_REFRESH_MS));
        expect(state.sent).toEqual([{ goal: 'spring', level: 0 }]);
    });

    it('asks nothing while no submit bar is open', () => {
        render(<RoomCompetitionView />);
        emit(FurnitureFloorAddEvent);
        emit(CompetitionVotingInfoMessageEvent, { goalCode: 'spring', resultCode: 0, votesRemaining: 2, isVotingAllowedForUser: true });
        emit(FurnitureFloorAddEvent);
        submitResult(3);
        emit(FurnitureFloorAddEvent);
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));

        act(() => vi.advanceTimersByTime(COMPETITION_REFRESH_MS * 2));
        expect(state.sent).toHaveLength(0);
    });

    it('opens what the underlined words of the text stand for', () => {
        state.texts = {
            'roomcompetition.info.submit.3': 'Why not <u>get them</u>?',
            'roomcompetition.info.submit.6': 'See the <u>Hotel View</u>',
            'roomcompetition.info.vote.1': '<u>Your progress</u>'
        };
        state.config = { 'competition.spring.catalogPage': 'spring_page' };
        render(<RoomCompetitionView />);

        submitResult(3);
        fireEvent.click(screen.getByRole('button', { name: 'get them' }));
        submitResult(6);
        fireEvent.click(screen.getByRole('button', { name: 'Hotel View' }));
        emit(CompetitionVotingInfoMessageEvent, { goalCode: 'spring', resultCode: 1, votesRemaining: 0, isVotingAllowedForUser: false });
        fireEvent.click(screen.getByRole('button', { name: 'Your progress' }));

        expect(state.links).toEqual(['catalog/open/spring_page', 'talent/open/current']);
        expect(state.hotelView).toBe(1);
    });

    it('shows nothing for a room that is too old', () => {
        const { container } = render(<RoomCompetitionView />);
        submitResult(5);

        expect(container.innerHTML).toBe('');
    });

    it('thanks for a vote that was cast and takes the button away', () => {
        render(<RoomCompetitionView />);
        emit(CompetitionVotingInfoMessageEvent, { goalCode: 'spring', resultCode: 0, votesRemaining: 3, isVotingAllowedForUser: true });
        fireEvent.click(screen.getByRole('button', { name: 'Vote' }));
        emit(CompetitionVotingInfoMessageEvent, { goalCode: 'spring', resultCode: 3, votesRemaining: 2, isVotingAllowedForUser: false });

        expect(screen.queryByRole('button', { name: 'Vote' })).toBeNull();
        expect(screen.getByText('You voted for this room. Thank you!')).toBeTruthy();
        expect(screen.getByText('2 votes left for today')).toBeTruthy();
    });
});
