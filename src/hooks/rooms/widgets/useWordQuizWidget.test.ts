/* @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const quiz = vi.hoisted(() => ({ handlers: new Map<string, (event: unknown) => void>() }));

vi.mock('@octane/renderer', () => ({
    AvatarAction: {},
    GetRoomEngine: () => ({}),
    RoomSessionWordQuizEvent: { QUESTION: 'question', ANSWERED: 'answered', FINISHED: 'finished' }
}));
vi.mock('../../events', () => ({
    useOctaneEvent: (type: string, handler: (event: unknown) => void) => {
        quiz.handlers.set(type, handler);
    }
}));
vi.mock('../useRoom', () => ({ useRoom: () => ({ roomSession: null }) }));
vi.mock('./usePollActions', () => ({ usePollActions: () => ({ answerPoll: vi.fn() }) }));

const { useWordQuizWidget } = await import('./useWordQuizWidget');

const ask = (content: string, duration = 10_000) => act(() => quiz.handlers.get('question')?.({ id: 0, duration, question: { id: -1, content } }));
const finish = () => act(() => quiz.handlers.get('finished')?.({ questionId: -1, answerCounts: new Map([['1', 3]]) }));

describe('useWordQuizWidget result', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('shows the result for four seconds when the time is up, also to who did not vote', () => {
        const { result } = renderHook(useWordQuizWidget);

        ask('Pizza?');
        act(() => vi.advanceTimersByTime(10_000));
        expect(result.current.question?.content).toBe('Pizza?');
        expect(result.current.answerSent).toBe(false);

        finish();
        expect(result.current.answerSent).toBe(true);
        expect(result.current.answerCounts.get('1')).toBe(3);

        act(() => vi.advanceTimersByTime(3_900));
        expect(result.current.question).not.toBeNull();
        act(() => vi.advanceTimersByTime(200));
        expect(result.current.question).toBeNull();
    });

    it('brings the question back for a result that comes late', () => {
        const { result } = renderHook(useWordQuizWidget);

        ask('Pizza?');
        act(() => vi.advanceTimersByTime(12_000));
        expect(result.current.question).toBeNull();

        finish();
        expect(result.current.question?.content).toBe('Pizza?');
    });
});
