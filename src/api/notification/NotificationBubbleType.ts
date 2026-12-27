export const NotificationBubbleType = {
    FRIENDOFFLINE: 'friendoffline',
    FRIENDONLINE: 'friendonline',
    THIRDPARTYFRIENDOFFLINE: 'thirdpartyfriendoffline',
    THIRDPARTYFRIENDONLINE: 'thirdpartyfriendonline',
    ACHIEVEMENT: 'achievement',
    BADGE_RECEIVED: 'badge_received',
    INFO: 'info',
    RECYCLEROK: 'recyclerok',
    RESPECT: 'respect',
    CLUB: 'club',
    SOUNDMACHINE: 'soundmachine',
    SOUNDBOARD: 'soundboard',
    PETLEVEL: 'petlevel',
    CLUBGIFT: 'clubgift',
    BUYFURNI: 'buyfurni',
    VIP: 'vip',
    ROOMMESSAGESPOSTED: 'roommessagesposted',
    MENTION: 'mention',
    LTD: 'ltd',
    EARNING: 'earning',
    WIRED: 'wired',
    TREASURE_HUNT: 'treasure_hunt',
    NFT_OPENING: 'nft_opening',

    /** The bubble style a server notification asks for: the first name that is a captioned style, else a plain info bubble. */
    resolve(...names: string[]): string {
        return names.find((name) => CAPTIONED.includes(name)) ?? NotificationBubbleType.INFO;
    }
};

/** The styles drawn with a coloured caption above the text, as the official client does. */
const CAPTIONED: string[] = [NotificationBubbleType.WIRED, NotificationBubbleType.TREASURE_HUNT, NotificationBubbleType.NFT_OPENING];
