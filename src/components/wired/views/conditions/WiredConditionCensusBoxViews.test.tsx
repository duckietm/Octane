import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const setIntParams = vi.fn();
const setStringParam = vi.fn();
const setSourceTypes = vi.fn();
let trigger: {
    intData: number[];
    stringData: string;
    selectedItems?: unknown[];
    furniSourceTypes?: number[];
    userSourceTypes?: number[];
} | null = null;

vi.mock('../../../../api', () => ({
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0, STUFF_SELECTION_OPTION_BY_ID: 1 }
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger, setIntParams, setStringParam, setSourceTypes })
}));

vi.mock('../../../../common', () => ({
    Text: ({ children }: PropsWithChildren) => <span>{children}</span>,
    Slider: ({ value, onChange }: { value: number; onChange: (value: number) => void }) => (
        <input aria-label="slider" type="range" value={value} onChange={(event) => onChange(parseInt(event.target.value, 10))} />
    )
}));

vi.mock('../WiredSourcesSelector', () => ({
    WiredSourcesSelector: ({
        userSource,
        furniSource,
        onChangeUsers,
        onChangeFurni
    }: {
        userSource?: number;
        furniSource?: number;
        onChangeUsers?: (value: number) => void;
        onChangeFurni?: (value: number) => void;
    }) => (
        <div>
            {onChangeUsers && (
                <button type="button" data-testid={`users-${userSource}`} onClick={() => onChangeUsers(200)}>
                    users
                </button>
            )}
            {onChangeFurni && (
                <button type="button" data-testid={`furni-${furniSource}`} onClick={() => onChangeFurni(200)}>
                    furni
                </button>
            )}
        </div>
    )
}));

vi.mock('./WiredConditionBaseView', () => ({
    WiredConditionBaseView: ({ children, save, validate, footer }: PropsWithChildren<{ save: () => void; validate?: () => boolean; footer?: ReactNode }>) => (
        <div>
            {children}
            {footer}
            <span data-testid="valid">{validate ? String(validate()) : 'none'}</span>
            <button type="button" onClick={save}>
                Save
            </button>
        </div>
    )
}));

import { WiredConditionFurniOpacityView } from './WiredConditionFurniOpacityView';
import { WiredConditionUserCooldownView } from './WiredConditionUserCooldownView';
import { WiredConditionUserHighscorePointsView } from './WiredConditionUserHighscorePointsView';
import { WiredConditionUserOnceView } from './WiredConditionUserOnceView';
import { WiredConditionUserRankView } from './WiredConditionUserRankView';

const save = () => fireEvent.click(screen.getByText('Save'));

describe('the six condition windows added with the 2026-09 census', () => {
    beforeEach(() => {
        setIntParams.mockClear();
        setStringParam.mockClear();
        setSourceTypes.mockClear();
        trigger = { intData: [], stringData: '' };
    });

    afterEach(cleanup);

    it('rank: sends [rank, comparison] with the users in the source slot and reads them back; the quantifier is not in the ints', () => {
        trigger = { intData: [5, 2], stringData: '', userSourceTypes: [200] };
        render(<WiredConditionUserRankView />);

        expect(screen.getByTestId('users-200')).toBeTruthy();
        save();

        expect(setIntParams).toHaveBeenCalledWith([5, 2]);
        expect(setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [200] });
    });

    it('rank: an untouched window sends rank 1, at least, the triggering user', () => {
        render(<WiredConditionUserRankView />);
        save();

        expect(setIntParams).toHaveBeenCalledWith([1, 5]);
        expect(setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [0] });
    });

    it('opacity: sends [opacity, comparison] with the furni in the source slot; defaults to 100, equal, picked furni', () => {
        trigger = { intData: [40, 0], stringData: '', furniSourceTypes: [200] };
        const { unmount } = render(<WiredConditionFurniOpacityView />);
        expect(screen.getByTestId('furni-200')).toBeTruthy();
        save();
        expect(setIntParams).toHaveBeenCalledWith([40, 0]);
        expect(setSourceTypes).toHaveBeenCalledWith({ furni: [200], users: [] });
        unmount();

        trigger = { intData: [], stringData: '' };
        render(<WiredConditionFurniOpacityView />);
        save();
        expect(setIntParams).toHaveBeenLastCalledWith([100, 1]);
        expect(setSourceTypes).toHaveBeenLastCalledWith({ furni: [100], users: [] });
    });

    it('cooldown: sends [seconds], never below one second', () => {
        trigger = { intData: [30], stringData: '' };
        const { unmount } = render(<WiredConditionUserCooldownView />);
        save();
        expect(setIntParams).toHaveBeenCalledWith([30]);
        unmount();

        trigger = { intData: [0], stringData: '' };
        render(<WiredConditionUserCooldownView />);
        save();
        expect(setIntParams).toHaveBeenLastCalledWith([1]);
    });

    it('first time and daily: no settings, an empty int list and an empty string', () => {
        render(<WiredConditionUserOnceView daily={true} />);
        expect(screen.getByText(/once per day/)).toBeTruthy();
        save();

        expect(setIntParams).toHaveBeenCalledWith([]);
        expect(setStringParam).toHaveBeenCalledWith('');
    });

    it('highscore points: sends [points, comparison] with the users in the source slot and needs a scoreboard', () => {
        trigger = { intData: [500, 5], stringData: '', selectedItems: [], userSourceTypes: [201] };
        const { unmount } = render(<WiredConditionUserHighscorePointsView />);
        expect(screen.getByTestId('valid').textContent).toBe('false');
        save();
        expect(setIntParams).toHaveBeenCalledWith([500, 5]);
        expect(setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [201] });
        unmount();

        trigger = { intData: [500, 5], stringData: '', selectedItems: [{ id: 1 }] };
        render(<WiredConditionUserHighscorePointsView />);
        expect(screen.getByTestId('valid').textContent).toBe('true');
    });
});
