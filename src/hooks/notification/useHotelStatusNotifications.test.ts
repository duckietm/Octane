import { HotelClosedAndOpensEvent, HotelClosesAndWillOpenAtEvent } from '@octane/renderer';
import { describe, expect, it, vi } from 'vitest';

const handlers = new Map<unknown, (event: unknown) => void>();

vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler)
}));

vi.mock('../../api', () => ({
    LocalizeText: (key: string, names: string[] = [], values: string[] = []) => `${key}|${names.map((name, index) => `${name}=${values[index]}`).join(',')}`,
    NotificationAlertType: { DEFAULT: 'default' }
}));

import { useHotelStatusNotifications } from './useHotelStatusNotifications';

const fire = (type: unknown, parser: object) => handlers.get(type)?.({ getParser: () => parser });

describe('useHotelStatusNotifications', () => {
    it('writes the opening time with two digits for a closed hotel', () => {
        const alert = vi.fn();

        useHotelStatusNotifications(alert);
        fire(HotelClosedAndOpensEvent, { openHour: 8, openMinute: 5 });

        expect(alert.mock.calls[0][0]).toBe('opening.hours.disconnected|h=08,m=05');
    });

    it('writes the opening time with two digits for a closing hotel', () => {
        const alert = vi.fn();

        useHotelStatusNotifications(alert);
        fire(HotelClosesAndWillOpenAtEvent, { openHour: 9, openMinute: 0, userThrowOutAtClose: false });

        expect(alert.mock.calls[0][0]).toBe('opening.hours.closed|h=09,m=00');
    });
});
