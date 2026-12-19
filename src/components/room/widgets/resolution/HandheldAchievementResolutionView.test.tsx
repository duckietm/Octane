import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../state/handheldStore';

const h = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    sent: [] as { name: string; args: unknown[] }[],
    confirm: null as null | ((text: string, onConfirm: () => void) => void)
}));

vi.mock('@octane/renderer', async (importOriginal) => {
    const composer = (name: string) =>
        class {
            name = name;
            args: unknown[];
            constructor(...args: unknown[]) {
                this.args = args;
            }
        };

    return {
        ...(await importOriginal<Record<string, unknown>>()),
        AchievementEvent: class AchievementEvent {},
        AchievementResolutionsMessageEvent: class AchievementResolutionsMessageEvent {},
        AchievementResolutionProgressMessageEvent: class AchievementResolutionProgressMessageEvent {},
        AchievementResolutionCompletedMessageEvent: class AchievementResolutionCompletedMessageEvent {},
        GetResolutionAchievementsMessageComposer: composer('get'),
        ResetResolutionAchievementMessageComposer: composer('reset')
    };
});

vi.mock('../../../../api', async () => ({
    ...(await vi.importActual<typeof import('../../../../api')>('../../../../api')),
    SendMessageComposer: (composer: { name: string; args: unknown[] }) => h.sent.push({ name: composer.name, args: composer.args }),
    LocalizeBadgeName: (code: string) => `name:${code}`,
    LocalizeBadgeDescription: (code: string) => `desc:${code}`,
    FriendlyTime: { format: (seconds: number) => `${seconds}s` }
}));

vi.mock('../../../../common', async () => ({
    ...(await vi.importActual<typeof import('../../../../common')>('../../../../common')),
    LayoutBadgeImageView: (props: { badgeCode: string }) => <i data-badge={props.badgeCode} />
}));

vi.mock('../../../../hooks', async () => ({
    ...(await vi.importActual<typeof import('../../../../hooks')>('../../../../hooks')),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
        h.handlers.set(type, handler);
    },
    useNotificationActions: () => ({ showConfirm: (text: string, onConfirm: () => void) => h.confirm?.(text, onConfirm) })
}));

import {
    AchievementResolutionCompletedMessageEvent,
    type AchievementResolutionData,
    AchievementResolutionProgressMessageEvent,
    AchievementResolutionsMessageEvent
} from '@octane/renderer';
import { AchievementResolutionView } from './AchievementResolutionView';
import { HandheldResolutionCompletedView, HandheldResolutionPickerView, HandheldResolutionProgressView } from './HandheldAchievementResolutionView';

const ACHIEVEMENTS = [
    { achievementId: 1, badgeId: 'ACH_A1', level: 2, requiredLevel: 4, state: 0 },
    { achievementId: 2, badgeId: 'ACH_B1', level: 1, requiredLevel: 3, state: 2 }
] as unknown as AchievementResolutionData[];

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
const fire = (type: unknown, parser: unknown) => act(() => h.handlers.get(type)?.({ getParser: () => parser }));

describe('handheld resolution twins', () => {
    afterEach(cleanup);

    it('picker: selects a badge, shows its levels and makes the resolution', () => {
        const onSelect = vi.fn();
        const onPick = vi.fn();
        const onClose = vi.fn();

        render(
            <HandheldResolutionPickerView
                achievements={ACHIEVEMENTS}
                canPick
                selectedId={1}
                timeLeft="60s"
                onClose={onClose}
                onPick={onPick}
                onSelect={onSelect}
            />
        );

        expect(screen.getByRole('button', { name: 'name:ACH_A1' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByTestId('handheld-resolution-detail')).toHaveTextContent('Target level');
        expect(screen.getByTestId('handheld-resolution-picker')).toHaveTextContent('60s');

        fireEvent.click(screen.getByRole('button', { name: 'name:ACH_B1' }));
        expect(onSelect).toHaveBeenCalledWith(2);

        fireEvent.click(screen.getByRole('button', { name: 'Make the resolution!' }));
        fireEvent.click(screen.getByRole('button', { name: 'No thanks, maybe later!' }));
        expect(onPick).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('picker: cannot make a resolution without a selectable choice', () => {
        render(
            <HandheldResolutionPickerView
                achievements={ACHIEVEMENTS}
                canPick={false}
                selectedId={-1}
                timeLeft="1s"
                onClose={vi.fn()}
                onPick={vi.fn()}
                onSelect={vi.fn()}
            />
        );

        expect(screen.getByRole('button', { name: 'Make the resolution!' })).toBeDisabled();
        expect(screen.queryByTestId('handheld-resolution-detail')).toBeNull();
    });

    it('progress: shows the bar and re-selects or closes', () => {
        const onReset = vi.fn();
        const onClose = vi.fn();

        render(<HandheldResolutionProgressView badgeCode="ACH_A4" progress={3} timeLeft="9s" total={4} onClose={onClose} onReset={onReset} />);

        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75');
        fireEvent.click(screen.getByRole('button', { name: 'Re-select achievement' }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]);
        expect(onReset).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('completed: closes from its button', () => {
        const onClose = vi.fn();

        render(<HandheldResolutionCompletedView badgeCode="ACH_A4" onClose={onClose} />);
        expect(screen.getByTestId('handheld-resolution-completed')).toHaveTextContent('Yay, you made it!');
        fireEvent.click(screen.getByRole('button', { name: 'Close window' }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

describe('AchievementResolutionView on a phone', () => {
    afterEach(() => {
        cleanup();
        h.sent.length = 0;
        h.confirm = null;
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    it('confirms and sends the pick from the phone picker', () => {
        h.confirm = (_text, onConfirm) => onConfirm();
        phone();
        render(<AchievementResolutionView />);
        fire(AchievementResolutionsMessageEvent, { stuffId: 44, achievements: ACHIEVEMENTS, endTime: 60 });

        expect(screen.getByTestId('handheld-resolution-picker')).toBeTruthy();
        expect(document.querySelector('.octane-resolution')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'name:ACH_A1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Make the resolution!' }));

        expect(h.sent).toEqual([{ name: 'get', args: [44, 1] }]);
        expect(screen.queryByTestId('handheld-resolution-picker')).toBeNull();
    });

    it('resets a resolution in progress, then shows the completed card', () => {
        h.confirm = (_text, onConfirm) => onConfirm();
        phone();
        render(<AchievementResolutionView />);
        fire(AchievementResolutionProgressMessageEvent, { stuffId: 7, requiredLevelBadgeCode: 'ACH_A4', userProgress: 1, totalProgress: 2, endTime: 30 });

        fireEvent.click(screen.getByRole('button', { name: 'Re-select achievement' }));
        expect(h.sent).toEqual([
            { name: 'reset', args: [7] },
            { name: 'get', args: [7, 0] }
        ]);

        fire(AchievementResolutionCompletedMessageEvent, { badgeCode: 'ACH_A4' });
        expect(screen.getByTestId('handheld-resolution-completed')).toBeTruthy();
    });

    it('keeps the desktop window off the phone', () => {
        render(<AchievementResolutionView />);
        fire(AchievementResolutionCompletedMessageEvent, { badgeCode: 'ACH_A4' });

        expect(screen.queryByTestId('handheld-resolution-completed')).toBeNull();
        expect(document.querySelector('.octane-resolution')).not.toBeNull();
    });
});
