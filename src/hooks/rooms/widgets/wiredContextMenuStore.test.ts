import { beforeEach, describe, expect, it } from 'vitest';
import { useWiredContextMenuStore } from './wiredContextMenuStore';

const items = [
    { id: 9, text: 'Open', enabled: true },
    { id: 10, text: 'Locked', enabled: false }
];

const store = () => useWiredContextMenuStore.getState();

describe('wiredContextMenuStore', () => {
    beforeEach(() => store().reset());

    it('shows a unit menu only for the still-selected unit and only with items', () => {
        store().selectUnit(4);
        store().receiveUnitMenu(5, true, items);
        expect(store().unitMenu).toBeNull();

        store().receiveUnitMenu(4, true, []);
        expect(store().unitMenu).toBeNull();

        store().receiveUnitMenu(4, false, items);
        expect(store().unitMenu).toEqual({ roomIndex: 4, openMenu: false, items });
    });

    it('drops a unit menu when another unit or a furni is selected, or nothing is', () => {
        store().selectUnit(4);
        store().receiveUnitMenu(4, true, items);

        store().selectUnit(4);
        expect(store().unitMenu).not.toBeNull();

        store().selectFurni(7);
        expect(store().unitMenu).toBeNull();

        store().selectUnit(4);
        store().receiveUnitMenu(4, true, items);
        store().clearSelection();
        expect(store().unitMenu).toBeNull();
    });

    it('shows a furni menu only for the selected furni (+ floor / - wall); a selection change closes it', () => {
        store().selectFurni(-7);
        store().receiveFurniMenu(7, items);
        expect(store().furniMenu).toBeNull();

        store().receiveFurniMenu(-7, items);
        expect(store().furniMenu).toEqual({ id: -7, items });

        store().selectFurni(8);
        expect(store().furniMenu).toBeNull();

        store().receiveFurniMenu(8, items);
        store().selectUnit(2);
        expect(store().furniMenu).toBeNull();
    });

    it('keeps the environment flag until the room goes', () => {
        store().setRequiresUserClickResponse(true);
        store().selectUnit(1);
        expect(store().requiresUserClickResponse).toBe(true);

        store().reset();
        expect(store().requiresUserClickResponse).toBe(false);
    });
});
