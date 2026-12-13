/**
 * Whether the avatar editor lists a figure set. As in the official editor, a sellable set (clothing, a companion)
 * only appears once the player owns it, unlocked by using its clothing furni ("Use & Bind Clothing"); the hotel can
 * still show unowned ones, locked, with `avatareditor.show.unowned.sellables`.
 */
export const isListedInAvatarEditor = (
    partSet: { id: number; isSellable: boolean },
    ownedSetIds: ReadonlyArray<number>,
    showUnownedSellables: boolean
): boolean => !partSet.isSellable || showUnownedSellables || ownedSetIds.includes(partSet.id);
