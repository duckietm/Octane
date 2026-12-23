/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    setSourceTypes: vi.fn(),
    setActionDelay: vi.fn(),
    trigger: null as Record<string, unknown> | null,
    baseProps: null as Record<string, unknown> | null
}));

vi.mock('../../../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    LocalizeText: (key: string) => key,
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0, STUFF_SELECTION_OPTION_BY_ID: 1 }
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({
        trigger: mocks.trigger,
        setIntParams: mocks.setIntParams,
        setStringParam: mocks.setStringParam,
        setSourceTypes: mocks.setSourceTypes,
        setActionDelay: mocks.setActionDelay
    })
}));

vi.mock('../WiredSourcesSelector', () => ({
    sortWiredSourceOptions: (options: unknown[]) => options,
    useAvailableUserSources: (_trigger: unknown, options: unknown[]) => options,
    WiredSourcesSelector: ({ furniTitle, usersTitle, showFurni }: { furniTitle?: string; usersTitle?: string; showFurni?: boolean }) => (
        <div>
            {showFurni ? (furniTitle ?? 'furni-default') : ''}|{usersTitle ?? 'users-default'}
        </div>
    )
}));

vi.mock('../WiredFurniSelectionSourceRow', () => ({
    WiredFurniSelectionSourceRow: ({ title, headerContent, value }: { title: string; headerContent: ReactNode; value: number }) => (
        <div data-testid="merged-row" data-value={value}>
            {title}
            {headerContent}
        </div>
    )
}));

vi.mock('./WiredActionBaseView', () => ({
    WiredActionBaseView: (props: PropsWithChildren<{ footer?: ReactNode; save: () => void }>) => {
        mocks.baseProps = props as unknown as Record<string, unknown>;

        return (
            <div>
                {props.children}
                {props.footer}
                <button type="button" onClick={props.save}>
                    Save box
                </button>
            </div>
        );
    }
}));

import { WiredActionMoveFurniTowardsView } from './WiredActionMoveFurniTowardsView';
import { WiredActionPetMoveView } from './WiredActionPetMoveView';
import { WiredActionSpeechVisibilityView } from './WiredActionSpeechVisibilityView';
import { WiredActionUserWalkToFurniView } from './WiredActionUserWalkToFurniView';

beforeEach(() => {
    for (const mock of [mocks.setIntParams, mocks.setStringParam, mocks.setSourceTypes, mocks.setActionDelay]) mock.mockClear();
    mocks.baseProps = null;
});

afterEach(cleanup);

describe('WiredActionUserWalkToFurniView (78)', () => {
    it('shows only the usage info and saves no params, the target furni and the walking users', () => {
        mocks.trigger = { intData: [], stringData: '', furniSourceTypes: [200], userSourceTypes: [11] };
        render(<WiredActionUserWalkToFurniView />);

        expect(screen.getByText("This WIRED effect only works while WIRED controls the user's camera")).toBeTruthy();
        expect(screen.getByText('wiredfurni.params.sources.furni.title.mv.1|wiredfurni.params.sources.furni.title.mv_user2')).toBeTruthy();

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([]);
        expect(mocks.setStringParam).toHaveBeenCalledWith('');
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [200], users: [11] });
    });
});

describe('WiredActionPetMoveView (77)', () => {
    it('reads and writes the pet name (32 characters at most) and selects pets', () => {
        mocks.trigger = { intData: [], stringData: 'Rex', furniSourceTypes: [100], userSourceTypes: [0] };
        render(<WiredActionPetMoveView />);

        const input = screen.getByRole('textbox', { name: 'Pet name:' }) as HTMLInputElement;

        expect(input.value).toBe('Rex');
        expect(input.maxLength).toBe(32);
        expect(screen.getByText('|wiredfurni.params.sources.users.title.pets')).toBeTruthy();

        fireEvent.change(input, { target: { value: 'x'.repeat(40) } });
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setStringParam).toHaveBeenCalledWith('x'.repeat(32));
        expect(mocks.setIntParams).toHaveBeenCalledWith([]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [100], users: [0] });
    });

    it('starts a new box on the pet specified by name', () => {
        mocks.trigger = { intData: [], stringData: '', furniSourceTypes: [100] };
        render(<WiredActionPetMoveView />);
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [100], users: [102] });
    });
});

describe('WiredActionMoveFurniTowardsView (81)', () => {
    it('opens a new box on a furni target and one tile (sources from the trigger)', () => {
        mocks.trigger = { intData: [], stringData: '' };
        render(<WiredActionMoveFurniTowardsView />);
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([0, 1]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [0, 0], users: [0] });
    });

    it('reads a user target, switches it to furni and clamps the tiles to 1..100', () => {
        mocks.trigger = { intData: [1, 7], stringData: '', furniSourceTypes: [100, 200], userSourceTypes: [201] };
        render(<WiredActionMoveFurniTowardsView />);

        expect(screen.getByTestId('merged-row').dataset.value).toBe('201');
        expect(screen.getByText('wiredfurni.params.sources.merged.title.target_location')).toBeTruthy();

        // The distance section opens collapsed, as AIR's; its field is mounted all the same.
        const tiles = screen.getByRole('spinbutton', { name: 'Number of tiles to move:', hidden: true }) as HTMLInputElement;

        expect(tiles.value).toBe('7');
        fireEvent.change(tiles, { target: { value: '250' } });
        fireEvent.click(screen.getByTestId('wired-move-towards-target-furni'));

        expect(screen.getByTestId('merged-row').dataset.value).toBe('200');

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([0, 100]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [100, 200], users: [201] });
    });
});

describe('WiredActionSpeechVisibilityView (82)', () => {
    it('warns without a keyword trigger, has no delay and saves the colour with delay 0', () => {
        mocks.trigger = { intData: [4], stringData: '', userSourceTypes: [200], hasKeywordTrigger: false };
        render(<WiredActionSpeechVisibilityView />);

        expect(screen.getByTestId('wired-speech-visibility-warning')).toBeTruthy();
        expect(mocks.baseProps?.hideDelay).toBe(true);
        expect(screen.getByTestId('wired-speech-visibility-color-4').getAttribute('aria-pressed')).toBe('true');
        expect(screen.getByText('|wiredfurni.params.speech_visibility.audience')).toBeTruthy();

        fireEvent.click(screen.getByTestId('wired-speech-visibility-color-8'));
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([8]);
        expect(mocks.setActionDelay).toHaveBeenCalledWith(0);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [200] });
    });

    it('hides the warning when the stack has a keyword trigger and reads an invalid colour as 0', () => {
        mocks.trigger = { intData: [12], stringData: '', hasKeywordTrigger: true };
        render(<WiredActionSpeechVisibilityView />);

        expect(screen.queryByTestId('wired-speech-visibility-warning')).toBeNull();
        expect(screen.getAllByRole('button', { pressed: true }).map((button) => button.dataset.testid)).toEqual(['wired-speech-visibility-color-0']);
    });
});
