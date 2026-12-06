import { describe, expect, it } from 'vitest';
import { canOfferTeleportRelink, listTeleportRelinkCandidates } from './TeleportRelink';

describe('teleport relink', () => {
    it('is offered for an own, linked floor teleport only, and only when switched on', () => {
        expect(canOfferTeleportRelink(true, false, true, 12)).toBe(true);
        expect(canOfferTeleportRelink(false, false, true, 12)).toBe(false);
        expect(canOfferTeleportRelink(true, true, true, 12)).toBe(false);
        expect(canOfferTeleportRelink(true, false, false, 12)).toBe(false);
        expect(canOfferTeleportRelink(true, false, true, 0)).toBe(false);
    });

    it('lists the other own teleports, the current partner first', () => {
        const candidates = listTeleportRelinkCandidates(
            [
                { id: 1, ownerId: 7, teleportTargetId: 2, name: 'Door' },
                { id: 2, ownerId: 7, teleportTargetId: 1, name: 'Door' },
                { id: 3, ownerId: 7, teleportTargetId: 4, name: 'Booth' },
                { id: 4, ownerId: 9, teleportTargetId: 3, name: 'Booth' },
                { id: 5, ownerId: 7, teleportTargetId: 0, name: 'Chair' }
            ],
            7,
            1
        );

        expect(candidates).toEqual([
            { id: 2, name: 'Door', isCurrentPartner: true },
            { id: 3, name: 'Booth', isCurrentPartner: false }
        ]);
    });
});
