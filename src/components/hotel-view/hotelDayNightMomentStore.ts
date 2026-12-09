import { DayNightMoment, isDayNightMoment } from '../../api/hotel-view/DayNightScene';
import { createOctaneStore } from '../../state/createOctaneStore';

/** Where the player's own choice of the time of day is kept, on this device. */
export const DAY_NIGHT_MOMENT_STORAGE_KEY = 'octane.hotelview.daynight.moment';

const readStoredMoment = (): DayNightMoment | null =>
{
    try
    {
        const value = window.localStorage.getItem(DAY_NIGHT_MOMENT_STORAGE_KEY);

        return isDayNightMoment(value) ? value : null;
    }
    catch
    {
        return null;
    }
};

const storeMoment = (moment: DayNightMoment | null) =>
{
    try
    {
        if(moment) window.localStorage.setItem(DAY_NIGHT_MOMENT_STORAGE_KEY, moment);
        else window.localStorage.removeItem(DAY_NIGHT_MOMENT_STORAGE_KEY);
    }
    catch
    {
        // Storage is off (private window): the choice then lasts as long as the page.
    }
};

interface HotelDayNightMomentState
{
    /** The time of day the player picked for the day and night hotel view; null: follow the clock. */
    moment: DayNightMoment | null;
    setMoment: (moment: DayNightMoment | null) => void;
}

/** A look, not player data: it is kept per device and survives a sign-out. */
export const useHotelDayNightMomentStore = createOctaneStore<HotelDayNightMomentState>()((set) => ({
    moment: readStoredMoment(),
    setMoment: (moment) =>
    {
        storeMoment(moment);
        set({ moment });
    }
}));
