import { describe, expect, it } from 'vitest';
import {
    canHighlightWiredBoxesFor,
    getWiredObjectInspectionRequest,
    isWiredObjectInspectionFor,
    WIRED_INSPECTION_OBJECT_TYPE_FURNI,
    WIRED_INSPECTION_OBJECT_TYPE_GLOBAL,
    WIRED_INSPECTION_OBJECT_TYPE_USER,
    type WiredObjectInspectionData
} from './WiredObjectInspection';

const furniData = (objectId: number, values: Record<string, number> = {}, configuredInWireds: number[] = []): WiredObjectInspectionData => ({
    type: WIRED_INSPECTION_OBJECT_TYPE_FURNI,
    objectId,
    userIndex: 0,
    values: new Map(Object.entries(values)),
    configuredInWireds
});

describe('WiredObjectInspection', () => {
    describe('getWiredObjectInspectionRequest', () => {
        it('asks for the selected furni by item id and the selected user by room index', () => {
            expect(getWiredObjectInspectionRequest('furni', { objectId: 77 }, { roomIndex: 3 })).toEqual({ type: 0, objectId: 77 });
            expect(getWiredObjectInspectionRequest('user', { objectId: 77 }, { roomIndex: 3 })).toEqual({ type: 1, objectId: 3 });
        });

        it('asks for the room as type -10 with object 0, selection or not', () => {
            expect(getWiredObjectInspectionRequest('global', null, null)).toEqual({ type: WIRED_INSPECTION_OBJECT_TYPE_GLOBAL, objectId: 0 });
        });

        it('asks nothing while the furni or user type has no selection', () => {
            expect(getWiredObjectInspectionRequest('furni', null, { roomIndex: 3 })).toBeNull();
            expect(getWiredObjectInspectionRequest('user', { objectId: 77 }, null)).toBeNull();
        });
    });

    describe('isWiredObjectInspectionFor', () => {
        it('keeps a reply only for the inspected object', () => {
            expect(isWiredObjectInspectionFor(furniData(77), { type: 0, objectId: 77 })).toBe(true);
            expect(isWiredObjectInspectionFor(furniData(78), { type: 0, objectId: 77 })).toBe(false);
            expect(isWiredObjectInspectionFor(furniData(77), { type: 1, objectId: 77 })).toBe(false);
            expect(isWiredObjectInspectionFor(null, { type: 0, objectId: 77 })).toBe(false);
            expect(isWiredObjectInspectionFor(furniData(77), null)).toBe(false);
        });

        it('matches a user reply on its room index and a room reply on its type', () => {
            const user: WiredObjectInspectionData = {
                type: WIRED_INSPECTION_OBJECT_TYPE_USER,
                objectId: 0,
                userIndex: 5,
                values: new Map(),
                configuredInWireds: []
            };
            const room: WiredObjectInspectionData = {
                type: WIRED_INSPECTION_OBJECT_TYPE_GLOBAL,
                objectId: 0,
                userIndex: 0,
                values: new Map(),
                configuredInWireds: []
            };

            expect(isWiredObjectInspectionFor(user, { type: 1, objectId: 5 })).toBe(true);
            expect(isWiredObjectInspectionFor(user, { type: 1, objectId: 6 })).toBe(false);
            expect(isWiredObjectInspectionFor(room, { type: -10, objectId: 0 })).toBe(true);
        });
    });

    describe('canHighlightWiredBoxesFor', () => {
        it('needs a furni that at least one wired box picks', () => {
            expect(canHighlightWiredBoxesFor(furniData(77, {}, [501, 502]))).toBe(true);
            expect(canHighlightWiredBoxesFor(furniData(77))).toBe(false);
            expect(canHighlightWiredBoxesFor({ ...furniData(77, {}, [501]), type: WIRED_INSPECTION_OBJECT_TYPE_USER })).toBe(false);
            expect(canHighlightWiredBoxesFor(null)).toBe(false);
        });
    });
});
