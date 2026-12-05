/** A floor furni in the room as the relink window needs it: its id, owner and current partner, and its name. */
export interface TeleportRelinkObject {
    id: number;
    ownerId: number;
    /** The partner teleport's id the server sends with the furni; 0 for furni that is not a linked teleport. */
    teleportTargetId: number;
    name: string;
}

/** A furni the window offers to pair with. */
export interface TeleportRelinkCandidate {
    id: number;
    name: string;
    /** Already this teleport's partner: offered, but marked. */
    isCurrentPartner: boolean;
}

/** Whether the infostand offers a relink for this furni: a floor teleport of the player's own that has a partner. */
export const canOfferTeleportRelink = (enabled: boolean, isWallItem: boolean, isOwner: boolean, teleportTargetId: number): boolean =>
    enabled && !isWallItem && isOwner && teleportTargetId > 0;

/**
 * The player's other teleports in the room, the source's current partner first, then by name and id. The server checks
 * ownership and the furni kind again; the client only knows a teleport by the partner id it is sent.
 */
export const listTeleportRelinkCandidates = (objects: Iterable<TeleportRelinkObject>, ownUserId: number, sourceId: number): TeleportRelinkCandidate[] => {
    let currentPartnerId = 0;
    const own: TeleportRelinkObject[] = [];

    for (const object of objects) {
        if (!object) continue;
        if (object.id === sourceId) {
            currentPartnerId = object.teleportTargetId;
            continue;
        }
        if (object.ownerId === ownUserId && object.teleportTargetId > 0) own.push(object);
    }

    return own
        .map((object) => ({ id: object.id, name: object.name, isCurrentPartner: object.id === currentPartnerId }))
        .sort((a, b) => Number(b.isCurrentPartner) - Number(a.isCurrentPartner) || a.name.localeCompare(b.name) || a.id - b.id);
};
