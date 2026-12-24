import { BadgeReceivedEvent, BadgesEvent, RequestBadgesComposer, SetActivatedBadgesComposer } from '@octane/renderer';
import { useEffect, useRef, useState } from 'react';
import { createSharedFieldsHook, registerSharedHook } from '@/state/useSharedHook';
import { SendMessageComposer, UnseenItemCategory } from '../../api';
import { rememberBadgeRarityFromPacket, rememberReceivedBadgeRarity } from '../../api/badges/badgeRarity';
import { buildWornBadgePacket, getWornBadgeSlotCount } from '../../api/badges/badgeSlots';
import { useMessageEvent } from '../events';
import { useSharedVisibility } from '../useSharedVisibility';
import { createTrailingSender } from './badgeWearSender';
import { findBadgeCodeWithId, replaceBadgeCode } from './inventoryBadgeCodes';
import { useInventoryUnseenTracker } from './useInventoryUnseenTracker';

const useInventoryBadgesState = () => {
    const [needsUpdate, setNeedsUpdate] = useState(true);
    const [badgeCodes, setBadgeCodes] = useState<string[]>([]);
    const [badgeIds, setBadgeIds] = useState<Map<string, number>>(new Map<string, number>());
    const badgeIdsRef = useRef(badgeIds);
    badgeIdsRef.current = badgeIds;
    const [activeBadgeCodes, setActiveBadgeCodes] = useState<(string | null)[]>([]);
    const activeBadgeCodesRef = useRef<(string | null)[]>([]);
    activeBadgeCodesRef.current = activeBadgeCodes;
    const [selectedBadgeCode, setSelectedBadgeCode] = useState<string>(null);
    const { isVisible = false, activate = null, deactivate = null } = useSharedVisibility();
    const { isUnseen = null, resetCategory = null } = useInventoryUnseenTracker('isUnseen', 'resetCategory');

    const maxBadgeCount = getWornBadgeSlotCount();
    const isWearingBadge = (badgeCode: string) => activeBadgeCodes.some((code) => code === badgeCode);
    const canWearBadges = () => activeBadgeCodes.filter(Boolean).length < maxBadgeCount;

    const toFixedSlots = (arr: (string | null)[]): (string | null)[] => {
        const seen = new Set<string>();
        return Array.from({ length: maxBadgeCount }, (_, i) => {
            const code = arr[i] || null;
            if (!code || seen.has(code)) return null;
            seen.add(code);
            return code;
        });
    };

    const sendActiveBadges = (badges: (string | null)[]) => {
        const composer = new SetActivatedBadgesComposer();
        for (const code of buildWornBadgePacket(badges, maxBadgeCount)) composer.addActivatedBadge(code);
        SendMessageComposer(composer);
    };

    const sendActiveBadgesRef = useRef(sendActiveBadges);
    sendActiveBadgesRef.current = sendActiveBadges;
    const [wearSender] = useState(() => createTrailingSender<(string | null)[]>((slots) => sendActiveBadgesRef.current(slots)));

    // A change still waiting is sent when the hook goes away, not dropped.
    useEffect(() => () => wearSender.flush(), [wearSender]);

    /**
     * Keeps a new set of worn badges at once and sends the last of a quick run of changes. Every change is worked out
     * from a ref, not inside a state updater: an updater may run twice (StrictMode) and sent the set twice.
     */
    const wearBadges = (slots: (string | null)[]) => {
        activeBadgeCodesRef.current = slots;
        setActiveBadgeCodes(slots);
        wearSender.push(slots);
    };

    const toggleBadge = (badgeCode: string) => {
        const slots = toFixedSlots(activeBadgeCodesRef.current);
        const index = slots.indexOf(badgeCode);

        if (index === -1) {
            const emptySlot = slots.indexOf(null);
            if (emptySlot === -1) return;

            slots[emptySlot] = badgeCode;
        } else {
            slots[index] = null;
        }

        wearBadges(slots);
    };

    const getBadgeId = (badgeCode: string) => {
        const index = badgeCodes.indexOf(badgeCode);

        if (index === -1) return 0;

        return badgeIds.get(badgeCode) ?? 0;
    };

    useMessageEvent<BadgesEvent>(BadgesEvent, (event) => {
        const parser = event.getParser();
        const allBadgeCodes = parser.getAllBadgeCodes();

        // Official `BadgesModel.initBadges`: the packet itself carries the owner count and rarity
        // tier of every badge, so the grid never has to ask the leaderboard for them.
        rememberBadgeRarityFromPacket(parser.getBadgeDetails());

        const ids = new Map<string, number>();

        allBadgeCodes.forEach((code) => {
            ids.set(code, parser.getBadgeId(code));
        });

        badgeIdsRef.current = ids;
        setBadgeIds(ids);

        // The emulator answers SetActivatedBadges (UserWearBadgeEvent) with a
        // UserBadgesComposer room broadcast, NOT a BadgesEvent — so there is no
        // echo to suppress and the old pendingUpdatesRef counter only ever
        // leaked (incremented on every edit, never decremented), which then
        // silently dropped legitimate later BadgesEvent updates. The server is
        // authoritative here (edits are already persisted), so always apply it.
        // A set the user changed and is not sent yet wins over this older one.
        if (!wearSender.isPending()) setActiveBadgeCodes(toFixedSlots(parser.getActiveBadgeCodes()));

        const isNew = (code: string) => isUnseen(UnseenItemCategory.BADGE, ids.get(code) ?? 0);

        setBadgeCodes([...allBadgeCodes.filter(isNew), ...allBadgeCodes.filter((code) => !isNew(code))]);
    });

    useMessageEvent<BadgeReceivedEvent>(BadgeReceivedEvent, (event) => {
        const parser = event.getParser();

        rememberReceivedBadgeRarity(parser);

        const unseen = isUnseen(UnseenItemCategory.BADGE, parser.badgeId);
        // An achievement level-up keeps the badge's id under the next level's code (ACH_Login1 -> ACH_Login2) and sends
        // only this packet: the old code stayed in the list and in its worn slot, and the next wear change sent the old
        // code, which the server skips, so the new level came off.
        const previousCode = findBadgeCodeWithId(badgeIdsRef.current, parser.badgeId, parser.badgeCode);

        setBadgeCodes((prevValue) => replaceBadgeCode(prevValue, previousCode, parser.badgeCode, unseen));

        const ids = new Map(badgeIdsRef.current);

        if (previousCode) ids.delete(previousCode);
        ids.set(parser.badgeCode, parser.badgeId);
        badgeIdsRef.current = ids;
        setBadgeIds(ids);

        if (previousCode && activeBadgeCodesRef.current.includes(previousCode)) {
            // The server moved the slot to the new code itself: nothing is sent.
            const slots = activeBadgeCodesRef.current.map((code) => (code === previousCode ? parser.badgeCode : code));

            activeBadgeCodesRef.current = slots;
            setActiveBadgeCodes(slots);
        }

        if (previousCode) setSelectedBadgeCode((prevValue) => (prevValue === previousCode ? parser.badgeCode : prevValue));
    });

    useEffect(() => {
        if (!badgeCodes?.length) return;

        setSelectedBadgeCode((prevValue) => {
            let newValue = prevValue;

            if (newValue && badgeCodes.indexOf(newValue) === -1) newValue = null;

            if (!newValue) newValue = badgeCodes[0];

            return newValue;
        });
    }, [badgeCodes]);

    useEffect(() => {
        if (!isVisible) return;

        return () => {
            resetCategory(UnseenItemCategory.BADGE);
        };
    }, [isVisible, resetCategory]);

    useEffect(() => {
        if (!isVisible || !needsUpdate) return;

        SendMessageComposer(new RequestBadgesComposer());

        setNeedsUpdate(false);
    }, [isVisible, needsUpdate]);

    const setBadgeAtSlot = (badgeCode: string, slotIndex: number) => {
        const slots = toFixedSlots(activeBadgeCodesRef.current);

        // Remove badge if already in another slot
        const existingIndex = slots.indexOf(badgeCode);
        if (existingIndex >= 0) slots[existingIndex] = null;

        // Place badge at target slot
        slots[slotIndex] = badgeCode;

        wearBadges(slots);
    };

    const removeBadge = (badgeCode: string) => {
        const slots = toFixedSlots(activeBadgeCodesRef.current);
        const index = slots.indexOf(badgeCode);
        if (index === -1) return;

        slots[index] = null;

        wearBadges(slots);
    };

    const reorderBadges = (fromIndex: number, toIndex: number) => {
        if (fromIndex === toIndex) return;

        const slots = toFixedSlots(activeBadgeCodesRef.current);
        const temp = slots[fromIndex];
        slots[fromIndex] = slots[toIndex];
        slots[toIndex] = temp;

        wearBadges(slots);
    };

    const swapBadges = (fromIndex: number, toIndex: number) => {
        if (fromIndex === toIndex) return;

        const slots = toFixedSlots(activeBadgeCodesRef.current);
        const temp = slots[fromIndex];
        slots[fromIndex] = slots[toIndex];
        slots[toIndex] = temp;

        wearBadges(slots);
    };

    const requestBadges = () => {
        SendMessageComposer(new RequestBadgesComposer());
    };

    return {
        badgeCodes,
        activeBadgeCodes,
        selectedBadgeCode,
        setSelectedBadgeCode,
        isWearingBadge,
        canWearBadges,
        toggleBadge,
        getBadgeId,
        setBadgeAtSlot,
        removeBadge,
        reorderBadges,
        swapBadges,
        requestBadges,
        activate,
        deactivate
    };
};

export const useInventoryBadges = createSharedFieldsHook(useInventoryBadgesState);

registerSharedHook(useInventoryBadgesState);
