/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SoundboardMixerView } from './SoundboardMixerView';

vi.mock('../../api', () => ({ LocalizeText: (key: string) => key }));

describe('SoundboardMixerView', () => {
    afterEach(cleanup);

    test('shows the volume, mutes and stops', () => {
        const onToggleMute = vi.fn();
        const onStop = vi.fn();
        render(<SoundboardMixerView volume={60} onVolume={vi.fn()} onToggleMute={onToggleMute} onStop={onStop} />);

        expect(screen.getByText('60%')).toBeInTheDocument();
        expect(screen.getByRole('slider', { name: 'soundboard.volume' })).toHaveAttribute('aria-valuenow', '60');

        fireEvent.click(screen.getByRole('button', { name: 'soundboard.volume.mute' }));
        expect(onToggleMute).toHaveBeenCalledOnce();

        fireEvent.click(screen.getByRole('button', { name: 'soundboard.stop' }));
        expect(onStop).toHaveBeenCalledOnce();
    });

    test('offers to turn the sound back on while muted', () => {
        render(<SoundboardMixerView volume={0} onVolume={vi.fn()} onToggleMute={vi.fn()} onStop={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'soundboard.volume.unmute' })).toHaveAttribute('aria-pressed', 'true');
    });
});
