import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRAJECTORY_DEFAULT, TRAJECTORY_LONG_LOB, TRAJECTORY_QUICK, TRAJECTORY_SHORT_LOB } from '../../../../api/snowwar';
import { HandheldSnowWarHudView, type HandheldSnowWarHudViewProps } from './HandheldSnowWarHudView';
import { getTouchTrajectory, SNOWWAR_TOUCH_THROW_MODES } from './SnowWarArenaInput';

afterEach(() => cleanup());

const avatar = (overrides = {}) => ({ health: 3, snowballCount: 2, score: 17, ...overrides }) as HandheldSnowWarHudViewProps['ownAvatar'];

const hud = (overrides: Partial<HandheldSnowWarHudViewProps> = {}) => {
    const props: HandheldSnowWarHudViewProps = {
        phase: 'playing',
        clock: '1:23',
        ownAvatar: avatar(),
        blueScore: 4,
        redScore: 9,
        snowman: null,
        throwMode: 'walk',
        chatInput: '',
        chatInputRef: createRef<HTMLInputElement>(),
        onThrowMode: vi.fn(),
        onChatInput: vi.fn(),
        onSubmitChat: vi.fn(),
        onExit: vi.fn(),
        onCreateSnowball: vi.fn(),
        ...overrides
    };

    render(<HandheldSnowWarHudView {...props} />);

    return props;
};

describe('a tap on a phone', () => {
    it('walks or throws as the chosen chip says', () => {
        expect(getTouchTrajectory('walk', false)).toBeNull();
        expect(getTouchTrajectory('walk', true)).toBe(TRAJECTORY_DEFAULT);
        for (const opponent of [false, true]) {
            expect(getTouchTrajectory('quick', opponent)).toBe(TRAJECTORY_QUICK);
            expect(getTouchTrajectory('short', opponent)).toBe(TRAJECTORY_SHORT_LOB);
            expect(getTouchTrajectory('lob', opponent)).toBe(TRAJECTORY_LONG_LOB);
        }
        expect(SNOWWAR_TOUCH_THROW_MODES.map((option) => option.mode)).toEqual(['walk', 'quick', 'short', 'lob']);
    });
});

describe('HandheldSnowWarHudView', () => {
    it('shows the clock, both team scores, the energy and the own score', () => {
        hud();

        expect(screen.getByText('1:23')).toBeInTheDocument();
        expect(screen.getByLabelText('Blue Team')).toHaveTextContent('4');
        expect(screen.getByLabelText('Red Team')).toHaveTextContent('9');
        expect(screen.getByRole('img', { name: 'Energy 3/5' }).querySelectorAll('.is-on')).toHaveLength(3);
        expect(screen.getByLabelText('Your score')).toHaveTextContent('17');
    });

    it('marks the chosen chip and reports another one', () => {
        const props = hud({ throwMode: 'quick' });

        expect(screen.getByRole('button', { name: 'Quick' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Walk' })).toHaveAttribute('aria-pressed', 'false');

        fireEvent.click(screen.getByRole('button', { name: 'Long lob' }));

        expect(props.onThrowMode).toHaveBeenCalledWith('lob');
    });

    it('scoops a snowball, unless the hands are full or the match is not running', () => {
        const props = hud();
        const ball = screen.getByRole('button', { name: 'Scoop up a snowball' });

        expect(ball).toHaveTextContent('2/5');
        fireEvent.click(ball);
        expect(props.onCreateSnowball).toHaveBeenCalledTimes(1);

        cleanup();
        hud({ ownAvatar: avatar({ snowballCount: 5 }) });
        expect(screen.getByRole('button', { name: 'Scoop up a snowball' })).toBeDisabled();

        cleanup();
        hud({ phase: 'preparing' });
        expect(screen.getByRole('button', { name: 'Scoop up a snowball' })).toBeDisabled();
    });

    it('opens the chat line in place of the chips, sends and closes it', () => {
        const props = hud({ chatInput: 'hello' });

        expect(screen.queryByRole('textbox')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Chat' }));

        const field = screen.getByRole('textbox');
        expect(field).toHaveValue('hello');
        expect(props.chatInputRef.current).toBe(field);
        expect(screen.queryByRole('button', { name: 'Walk' })).toBeNull();

        fireEvent.change(field, { target: { value: 'hello!' } });
        expect(props.onChatInput).toHaveBeenCalledWith('hello!');

        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        expect(props.onSubmitChat).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'Close chat' }));
        expect(screen.queryByRole('textbox')).toBeNull();
        expect(screen.getByRole('button', { name: 'Walk' })).toBeInTheDocument();
    });

    it('shows the wave and the snowman instead of team scores in the cooperative mode', () => {
        hud({
            snowman: { objectId: 1, hitPoints: 5, maxHitPoints: 25, wave: 2, totalWaves: 5, enemiesRemaining: 3 } as HandheldSnowWarHudViewProps['snowman']
        });

        expect(screen.queryByLabelText('Blue Team')).toBeNull();
        expect(screen.getByText('Wave 2/5')).toBeInTheDocument();
        expect(screen.getByText('Enemies left: 3')).toBeInTheDocument();
        expect(screen.getByText('5/25')).toBeInTheDocument();
        expect(document.querySelector('.octane-handheld-snowwar-hud__bar')).toHaveClass('is-critical');
    });

    it('leaves through the leave button', () => {
        const props = hud();

        fireEvent.click(screen.getByRole('button', { name: 'Leave game?' }));

        expect(props.onExit).toHaveBeenCalledTimes(1);
    });
});
