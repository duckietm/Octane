/* @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { resetSession } from '../../../api/octane/session/SessionLifecycle';
import { WIRED_RESET_EVENT } from '../../../api/wired/WiredClipboard';
import { addWiredVariablePickerHistory, getWiredVariablePickerHistory } from './WiredVariablePickerHistory';

describe('wired variable picker history', () => {
    it('is not handed to the next player who signs in on the tab', () => {
        addWiredVariablePickerHistory(12, 'user', 'custom:4');
        expect(getWiredVariablePickerHistory(12, 'user')).toEqual(['custom:4']);

        resetSession('user-changed');

        expect(getWiredVariablePickerHistory(12, 'user')).toEqual([]);
    });

    it('goes with the rest of the boxes on :wiredreset', () => {
        addWiredVariablePickerHistory(12, 'furni', 'custom:9');

        window.dispatchEvent(new Event(WIRED_RESET_EVENT));

        expect(getWiredVariablePickerHistory(12, 'furni')).toEqual([]);
    });
});
