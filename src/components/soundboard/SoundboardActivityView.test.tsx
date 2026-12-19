/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { DisplaySoundboardSound } from '../../hooks/soundboard/soundboardPresentation';
import { SoundboardActivityView, type SoundboardActivityViewProps } from './SoundboardActivityView';

vi.mock('../../api', () => ({
    LocalizeText: (key: string, _keys?: string[], values?: string[]) => (values?.length ? `${key} ${values.join(' ')}` : key)
}));

const bell: DisplaySoundboardSound = { id: 3, name: 'Bell', url: '/bell.ogg', classname: '', categoryId: null, tone: 'blue', keywords: [] };

const renderActivity = (extra: Partial<SoundboardActivityViewProps> = {}) => {
    const props: SoundboardActivityViewProps = {
        entries: [
            { key: 2, at: 0, userId: 7, username: 'tester', soundId: 3, soundName: 'Bell' },
            { key: 1, at: 0, userId: 42, username: 'me', soundId: 99, soundName: 'Gone' }
        ],
        sounds: [bell],
        ownUserId: 42,
        silencedUserIds: [],
        silencedUserNames: {},
        isCoolingDown: false,
        onReplay: vi.fn(),
        onSilence: vi.fn(),
        onUnsilence: vi.fn(),
        onRestoreAll: vi.fn(),
        ...extra
    };

    render(<SoundboardActivityView {...props} />);
    return props;
};

describe('SoundboardActivityView', () => {
    afterEach(cleanup);

    test('says so while nobody has played', () => {
        renderActivity({ entries: [] });

        expect(screen.getByText('soundboard.activity.empty')).toBeInTheDocument();
    });

    test('plays a listed sound again, mutes others but never the player, and offers no replay for a pad that is gone', () => {
        const props = renderActivity();

        fireEvent.click(screen.getByRole('button', { name: 'soundboard.activity.replay Bell' }));
        expect(props.onReplay).toHaveBeenCalledWith(bell);
        expect(screen.queryByRole('button', { name: 'soundboard.activity.replay Gone' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'soundboard.feed.silence tester' }));
        expect(props.onSilence).toHaveBeenCalledWith(7, 'tester');
        expect(screen.queryByRole('button', { name: 'soundboard.feed.silence me' })).toBeNull();
    });

    test('does not replay while cooling down', () => {
        const props = renderActivity({ isCoolingDown: true });

        fireEvent.click(screen.getByRole('button', { name: 'soundboard.activity.replay Bell' }));
        expect(props.onReplay).not.toHaveBeenCalled();
    });

    test('lists the muted people by name and unmutes one or all', () => {
        const props = renderActivity({ silencedUserIds: [7, 8], silencedUserNames: { 7: 'tester' } });

        expect(screen.queryByRole('button', { name: 'soundboard.feed.silence tester' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'soundboard.silenced.unmute tester' }));
        expect(props.onUnsilence).toHaveBeenCalledWith(7);
        expect(screen.getByRole('button', { name: 'soundboard.silenced.unmute #8' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'soundboard.silenced.restore' }));
        expect(props.onRestoreAll).toHaveBeenCalledOnce();
    });
});
