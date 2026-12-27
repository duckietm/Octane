import { GetIsBadgeRequestFulfilledComposer, IsBadgeRequestFulfilledEvent, RequestABadgeComposer } from '@octane/renderer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SendMessageComposer } from '../../api';
import { useMessageEvent } from '../events';

/** `checking` and `gone` hide the button: not asked yet, and claimed before or no longer on offer. */
export type BadgeRequestState = 'checking' | 'open' | 'claiming' | 'gone';

/** The server drops questions that follow each other within half a second, so one that got no answer is asked again. */
export const BADGE_REQUEST_RETRY_MS = 1500;

/** How long a claim waits for its answer before the button works again. */
export const BADGE_REQUEST_CLAIM_TIMEOUT_MS = 15000;

/**
 * One badge the hotel view offers under a request code: asks whether the player already has it
 * (GetIsBadgeRequestFulfilled 1364) and claims it (RequestABadge 3077). Which badge belongs to the code, and whether
 * it may still be claimed, is decided by the server.
 */
export const useBadgeRequest = (requestCode: string) => {
    const [state, setState] = useState<BadgeRequestState>('checking');
    const claimingRef = useRef(false);

    useEffect(() => {
        claimingRef.current = false;
        setState('checking');
    }, [requestCode]);

    useMessageEvent<IsBadgeRequestFulfilledEvent>(IsBadgeRequestFulfilledEvent, (event) => {
        const parser = event.getParser();

        if (!requestCode || parser?.requestCode !== requestCode) return;

        /** A claim answered with "not fulfilled" was refused: the offer is closed, so the button goes away as well. */
        const refused = claimingRef.current && !parser.fulfilled;

        claimingRef.current = false;
        setState(parser.fulfilled || refused ? 'gone' : 'open');
    });

    useEffect(() => {
        if (!requestCode || state !== 'checking') return;

        const ask = () => SendMessageComposer(new GetIsBadgeRequestFulfilledComposer(requestCode));

        ask();

        const interval = window.setInterval(ask, BADGE_REQUEST_RETRY_MS);

        return () => window.clearInterval(interval);
    }, [requestCode, state]);

    useEffect(() => {
        if (state !== 'claiming') return;

        const timeout = window.setTimeout(() => {
            claimingRef.current = false;
            setState('open');
        }, BADGE_REQUEST_CLAIM_TIMEOUT_MS);

        return () => window.clearTimeout(timeout);
    }, [state]);

    const claim = useCallback(() => {
        if (!requestCode || claimingRef.current) return;

        claimingRef.current = true;
        setState('claiming');
        SendMessageComposer(new RequestABadgeComposer(requestCode));
    }, [requestCode]);

    return { state, claim };
};
