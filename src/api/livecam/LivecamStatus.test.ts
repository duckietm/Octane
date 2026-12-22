import { describe, expect, it } from 'vitest';
import {
    formatLivecamCountdown,
    isLivecamTicket,
    type LivecamStatus,
    livecamSecondsLeft,
    livecamTurnLeft,
    nextLivecamRoomStep,
    readLivecamStatus
} from './LivecamStatus';

const status = (roomId: number, secondsLeft = 30, receivedAt = 0): LivecamStatus =>
    readLivecamStatus({ roomId, roomName: 'Lobby', ownerName: 'Owner', secondsLeft, rotateSeconds: 30, usersInRoom: 4 }, receivedAt);

describe('LivecamStatus', () => {
    it('knows a livecam ticket', () => {
        expect(isLivecamTicket('livecam.abc')).toBe(true);
        expect(isLivecamTicket('livecam.')).toBe(false);
        expect(isLivecamTicket('octane-sso-ticket')).toBe(false);
        expect(isLivecamTicket(undefined)).toBe(false);
    });

    it('enters a new room, stays in the same one and leaves when nothing is on air', () => {
        expect(nextLivecamRoomStep(0, null)).toEqual({ kind: 'stay' });
        expect(nextLivecamRoomStep(0, status(10))).toEqual({ kind: 'enter', roomId: 10 });
        expect(nextLivecamRoomStep(10, status(10))).toEqual({ kind: 'stay' });
        expect(nextLivecamRoomStep(10, status(20))).toEqual({ kind: 'enter', roomId: 20 });
        expect(nextLivecamRoomStep(20, status(0))).toEqual({ kind: 'leave', roomId: 20 });
        expect(nextLivecamRoomStep(0, status(0))).toEqual({ kind: 'stay' });
    });

    it('counts the turn down from the moment the status arrived', () => {
        const onAir = status(10, 30, 1_000);

        expect(livecamSecondsLeft(onAir, 1_000)).toBe(30);
        expect(livecamSecondsLeft(onAir, 11_500)).toBe(20);
        expect(livecamSecondsLeft(onAir, 99_000)).toBe(0);
        expect(livecamTurnLeft(onAir, 16_000)).toBe(0.5);
        expect(livecamSecondsLeft(status(0), 0)).toBe(0);
    });

    it('cleans what the server sent', () => {
        const read = readLivecamStatus({ roomId: -4, roomName: 'x', ownerName: 'y', secondsLeft: -1, rotateSeconds: 0, usersInRoom: -2 }, 5);

        expect(read).toEqual({ roomId: 0, roomName: 'x', ownerName: 'y', secondsLeft: 0, rotateSeconds: 1, usersInRoom: 0, receivedAt: 5 });
    });

    it('formats the countdown', () => {
        expect(formatLivecamCountdown(27)).toBe('0:27');
        expect(formatLivecamCountdown(65.9)).toBe('1:05');
        expect(formatLivecamCountdown(-3)).toBe('0:00');
    });
});
