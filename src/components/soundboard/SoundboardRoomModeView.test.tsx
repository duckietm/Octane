/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SoundboardRoomModeView } from './SoundboardRoomModeView';

vi.mock('../../api', () => ({ LocalizeText: (key: string) => key }));

describe('SoundboardRoomModeView', () => {
    afterEach(cleanup);

    test('checks the current mode and sends another one when picked', () => {
        const onRoomMode = vi.fn();
        render(<SoundboardRoomModeView roomMode={1} onRoomMode={onRoomMode} />);

        const radios = screen.getAllByRole('radio');
        expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);

        fireEvent.click(radios[1]);
        expect(onRoomMode).toHaveBeenCalledWith(2);
    });
});
