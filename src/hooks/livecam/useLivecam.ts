import { GetRoomSessionManager, LivecamStatusEvent } from '@octane/renderer';
import { useEffect, useRef, useState } from 'react';
import { LIVECAM_CURTAIN_MS } from '../../api/livecam/LivecamCurtain';
import { type LivecamStatus, livecamSecondsLeft, livecamTurnLeft, nextLivecamRoomStep, readLivecamStatus } from '../../api/livecam/LivecamStatus';
import { useConnectionState } from '../events/useConnectionState';
import { useMessageEvent } from '../events/useMessageEvent';

/**
 * The livecam viewer: follows the server's LivecamStatus into the room on air. The server rotates the rooms and
 * answers entering only the room on air, so the viewer never picks a room itself. Before a room that is shown is left,
 * `covering` gives the curtain the time to close: until then everything stays as it was, and then the latest status
 * counts. The server forgot by then that this viewer was in, so even the same room is entered again.
 */
export const useLivecam = () => {
    const [status, setStatus] = useState<LivecamStatus | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const [covering, setCovering] = useState(false);
    const roomIdRef = useRef(0);
    const latestRef = useRef<LivecamStatus | null>(null);
    const coverTimerRef = useRef(0);

    const follow = (latest: LivecamStatus) => {
        const step = nextLivecamRoomStep(roomIdRef.current, latest);

        setStatus(latest);

        if (step.kind === 'enter') {
            roomIdRef.current = step.roomId;
            GetRoomSessionManager().createSession(step.roomId);
        } else if (step.kind === 'leave') {
            roomIdRef.current = 0;
            GetRoomSessionManager().removeSession(step.roomId, true);
        }
    };

    useMessageEvent<LivecamStatusEvent>(LivecamStatusEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        const latest = readLivecamStatus(parser, Date.now());

        latestRef.current = latest;

        if (coverTimerRef.current) return;

        if (roomIdRef.current <= 0 || nextLivecamRoomStep(roomIdRef.current, latest).kind === 'stay') {
            follow(latest);
            return;
        }

        setCovering(true);
        coverTimerRef.current = window.setTimeout(() => {
            coverTimerRef.current = 0;
            setCovering(false);
            if (latestRef.current.roomId === roomIdRef.current) roomIdRef.current = 0;
            follow(latestRef.current);
        }, LIVECAM_CURTAIN_MS);
    });

    // App stops the renderer's reconnect for a livecam viewer: a closed connection stays closed.
    const connection = useConnectionState();

    // Leaving the viewer leaves the room, so a later visit to the hotel in this tab does not restore it.
    useEffect(
        () => () => {
            window.clearTimeout(coverTimerRef.current);
            coverTimerRef.current = 0;

            if (roomIdRef.current > 0) GetRoomSessionManager().removeSession(roomIdRef.current, true);

            roomIdRef.current = 0;
        },
        []
    );

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(timer);
    }, []);

    return {
        now,
        status,
        covering,
        closed: connection.phase !== 'connected',
        onAir: (status?.roomId ?? 0) > 0,
        secondsLeft: livecamSecondsLeft(status, now),
        turnLeft: livecamTurnLeft(status, now)
    };
};
