import { type FC, useEffect, useRef } from 'react';
import { CalendarItemState, getCalendarRewardImageUrl, type ICalendarItem, localizeWithFallback } from '../../api';
import dayActivated from '../../assets/images/campaign/day_generic_activated.png';
import dayButton from '../../assets/images/campaign/day_generic_button.png';
import lockIcon from '../../assets/images/campaign/generic_lock.png';
import adventIcon from '../../assets/images/campaign/icon_advent.png';
import { BaseButton } from '../../common/BaseButton';
import { DraggableWindow } from '../../common/draggable-window';
import { HandheldActionBar, HandheldChevron, HandheldPageButton } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';

export interface HandheldCalendarDay {
    /** 0-based, as the desktop counts. */
    day: number;
    /** A CalendarItemState. */
    state: number;
    /** What the day held once opened (just now or before). */
    product: ICalendarItem | null;
}

export interface HandheldCalendarViewProps {
    title: string;
    /** "Day n", or "you received" right after the day was opened. */
    heading: string;
    /** The day's state text, or the name of what came out of it. */
    body: string;
    days: readonly HandheldCalendarDay[];
    selectedDay: number;
    /** Whether the server may be asked for the selected day: it is there, or may have come since the data was sent. */
    canOpen: boolean;
    /** Staff with `acc_calendar_force`. */
    isModerator: boolean;
    /** The desktop's click on a day: selects another day, opens the selected day when it can be opened. */
    onDayClick: (day: number) => void;
    onSelect: (day: number) => void;
    onForceOpen: () => void;
    onClose: () => void;
}

const DAY_LOOKS: Record<number, string> = {
    [CalendarItemState.STATE_UNLOCKED]: 'opened',
    [CalendarItemState.STATE_LOCKED_AVAILABLE]: 'available',
    [CalendarItemState.STATE_LOCKED_EXPIRED]: 'missed',
    [CalendarItemState.STATE_LOCKED_FUTURE]: 'future'
};

/** One day: AIR's present (the green "?" closed, the yellow burst with the prize opened), its number and the lock. */
const DayTile: FC<{ day: HandheldCalendarDay; selected: boolean; onClick: (day: number) => void }> = ({ day, selected, onClick }) => {
    const opened = day.state === CalendarItemState.STATE_UNLOCKED;
    const locked = day.state === CalendarItemState.STATE_LOCKED_EXPIRED || day.state === CalendarItemState.STATE_LOCKED_FUTURE;
    const prize = opened ? getCalendarRewardImageUrl(day.product) : null;

    return (
        <BaseButton
            aria-label={`day ${day.day + 1}`}
            aria-pressed={selected}
            className="octane-handheld-calendar__day"
            data-look={DAY_LOOKS[day.state] ?? 'future'}
            data-selected={selected || undefined}
            data-testid={`calendar-day-${day.day + 1}`}
            onClick={() => onClick(day.day)}
        >
            <span className="octane-handheld-calendar__present">
                <img alt="" draggable={false} src={opened ? dayActivated : dayButton} />
                {prize && <img alt="" className="octane-handheld-calendar__prize" draggable={false} src={prize} />}
            </span>
            <span className="octane-handheld-calendar__number">{day.day + 1}</span>
            {locked && <img alt="" className="octane-handheld-calendar__lock" draggable={false} src={lockIcon} />}
        </BaseButton>
    );
};

/**
 * The campaign calendar on a phone (HandheldClub.css): a sheet with the selected day's heading and text in a card at
 * the top, every day of the campaign as a finger-sized tile in a grid (so the desktop's spinner is not needed; the
 * card keeps its previous / next buttons), and Open (plus the staff's Force open) in the bar at the bottom. A tap on a
 * day selects it and a tap on the selected day opens it, as a click does on the desktop. CalendarView keeps the days'
 * states and the open packets.
 */
export const HandheldCalendarView: FC<HandheldCalendarViewProps> = (props) => {
    const { title, heading, body, days, selectedDay, canOpen, isModerator, onDayClick, onSelect, onForceOpen, onClose } = props;
    const gridRef = useRef<HTMLDivElement>(null);
    const selectedState = days[selectedDay]?.state ?? null;

    // The selected day (today when the calendar opens) is brought into view.
    useEffect(() => {
        gridRef.current?.querySelector<HTMLElement>(`[data-testid="calendar-day-${selectedDay + 1}"]`)?.scrollIntoView?.({ block: 'nearest' });
    }, [selectedDay]);

    return (
        <DraggableWindow handheldSheet uniqueKey="campaign-calendar">
            <HandheldSheetFrame className="octane-handheld-page octane-handheld-calendar" icon="icon-progression" title={title} onClose={onClose}>
                <div className="octane-handheld-page__detail">
                    <div className="octane-handheld-page__scroll octane-handheld-calendar__main">
                        <section aria-live="polite" className="octane-handheld-calendar__info" data-testid="calendar-info">
                            <img alt="" className="octane-handheld-calendar__icon" draggable={false} src={adventIcon} />
                            <div className="octane-handheld-calendar__texts">
                                <h2 className="octane-handheld-calendar__heading">{heading}</h2>
                                <p className="octane-handheld-calendar__body">{body}</p>
                            </div>
                            <div className="octane-handheld-calendar__steps">
                                <BaseButton
                                    aria-label="previous"
                                    className="octane-handheld-calendar__step"
                                    disabled={selectedDay <= 0}
                                    onClick={() => onSelect(selectedDay - 1)}
                                >
                                    <HandheldChevron back />
                                </BaseButton>
                                <BaseButton
                                    aria-label="next"
                                    className="octane-handheld-calendar__step"
                                    disabled={selectedDay >= days.length - 1}
                                    onClick={() => onSelect(selectedDay + 1)}
                                >
                                    <HandheldChevron />
                                </BaseButton>
                            </div>
                        </section>
                        <div ref={gridRef} className="octane-handheld-calendar__days" data-testid="calendar-days">
                            {days.map((day) => (
                                <DayTile key={day.day} day={day} selected={day.day === selectedDay} onClick={onDayClick} />
                            ))}
                        </div>
                    </div>
                    <HandheldActionBar>
                        {isModerator && (
                            <HandheldPageButton
                                disabled={selectedState === CalendarItemState.STATE_UNLOCKED}
                                testId="calendar-force-open"
                                tone="danger"
                                onClick={onForceOpen}
                            >
                                Force open
                            </HandheldPageButton>
                        )}
                        <HandheldPageButton disabled={!canOpen} testId="calendar-open" tone="primary" onClick={() => onDayClick(selectedDay)}>
                            {localizeWithFallback('octane.handheld.calendar.open', 'Open')}
                        </HandheldPageButton>
                    </HandheldActionBar>
                </div>
            </HandheldSheetFrame>
        </DraggableWindow>
    );
};
