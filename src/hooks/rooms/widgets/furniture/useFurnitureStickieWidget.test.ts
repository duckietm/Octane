/* @vitest-environment jsdom */
import { GetRoomEngine } from '@octane/renderer';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clampStickieText, getStickieMaxLength, STICKIE_DEFAULT_MAX_LENGTH } from '../../../../api/room/stickieText';
import { useFurnitureStickieWidget } from './useFurnitureStickieWidget';

// Only the text path is under test; the open and removed events are not.
vi.mock('../../../events', () => ({ useOctaneEvent: () => undefined }));
vi.mock('../../engine', () => ({ useFurniRemovedEvent: () => undefined }));

describe('sticky note text', () => {
    afterEach(() => {
        cleanup();
        vi.mocked(GetRoomEngine).mockReset();
    });

    it("keeps to the emulator's postit.charlimit by default", () => {
        expect(getStickieMaxLength()).toBe(STICKIE_DEFAULT_MAX_LENGTH);
        expect(clampStickieText('x'.repeat(400))).toHaveLength(366);
        expect(clampStickieText('short')).toBe('short');
        expect(clampStickieText(null as never)).toBe('');
    });

    it('saves and shows a pasted text cut to the length the server takes', () => {
        // Over the limit the server kept the old text and flagged the player as a scripter, while the note showed it.
        const modifyRoomObjectData = vi.fn();
        vi.mocked(GetRoomEngine).mockReturnValue({ modifyRoomObjectData } as never);

        const { result } = renderHook(() => useFurnitureStickieWidget());

        act(() => result.current.updateText('x'.repeat(400)));

        expect(modifyRoomObjectData).toHaveBeenCalledTimes(1);
        expect(modifyRoomObjectData.mock.calls[0][3]).toHaveLength(366);
        expect(result.current.text).toHaveLength(366);
    });

    it('sends the colour picked while typing after the text, with that text', () => {
        vi.useFakeTimers();

        const modifyRoomObjectData = vi.fn();
        vi.mocked(GetRoomEngine).mockReturnValue({ modifyRoomObjectData } as never);

        const { result } = renderHook(() => useFurnitureStickieWidget());

        act(() => {
            result.current.updateText('hello');
            result.current.updateColor('9CCEFF');
            result.current.updateColor('9CFF9C');
        });

        expect(modifyRoomObjectData).toHaveBeenCalledTimes(1);

        act(() => result.current.onClose());
        act(() => vi.advanceTimersByTime(1000));

        expect(modifyRoomObjectData).toHaveBeenCalledTimes(2);
        expect(modifyRoomObjectData.mock.calls[1].slice(2)).toEqual(['9CFF9C', 'hello']);
        vi.useRealTimers();
    });

    it('does not save a note that is thrown away', () => {
        vi.useFakeTimers();

        const modifyRoomObjectData = vi.fn();
        vi.mocked(GetRoomEngine).mockReturnValue({ modifyRoomObjectData, deleteRoomObject: vi.fn() } as never);

        const { result } = renderHook(() => useFurnitureStickieWidget());

        act(() => {
            result.current.updateText('hello');
            result.current.updateColor('9CCEFF');
            result.current.trash();
        });
        act(() => vi.advanceTimersByTime(1000));

        expect(modifyRoomObjectData).toHaveBeenCalledTimes(1);
        vi.useRealTimers();
    });
});
