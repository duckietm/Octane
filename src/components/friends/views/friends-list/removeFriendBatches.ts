/** The most friends one removal names (RemoveFriendEvent): a longer one is ignored as a whole. */
export const MAX_REMOVED_FRIENDS = 100;

/** The server handles one removal per 500 ms and drops a faster one. */
export const REMOVE_FRIENDS_INTERVAL_MS = 600;

/** The friends to remove, in packets the server accepts. */
export const removeFriendBatches = (friendIds: number[]): number[][] => {
    const batches: number[][] = [];

    for (let index = 0; index < friendIds.length; index += MAX_REMOVED_FRIENDS) batches.push(friendIds.slice(index, index + MAX_REMOVED_FRIENDS));

    return batches;
};
