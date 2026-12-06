import { RoomObjectCategory } from '@octane/renderer';
import { FC, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { localizeWithFallback } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useFurniChooserActions, useRoom } from '../../../../hooks';
import { useFurniAreaMenuStore } from '../../../../hooks/rooms/widgets/furniAreaMenuStore';
import { userTypeLabel } from '../choosers/ChooserWidgetView';
import '../../../../css/room/FurniAreaMenu.css';

/** Room between the menu and the window's edges. */
const EDGE = 8;

/**
 * Client build 116's furni area menu: a right click on the room lists every floor and wall furni drawn under the
 * cursor, front-most first, and a row selects its furni as the furni chooser does, so a piece hidden behind
 * another can still be picked.
 */
export const FurniAreaMenuView: FC<{}> = () => {
    const menu = useFurniAreaMenuStore((state) => state.menu);
    const close = useFurniAreaMenuStore((state) => state.close);
    const { selectItem } = useFurniChooserActions();
    const { roomSession = null } = useRoom('roomSession');
    const elementRef = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState<{ left: number; top: number }>(null);

    // A room left or entered takes its menu with it.
    useEffect(() => close, [roomSession, close]);

    useEffect(() => {
        if (!menu) return;

        const onPointerDown = (event: PointerEvent) => {
            if (elementRef.current?.contains(event.target as Node)) return;

            close();
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close();
        };

        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown);

        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [menu, close]);

    // Opened at the cursor, kept inside the window.
    useLayoutEffect(() => {
        if (!menu) {
            setPosition(null);

            return;
        }

        const element = elementRef.current;
        const width = element?.offsetWidth ?? 0;
        const height = element?.offsetHeight ?? 0;

        setPosition({
            left: Math.max(EDGE, Math.min(menu.x, window.innerWidth - width - EDGE)),
            top: Math.max(EDGE, Math.min(menu.y, window.innerHeight - height - EDGE))
        });
    }, [menu]);

    if (!menu) return null;

    return (
        <NativeTextTree>
            <div
                ref={elementRef}
                aria-label={localizeWithFallback('octane.room.furni_area_menu', 'Furni here')}
                className="octane-furni-area-menu"
                role="menu"
                style={position ? { left: position.left, top: position.top } : { left: menu.x, top: menu.y, visibility: 'hidden' }}
                onContextMenu={(event) => event.preventDefault()}
            >
                {menu.items.map((item) => (
                    <BaseButton
                        key={`${item.category}:${item.id}`}
                        className="octane-furni-area-menu__row"
                        role="menuitem"
                        onClick={() => {
                            selectItem(item);
                            close();
                        }}
                    >
                        {item.name}
                        {item.category === RoomObjectCategory.UNIT && (
                            <span className="octane-furni-area-menu__type"> ({userTypeLabel(item.type)})</span>
                        )}
                    </BaseButton>
                ))}
            </div>
        </NativeTextTree>
    );
};
