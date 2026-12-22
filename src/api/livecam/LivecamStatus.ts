/** A login ticket from the CMS `livecamticket` command: the client opens as a read-only livecam viewer. */
export const LIVECAM_TICKET_PREFIX = 'livecam.';

export const isLivecamTicket = (ticket: unknown): boolean =>
    typeof ticket === 'string' && ticket.startsWith(LIVECAM_TICKET_PREFIX) && ticket.length > LIVECAM_TICKET_PREFIX.length;

/** What the server says is on air (LivecamStatusEvent), with the moment it arrived. Room id 0 is nothing. */
export interface LivecamStatus {
    roomId: number;
    roomName: string;
    ownerName: string;
    secondsLeft: number;
    rotateSeconds: number;
    usersInRoom: number;
    receivedAt: number;
}

interface LivecamStatusSource {
    roomId: number;
    roomName: string;
    ownerName: string;
    secondsLeft: number;
    rotateSeconds: number;
    usersInRoom: number;
}

export const readLivecamStatus = (parser: LivecamStatusSource, now: number): LivecamStatus => ({
    roomId: Math.max(0, parser.roomId | 0),
    roomName: parser.roomName ?? '',
    ownerName: parser.ownerName ?? '',
    secondsLeft: Math.max(0, parser.secondsLeft | 0),
    rotateSeconds: Math.max(1, parser.rotateSeconds | 0),
    usersInRoom: Math.max(0, parser.usersInRoom | 0),
    receivedAt: now
});

export type LivecamRoomStep = { kind: 'enter'; roomId: number } | { kind: 'leave'; roomId: number } | { kind: 'stay' };

/** The server answers entering the room on air only, once a turn: a status for the room already shown changes nothing. */
export const nextLivecamRoomStep = (currentRoomId: number, status: LivecamStatus | null): LivecamRoomStep => {
    if (!status || status.roomId === currentRoomId) return { kind: 'stay' };

    if (status.roomId > 0) return { kind: 'enter', roomId: status.roomId };

    return currentRoomId > 0 ? { kind: 'leave', roomId: currentRoomId } : { kind: 'stay' };
};

export const livecamSecondsLeft = (status: LivecamStatus | null, now: number): number => {
    if (!status || status.roomId <= 0) return 0;

    return Math.max(0, status.secondsLeft - Math.floor(Math.max(0, now - status.receivedAt) / 1000));
};

/** The part of the turn still to go, 0..1, for the bar under the room name. */
export const livecamTurnLeft = (status: LivecamStatus | null, now: number): number => {
    if (!status || status.roomId <= 0) return 0;

    return Math.min(1, livecamSecondsLeft(status, now) / status.rotateSeconds);
};

export const formatLivecamCountdown = (seconds: number): string => {
    const whole = Math.max(0, Math.floor(seconds));

    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};
