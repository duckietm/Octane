import type { FurniRoomData } from '@octane/renderer';
import { CreateLinkEvent } from '@octane/renderer';
import { type FC, useMemo, useState } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { ClassicScrollAreaView } from '../../../../common/scroll-area/ClassicScrollAreaView';
import { filterFurniRooms, useInventoryFurniByRoom, useNotificationActions } from '../../../../hooks';
import { InventoryCategoryEmptyView } from '../InventoryCategoryEmptyView';
import { InventoryCategoryLoadingView } from '../InventoryCategoryLoadingView';

/** The inventory's "Rooms" tab: the rooms that hold the player's furni, most first, with a visit and a pick up. */
export const InventoryFurniByRoomView: FC = () => {
    const { simpleAlert = null, showConfirm = null } = useNotificationActions();
    const title = localizeWithFallback('inventory.furni_by_room.title', 'Furni by room');
    const { rooms, pendingRoomId, pickUp } = useInventoryFurniByRoom((text) => simpleAlert?.(text, null, null, null, title));
    const [search, setSearch] = useState('');
    const visibleRooms = useMemo(() => filterFurniRooms(rooms ?? [], search), [rooms, search]);

    if (!rooms) return <InventoryCategoryLoadingView />;

    if (!rooms.length) {
        return (
            <InventoryCategoryEmptyView
                desc={localizeWithFallback('inventory.furni_by_room.empty.desc', 'All your furni is in your inventory.')}
                title={localizeWithFallback('inventory.furni_by_room.empty.title', 'No furni in rooms')}
            />
        );
    }

    const confirmPickUp = (room: FurniRoomData) =>
        showConfirm(
            localizeWithFallback(
                'inventory.furni_by_room.pickup.confirm',
                `Take all ${room.furniCount} of your furni out of ${room.roomName}? Anyone in the room sees it go.`,
                ['count', 'room'],
                [String(room.furniCount), room.roomName]
            ),
            () => pickUp(room.roomId),
            null,
            null,
            null,
            title
        );

    return (
        <div className="octane-inventory-furni-rooms">
            <div className="octane-inventory-furni-rooms__search">
                <input
                    aria-label={LocalizeText('generic.search')}
                    className="octane-inventory-furni-rooms__search-input"
                    placeholder={LocalizeText('generic.search')}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
            </div>
            <div className="octane-inventory-furni-rooms__list">
                <ClassicScrollAreaView className="size-full" viewportClassName="octane-inventory-furni-rooms__viewport">
                    <ul aria-label={title}>
                        {visibleRooms.map((room) => (
                            <li key={room.roomId} className="octane-inventory-furni-rooms__row">
                                <span className="octane-inventory-furni-rooms__text">
                                    <span className="octane-inventory-furni-rooms__name">{room.roomName || `#${room.roomId}`}</span>
                                    <span className="octane-inventory-furni-rooms__meta">
                                        {room.ownerName
                                            ? localizeWithFallback(
                                                  'inventory.furni_by_room.row',
                                                  `${room.furniCount} furni, owner ${room.ownerName}`,
                                                  ['count', 'owner'],
                                                  [String(room.furniCount), room.ownerName]
                                              )
                                            : localizeWithFallback(
                                                  'inventory.furni_by_room.row.count',
                                                  `${room.furniCount} furni`,
                                                  ['count'],
                                                  [String(room.furniCount)]
                                              )}
                                    </span>
                                </span>
                                <BaseButton className="octane-inventory-furni-rooms__button" onClick={() => CreateLinkEvent(`navigator/goto/${room.roomId}`)}>
                                    {localizeWithFallback('inventory.furni_by_room.visit', 'Visit')}
                                </BaseButton>
                                <BaseButton
                                    className="octane-inventory-furni-rooms__button"
                                    disabled={pendingRoomId !== -1}
                                    onClick={() => confirmPickUp(room)}
                                >
                                    {localizeWithFallback('inventory.furni_by_room.pickup', 'Pick up')}
                                </BaseButton>
                            </li>
                        ))}
                    </ul>
                </ClassicScrollAreaView>
            </div>
        </div>
    );
};
