import { beforeEach, describe, expect, it } from 'vitest';
import { useWiredUIStore } from './wiredUIStore';

const store = () => useWiredUIStore.getState();

describe('wiredUIStore', () => {
    beforeEach(() => store().reset());

    it('opens only the configuration that was asked for', () => {
        expect(store().applyConfiguration({ furniId: 5, type: 0 })).toBe(false);

        store().requestConfiguration(5);
        expect(store().applyConfiguration({ furniId: 5, type: 4 })).toBe(false);
        expect(store().applyConfiguration({ furniId: 5, type: 0, body: 'Hi' })).toBe(true);
        expect(store().configuration?.body).toBe('Hi');
        expect(store().pendingOpenId).toBe(-1);
    });

    it('closes the editor on a successful save and keeps it with an error code otherwise', () => {
        store().requestConfiguration(5);
        store().applyConfiguration({ furniId: 5, type: 0, body: 'Hi' });

        store().startSave(5);
        expect(store().applyUpdateResult(6, 0)).toBe(false);
        expect(store().applyUpdateResult(5, 24)).toBe(true);
        expect(store().errorCode).toBe(24);
        expect(store().configuration).not.toBeNull();

        store().startSave(5);
        expect(store().errorCode).toBe(0);
        store().applyUpdateResult(5, 0);
        expect(store().configuration).toBeNull();
        expect(store().saving).toBe(false);
    });

    it('shows windows, drops unsupported types and asks for the safety warning once a session', () => {
        expect(store().showWindow({ furniId: 1, type: 4 })).toBe(false);
        expect(store().showWindow({ furniId: 1, type: 3 })).toBe(true);
        expect(store().safetyOpen).toBe(false);

        store().showWindow({ furniId: 2, type: 0 });
        expect(store().safetyOpen).toBe(true);
        store().acknowledgeSafety();

        store().showWindow({ furniId: 2, type: 0 });
        expect(store().safetyOpen).toBe(false);
        expect(store().windows[2].showCount).toBe(2);
    });

    it('asks for the warning when the room has custom windows', () => {
        store().applyEnvironment(['notification.primary'], true);
        expect(store().listenedInputs).toEqual(['notification.primary']);
        expect(store().safetyOpen).toBe(true);

        store().clearEnvironment();
        expect(store().hasCustomInputUI).toBe(false);
    });

    it('hides a dialog locally for an input nobody listens to', () => {
        store().showWindow({ furniId: 1, type: 0 });

        expect(store().beginInput(1, 'primary')).toEqual({ requestId: 1, local: true });
        expect(store().windows[1].visible).toBe(false);
        // A hidden window takes no input, but the counter still moves.
        expect(store().beginInput(1, 'primary')).toBeNull();
        expect(store().requestCounter).toBe(2);
    });

    it('waits for the server on a listened input and takes one at a time', () => {
        store().applyEnvironment(['confirmation.primary'], false);
        store().showWindow({ furniId: 1, type: 2 });

        const first = store().beginInput(1, 'primary');

        expect(first).toEqual({ requestId: 1, local: false });
        expect(store().windows[1].visible).toBe(true);
        expect(store().beginInput(1, 'primary')).toBeNull();

        store().completeInput(1, 99, true);
        expect(store().windows[1].pendingRequestId).toBe(1);
        store().completeInput(1, 1, true);
        expect(store().windows[1].pendingRequestId).toBe(0);
        expect(store().windows[1].visible).toBe(true);
    });

    it('hides a cutscene once the server accepts its option', () => {
        store().applyEnvironment(['cutscene.q1.yes'], false);
        store().showWindow({ furniId: 1, type: 5, identifier: 'q1' });

        const request = store().beginInput(1, 'yes');

        store().completeInput(1, request?.requestId ?? 0, false);
        expect(store().windows[1].visible).toBe(true);

        const again = store().beginInput(1, 'yes');

        store().completeInput(1, again?.requestId ?? 0, true);
        expect(store().windows[1].visible).toBe(false);
    });

    it('streams keyboard inputs without a lock and never hides the window for a key', () => {
        store().applyEnvironment(['keyboard.key_a'], false);
        store().showWindow({ furniId: 1, type: 3 });

        expect(store().beginInput(1, 'key_a')).toEqual({ requestId: 1, local: true });
        expect(store().beginInput(1, 'key_a')).toEqual({ requestId: 2, local: true });
        expect(store().windows[1].visible).toBe(true);
    });

    it('clears the room but keeps the counter and the acknowledgement; reset clears them too', () => {
        store().showWindow({ furniId: 1, type: 0 });
        store().acknowledgeSafety();
        store().beginInput(1, 'close');
        store().clearRoom();

        expect(store().windows).toEqual({});
        expect(store().requestCounter).toBe(1);
        expect(store().safetyAcknowledged).toBe(true);

        store().reset();
        expect(store().requestCounter).toBe(0);
        expect(store().safetyAcknowledged).toBe(false);
    });
});
