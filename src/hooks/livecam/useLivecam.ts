import { GetRoomSessionManager, LivecamStatusEvent } from '@octane/renderer';
import { useEffect, useRef, useState } from 'react';
import { type LivecamStatus, livecamSecondsLeft, livecamTurnLeft, nextLivecamRoomStep, readLivecamStatus } from '../../api/livecam/LivecamStatus';
import { useConnectionState } from '../events/useConnectionState';
import { useMessageEvent } from '../events/useMessageEvent';

/**
 * The livecam viewer: follows the server's LivecamStatus into the room on air. The server rotates the rooms and
 * answers entering only the room on air, so the viewer never picks a room itself.
 */
export const useLivecam = () => {
    const [status, setStatus] = useState<LivecamStatus | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const roomIdRef = useRef(0);

    useMessageEvent<LivecamStatusEvent>(LivecamStatusEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        setStatus(readLivecamStatus(parser, Date.now()));
    });

    // App stops the renderer's reconnect for a livecam viewer: a closed connection stays closed.
    const connection = useConnectionState();

    useEffect(() => {
        const step = nextLivecamRoomStep(roomIdRef.current, status);

        if (step.kind === 'enter') {
            roomIdRef.current = step.roomId;
            GetRoomSessionManager().createSession(step.roomId);
        } else if (step.kind === 'leave') {
            roomIdRef.current = 0;
            GetRoomSessionManager().removeSession(step.roomId, true);
        }
    }, [status]);

    // Leaving the viewer leaves the room, so a later visit to the hotel in this tab does not restore it.
    useEffect(
        () => () => {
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
        closed: connection.phase !== 'connected',
        onAir: (status?.roomId ?? 0) > 0,
        secondsLeft: livecamSecondsLeft(status, now),
        turnLeft: livecamTurnLeft(status, now)
    };
};
