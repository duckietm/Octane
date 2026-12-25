import type { NavigatorSearchResultList } from '@octane/renderer';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useNavigatorUiStore } from '../../../../hooks';
import { NavigatorSearchResultView } from './NavigatorSearchResultView';

const perks = vi.hoisted(() => ({ thumbnail: true, topLevel: 'hotel_view' }));

vi.mock('@octane/renderer', async () => {
    const actual = await vi.importActual<typeof import('@octane/renderer')>('@octane/renderer');

    return {
        ...actual,
        NavigatorSearchCloseComposer: class {},
        NavigatorSearchOpenComposer: class {},
        NavigatorCategoryListModeComposer: class {}
    };
});

vi.mock('../../../../api', async () => {
    const actual = await vi.importActual<typeof import('../../../../api')>('../../../../api');

    return {
        ...actual,
        SendMessageComposer: vi.fn()
    };
});

vi.mock('../../../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../../../hooks')>('../../../../hooks');

    return {
        ...actual,
        useNavigatorData: () => ({ topLevelContext: { code: perks.topLevel } }),
        usePerkAllowed: () => perks.thumbnail
    };
});

const result = {
    code: 'popular',
    data: 'Popular rooms',
    action: 0,
    closed: false,
    mode: 0,
    rooms: []
} as unknown as NavigatorSearchResultList;

afterEach(() => {
    cleanup();
    perks.thumbnail = true;
    perks.topLevel = 'hotel_view';
});

describe('AIR navigator result blocks', () => {
    it('uses the persisted collapse state and exposes it through the category button', () => {
        useNavigatorUiStore.setState({ collapsedResultCodes: ['popular'], resultViewModes: {} });

        render(<NavigatorSearchResultView searchResult={result} />);

        const categoryButton = screen.getByRole('button', { name: 'Popular rooms' });
        expect(categoryButton).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(categoryButton);

        expect(categoryButton).toHaveAttribute('aria-expanded', 'true');
        expect(useNavigatorUiStore.getState().collapsedResultCodes).toEqual([]);
    });

    it('uses the persisted tile mode and switches only that result block back to a list', () => {
        useNavigatorUiStore.setState({ collapsedResultCodes: [], resultViewModes: { popular: 1, newest: 1 } });

        render(<NavigatorSearchResultView searchResult={result} />);

        const listButton = screen.getByRole('button', { name: 'Show rooms as a list' });
        fireEvent.click(listButton);

        expect(useNavigatorUiStore.getState().resultViewModes).toEqual({ popular: 0, newest: 1 });
    });

    it('keeps a server-closed AIR category closed until the user explicitly expands it', () => {
        useNavigatorUiStore.setState({ collapsedResultCodes: [], expandedResultCodes: [] });

        render(<NavigatorSearchResultView searchResult={{ ...result, closed: true } as NavigatorSearchResultList} />);

        const categoryButton = screen.getByRole('button', { name: 'Popular rooms' });
        expect(categoryButton).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(categoryButton);

        expect(categoryButton).toHaveAttribute('aria-expanded', 'true');
        expect(useNavigatorUiStore.getState().expandedResultCodes).toEqual(['popular']);
    });

    it('puts the server block text before the search code title', () => {
        useNavigatorUiStore.setState({ collapsedResultCodes: [], resultViewModes: {} });

        render(<NavigatorSearchResultView searchResult={{ ...result, data: '' } as NavigatorSearchResultList} />);
        expect(screen.getByRole('button', { name: 'popular' })).toBeInTheDocument();

        cleanup();
        render(<NavigatorSearchResultView searchResult={result} />);
        expect(screen.getByRole('button', { name: 'Popular rooms' })).toBeInTheDocument();
    });

    it('without the thumbnail perk shows rows and no view toggle, except under the official view', () => {
        perks.thumbnail = false;
        useNavigatorUiStore.setState({ collapsedResultCodes: [], resultViewModes: { popular: 1 } });

        render(<NavigatorSearchResultView searchResult={{ ...result, mode: 1 } as NavigatorSearchResultList} />);
        expect(screen.queryByRole('button', { name: 'Show rooms as a list' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Show rooms as tiles' })).toBeNull();
        expect(document.querySelector('.octane-navigator-air__rows')).not.toBeNull();

        cleanup();
        perks.topLevel = 'official_view';
        render(<NavigatorSearchResultView searchResult={{ ...result, mode: 1 } as NavigatorSearchResultList} />);
        expect(screen.queryByRole('button', { name: 'Show rooms as a list' })).toBeNull();
        expect(document.querySelector('.octane-navigator-air__tiles')).not.toBeNull();
    });

    it('opens the only result list of every search, also after it was folded in an earlier one', () => {
        useNavigatorUiStore.setState({ collapsedResultCodes: ['popular'], expandedResultCodes: [] });

        const view = render(<NavigatorSearchResultView forceOpen parentFilter="a" searchResult={result} />);
        const button = () => screen.getByRole('button', { name: 'Popular rooms' });

        expect(button()).toHaveAttribute('aria-expanded', 'true');
        fireEvent.click(button());
        expect(button()).toHaveAttribute('aria-expanded', 'false');

        view.rerender(<NavigatorSearchResultView forceOpen parentFilter="b" searchResult={result} />);
        expect(button()).toHaveAttribute('aria-expanded', 'true');
    });
});
