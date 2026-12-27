/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const permission = vi.hoisted(() => ({ moderator: false }));

vi.mock('../../hooks', () => ({ useHasPermission: () => permission.moderator }));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    LocalizeText: (key: string, _names?: string[], values?: string[]) => (values?.length ? `${key}:${values.join(',')}` : key)
}));
vi.mock('../../common/draggable-window', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    DraggableWindow: ({ children, handheldSheet }: PropsWithChildren<{ handheldSheet?: boolean }>) => (
        <div data-sheet={String(!!handheldSheet)} data-testid="window">
            {children}
        </div>
    )
}));

import { CalendarItemState } from '../../api';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';
import { CalendarView } from './CalendarView';
import { HandheldCalendarView, type HandheldCalendarViewProps } from './HandheldCalendarView';

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

afterEach(() => {
    cleanup();
    permission.moderator = false;
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

const renderTwin = (overrides: Partial<HandheldCalendarViewProps> = {}) => {
    const props: HandheldCalendarViewProps = {
        title: 'Advent',
        heading: 'Day 2',
        body: 'Open it!',
        days: [
            { day: 0, state: CalendarItemState.STATE_UNLOCKED, product: null },
            { day: 1, state: CalendarItemState.STATE_LOCKED_AVAILABLE, product: null },
            { day: 2, state: CalendarItemState.STATE_LOCKED_FUTURE, product: null }
        ],
        selectedDay: 1,
        canOpen: true,
        isModerator: false,
        onDayClick: vi.fn(),
        onSelect: vi.fn(),
        onForceOpen: vi.fn(),
        onClose: vi.fn(),
        ...overrides
    };

    render(<HandheldCalendarView {...props} />);

    return props;
};

describe('HandheldCalendarView', () => {
    it('is a sheet with the day card and every day as a tile', () => {
        renderTwin();

        expect(screen.getByTestId('window').dataset.sheet).toBe('true');
        expect(screen.getByText('Day 2')).toBeTruthy();
        expect(screen.getByText('Open it!')).toBeTruthy();
        expect(screen.getAllByRole('button', { name: /^day / })).toHaveLength(3);
        expect(screen.getByTestId('calendar-day-2').dataset.selected).toBeDefined();
        expect(screen.getByTestId('calendar-day-2').getAttribute('aria-pressed')).toBe('true');
        expect(screen.getByTestId('calendar-day-1').dataset.look).toBe('opened');
        expect(screen.getByTestId('calendar-day-3').querySelector('.octane-handheld-calendar__lock')).toBeTruthy();
        expect(screen.queryByTestId('calendar-force-open')).toBeNull();
    });

    it('calls the handlers of every action', () => {
        const props = renderTwin({ isModerator: true });

        fireEvent.click(screen.getByTestId('calendar-day-3'));
        expect(props.onDayClick).toHaveBeenLastCalledWith(2);
        fireEvent.click(screen.getByTestId('calendar-open'));
        expect(props.onDayClick).toHaveBeenLastCalledWith(1);
        fireEvent.click(screen.getByRole('button', { name: 'previous' }));
        expect(props.onSelect).toHaveBeenLastCalledWith(0);
        fireEvent.click(screen.getByRole('button', { name: 'next' }));
        expect(props.onSelect).toHaveBeenLastCalledWith(2);
        fireEvent.click(screen.getByTestId('calendar-force-open'));
        expect(props.onForceOpen).toHaveBeenCalledTimes(1);
        fireEvent.click(document.querySelector('.octane-handheld-sheet__caption-button.is-close'));
        expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    it('only offers Open for a day that can be opened, and no force open for an opened day', () => {
        renderTwin({ selectedDay: 0, canOpen: false, isModerator: true });

        expect((screen.getByTestId('calendar-open') as HTMLButtonElement).disabled).toBe(true);
        expect((screen.getByTestId('calendar-force-open') as HTMLButtonElement).disabled).toBe(true);
        expect((screen.getByRole('button', { name: 'previous' }) as HTMLButtonElement).disabled).toBe(true);
    });
});

describe('CalendarView on a phone', () => {
    const renderCalendar = (openPackage = vi.fn(), dataReceivedAt: number = null) =>
        render(
            <CalendarView
                campaignName="xmas"
                currentDay={2}
                dataReceivedAt={dataReceivedAt}
                numDays={6}
                missedDays={[1]}
                openedDays={[0]}
                receivedProducts={new Map()}
                openedRewards={new Map()}
                openPackage={openPackage}
                onClose={() => {}}
            />
        );

    it('takes the phone twin with the same days and opening rules', () => {
        const openPackage = vi.fn();

        phone();
        renderCalendar(openPackage);

        expect(document.querySelector('.octane-handheld-calendar')).toBeTruthy();
        expect(document.querySelector('.octane-campaign-calendar')).toBeNull();
        expect(screen.getAllByRole('button', { name: /^day / })).toHaveLength(6);
        expect(screen.getByText('campaign.calendar.heading.day:3')).toBeTruthy();

        fireEvent.click(screen.getByTestId('calendar-open'));
        expect(openPackage).toHaveBeenCalledWith(2, false);

        fireEvent.click(screen.getByTestId('calendar-day-2'));
        expect(screen.getByText('campaign.calendar.info.expired')).toBeTruthy();
        expect((screen.getByTestId('calendar-open') as HTMLButtonElement).disabled).toBe(true);
    });

    it('offers Open for the day after today, which may have come since the data was sent', () => {
        const openPackage = vi.fn();

        phone();
        renderCalendar(openPackage, Date.now());
        fireEvent.click(screen.getByRole('button', { name: 'next' }));
        fireEvent.click(screen.getByTestId('calendar-open'));
        expect(openPackage).toHaveBeenCalledWith(3, false);

        fireEvent.click(screen.getByRole('button', { name: 'next' }));
        expect((screen.getByTestId('calendar-open') as HTMLButtonElement).disabled).toBe(true);
    });

    it('lets staff force open the selected day', () => {
        const openPackage = vi.fn();

        permission.moderator = true;
        phone();
        renderCalendar(openPackage);
        fireEvent.click(screen.getByRole('button', { name: 'next' }));
        fireEvent.click(screen.getByTestId('calendar-force-open'));

        expect(openPackage).toHaveBeenCalledWith(3, true);
    });
});
