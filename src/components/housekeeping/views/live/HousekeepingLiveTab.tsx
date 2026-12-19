import type { FC } from 'react';
import { type HousekeepingListChoice, HousekeepingListView } from '../common/HousekeepingListView';

const LIVE_LISTS: HousekeepingListChoice[] = [
    { key: 'hotel.online', labelKey: 'housekeeping.list.hotel.online' },
    { key: 'hotel.rooms', labelKey: 'housekeeping.list.hotel.rooms' },
    { key: 'hotel.guide_tours', labelKey: 'housekeeping.list.hotel.guide_tours' }
];

/** Who is online right now, the rooms with people in them and the guides with their sessions; a row opens the user or the room. */
export const HousekeepingLiveTab: FC = () => <HousekeepingListView hotelWide lists={LIVE_LISTS} targetId={0} />;
