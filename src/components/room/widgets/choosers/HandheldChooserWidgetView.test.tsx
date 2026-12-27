import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../state/handheldStore';
import { selectOption } from '../../../../test-utils/selectOption';

const h = vi.hoisted(() => ({
    sent: [] as { args: unknown[] }[],
    guard: vi.fn((_ids: number[], _category: number, run: () => void) => run())
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    FurniturePickupAllComposer: class {
        args: unknown[];
        constructor(...args: unknown[]) {
            this.args = args;
        }
    }
}));

vi.mock('../../../../api', async () => ({
    ...(await vi.importActual<typeof import('../../../../api')>('../../../../api')),
    chooserSelectionVisualizer: { clearAll: vi.fn(), show: vi.fn(), hide: vi.fn() },
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: (composer: { args: unknown[] }) => h.sent.push(composer)
}));
vi.mock('../../../../hooks', () => ({
    useFurniPickupGuard: () => ({ confirmIfWebApiBox: h.guard }),
    useObjectDeselectedEvent: () => undefined,
    useObjectSelectedEvent: () => undefined
}));
// The virtual list measures its box, which jsdom does not lay out: draw every row.
vi.mock('../../../../common/InfiniteScroll', () => ({
    InfiniteScroll: (props: { rows: { key: string }[]; rowRender: (row: never) => ReactNode }) => (
        <div>
            {props.rows.map((row) => (
                <div key={row.key}>{props.rowRender(row as never)}</div>
            ))}
        </div>
    )
}));

const { chooserSelectionVisualizer } = await import('../../../../api');
const { ChooserWidgetView } = await import('./ChooserWidgetView');
const { HandheldChooserWidgetView } = await import('./HandheldChooserWidgetView');

const FLOOR = 30;
const WALL = 40;
const user = (id: number, name: string, type = '1') => ({ id, category: 20, name, ownerName: '-', ownerId: 0, type }) as never;
const furni = (id: number, name: string, owner: string, category = FLOOR) => ({ id, category, name, ownerName: owner, ownerId: 0, type: 'furniture' }) as never;

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
const pickButton = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

afterEach(() => {
    cleanup();
    h.sent.length = 0;
    h.guard.mockClear();
    vi.mocked(chooserSelectionVisualizer.show).mockClear();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('ChooserWidgetView on a phone', () => {
    it('keeps the desktop window off the phone', () => {
        render(<ChooserWidgetView items={[user(1, 'Alice')]} onClose={() => undefined} selectItem={() => undefined} title="Users" type="users" />);

        expect(screen.queryByTestId('handheld-chooser')).toBeNull();
        expect(document.querySelector('.octane-chooser')).not.toBeNull();
    });

    it('lists the users as rows, searches and filters them by type, and closes', () => {
        const onClose = vi.fn();

        phone();
        render(
            <ChooserWidgetView
                items={[user(1, 'Alice'), user(2, 'Rover', '2'), user(3, 'Robo', '4')]}
                onClose={onClose}
                selectItem={() => undefined}
                title="Users"
                type="users"
            />
        );

        expect(screen.getByTestId('handheld-chooser').getAttribute('data-kind')).toBe('users');
        expect(document.querySelector('.octane-chooser')).toBeNull();
        expect(screen.getByText('3 users found')).not.toBeNull();
        expect(screen.getByText('Pet')).not.toBeNull();

        fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: 'ro' } });
        expect(screen.getByText('2 users found')).not.toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
        expect(screen.getByText('3 users found')).not.toBeNull();

        selectOption(screen.getByRole('combobox', { name: 'Type' }), 'Bot');
        expect(screen.getByText('1 users found')).not.toBeNull();
        expect(screen.queryByText('Alice')).toBeNull();

        fireEvent.click(document.querySelector<HTMLButtonElement>('.octane-handheld-sheet__caption-button.is-close'));
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(chooserSelectionVisualizer.clearAll).toHaveBeenCalled();
    });

    it('selects a user in the room and puts the sheet aside until Done', () => {
        const selectItem = vi.fn();
        const items = [user(1, 'Alice'), user(2, 'Bob')];

        phone();
        render(<ChooserWidgetView items={items} onClose={() => undefined} selectItem={selectItem} title="Users" type="users" />);

        fireEvent.click(pickButton('Bob'));

        expect(selectItem).toHaveBeenCalledWith(items[1]);
        expect(chooserSelectionVisualizer.show).toHaveBeenCalledWith(2, 20);
        expect(screen.getByRole('status').textContent).toContain('Bob');

        fireEvent.click(screen.getByRole('button', { name: 'Done' }));
        expect(screen.queryByRole('status')).toBeNull();
        expect(pickButton('Bob').getAttribute('aria-pressed')).toBe('true');
        expect(pickButton('Alice').getAttribute('aria-pressed')).toBe('false');
    });

    it('lets the room owner check furni, select all and pick up the floor items', () => {
        const items = [furni(7, 'Chair', 'Bob'), furni(7, 'Poster', 'Bob', WALL), furni(9, 'Sofa', 'Alice')];

        phone();
        render(<ChooserWidgetView items={items} onClose={() => undefined} pickallFurni selectItem={() => undefined} title="Furni" type="furni" />);

        // Owner and id stand under the name.
        expect(pickButton('Chair').textContent).toContain('ID 7');

        const pickUp = screen.getByTestId('chooser-pick-all');

        expect(pickUp).toBeDisabled();

        // Only a wall item checked: nothing to pick up.
        fireEvent.click(pickButton('Poster'));
        expect(pickUp).toBeDisabled();
        expect(screen.queryByRole('status')).toBeNull();

        fireEvent.click(screen.getByRole('checkbox', { name: 'Chair' }));
        expect(screen.getByRole('checkbox', { name: 'Chair' }).getAttribute('aria-checked')).toBe('true');
        expect(pickUp).not.toBeDisabled();

        fireEvent.click(pickUp);
        expect(h.guard).toHaveBeenCalledWith([7], FLOOR, expect.any(Function));
        expect(h.sent[0].args).toEqual([7]);
        expect(screen.getByRole('checkbox', { name: 'Chair' }).getAttribute('aria-checked')).toBe('false');

        fireEvent.click(screen.getByRole('checkbox', { name: 'Select all' }));
        expect(screen.getAllByRole('checkbox').filter((box) => box.getAttribute('aria-checked') === 'true')).toHaveLength(4);

        selectOption(screen.getByRole('combobox', { name: 'Owner' }), 'Alice');
        expect(screen.getByText('1 items found')).not.toBeNull();
    });
});

describe('HandheldChooserWidgetView', () => {
    it('hands every action to its handlers and puts the sheet aside from the eye', () => {
        const props = {
            title: 'Furni',
            isUsers: false,
            pickall: true,
            search: 'la',
            onSearch: vi.fn(),
            filter: '',
            filterAll: '',
            filterOptions: [{ value: 'owner:Bob', label: 'Bob' }],
            onFilter: vi.fn(),
            rows: [{ key: '30:1', item: furni(1, 'Lamp', 'Bob'), name: 'Lamp', detail: 'Bob', id: 1, selected: false, checked: false }],
            foundText: '1 items found',
            allChecked: false,
            onToggleAll: vi.fn(),
            onChoose: vi.fn(),
            onToggleChecked: vi.fn(),
            canPickAll: true,
            onPickAll: vi.fn(),
            onClose: vi.fn()
        };

        phone();
        render(<HandheldChooserWidgetView {...props} />);

        fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
        expect(props.onSearch).toHaveBeenCalledWith('');

        selectOption(screen.getByRole('combobox', { name: 'Owner' }), 'Bob');
        expect(props.onFilter).toHaveBeenCalledWith('owner:Bob');

        fireEvent.click(screen.getByRole('checkbox', { name: 'Select all' }));
        expect(props.onToggleAll).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('checkbox', { name: 'Lamp' }));
        expect(props.onToggleChecked).toHaveBeenCalledWith(props.rows[0].item);

        fireEvent.click(pickButton('Lamp'));
        expect(props.onChoose).toHaveBeenCalledWith(props.rows[0].item);

        fireEvent.click(screen.getByTestId('chooser-pick-all'));
        expect(props.onPickAll).toHaveBeenCalled();

        fireEvent.click(screen.getByTestId('chooser-show-room'));
        expect(screen.getByRole('status').textContent).toContain('Furni');
        fireEvent.click(screen.getByRole('button', { name: 'Done' }));
        expect(screen.queryByRole('status')).toBeNull();

        fireEvent.click(document.querySelector<HTMLButtonElement>('.octane-handheld-sheet__caption-button.is-close'));
        expect(props.onClose).toHaveBeenCalled();
    });

    it('says when nothing is found', () => {
        phone();
        render(
            <HandheldChooserWidgetView
                allChecked={false}
                canPickAll={false}
                filter=""
                filterAll=""
                filterOptions={[]}
                foundText="0 users found"
                isUsers
                pickall={false}
                rows={[]}
                search="zz"
                title="Users"
                onChoose={vi.fn()}
                onClose={vi.fn()}
                onFilter={vi.fn()}
                onPickAll={vi.fn()}
                onSearch={vi.fn()}
                onToggleAll={vi.fn()}
                onToggleChecked={vi.fn()}
            />
        );

        expect(screen.getAllByText('0 users found')).toHaveLength(1);
        expect(screen.queryByTestId('chooser-pick-all')).toBeNull();
    });
});
