import { type FC, useState } from 'react';
import { localizeWithFallback } from '../../api';
import { DAY_NIGHT_MOMENTS, type DayNightMoment } from '../../api/hotel-view/DayNightScene';
import { BaseButton, ToggleButton } from '../../common';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useHotelDayNightMomentStore } from './hotelDayNightMomentStore';

const MOMENT_NAMES: Record<DayNightMoment, () => string> = {
    sunrise: () => localizeWithFallback('octane.hotel_view.daynight.moment.sunrise', 'Sunrise'),
    day: () => localizeWithFallback('octane.hotel_view.daynight.moment.day', 'Day'),
    sunset: () => localizeWithFallback('octane.hotel_view.daynight.moment.sunset', 'Sunset'),
    evening: () => localizeWithFallback('octane.hotel_view.daynight.moment.evening', 'Evening'),
    night: () => localizeWithFallback('octane.hotel_view.daynight.moment.night', 'Night')
};

/** Half a sun over half a moon: the button that opens the picker. */
const DayNightIcon: FC = () => (
    <svg aria-hidden="true" className="octane-daynight-picker-icon" viewBox="0 0 20 20">
        <path d="M10 4a6 6 0 0 0 0 12z" fill="#ffd24a" />
        <path d="M10 4a6 6 0 0 1 0 12z" fill="#9fb4ff" />
        <path d="M10 1v2M3.6 3.6l1.4 1.4M1 10h2M3.6 16.4l1.4-1.4M10 17v2" stroke="#ffd24a" strokeLinecap="round" strokeWidth="1.5" />
    </svg>
);

/**
 * Lets the player pick the time of day of the day and night hotel view (desktop): "Auto" follows the clock, any other
 * choice is shown until it is changed, also after a reload.
 */
export const HotelDayNightMomentPicker: FC = () => {
    const moment = useHotelDayNightMomentStore((state) => state.moment);
    const setMoment = useHotelDayNightMomentStore((state) => state.setMoment);
    const [open, setOpen] = useState(false);
    const title = localizeWithFallback('octane.hotel_view.daynight.picker', 'Time of day');
    const current = moment ? MOMENT_NAMES[moment]() : localizeWithFallback('octane.hotel_view.daynight.moment.auto', 'Auto');

    return (
        <NativeTextTree>
            <div className={`octane-daynight-picker${open ? ' is-open' : ''}`} data-testid="hotelview-daynight-picker">
                {open && (
                    <fieldset className="octane-daynight-picker-options min-w-auto" aria-label={title}>
                        <ToggleButton className="octane-daynight-picker-option" pressed={moment === null} onClick={() => setMoment(null)}>
                            {localizeWithFallback('octane.hotel_view.daynight.moment.auto', 'Auto')}
                        </ToggleButton>
                        {DAY_NIGHT_MOMENTS.map((value) => (
                            <ToggleButton
                                key={value}
                                className="octane-daynight-picker-option"
                                data-moment={value}
                                pressed={moment === value}
                                onClick={() => setMoment(value)}
                            >
                                {MOMENT_NAMES[value]()}
                            </ToggleButton>
                        ))}
                    </fieldset>
                )}
                <BaseButton
                    className="octane-daynight-picker-toggle"
                    aria-expanded={open}
                    aria-label={`${title}: ${current}`}
                    onClick={() => setOpen((value) => !value)}
                >
                    <DayNightIcon />
                    <span className="octane-daynight-picker-current">{current}</span>
                </BaseButton>
            </div>
        </NativeTextTree>
    );
};
