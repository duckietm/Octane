import { ClaimAllEarningsRewardsComposer, ClaimEarningsRewardComposer } from '@octane/renderer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SendMessageComposer } from '../../api';
import { onSessionReset } from '../../api/octane/session/SessionLifecycle';

/** The pending key of "claim all". */
export const ALL_EARNINGS = '*';
/** A claim the server never answers is given up after this long, so its row does not stay locked. */
export const CLAIM_TIMEOUT_MS = 10_000;

/** The server drops a claim that comes sooner than this after the previous one (ClaimEarningsReward / ClaimAllEarningsRewards), without an answer. */
const CLAIM_INTERVAL_MS = 1100;
const CLAIM_ALL_INTERVAL_MS = 3100;

const NO_CLAIMS: ReadonlySet<string> = new Set();

const claimInterval = (key: string) => (key === ALL_EARNINGS ? CLAIM_ALL_INTERVAL_MS : CLAIM_INTERVAL_MS);

/**
 * The claims of the earnings window: sent one after another, each once the one before it is answered and the server
 * takes the next. `pending` holds the rows that wait for their turn or for their answer; an answer releases its own
 * row only.
 */
export const useEarningsClaims = () => {
    const [pending, setPending] = useState<ReadonlySet<string>>(NO_CLAIMS);
    const queueRef = useRef<string[]>([]);
    const inFlightRef = useRef<string | null>(null);
    const nextSendAtRef = useRef(0);
    const timerRef = useRef<number | null>(null);

    const setTimer = useCallback((run: () => void, delay: number) => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);

        timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            run();
        }, delay);
    }, []);

    const finish = useCallback((key: string) => {
        inFlightRef.current = null;
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = null;
        setPending((current) => new Set([...current].filter((entry) => entry !== key)));
    }, []);

    const sendNext = useCallback(() => {
        if (inFlightRef.current !== null || !queueRef.current.length) return;

        const wait = nextSendAtRef.current - Date.now();

        if (wait > 0) {
            setTimer(sendNext, wait);
            return;
        }

        const key = queueRef.current.shift() ?? ALL_EARNINGS;

        inFlightRef.current = key;
        nextSendAtRef.current = Date.now() + claimInterval(key);
        setTimer(() => {
            finish(key);
            sendNext();
        }, CLAIM_TIMEOUT_MS);
        SendMessageComposer(key === ALL_EARNINGS ? new ClaimAllEarningsRewardsComposer() : new ClaimEarningsRewardComposer(key));
    }, [finish, setTimer]);

    const claim = useCallback(
        (key: string) => {
            if (inFlightRef.current === key || queueRef.current.includes(key)) return;

            queueRef.current.push(key);
            setPending((current) => new Set(current).add(key));
            sendNext();
        },
        [sendNext]
    );

    /** The server answered for these categories; "claim all" is answered with every category at once. */
    const answered = useCallback(
        (categoryKeys: readonly string[]) => {
            const key = inFlightRef.current;

            if (key === null || (key !== ALL_EARNINGS && !categoryKeys.includes(key))) return;

            finish(key);
            nextSendAtRef.current = Date.now() + claimInterval(key);
            sendNext();
        },
        [finish, sendNext]
    );

    useEffect(() => {
        const reset = () => {
            queueRef.current = [];
            inFlightRef.current = null;
            if (timerRef.current !== null) window.clearTimeout(timerRef.current);
            timerRef.current = null;
        };
        const stop = onSessionReset(() => {
            reset();
            setPending(NO_CLAIMS);
        });

        return () => {
            stop();
            reset();
        };
    }, []);

    return { pending, claim, answered };
};
