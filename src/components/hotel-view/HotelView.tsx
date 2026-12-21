import type { IHotelViewLandingScene, IHotelViewLandingSlot } from '@octane/renderer';
import {
    HotelViewLandingEvent,
    HotelViewLandingRequestComposer,
    HotelViewLandingResetVotesComposer,
    HotelViewLandingSaveComposer,
    HotelViewLandingSaveSceneComposer,
    HotelViewLandingVoteComposer
} from '@octane/renderer';
import { type CSSProperties, type FC, type FormEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { GetConfigurationValue, GetOptionalConfigurationValue, localizeWithFallback, OpenUrl, SendMessageComposer } from '../../api';
import { getDayNightMomentSlot } from '../../api/hotel-view/DayNightScene';
import { LayoutAvatarImageView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { Checkbox } from '../../common/Checkbox';
import { WidgetErrorBoundary } from '../../common/error-boundary/WidgetErrorBoundary';
import { NumberInput } from '../../common/NumberInput';
import { NativeTextTransformScale } from '../../common/native-text/NativeTextTransformScale';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Select } from '../../common/Select';
import { Hint } from '../../common/Tooltip';
import { useMessageEvent, useUserDataSnapshot } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { HandheldHotelView } from './HandheldHotelView';
import { HotelDayNightMomentPicker } from './HotelDayNightMomentPicker';
import { HotelDayNightSceneView } from './HotelDayNightSceneView';
import { HotelViewChristmasView } from './HotelViewChristmasView';
import { useHotelDayNightMomentStore } from './hotelDayNightMomentStore';
import { HotelViewDragonAdoptionButton } from './widgets/HotelViewDragonAdoptionButton';
import { HotelViewLiveSlotView } from './widgets/HotelViewLiveSlotView';

interface HotelViewLandingData {
    canEdit: boolean;
    scene: IHotelViewLandingScene;
    slots: IHotelViewLandingSlot[];
}

interface HotelViewSlotConfig {
    positionX?: number;
    positionY?: number;
    secondaryButtonText?: string;
    secondaryLink?: string;
    endsAt?: string;
    catalogPage?: string;
    featuredSlot?: number;
    useServerLTD?: boolean;
    useServerBonusRare?: boolean;
    useServerGoal?: boolean;
    useServerQuest?: boolean;
    badgeCode?: string;
    goalCode?: string;
    userVote?: number;
    voteOptions?: Array<{ id: number; label: string; badgeCode?: string; furniId?: number; currencyType?: number; currencyAmount?: number }>;
    voteCounts?: Record<string, number>;
}

interface HotelViewSlotDrag {
    slotId: number;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
}

// Left and right edge artwork is permanently pinned to the bottom corners via CSS and
// cannot be moved, so only the drape and Hall of Fame are draggable scene targets.
// The avatar stands on the left artwork (or on the scene when there is none) and can be placed there too; its
// place is kept in the scene's left x / y, which the pinned left artwork itself never used.
type HotelViewSceneDragTarget = 'drape' | 'hallOfFame' | 'avatar';

interface HotelViewSceneDrag {
    target: HotelViewSceneDragTarget;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    scaled: boolean;
    /** The box the dragged thing is placed in, when it is not the scene's own container. */
    root?: HTMLElement | null;
}

const HOTEL_VIEW_WIDTH = 1172;
const HOTEL_VIEW_HEIGHT = 822;
/** The gap the scene keeps above the bottom of the window (its old height was the window minus this). */
const HOTEL_VIEW_SCENE_BOTTOM = 55;
/** How long the stage's zoom has to stay put before its labels are drawn again at the new size. */
const TEXT_SCALE_SETTLE_MS = 150;
/** The scene fields a draggable thing's place is kept in. */
const sceneKeyOf = (target: HotelViewSceneDragTarget): 'drape' | 'hallOfFame' | 'left' => (target === 'avatar' ? 'left' : target);
const EMPTY_SCENE: IHotelViewLandingScene = {
    backgroundUrl: '',
    leftUrl: '',
    rightUrl: '',
    drapeUrl: '',
    leftX: -1,
    leftY: -1,
    rightX: -1,
    rightY: -1,
    drapeX: -1,
    drapeY: -1,
    hallOfFameX: -1,
    hallOfFameY: -1,
    hallOfFameEnabled: false,
    hallOfFameMode: 'latest_registered',
    hallOfFameCurrencyType: 0,
    hallOfFameUsers: [],
    backgroundUnderToolbar: true,
    christmasEnabled: false
};
const HOTEL_VIEW_ACTIONS = [
    {
        value: 'catalog/open',
        get label() {
            return localizeWithFallback('octane.hotel_view.open_catalogue', 'Open catalogue');
        }
    },
    {
        value: 'catalog/open/credits',
        get label() {
            return localizeWithFallback('octane.hotel_view.open_credits_catalogue', 'Open credits catalogue');
        }
    },
    {
        value: 'navigator/show',
        get label() {
            return localizeWithFallback('octane.hotel_view.open_navigator', 'Open navigator');
        }
    },
    {
        value: 'navigator/search/hotel_view',
        get label() {
            return localizeWithFallback('octane.hotel_view.find_rooms', 'Find rooms');
        }
    },
    {
        value: 'navigator/create',
        get label() {
            return localizeWithFallback('octane.hotel_view.create_room', 'Create room');
        }
    },
    {
        value: 'navigator/goto/home',
        get label() {
            return localizeWithFallback('octane.hotel_view.go_to_home_room', 'Go to home room');
        }
    },
    {
        value: 'avatar-editor/show',
        get label() {
            return localizeWithFallback('octane.hotel_view.open_avatar_editor', 'Open avatar editor');
        }
    },
    {
        value: 'games/toggle',
        get label() {
            return localizeWithFallback('octane.hotel_view.open_games', 'Open games');
        }
    },
    {
        value: 'help/show',
        get label() {
            return localizeWithFallback('octane.hotel_view.open_help', 'Open help');
        }
    },
    {
        value: 'chat-history/show',
        get label() {
            return localizeWithFallback('octane.hotel_view.open_chat_history', 'Open chat history');
        }
    },
    {
        value: 'achievements/show',
        get label() {
            return localizeWithFallback('octane.hotel_view.open_achievements', 'Open achievements');
        }
    }
] as const;
const CUSTOM_ACTION = '__custom__';
const LTD_COUNTDOWN_ICON =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACIAAAAlCAMAAAAQnMtIAAAAPFBMVEX///8AAABYXl+zxs3d6u1IT1IAAACxu75HS0zR3eEqMDY5P0Lr8vSPnqRoeYeosbQ/Q1Oep89DR0hUWFqc27bXAAAAAnRSTlMAAHaTzTgAAAELSURBVHhehdTZbsQwCAXQDJuzztL+/78WrphWaBpyH0wsHwnkRJkmu4iLbZvnDZkjKNhmbDJVJVKEIij6G5AzUwmLoLBEWGPxFMJCUdIopymEid7Wg/JHvnUNojCwRMKMZVX9QiNag4RJSzFPLLRmoydOYNLGPDHzs8yiMGmdOI+lEpyBqJOcuRBEBIRFcmYqpN5hzkyzEwJBPu9QQYgK4dyHiUcQNyX1neLqLoxNYscY4yh574fHbpPty7Lv+1KS+zgQbySC0bgEe1SQ3gyQ1oD05nDCvQFpDcjC91NzZ344iSex/xImG71Oe71EQJATk/fSG5DeoFFvQHoD0hqQ8n1E6vfzsOt/3e0H5XQXxtNRv3EAAAAASUVORK5CYII=';
const SLOT_WIDGET_TYPES: Array<{ value: IHotelViewLandingSlot['type']; label: string; title: string; body: string; buttonText: string; link: string }> = [
    {
        value: 'bonus',
        get label() {
            return localizeWithFallback('octane.hotel_view.bonus_bag', 'Bonus Bag');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.bonus_bag', 'Bonus Bag');
        },
        body: '',
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.get_credits', 'Get Credits');
        },
        link: 'catalog/open/credits'
    },
    {
        value: 'promotion',
        label: 'Promotion',
        title: 'Promotion',
        body: '',
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.learn_more', 'Learn more');
        },
        link: ''
    },
    {
        value: 'catalogpromo',
        get label() {
            return localizeWithFallback('octane.hotel_view.catalog_promotion', 'Catalog promotion');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.what_s_new', "What's new?");
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.check_out_the_latest_furni_offers', 'Check out the latest furni, offers and activities.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_catalogue_2', 'Open Catalogue');
        },
        link: 'catalog/open'
    },
    {
        value: 'catalogpromosmall',
        get label() {
            return localizeWithFallback('octane.hotel_view.catalog_promotion_small', 'Catalog promotion (small)');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.new_in_the_catalogue', 'New in the catalogue');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.discover_the_latest_additions_to_the', 'Discover the latest additions to the catalogue.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_catalogue_2', 'Open Catalogue');
        },
        link: 'catalog/open'
    },
    {
        value: 'expiringcatalogpage',
        get label() {
            return localizeWithFallback('octane.hotel_view.expiring_catalog_page', 'Expiring catalog page');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.limited_offer', 'Limited offer');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.this_offer_is_only_available_for', 'This offer is only available for a limited time.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_catalogue_2', 'Open Catalogue');
        },
        link: 'catalog/open'
    },
    {
        value: 'expiringcatalogpagesmall',
        get label() {
            return localizeWithFallback('octane.hotel_view.expiring_catalog_page_small', 'Expiring catalog page (small)');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.limited_offer', 'Limited offer');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.this_offer_is_only_available_for', 'This offer is only available for a limited time.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_catalogue_2', 'Open Catalogue');
        },
        link: 'catalog/open'
    },
    {
        value: 'communitygoal',
        get label() {
            return localizeWithFallback('octane.hotel_view.community_goal_vote', 'Community goal / vote');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.community_goal', 'Community goal');
        },
        get body() {
            return localizeWithFallback(
                'octane.hotel_view.work_together_with_the_community_and',
                'Work together with the community and vote for your favourite.'
            );
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.view_goal', 'View goal');
        },
        link: ''
    },
    {
        value: 'dailyquest',
        get label() {
            return localizeWithFallback('octane.hotel_view.daily_quest', 'Daily quest');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.daily_quest', 'Daily quest');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.complete_today_s_quest_to_earn', "Complete today's quest to earn your reward.");
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_achievements', 'Open achievements');
        },
        link: 'achievements/show'
    },
    {
        value: 'nextlimitedrarecountdown',
        get label() {
            return localizeWithFallback('octane.hotel_view.limited_rare_countdown', 'Limited rare countdown');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.next_limited_rare', 'Next limited rare');
        },
        body: 'A new limited rare is coming soon.',
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_catalogue_2', 'Open Catalogue');
        },
        link: 'catalog/open'
    },
    {
        value: 'achievementcompetition_hall_of_fame',
        get label() {
            return localizeWithFallback('octane.hotel_view.achievement_competition_hall_of_fame_live', 'Achievement competition: hall of fame (live)');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.hall_of_fame_2', 'Hall of fame');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.see_the_top_achievement_competitors', 'See the top achievement competitors.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_achievements', 'Open achievements');
        },
        link: 'achievements/show'
    },
    {
        value: 'achievementcompetition_prizes',
        get label() {
            return localizeWithFallback('octane.hotel_view.achievement_competition_prizes_live', 'Achievement competition: prizes (live)');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.competition_prizes', 'Competition prizes');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.see_the_rewards_for_this_achievement', 'See the rewards for this achievement competition.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_achievements', 'Open achievements');
        },
        link: 'achievements/show'
    },
    {
        value: 'habbotalentspromo',
        get label() {
            return localizeWithFallback('octane.hotel_view.habbo_talents_promo', 'Habbo Talents promo');
        },
        title: 'Habbo Talents',
        get body() {
            return localizeWithFallback('octane.hotel_view.learn_more_about_habbo_talents', 'Learn more about Habbo Talents.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_help_2', 'Open Help');
        },
        link: 'help/show'
    },
    {
        value: 'habbowaypromo',
        get label() {
            return localizeWithFallback('octane.hotel_view.habbo_way_promo', 'Habbo Way promo');
        },
        title: 'Habbo Way',
        get body() {
            return localizeWithFallback('octane.hotel_view.learn_how_to_make_the_hotel', 'Learn how to make the hotel a better place.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_help_2', 'Open Help');
        },
        link: 'help/show'
    },
    {
        value: 'safetyquizpromo',
        get label() {
            return localizeWithFallback('octane.hotel_view.safety_quiz_promo', 'Safety quiz promo');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.safety_quiz', 'Safety quiz');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.take_the_safety_quiz_and_learn', 'Take the safety quiz and learn how to stay safe.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.take_the_quiz', 'Take the quiz');
        },
        link: 'help/safetybooklet'
    },
    // Official RoomHopperNetworkWidget: a teaser whose button hops into the room network of landing.view.roomhopper.network.id.
    {
        value: 'roomhoppernetwork',
        get label() {
            return localizeWithFallback('octane.hotel_view.room_hopper_network', 'Room hopper network');
        },
        get title() {
            return localizeWithFallback('landing.view.roomhoppernetwork.caption', 'Hop through the rooms');
        },
        get body() {
            return localizeWithFallback('landing.view.roomhoppernetwork.info', 'Step into a network of rooms and hop from one to the next.');
        },
        get buttonText() {
            return localizeWithFallback('landing.view.roomhoppernetwork.gotoroom', 'Go to room');
        },
        get link() {
            return `navigator/network/${GetConfigurationValue<number>('landing.view.roomhopper.network.id', 0)}`;
        }
    },
    {
        value: 'habbomoderationpromo',
        get label() {
            return localizeWithFallback('octane.hotel_view.moderation_promo', 'Moderation promo');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.hotel_moderation', 'Hotel moderation');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.learn_more_about_hotel_moderation_and', 'Learn more about hotel moderation and safety.');
        },
        get buttonText() {
            return localizeWithFallback('octane.hotel_view.open_help_2', 'Open Help');
        },
        link: 'help/show'
    },
    {
        value: 'promoarticle',
        get label() {
            return localizeWithFallback('octane.hotel_view.news_articles_live', 'News articles (live)');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.latest_news', 'Latest news');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.the_news_of_the_hotel_appears', 'The news of the hotel appears here.');
        },
        buttonText: '',
        link: ''
    },
    {
        value: 'communitygoalvsmode',
        get label() {
            return localizeWithFallback('octane.hotel_view.community_goal_versus_live', 'Community goal: versus (live)');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.community_challenge', 'Community challenge');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.which_side_wins', 'Which side wins?');
        },
        buttonText: '',
        link: ''
    },
    {
        value: 'communitygoalvsmodevote',
        get label() {
            return localizeWithFallback('octane.hotel_view.community_goal_versus_with_voting_live', 'Community goal: versus with voting (live)');
        },
        get title() {
            return localizeWithFallback('octane.hotel_view.community_challenge', 'Community challenge');
        },
        get body() {
            return localizeWithFallback('octane.hotel_view.pick_your_side', 'Pick your side!');
        },
        buttonText: '',
        link: ''
    },
    {
        value: 'concurrentusersgoal',
        get label() {
            return localizeWithFallback('octane.hotel_view.users_online_goal_live', 'Users online goal (live)');
        },
        title: 'Habbo Challenge',
        get body() {
            return localizeWithFallback('octane.hotel_view.get_enough_users_online_at_the', 'Get enough users online at the same time!');
        },
        buttonText: '',
        link: ''
    }
];

const parseSlotConfig = (configJson: string): HotelViewSlotConfig => {
    try {
        const parsed = JSON.parse(configJson);

        return parsed && typeof parsed === 'object' ? (parsed as HotelViewSlotConfig) : {};
    } catch {
        return {};
    }
};

const serializeSlotConfig = (config: HotelViewSlotConfig) => JSON.stringify(config);

const withoutUserVote = (configJson: string) => {
    const { userVote: _userVote, ...config } = parseSlotConfig(configJson);

    return serializeSlotConfig(config);
};

const toDateTimeLocalValue = (value: string | undefined) => {
    if (!value) return '';

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) return value.slice(0, 16);

    const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);

    return offsetDate.toISOString().slice(0, 16);
};

const toEditableCountdownValue = (value: string | undefined) => {
    const localValue = toDateTimeLocalValue(value);

    return localValue ? `${localValue.slice(8, 10)}/${localValue.slice(5, 7)}/${localValue.slice(0, 4)} ${localValue.slice(11, 16)}` : '';
};

const parseEditableCountdownValue = (value: string) => {
    const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/);

    if (!match) return null;

    const [, day, month, year, hour, minute] = match;
    const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));

    if (
        date.getFullYear() !== Number(year) ||
        date.getMonth() !== Number(month) - 1 ||
        date.getDate() !== Number(day) ||
        date.getHours() !== Number(hour) ||
        date.getMinutes() !== Number(minute)
    )
        return null;

    return `${year}-${month}-${day}T${hour}:${minute}`;
};

const getDefaultConfig = (type: IHotelViewLandingSlot['type']): HotelViewSlotConfig => {
    const tomorrow = () => new Date(Date.now() + 86400000).toISOString().slice(0, 16);

    switch (type) {
        case 'communitygoal':
            return {
                voteOptions: [
                    { id: 1, label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1') },
                    { id: 2, label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2') }
                ]
            };
        case 'nextlimitedrarecountdown':
            return { useServerLTD: true };
        case 'bonus':
            return { useServerBonusRare: true };
        case 'concurrentusersgoal':
            return { badgeCode: 'ConcurrentUsersReward' };
        case 'expiringcatalogpage':
        case 'expiringcatalogpagesmall':
            return { endsAt: tomorrow() };
        case 'dailyquest':
            return {
                useServerQuest: true,
                secondaryButtonText: localizeWithFallback('octane.hotel_view.skip_quest', 'Skip quest'),
                secondaryLink: 'achievements/show'
            };
        case 'achievementcompetition_hall_of_fame':
            return { secondaryButtonText: localizeWithFallback('octane.hotel_view.view_prizes', 'View prizes'), secondaryLink: 'achievements/show' };
        case 'habbowaypromo':
            return { secondaryButtonText: localizeWithFallback('octane.hotel_view.open_help', 'Open help'), secondaryLink: 'help/show' };
        default:
            return {};
    }
};

const getSecondsRemaining = (endsAt: string | undefined, now: number) => {
    const timestamp = endsAt ? Date.parse(endsAt) : Number.NaN;

    return Number.isFinite(timestamp) ? Math.max(0, Math.ceil((timestamp - now) / 1000)) : null;
};

const formatCountdown = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    return `${days ? `${days}d ` : ''}${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
};

const getCountdownParts = (seconds: number) => ({
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60
});

const resolveImageUrl = (url: string, imageLibraryUrl: string, assetUrl: string) =>
    url.replaceAll('${image.library.url}', imageLibraryUrl).replaceAll('${asset.url}', assetUrl);

export const HotelView: FC = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const hotelViewRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    // The zoom the labels are drawn for: follows the stage once a resize settles, so dragging the window edge does not draw every
    // label again on every frame.
    const [textScale, setTextScale] = useState(1);
    const [landingData, setLandingData] = useState<HotelViewLandingData>({ canEdit: false, scene: EMPTY_SCENE, slots: [] });
    const [editingSlot, setEditingSlot] = useState<IHotelViewLandingSlot | null>(null);
    const [countdownInput, setCountdownInput] = useState('');
    const [editingScene, setEditingScene] = useState<IHotelViewLandingScene | null>(null);
    const [slotDrag, setSlotDrag] = useState<HotelViewSlotDrag | null>(null);
    const [dragPosition, setDragPosition] = useState<{ slotId: number; x: number; y: number } | null>(null);
    const dragPositionRef = useRef<{ slotId: number; x: number; y: number } | null>(null);
    const [sceneDrag, setSceneDrag] = useState<HotelViewSceneDrag | null>(null);
    const [sceneDragPosition, setSceneDragPosition] = useState<{ target: HotelViewSceneDragTarget; x: number; y: number } | null>(null);
    const sceneDragPositionRef = useRef<{ target: HotelViewSceneDragTarget; x: number; y: number } | null>(null);
    const [now, setNow] = useState(Date.now());
    const imageLibraryUrl = GetConfigurationValue<string>('image.library.url', '');
    const assetUrl = GetConfigurationValue<string>('asset.url', '');
    const isHandheld = useIsHandheld();
    const { figure, gender } = useUserDataSnapshot();

    useMessageEvent<HotelViewLandingEvent>(HotelViewLandingEvent, (event) => {
        const parser = event.getParser();

        setLandingData({ canEdit: parser.canEdit, scene: parser.scene, slots: parser.slots });
    });

    useEffect(() => {
        SendMessageComposer(new HotelViewLandingRequestComposer());
    }, []);

    useEffect(() => {
        const interval = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(interval);
    }, []);

    useEffect(() => {
        const container = containerRef.current;

        if (!container) return;

        const updateScale = () => {
            const { width, height } = container.getBoundingClientRect();

            if (!width || !height) return;

            setScale(Math.min(width / HOTEL_VIEW_WIDTH, height / HOTEL_VIEW_HEIGHT));
        };

        const observer = new ResizeObserver(updateScale);

        observer.observe(container);
        updateScale();

        return () => observer.disconnect();
        // The phone draws no stage (HandheldHotelView): the stage's box only exists again once the phone layout ends.
    }, [isHandheld]);

    useEffect(() => {
        const timeout = window.setTimeout(() => setTextScale(scale), TEXT_SCALE_SETTLE_MS);

        return () => window.clearTimeout(timeout);
    }, [scale]);

    const scene = landingData.scene ?? EMPTY_SCENE;
    // The second look of the hotel view: the hotel in the light of the time of day, in place of the scene's background and
    // side artwork. Slots, drape, avatar and Hall of Fame stay as they are.
    const isDayNight = GetOptionalConfigurationValue<boolean>('hotelview.daynight.enabled', false) === true;
    // The time of day the player picked on the desktop (the picker at the bottom right); phones follow the clock.
    const pickedMoment = useHotelDayNightMomentStore((state) => state.moment);
    // The day and night hotel is a view from far off: the player's avatar would stand in it as a giant, so it is left out
    // unless the hotel asks for it.
    const showAvatar = !isDayNight || GetOptionalConfigurationValue<boolean>('hotelview.daynight.avatar.enabled', false) === true;
    const backgroundImage = scene.backgroundUrl ? `url("${resolveImageUrl(scene.backgroundUrl, imageLibraryUrl, assetUrl)}")` : 'none';
    const stageStyle = {
        '--hotel-view-scale': scale,
        '--hotel-view-scaled-height': `${HOTEL_VIEW_HEIGHT * scale}px`,
        '--hotel-view-scaled-width': `${HOTEL_VIEW_WIDTH * scale}px`
    } as CSSProperties;
    // A solid toolbar (`toolbar.transparent: false`) hides whatever is behind it, so the view then ends on top of it.
    // The scene can ask for the same on its own (editor: "Background under the toolbar" off); while the editor is
    // open the view follows the checkbox, so the choice is seen before it is saved.
    const sceneEndsAboveToolbar = (editingScene ?? scene).backgroundUnderToolbar === false;
    // The Christmas decoration follows the editor while it is open, so staff see the switch at work before saving.
    const showChristmas = (editingScene ?? scene).christmasEnabled === true;
    const toolbarOpaque = GetOptionalConfigurationValue<boolean>('toolbar.transparent', true) === false || sceneEndsAboveToolbar;
    const containerStyle = {
        '--hotel-view-background': backgroundImage,
        '--hotel-view-scene-bottom': `${HOTEL_VIEW_SCENE_BOTTOM}px`,
        overflow: 'hidden'
    } as CSSProperties;

    // A web link opens only when it is a plain http(s) page; anything else is a client link.
    const handleSlotClick = (link: string) => {
        if (link) OpenUrl(link);
    };

    const getCatalogLink = (slot: IHotelViewLandingSlot) => {
        // AIR SafetyQuizPromoWidget: the button opens the safety booklet, which ends with the quiz.
        if (slot.type === 'safetyquizpromo') return 'help/safetybooklet';

        const page = parseSlotConfig(slot.configJson).catalogPage?.trim();

        return page ? `catalog/open/${page}` : slot.link;
    };

    const getSelectedAction = (link: string) => (HOTEL_VIEW_ACTIONS.some((action) => action.value === link) ? link : CUSTOM_ACTION);

    const selectSlotWidgetType = (type: IHotelViewLandingSlot['type']) => {
        const preset = SLOT_WIDGET_TYPES.find((widget) => widget.value === type);

        if (!preset || !editingSlot) return;

        setEditingSlot({
            ...editingSlot,
            type,
            title: preset.title,
            body: preset.body,
            buttonText: preset.buttonText,
            link: preset.link,
            progress: type === 'bonus' ? editingSlot.progress : 0,
            progressLabel: type === 'bonus' ? editingSlot.progressLabel : '',
            configJson: serializeSlotConfig(getDefaultConfig(type))
        });
    };

    const updateEditingConfig = (callback: (config: HotelViewSlotConfig) => HotelViewSlotConfig) => {
        if (!editingSlot) return;

        setEditingSlot({ ...editingSlot, configJson: serializeSlotConfig(callback(parseSlotConfig(editingSlot.configJson))) });
    };

    const resetCommunityGoalVotes = (slotId: number) => {
        const clearVote = (slot: IHotelViewLandingSlot) => (slot.id === slotId ? { ...slot, configJson: withoutUserVote(slot.configJson) } : slot);

        setLandingData((current) => ({ ...current, slots: current.slots.map(clearVote) }));
        setEditingSlot((current) => (current?.id === slotId ? clearVote(current) : current));
        SendMessageComposer(new HotelViewLandingResetVotesComposer(slotId));
        SendMessageComposer(new HotelViewLandingRequestComposer());
    };

    const saveSlot = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!editingSlot) return;

        const isCountdown =
            editingSlot.type === 'nextlimitedrarecountdown' || editingSlot.type === 'expiringcatalogpage' || editingSlot.type === 'expiringcatalogpagesmall';
        const endsAt = isCountdown && countdownInput ? parseEditableCountdownValue(countdownInput) : null;

        if (isCountdown && countdownInput && !endsAt) return;

        const slotToSave = endsAt
            ? {
                  ...editingSlot,
                  configJson: serializeSlotConfig({
                      ...parseSlotConfig(editingSlot.configJson),
                      endsAt,
                      ...(editingSlot.type === 'nextlimitedrarecountdown' ? { useServerLTD: false } : {})
                  })
              }
            : editingSlot;

        SendMessageComposer(new HotelViewLandingSaveComposer(slotToSave));
        setEditingSlot(null);
        setCountdownInput('');
    };

    const saveScene = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!editingScene) return;

        SendMessageComposer(new HotelViewLandingSaveSceneComposer(editingScene));
        setEditingScene(null);
    };

    const getSlotPositionStyle = (slot: IHotelViewLandingSlot) => {
        const config = parseSlotConfig(slot.configJson);
        const position =
            dragPosition?.slotId === slot.id
                ? dragPosition
                : Number.isFinite(config.positionX) && Number.isFinite(config.positionY)
                  ? { x: config.positionX as number, y: config.positionY as number }
                  : null;

        return position ? { left: `${position.x}px`, top: `${position.y}px` } : undefined;
    };

    const startSlotDrag = (event: PointerEvent<HTMLButtonElement>, slot: IHotelViewLandingSlot) => {
        if (!landingData.canEdit || !hotelViewRef.current) return;

        const slotElement = event.currentTarget.closest<HTMLElement>('.hotelview-slot');
        const hotelRect = hotelViewRef.current.getBoundingClientRect();
        const slotRect = slotElement?.getBoundingClientRect();

        if (!slotRect || !hotelRect) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragPositionRef.current = null;
        setSlotDrag({
            slotId: slot.id,
            pointerId: event.pointerId,
            offsetX: (event.clientX - slotRect.left) / scale,
            offsetY: (event.clientY - slotRect.top) / scale,
            width: slotRect.width / scale,
            height: slotRect.height / scale
        });
    };

    const moveSlotDrag = (event: PointerEvent<HTMLButtonElement>) => {
        if (!slotDrag || slotDrag.pointerId !== event.pointerId || !hotelViewRef.current) return;

        const hotelRect = hotelViewRef.current.getBoundingClientRect();
        const x = Math.round(Math.max(0, Math.min(HOTEL_VIEW_WIDTH - slotDrag.width, (event.clientX - hotelRect.left) / scale - slotDrag.offsetX)));
        const y = Math.round(Math.max(0, Math.min(HOTEL_VIEW_HEIGHT - slotDrag.height, (event.clientY - hotelRect.top) / scale - slotDrag.offsetY)));

        const position = { slotId: slotDrag.slotId, x, y };

        dragPositionRef.current = position;
        setDragPosition(position);
    };

    const finishSlotDrag = (event: PointerEvent<HTMLButtonElement>) => {
        if (!slotDrag || slotDrag.pointerId !== event.pointerId) return;

        const position = dragPositionRef.current?.slotId === slotDrag.slotId ? dragPositionRef.current : null;
        const slot = landingData.slots.find((value) => value.id === slotDrag.slotId);

        if (position && slot) {
            const updatedSlot = {
                ...slot,
                configJson: serializeSlotConfig({ ...parseSlotConfig(slot.configJson), positionX: position.x, positionY: position.y })
            };

            setLandingData((current) => ({ ...current, slots: current.slots.map((value) => (value.id === updatedSlot.id ? updatedSlot : value)) }));
            SendMessageComposer(new HotelViewLandingSaveComposer(updatedSlot));
        }

        setSlotDrag(null);
        dragPositionRef.current = null;
        setDragPosition(null);
    };

    const getSceneCoordinates = (target: HotelViewSceneDragTarget) => {
        const key = sceneKeyOf(target);
        const x = scene[`${key}X` as keyof IHotelViewLandingScene] as number;
        const y = scene[`${key}Y` as keyof IHotelViewLandingScene] as number;

        return sceneDragPosition?.target === target ? sceneDragPosition : { x, y };
    };

    const getScenePositionStyle = (target: HotelViewSceneDragTarget) => {
        const position = getSceneCoordinates(target);

        if (!Number.isFinite(position.x) || !Number.isFinite(position.y) || position.x < 0 || position.y < 0) return undefined;

        // Hall of Fame lives inside the fixed 1172x822 stage (uniformly scaled), so its
        // coordinates are plain design-space pixels.
        if (target === 'hallOfFame') {
            return { left: `${position.x}px`, top: `${position.y}px`, right: 'auto', bottom: 'auto', transform: 'none' } as CSSProperties;
        }

        // The edge artwork is a fixed-size image anchored to the viewport-sized container.
        // Store it as a fraction of the FREE space (permille, 0-1000): 0 hugs the left/top,
        // 1000 hugs the right/bottom, 500 centres it. `left: P%` positions relative to the
        // container while `translate(-P%)` pulls back by the same fraction of the image's
        // own size, so the two compose into P * (container - image). That keeps a corner
        // placement pinned to the same corner at any screen size, instead of drifting as a
        // plain top-left percentage would.
        const percentX = position.x / 10;
        const percentY = position.y / 10;

        return {
            left: `${percentX}%`,
            top: `${percentY}%`,
            right: 'auto',
            bottom: 'auto',
            transform: `translate(-${percentX}%, -${percentY}%)`
        } as CSSProperties;
    };

    const startSceneDrag = (event: PointerEvent<HTMLButtonElement>, target: HotelViewSceneDragTarget) => {
        const isScaled = target === 'hallOfFame';
        const element = event.currentTarget.closest<HTMLElement>(
            target === 'hallOfFame' ? '.hotelview-hall-of-fame' : target === 'avatar' ? '.hotelview-avatar' : '.hotelview-edge'
        );
        // The avatar is placed inside whatever it stands in: the left artwork, or the scene without one.
        const avatarRoot = target === 'avatar' ? (element?.parentElement ?? null) : null;
        const dragRoot = avatarRoot ?? (isScaled ? hotelViewRef.current : containerRef.current);
        const rootRect = dragRoot?.getBoundingClientRect();
        const elementRect = element?.getBoundingClientRect();

        if (!landingData.canEdit || !rootRect || !elementRect) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        sceneDragPositionRef.current = null;
        setSceneDrag({
            target,
            pointerId: event.pointerId,
            offsetX: (event.clientX - elementRect.left) / (isScaled ? scale : 1),
            offsetY: (event.clientY - elementRect.top) / (isScaled ? scale : 1),
            width: elementRect.width / (isScaled ? scale : 1),
            height: elementRect.height / (isScaled ? scale : 1),
            scaled: isScaled,
            root: avatarRoot
        });
    };

    const moveSceneDrag = (event: PointerEvent<HTMLButtonElement>) => {
        if (!sceneDrag || sceneDrag.pointerId !== event.pointerId) return;

        const dragRoot = sceneDrag.root ?? (sceneDrag.scaled ? hotelViewRef.current : containerRef.current);
        const rootRect = dragRoot?.getBoundingClientRect();

        if (!rootRect) return;

        const dragScale = sceneDrag.scaled ? scale : 1;
        const rootWidth = sceneDrag.scaled ? HOTEL_VIEW_WIDTH : rootRect.width;
        const rootHeight = sceneDrag.scaled ? HOTEL_VIEW_HEIGHT : rootRect.height;
        const freeWidth = rootWidth - sceneDrag.width;
        const freeHeight = rootHeight - sceneDrag.height;
        const pixelX = Math.max(0, Math.min(freeWidth, (event.clientX - rootRect.left) / dragScale - sceneDrag.offsetX));
        const pixelY = Math.max(0, Math.min(freeHeight, (event.clientY - rootRect.top) / dragScale - sceneDrag.offsetY));

        // Hall of Fame is in the fixed design space (scale-invariant) so it keeps pixel
        // coordinates. The container-anchored edges are stored as a fraction of the free
        // space in permille (0-1000) — pixelX / (container - image) — so a corner or centre
        // placement lands in the same relative spot when reopened at a different screen size
        // (see getScenePositionStyle for how it is applied).
        const x = sceneDrag.scaled ? Math.round(pixelX) : Math.round(freeWidth > 0 ? (pixelX / freeWidth) * 1000 : 0);
        const y = sceneDrag.scaled ? Math.round(pixelY) : Math.round(freeHeight > 0 ? (pixelY / freeHeight) * 1000 : 0);
        const position = { target: sceneDrag.target, x, y };

        sceneDragPositionRef.current = position;
        setSceneDragPosition(position);
    };

    const finishSceneDrag = (event: PointerEvent<HTMLButtonElement>) => {
        if (!sceneDrag || sceneDrag.pointerId !== event.pointerId) return;

        const position = sceneDragPositionRef.current?.target === sceneDrag.target ? sceneDragPositionRef.current : null;

        if (position) {
            const key = sceneKeyOf(position.target);
            const updatedScene = {
                ...scene,
                [`${key}X`]: position.x,
                [`${key}Y`]: position.y
            } as IHotelViewLandingScene;

            setLandingData((current) => ({ ...current, scene: updatedScene }));
            SendMessageComposer(new HotelViewLandingSaveSceneComposer(updatedScene));
        }

        setSceneDrag(null);
        sceneDragPositionRef.current = null;
        setSceneDragPosition(null);
    };

    const openSlotEditor = (slot: IHotelViewLandingSlot) => {
        setEditingSlot(slot);
        setCountdownInput(toEditableCountdownValue(parseSlotConfig(slot.configJson).endsAt));
    };

    const closeSlotEditor = () => {
        setEditingSlot(null);
        setCountdownInput('');
    };

    // What a slot shows: the live widget of its type, or the texts and buttons the staff gave it. The same on both layouts.
    const renderSlotContent = (slot: IHotelViewLandingSlot) => {
        const config = parseSlotConfig(slot.configJson);
        const isCountdown = slot.type === 'nextlimitedrarecountdown' || slot.type === 'expiringcatalogpage' || slot.type === 'expiringcatalogpagesmall';
        const seconds = isCountdown ? getSecondsRemaining(config.endsAt, now) : null;
        const isLtdPending = slot.type === 'nextlimitedrarecountdown' && seconds !== null && seconds > 0;
        const isExpired = (slot.type === 'expiringcatalogpage' || slot.type === 'expiringcatalogpagesmall') && seconds === 0;
        const voteOptions = config.voteOptions || [];
        const voteTotal = voteOptions.reduce((total, option) => total + (config.voteCounts?.[String(option.id)] || 0), 0);
        const countdown = seconds === null ? null : getCountdownParts(seconds);

        const staticContent = (
            <>
                {slot.title && <h2>{slot.title}</h2>}
                {slot.body && <p>{slot.body}</p>}
                {slot.type === 'bonus' && (
                    <div className="hotelview-progress">
                        <span style={{ width: `${Math.min(100, Math.max(0, slot.progress))}%` }} />
                    </div>
                )}
                {slot.type === 'communitygoal' && (
                    <div className="hotelview-progress hotelview-community-progress" aria-label={`${voteTotal} votes`}>
                        {voteOptions.slice(0, 2).map((option, index) => (
                            <span
                                key={option.id}
                                className={`hotelview-community-progress-option-${index + 1}`}
                                style={{ width: `${voteTotal ? ((config.voteCounts?.[String(option.id)] || 0) / voteTotal) * 100 : 0}%` }}
                            />
                        ))}
                    </div>
                )}
                {seconds !== null &&
                    (slot.type === 'nextlimitedrarecountdown' ? (
                        <strong className="hotelview-countdown hotelview-ltd-countdown">
                            {seconds ? (
                                <>
                                    <span className="hotelview-ltd-countdown-values">
                                        {countdown?.days.toString().padStart(2, '0')}:{countdown?.hours.toString().padStart(2, '0')}:
                                        {countdown?.minutes.toString().padStart(2, '0')}:{countdown?.seconds.toString().padStart(2, '0')}
                                    </span>
                                    <small>{localizeWithFallback('octane.hotel_view.days_hours_minutes_seconds', 'Days Hours Minutes Seconds')}</small>
                                </>
                            ) : (
                                localizeWithFallback('octane.hotel_view.available_now', 'Available now')
                            )}
                        </strong>
                    ) : (
                        <strong className="hotelview-countdown">
                            {isExpired
                                ? 'Expired'
                                : seconds
                                  ? formatCountdown(seconds)
                                  : localizeWithFallback('octane.hotel_view.available_now', 'Available now')}
                        </strong>
                    ))}
                {slot.progressLabel && <strong>{slot.progressLabel}</strong>}
                {slot.type === 'communitygoal' ? (
                    <div className="hotelview-vote-options">
                        {voteOptions.map((option) => (
                            <BaseButton
                                key={option.id}
                                className={config.userVote === option.id ? 'hotelview-vote-selected' : ''}
                                type="button"
                                disabled={config.userVote !== undefined}
                                onClick={() => SendMessageComposer(new HotelViewLandingVoteComposer(slot.id, option.id))}
                            >
                                {option.label} <span>{config.voteCounts?.[String(option.id)] || 0}</span>
                            </BaseButton>
                        ))}
                    </div>
                ) : (
                    <>
                        {slot.buttonText && (
                            <BaseButton type="button" disabled={isLtdPending || isExpired} onClick={() => handleSlotClick(getCatalogLink(slot))}>
                                {isLtdPending ? localizeWithFallback('octane.hotel_view.coming_soon', 'Coming soon') : slot.buttonText}
                            </BaseButton>
                        )}
                        {config.secondaryButtonText && (
                            <BaseButton type="button" onClick={() => handleSlotClick(config.secondaryLink || '')}>
                                {config.secondaryButtonText}
                            </BaseButton>
                        )}
                    </>
                )}
            </>
        );

        return <HotelViewLiveSlotView slot={slot} config={config} fallback={staticContent} onLink={handleSlotClick} />;
    };

    // The slot and scene editors (staff): a window on the stage on the desktop, a sheet on a phone. `className` is the form's.
    const renderSlotEditor = (className: string) =>
        editingSlot && (
            <form className={className} onSubmit={saveSlot}>
                <header>{localizeWithFallback('octane.hotel_view.edit_slot_id', 'Edit slot %id%', ['id'], [String(editingSlot.id)])}</header>
                <div className={`hotelview-editor-preview hotelview-editor-slot-preview${editingSlot.enabled ? '' : ' hotelview-slot-disabled'}`}>
                    <span className="hotelview-editor-preview-label">{localizeWithFallback('octane.hotel_view.preview', 'Preview')}</span>
                    {editingSlot.imageUrl && <img src={resolveImageUrl(editingSlot.imageUrl, imageLibraryUrl, assetUrl)} alt="" />}
                    <div>
                        {editingSlot.title && <strong>{editingSlot.title}</strong>}
                        {editingSlot.body && <p>{editingSlot.body}</p>}
                        {editingSlot.type === 'communitygoal' ? (
                            <div className="hotelview-editor-preview-votes">
                                {(parseSlotConfig(editingSlot.configJson).voteOptions || []).slice(0, 2).map((option) => (
                                    <BaseButton key={option.id} type="button">
                                        {option.label || `Vote ${option.id}`}
                                    </BaseButton>
                                ))}
                            </div>
                        ) : (
                            editingSlot.buttonText && <BaseButton type="button">{editingSlot.buttonText}</BaseButton>
                        )}
                    </div>
                    {!editingSlot.enabled && <em>{localizeWithFallback('octane.hotel_view.disabled_slot', 'Disabled slot')}</em>}
                </div>
                <label className="hotelview-editor-toggle">
                    <Checkbox checked={editingSlot.enabled} onCheckedChange={(nextChecked) => setEditingSlot({ ...editingSlot, enabled: nextChecked })} />
                    <span>Enabled: {editingSlot.enabled ? 'Yes' : 'No'}</span>
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.widget_type', 'Widget type')}
                    <Select value={editingSlot.type} onChange={(event) => selectSlotWidgetType(event.target.value as IHotelViewLandingSlot['type'])}>
                        {SLOT_WIDGET_TYPES.map((widget) => (
                            <option key={widget.value} value={widget.value}>
                                {widget.label}
                            </option>
                        ))}
                    </Select>
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.title', 'Title')}
                    <input value={editingSlot.title} onChange={(event) => setEditingSlot({ ...editingSlot, title: event.target.value })} />
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.body', 'Body')}
                    <textarea value={editingSlot.body} onChange={(event) => setEditingSlot({ ...editingSlot, body: event.target.value })} />
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.image_url', 'Image URL')}
                    <input value={editingSlot.imageUrl} onChange={(event) => setEditingSlot({ ...editingSlot, imageUrl: event.target.value })} />
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.button', 'Button')}
                    <input value={editingSlot.buttonText} onChange={(event) => setEditingSlot({ ...editingSlot, buttonText: event.target.value })} />
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.button_action', 'Button action')}
                    <Select
                        value={getSelectedAction(editingSlot.link)}
                        onChange={(event) => setEditingSlot({ ...editingSlot, link: event.target.value === CUSTOM_ACTION ? '' : event.target.value })}
                    >
                        <option value={CUSTOM_ACTION}>{localizeWithFallback('octane.hotel_view.custom_link', 'Custom link')}</option>
                        {HOTEL_VIEW_ACTIONS.map((action) => (
                            <option key={action.value} value={action.value}>
                                {action.label}
                            </option>
                        ))}
                    </Select>
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.custom_link', 'Custom link')}
                    <input
                        value={editingSlot.link}
                        placeholder="navigator/goto/123"
                        onChange={(event) => setEditingSlot({ ...editingSlot, link: event.target.value })}
                    />
                </label>
                {['catalogpromo', 'catalogpromosmall', 'expiringcatalogpage', 'expiringcatalogpagesmall', 'nextlimitedrarecountdown'].includes(
                    editingSlot.type
                ) && (
                    <label>
                        {localizeWithFallback('octane.hotel_view.catalog_page_name_id', 'Catalog page name / ID')}
                        <input
                            value={parseSlotConfig(editingSlot.configJson).catalogPage || ''}
                            placeholder="limited_rares"
                            onChange={(event) => updateEditingConfig((config) => ({ ...config, catalogPage: event.target.value }))}
                        />
                    </label>
                )}
                {(editingSlot.type === 'expiringcatalogpage' || editingSlot.type === 'expiringcatalogpagesmall') && (
                    <label>
                        {localizeWithFallback('octane.hotel_view.featured_catalog_slot', 'Featured catalog slot')}
                        <NumberInput
                            min="1"
                            value={parseSlotConfig(editingSlot.configJson).featuredSlot || ''}
                            placeholder={localizeWithFallback('octane.hotel_view.optional', 'Optional')}
                            onChange={(event) => updateEditingConfig((config) => ({ ...config, featuredSlot: Number(event.target.value) || undefined }))}
                        />
                    </label>
                )}
                {editingSlot.type !== 'communitygoal' && (
                    <>
                        <label>
                            {localizeWithFallback('octane.hotel_view.progress', 'Progress')}
                            <NumberInput
                                min="0"
                                max="100"
                                value={editingSlot.progress}
                                onChange={(event) => setEditingSlot({ ...editingSlot, progress: Number(event.target.value) })}
                            />
                        </label>
                        <label>
                            {localizeWithFallback('octane.hotel_view.progress_label', 'Progress label')}
                            <input
                                value={editingSlot.progressLabel}
                                onChange={(event) => setEditingSlot({ ...editingSlot, progressLabel: event.target.value })}
                            />
                        </label>
                    </>
                )}
                {editingSlot.type === 'nextlimitedrarecountdown' && (
                    <label className="hotelview-editor-toggle">
                        <Checkbox
                            checked={parseSlotConfig(editingSlot.configJson).useServerLTD !== false}
                            onCheckedChange={(nextChecked) => updateEditingConfig((config) => ({ ...config, useServerLTD: nextChecked }))}
                        />
                        <span>Use emulator LTD configuration: {parseSlotConfig(editingSlot.configJson).useServerLTD !== false ? 'Yes' : 'No'}</span>
                    </label>
                )}
                {editingSlot.type === 'bonus' && (
                    <label className="hotelview-editor-toggle">
                        <Checkbox
                            checked={parseSlotConfig(editingSlot.configJson).useServerBonusRare !== false}
                            onCheckedChange={(nextChecked) => updateEditingConfig((config) => ({ ...config, useServerBonusRare: nextChecked }))}
                        />
                        <span>Live bonus rare from the emulator: {parseSlotConfig(editingSlot.configJson).useServerBonusRare !== false ? 'Yes' : 'No'}</span>
                    </label>
                )}
                {editingSlot.type === 'communitygoal' && (
                    <label className="hotelview-editor-toggle">
                        <Checkbox
                            checked={parseSlotConfig(editingSlot.configJson).useServerGoal === true}
                            onCheckedChange={(nextChecked) => updateEditingConfig((config) => ({ ...config, useServerGoal: nextChecked }))}
                        />
                        <span>
                            Show the emulator community goal meter instead of these votes:{' '}
                            {parseSlotConfig(editingSlot.configJson).useServerGoal === true ? 'Yes' : 'No'}
                        </span>
                    </label>
                )}
                {editingSlot.type === 'dailyquest' && (
                    <label className="hotelview-editor-toggle">
                        <Checkbox
                            checked={parseSlotConfig(editingSlot.configJson).useServerQuest !== false}
                            onCheckedChange={(nextChecked) => updateEditingConfig((config) => ({ ...config, useServerQuest: nextChecked }))}
                        />
                        <span>Live daily quest from the emulator: {parseSlotConfig(editingSlot.configJson).useServerQuest !== false ? 'Yes' : 'No'}</span>
                    </label>
                )}
                {editingSlot.type === 'achievementcompetition_hall_of_fame' && (
                    <label>
                        {localizeWithFallback('octane.hotel_view.competition_goal_code', 'Competition goal code')}
                        <input
                            value={parseSlotConfig(editingSlot.configJson).goalCode || ''}
                            placeholder={localizeWithFallback('octane.hotel_view.empty_the_active_community_goal', 'Empty = the active community goal')}
                            onChange={(event) => updateEditingConfig((config) => ({ ...config, goalCode: event.target.value }))}
                        />
                    </label>
                )}
                {editingSlot.type === 'concurrentusersgoal' && (
                    <label>
                        {localizeWithFallback('octane.hotel_view.reward_badge_code', 'Reward badge code')}
                        <input
                            value={parseSlotConfig(editingSlot.configJson).badgeCode || ''}
                            placeholder="ConcurrentUsersReward"
                            onChange={(event) => updateEditingConfig((config) => ({ ...config, badgeCode: event.target.value }))}
                        />
                    </label>
                )}
                {(editingSlot.type === 'nextlimitedrarecountdown' ||
                    editingSlot.type === 'expiringcatalogpage' ||
                    editingSlot.type === 'expiringcatalogpagesmall') && (
                    <label>
                        {localizeWithFallback('octane.hotel_view.countdown_ends', 'Countdown ends')}
                        <input
                            className="hotelview-countdown-editor-input"
                            value={countdownInput}
                            placeholder="DD/MM/YYYY HH:mm"
                            onChange={(event) => {
                                setCountdownInput(event.target.value);

                                if (editingSlot.type === 'nextlimitedrarecountdown' && event.target.value.trim())
                                    updateEditingConfig((config) => ({ ...config, useServerLTD: false }));
                            }}
                        />
                    </label>
                )}
                {editingSlot.type === 'communitygoal' && (
                    <>
                        <div className="hotelview-vote-rewards">
                            <fieldset className="hotelview-vote-reward-panel">
                                <legend>{localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')}</legend>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.label', 'Label')}
                                    <input
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[0]?.label || ''}
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    { ...(config.voteOptions?.[0] || { id: 1 }), label: event.target.value },
                                                    config.voteOptions?.[1] || {
                                                        id: 2,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.badge_code', 'Badge code')}
                                    <input
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[0]?.badgeCode || ''}
                                        placeholder="badge_code"
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    {
                                                        ...(config.voteOptions?.[0] || {
                                                            id: 1,
                                                            label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                        }),
                                                        badgeCode: event.target.value
                                                    },
                                                    config.voteOptions?.[1] || {
                                                        id: 2,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.furni_item_id', 'Furni item ID')}
                                    <NumberInput
                                        min="1"
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[0]?.furniId || ''}
                                        placeholder={localizeWithFallback('octane.hotel_view.optional', 'Optional')}
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    {
                                                        ...(config.voteOptions?.[0] || {
                                                            id: 1,
                                                            label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                        }),
                                                        furniId: event.target.value ? Number(event.target.value) : undefined
                                                    },
                                                    config.voteOptions?.[1] || {
                                                        id: 2,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.currency_type', 'Currency type')}
                                    <NumberInput
                                        min="0"
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[0]?.currencyType ?? ''}
                                        placeholder="0 = pixels"
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    {
                                                        ...(config.voteOptions?.[0] || {
                                                            id: 1,
                                                            label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                        }),
                                                        currencyType: event.target.value === '' ? undefined : Number(event.target.value)
                                                    },
                                                    config.voteOptions?.[1] || {
                                                        id: 2,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.currency_quantity', 'Currency quantity')}
                                    <NumberInput
                                        min="1"
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[0]?.currencyAmount || ''}
                                        placeholder={localizeWithFallback('octane.hotel_view.optional', 'Optional')}
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    {
                                                        ...(config.voteOptions?.[0] || {
                                                            id: 1,
                                                            label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                        }),
                                                        currencyAmount: event.target.value ? Number(event.target.value) : undefined
                                                    },
                                                    config.voteOptions?.[1] || {
                                                        id: 2,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                            </fieldset>
                            <fieldset className="hotelview-vote-reward-panel">
                                <legend>{localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')}</legend>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.label', 'Label')}
                                    <input
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[1]?.label || ''}
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    config.voteOptions?.[0] || {
                                                        id: 1,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                    },
                                                    { ...(config.voteOptions?.[1] || { id: 2 }), label: event.target.value }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.badge_code', 'Badge code')}
                                    <input
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[1]?.badgeCode || ''}
                                        placeholder="badge_code"
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    config.voteOptions?.[0] || {
                                                        id: 1,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                    },
                                                    {
                                                        ...(config.voteOptions?.[1] || {
                                                            id: 2,
                                                            label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                        }),
                                                        badgeCode: event.target.value
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.furni_item_id', 'Furni item ID')}
                                    <NumberInput
                                        min="1"
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[1]?.furniId || ''}
                                        placeholder={localizeWithFallback('octane.hotel_view.optional', 'Optional')}
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    config.voteOptions?.[0] || {
                                                        id: 1,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                    },
                                                    {
                                                        ...(config.voteOptions?.[1] || {
                                                            id: 2,
                                                            label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                        }),
                                                        furniId: event.target.value ? Number(event.target.value) : undefined
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.currency_type', 'Currency type')}
                                    <NumberInput
                                        min="0"
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[1]?.currencyType ?? ''}
                                        placeholder="0 = pixels"
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    config.voteOptions?.[0] || {
                                                        id: 1,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                    },
                                                    {
                                                        ...(config.voteOptions?.[1] || {
                                                            id: 2,
                                                            label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                        }),
                                                        currencyType: event.target.value === '' ? undefined : Number(event.target.value)
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    {localizeWithFallback('octane.hotel_view.currency_quantity', 'Currency quantity')}
                                    <NumberInput
                                        min="1"
                                        value={parseSlotConfig(editingSlot.configJson).voteOptions?.[1]?.currencyAmount || ''}
                                        placeholder={localizeWithFallback('octane.hotel_view.optional', 'Optional')}
                                        onChange={(event) =>
                                            updateEditingConfig((config) => ({
                                                ...config,
                                                voteOptions: [
                                                    config.voteOptions?.[0] || {
                                                        id: 1,
                                                        label: localizeWithFallback('octane.hotel_view.vote_option_1', 'Vote option 1')
                                                    },
                                                    {
                                                        ...(config.voteOptions?.[1] || {
                                                            id: 2,
                                                            label: localizeWithFallback('octane.hotel_view.vote_option_2', 'Vote option 2')
                                                        }),
                                                        currencyAmount: event.target.value ? Number(event.target.value) : undefined
                                                    }
                                                ]
                                            }))
                                        }
                                    />
                                </label>
                            </fieldset>
                        </div>
                        <BaseButton className="hotelview-reset-votes" type="button" onClick={() => resetCommunityGoalVotes(editingSlot.id)}>
                            {localizeWithFallback('octane.hotel_view.reset_all_community_votes', 'Reset all community votes')}
                        </BaseButton>
                    </>
                )}
                {editingSlot.type !== 'communitygoal' && (
                    <>
                        <label>
                            {localizeWithFallback('octane.hotel_view.secondary_button', 'Secondary button')}
                            <input
                                value={parseSlotConfig(editingSlot.configJson).secondaryButtonText || ''}
                                onChange={(event) => updateEditingConfig((config) => ({ ...config, secondaryButtonText: event.target.value }))}
                            />
                        </label>
                        <label>
                            {localizeWithFallback('octane.hotel_view.secondary_action', 'Secondary action')}
                            <Select
                                value={getSelectedAction(parseSlotConfig(editingSlot.configJson).secondaryLink || '')}
                                onChange={(event) =>
                                    updateEditingConfig((config) => ({
                                        ...config,
                                        secondaryLink: event.target.value === CUSTOM_ACTION ? '' : event.target.value
                                    }))
                                }
                            >
                                <option value={CUSTOM_ACTION}>{localizeWithFallback('octane.hotel_view.custom_link', 'Custom link')}</option>
                                {HOTEL_VIEW_ACTIONS.map((action) => (
                                    <option key={action.value} value={action.value}>
                                        {action.label}
                                    </option>
                                ))}
                            </Select>
                        </label>
                        <label>
                            {localizeWithFallback('octane.hotel_view.secondary_custom_link', 'Secondary custom link')}
                            <input
                                value={parseSlotConfig(editingSlot.configJson).secondaryLink || ''}
                                onChange={(event) => updateEditingConfig((config) => ({ ...config, secondaryLink: event.target.value }))}
                            />
                        </label>
                    </>
                )}
                <footer>
                    <BaseButton type="button" onClick={closeSlotEditor}>
                        {localizeWithFallback('octane.hotel_view.cancel', 'Cancel')}
                    </BaseButton>
                    <BaseButton type="submit">{localizeWithFallback('octane.hotel_view.save', 'Save')}</BaseButton>
                </footer>
            </form>
        );

    const renderSceneEditor = (className: string) =>
        editingScene && (
            <form className={className} onSubmit={saveScene}>
                <header>{localizeWithFallback('octane.hotel_view.edit_hotelview_images', 'Edit HotelView images')}</header>
                <div className="hotelview-editor-preview hotelview-editor-scene-preview">
                    <span className="hotelview-editor-preview-label">{localizeWithFallback('octane.hotel_view.background_preview', 'Background preview')}</span>
                    <div
                        className="hotelview-editor-scene-canvas"
                        style={{
                            backgroundImage: editingScene.backgroundUrl
                                ? `url(${resolveImageUrl(editingScene.backgroundUrl, imageLibraryUrl, assetUrl)})`
                                : undefined
                        }}
                    >
                        {editingScene.leftUrl && (
                            <img className="hotelview-editor-scene-left" src={resolveImageUrl(editingScene.leftUrl, imageLibraryUrl, assetUrl)} alt="" />
                        )}
                        {editingScene.drapeUrl && (
                            <img className="hotelview-editor-scene-drape" src={resolveImageUrl(editingScene.drapeUrl, imageLibraryUrl, assetUrl)} alt="" />
                        )}
                        {editingScene.rightUrl && (
                            <img className="hotelview-editor-scene-right" src={resolveImageUrl(editingScene.rightUrl, imageLibraryUrl, assetUrl)} alt="" />
                        )}
                    </div>
                </div>
                <label>
                    {localizeWithFallback('octane.hotel_view.background_url', 'Background URL')}
                    <input value={editingScene.backgroundUrl} onChange={(event) => setEditingScene({ ...editingScene, backgroundUrl: event.target.value })} />
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.drape_url', 'Drape URL')}
                    <input value={editingScene.drapeUrl} onChange={(event) => setEditingScene({ ...editingScene, drapeUrl: event.target.value })} />
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.left_image_url', 'Left image URL')}
                    <input value={editingScene.leftUrl} onChange={(event) => setEditingScene({ ...editingScene, leftUrl: event.target.value })} />
                </label>
                <label>
                    {localizeWithFallback('octane.hotel_view.right_image_url', 'Right image URL')}
                    <input value={editingScene.rightUrl} onChange={(event) => setEditingScene({ ...editingScene, rightUrl: event.target.value })} />
                </label>
                <label className="hotelview-editor-toggle">
                    <Checkbox
                        checked={editingScene.hallOfFameEnabled}
                        onCheckedChange={(nextChecked) => setEditingScene({ ...editingScene, hallOfFameEnabled: nextChecked })}
                    />
                    <span>Hall of Fame: {editingScene.hallOfFameEnabled ? 'Enabled' : 'Disabled'}</span>
                </label>
                <label className="hotelview-editor-toggle">
                    <Checkbox
                        checked={editingScene.backgroundUnderToolbar !== false}
                        onCheckedChange={(nextChecked) => setEditingScene({ ...editingScene, backgroundUnderToolbar: nextChecked })}
                    />
                    <span>{localizeWithFallback('octane.hotel_view.background_under_toolbar', 'Background under the toolbar')}</span>
                </label>
                <label className="hotelview-editor-toggle">
                    <Checkbox
                        checked={editingScene.christmasEnabled === true}
                        onCheckedChange={(nextChecked) => setEditingScene({ ...editingScene, christmasEnabled: nextChecked })}
                    />
                    <span>{localizeWithFallback('octane.hotel_view.christmas', 'Christmas decoration (snow and lights)')}</span>
                </label>
                {editingScene.hallOfFameEnabled && (
                    <>
                        <label>
                            {localizeWithFallback('octane.hotel_view.hall_of_fame_ranking', 'Hall of Fame ranking')}
                            <Select
                                value={editingScene.hallOfFameMode}
                                onChange={(event) => setEditingScene({ ...editingScene, hallOfFameMode: event.target.value })}
                            >
                                <option value="latest_registered">
                                    {localizeWithFallback('octane.hotel_view.latest_registered_users', 'Latest registered users')}
                                </option>
                                <option value="online_time">{localizeWithFallback('octane.hotel_view.most_online_time', 'Most online time')}</option>
                                <option value="achievement_score">
                                    {localizeWithFallback('octane.hotel_view.highest_achievement_score', 'Highest achievement score')}
                                </option>
                                <option value="currency">
                                    {localizeWithFallback('octane.hotel_view.highest_currency_balance', 'Highest currency balance')}
                                </option>
                            </Select>
                        </label>
                        {editingScene.hallOfFameMode === 'currency' && (
                            <label>
                                {localizeWithFallback('octane.hotel_view.currency_type', 'Currency type')}
                                <NumberInput
                                    min="0"
                                    value={editingScene.hallOfFameCurrencyType}
                                    onChange={(event) =>
                                        setEditingScene({ ...editingScene, hallOfFameCurrencyType: Math.max(0, Number(event.target.value) || 0) })
                                    }
                                />
                            </label>
                        )}
                    </>
                )}
                {/* The avatar is placed by dragging it on the view; this puts it back where it stands by default (on Save). */}
                <div className="hotelview-editor-avatar-reset">
                    <span>
                        {editingScene.leftX < 0 || editingScene.leftY < 0
                            ? localizeWithFallback('octane.hotel_view.avatar_position_default', 'Avatar position: default')
                            : localizeWithFallback('octane.hotel_view.avatar_position_custom', 'Avatar position: custom')}
                    </span>
                    <BaseButton
                        type="button"
                        data-testid="hotelview-avatar-reset"
                        disabled={editingScene.leftX < 0 || editingScene.leftY < 0}
                        onClick={() => setEditingScene({ ...editingScene, leftX: -1, leftY: -1 })}
                    >
                        {localizeWithFallback('octane.hotel_view.reset_avatar_position', 'Reset avatar position')}
                    </BaseButton>
                </div>
                <footer>
                    <BaseButton type="button" onClick={() => setEditingScene(null)}>
                        {localizeWithFallback('octane.hotel_view.cancel', 'Cancel')}
                    </BaseButton>
                    <BaseButton type="submit">{localizeWithFallback('octane.hotel_view.save', 'Save')}</BaseButton>
                </footer>
            </form>
        );

    // The player's avatar. An admin gets a handle on it and drags it to where it should stand; until one does, it
    // stands where the stylesheet puts it.
    const renderSceneAvatar = (className: string) => (
        <div className={className} style={getScenePositionStyle('avatar')}>
            <LayoutAvatarImageView classNames={['hotelview-avatar-figure']} figure={figure} gender={gender} direction={2} />
            {landingData.canEdit && (
                <Hint content={localizeWithFallback('octane.hotel_view.drag_avatar', 'Drag avatar')}>
                    <BaseButton
                        aria-label={localizeWithFallback('octane.hotel_view.drag_avatar', 'Drag avatar')}
                        type="button"
                        className="hotelview-scene-drag-handle hotelview-avatar-drag-handle"
                        onPointerDown={(event) => startSceneDrag(event, 'avatar')}
                        onPointerMove={moveSceneDrag}
                        onPointerUp={finishSceneDrag}
                        onPointerCancel={finishSceneDrag}
                    >
                        ↕
                    </BaseButton>
                </Hint>
            )}
        </div>
    );

    if (isHandheld) {
        // The phone draws the same scene and slots as a home screen of its own (HandheldHotelView): the art as a picture at the
        // top (on its side: at the left), the slots as a list of cards. Placing things by dragging is the desktop stage's.
        const visibleSlots = landingData.slots.filter((slot) => slot.enabled || landingData.canEdit);
        const art = (url: string) => (url ? resolveImageUrl(url, imageLibraryUrl, assetUrl) : '');

        return (
            <HandheldHotelView
                scene={{ backgroundUrl: art(scene.backgroundUrl), leftUrl: art(scene.leftUrl), rightUrl: art(scene.rightUrl), drapeUrl: art(scene.drapeUrl) }}
                figure={figure}
                gender={gender}
                showAvatar={showAvatar}
                cards={visibleSlots.map((slot) => ({
                    id: slot.id,
                    type: slot.type,
                    enabled: slot.enabled,
                    imageUrl: slot.imageUrl ? art(slot.imageUrl) : slot.type === 'nextlimitedrarecountdown' ? LTD_COUNTDOWN_ICON : '',
                    content: slot.enabled ? renderSlotContent(slot) : null
                }))}
                sceneArt={
                    isDayNight ? (
                        <WidgetErrorBoundary name="HotelDayNightScene">
                            <HotelDayNightSceneView fitted />
                        </WidgetErrorBoundary>
                    ) : null
                }
                overlay={
                    showChristmas ? (
                        <WidgetErrorBoundary name="HotelViewChristmas">
                            <HotelViewChristmasView className="is-handheld" />
                        </WidgetErrorBoundary>
                    ) : null
                }
                hallOfFameUsers={scene.hallOfFameEnabled ? scene.hallOfFameUsers : []}
                canEdit={landingData.canEdit}
                onEditSlot={(slotId) => {
                    const slot = landingData.slots.find((value) => value.id === slotId);

                    if (slot) openSlotEditor(slot);
                }}
                onEditScene={() => setEditingScene(scene)}
                editor={
                    editingSlot
                        ? renderSlotEditor('octane-handheld-hotel-editor')
                        : editingScene
                          ? renderSceneEditor('octane-handheld-hotel-editor is-scene')
                          : null
                }
                editorTitle={
                    editingSlot
                        ? localizeWithFallback('octane.hotel_view.edit_slot_id', 'Edit slot %id%', ['id'], [String(editingSlot.id)])
                        : localizeWithFallback('octane.hotel_view.edit_hotelview_images', 'Edit HotelView images')
                }
                onCloseEditor={() => (editingSlot ? closeSlotEditor() : setEditingScene(null))}
                extras={
                    <WidgetErrorBoundary name="HotelViewDragonAdoptionButton">
                        <HotelViewDragonAdoptionButton />
                    </WidgetErrorBoundary>
                }
            />
        );
    }

    return (
        // AIR fills the landing view behind the see-through toolbar; the scene keeps its old box, 55 px up.
        <NativeTextTree>
            <>
                {/* The view ends on top of the toolbar: a solid strip stands behind the see-through bar instead of the picture. */}
                {sceneEndsAboveToolbar && <div className="hotelview-toolbar-backdrop" data-testid="hotelview-toolbar-backdrop" />}
                <div
                    className={`octane-hotel-view block fixed w-full h-full${toolbarOpaque ? ' is-toolbar-opaque' : ''}${isDayNight ? ' is-daynight' : ''}`}
                    style={containerStyle}
                >
                    {isDayNight && (
                        <WidgetErrorBoundary name="HotelDayNightScene">
                            <HotelDayNightSceneView slot={pickedMoment ? getDayNightMomentSlot(pickedMoment) : undefined} />
                            <HotelDayNightMomentPicker />
                        </WidgetErrorBoundary>
                    )}
                    {/* The left and right artwork stand on the bottom of the window, behind the see-through toolbar, as in AIR. */}
                    {!isDayNight && scene.leftUrl && (
                        <div className="hotelview-edge hotelview-edge-left">
                            <img src={resolveImageUrl(scene.leftUrl, imageLibraryUrl, assetUrl)} alt="" />
                            {renderSceneAvatar('hotelview-avatar')}
                        </div>
                    )}
                    {!isDayNight && scene.rightUrl && (
                        <div className="hotelview-edge hotelview-edge-right">
                            <img src={resolveImageUrl(scene.rightUrl, imageLibraryUrl, assetUrl)} alt="" />
                        </div>
                    )}
                    <WidgetErrorBoundary name="HotelViewDragonAdoptionButton">
                        <HotelViewDragonAdoptionButton />
                    </WidgetErrorBoundary>
                    {showChristmas && (
                        <WidgetErrorBoundary name="HotelViewChristmas">
                            <HotelViewChristmasView />
                        </WidgetErrorBoundary>
                    )}
                    <div ref={containerRef} className="hotelview-frame">
                        {(isDayNight ? showAvatar : !scene.leftUrl) && renderSceneAvatar('hotelview-avatar hotelview-avatar-fallback')}
                        {scene.drapeUrl && (
                            <div className="hotelview-edge hotelview-edge-drape" style={getScenePositionStyle('drape')}>
                                <img src={resolveImageUrl(scene.drapeUrl, imageLibraryUrl, assetUrl)} alt="" />
                                {landingData.canEdit && (
                                    <Hint content={localizeWithFallback('octane.hotel_view.drag_drape', 'Drag drape')}>
                                        <BaseButton
                                            aria-label={localizeWithFallback('octane.hotel_view.drag_drape', 'Drag drape')}
                                            type="button"
                                            className="hotelview-scene-drag-handle"
                                            onPointerDown={(event) => startSceneDrag(event, 'drape')}
                                            onPointerMove={moveSceneDrag}
                                            onPointerUp={finishSceneDrag}
                                            onPointerCancel={finishSceneDrag}
                                        >
                                            ↕
                                        </BaseButton>
                                    </Hint>
                                )}
                            </div>
                        )}
                        <div className="hotelview-stage" style={stageStyle}>
                            <div ref={hotelViewRef} className="hotelview">
                                <NativeTextTransformScale scale={textScale} stage={hotelViewRef}>
                                    <div className="hotelview-background" />
                                    {landingData.canEdit && (
                                        <BaseButton
                                            type="button"
                                            className="hotelview-scene-edit hotelview-scene-edit-left"
                                            onClick={() => setEditingScene(scene)}
                                            aria-label={localizeWithFallback('octane.hotel_view.edit_left_image', 'Edit left image')}
                                        >
                                            ✎
                                        </BaseButton>
                                    )}
                                    {landingData.canEdit && (
                                        <BaseButton
                                            type="button"
                                            className="hotelview-scene-edit hotelview-scene-edit-right"
                                            onClick={() => setEditingScene(scene)}
                                            aria-label={localizeWithFallback('octane.hotel_view.edit_right_image', 'Edit right image')}
                                        >
                                            ✎
                                        </BaseButton>
                                    )}
                                    {landingData.canEdit && (
                                        <BaseButton
                                            type="button"
                                            className="hotelview-scene-edit hotelview-scene-edit-drape"
                                            onClick={() => setEditingScene(scene)}
                                            aria-label={localizeWithFallback('octane.hotel_view.edit_drape_image', 'Edit drape image')}
                                        >
                                            ✎
                                        </BaseButton>
                                    )}
                                    {landingData.canEdit && (
                                        <Hint content={localizeWithFallback('octane.hotel_view.edit_hotelview_background', 'Edit HotelView background')}>
                                            <BaseButton
                                                type="button"
                                                className="hotelview-scene-edit hotelview-scene-edit-background"
                                                onClick={() => setEditingScene(scene)}
                                                aria-label={localizeWithFallback('octane.hotel_view.edit_hotelview_background', 'Edit HotelView background')}
                                            >
                                                BG
                                            </BaseButton>
                                        </Hint>
                                    )}
                                    <main className="hotelview-slots">
                                        {landingData.slots
                                            .filter((slot) => slot.enabled || landingData.canEdit)
                                            .map((slot) => (
                                                <section
                                                    key={slot.id}
                                                    className={`hotelview-slot hotelview-slot-${slot.id} hotelview-slot-${slot.type}${slot.enabled ? '' : ' hotelview-slot-disabled'}`}
                                                    style={getSlotPositionStyle(slot)}
                                                >
                                                    {slot.enabled && (
                                                        <>
                                                            {slot.imageUrl && (
                                                                <img
                                                                    className="hotelview-slot-image"
                                                                    src={resolveImageUrl(slot.imageUrl, imageLibraryUrl, assetUrl)}
                                                                    alt=""
                                                                />
                                                            )}
                                                            {!slot.imageUrl && slot.type === 'nextlimitedrarecountdown' && (
                                                                <img
                                                                    className="hotelview-slot-image hotelview-ltd-countdown-icon"
                                                                    src={LTD_COUNTDOWN_ICON}
                                                                    alt=""
                                                                />
                                                            )}
                                                            <div className="hotelview-slot-copy">{renderSlotContent(slot)}</div>
                                                        </>
                                                    )}
                                                    {!slot.enabled && <span>{localizeWithFallback('octane.hotel_view.disabled_slot', 'Disabled slot')}</span>}
                                                    {landingData.canEdit && (
                                                        <Hint content={localizeWithFallback('octane.hotel_view.drag_to_move', 'Drag to move')}>
                                                            <BaseButton
                                                                type="button"
                                                                className="hotelview-slot-drag-handle"
                                                                onPointerDown={(event) => startSlotDrag(event, slot)}
                                                                onPointerMove={moveSlotDrag}
                                                                onPointerUp={finishSlotDrag}
                                                                onPointerCancel={finishSlotDrag}
                                                                aria-label={localizeWithFallback(
                                                                    'octane.hotel_view.move_slot_id',
                                                                    'Move slot %id%',
                                                                    ['id'],
                                                                    [String(slot.id)]
                                                                )}
                                                            >
                                                                ↕
                                                            </BaseButton>
                                                        </Hint>
                                                    )}
                                                    {landingData.canEdit && (
                                                        <BaseButton
                                                            type="button"
                                                            className="hotelview-slot-edit"
                                                            onClick={() => openSlotEditor(slot)}
                                                            aria-label={localizeWithFallback(
                                                                'octane.hotel_view.edit_slot_id',
                                                                'Edit slot %id%',
                                                                ['id'],
                                                                [String(slot.id)]
                                                            )}
                                                        >
                                                            ✎
                                                        </BaseButton>
                                                    )}
                                                </section>
                                            ))}
                                    </main>
                                    {scene.hallOfFameEnabled && scene.hallOfFameUsers.length > 0 && (
                                        <div
                                            className="hotelview-hall-of-fame"
                                            style={getScenePositionStyle('hallOfFame')}
                                            aria-label={localizeWithFallback('octane.hotel_view.hall_of_fame', 'Hall of Fame')}
                                        >
                                            <header>
                                                <h2>{localizeWithFallback('octane.hotel_view.hall_of_fame', 'Hall of Fame')}</h2>
                                                <p>
                                                    {localizeWithFallback(
                                                        'octane.hotel_view.celebrating_the_hotel_s_standout_habbos',
                                                        'Celebrating the hotel’s standout Habbos'
                                                    )}
                                                </p>
                                            </header>
                                            {scene.hallOfFameUsers.map((user, index) => (
                                                <div key={user.id} className="hotelview-hall-of-fame-user" title={user.username}>
                                                    {/* The CSS keeps each user from growing past 1x (scale(min(1, 1 / stage))): the name is drawn the same way. */}
                                                    <NativeTextTransformScale scale={Math.min(1, 1 / textScale)}>
                                                        <LayoutAvatarImageView
                                                            classNames={['hotelview-hall-of-fame-avatar']}
                                                            figure={user.figure}
                                                            gender={user.gender}
                                                            direction={[2, 4][index % 2]}
                                                        />
                                                        <span>{user.username}</span>
                                                    </NativeTextTransformScale>
                                                </div>
                                            ))}
                                            {landingData.canEdit && (
                                                <Hint content={localizeWithFallback('octane.hotel_view.drag_hall_of_fame', 'Drag Hall of Fame')}>
                                                    <BaseButton
                                                        aria-label={localizeWithFallback('octane.hotel_view.drag_hall_of_fame', 'Drag Hall of Fame')}
                                                        type="button"
                                                        className="hotelview-hall-of-fame-drag-handle"
                                                        onPointerDown={(event) => startSceneDrag(event, 'hallOfFame')}
                                                        onPointerMove={moveSceneDrag}
                                                        onPointerUp={finishSceneDrag}
                                                        onPointerCancel={finishSceneDrag}
                                                    >
                                                        ↕
                                                    </BaseButton>
                                                </Hint>
                                            )}
                                        </div>
                                    )}
                                    {editingSlot && renderSlotEditor('hotelview-editor')}
                                    {editingScene && renderSceneEditor('hotelview-editor hotelview-scene-editor')}
                                </NativeTextTransformScale>
                            </div>
                        </div>
                    </div>
                </div>
            </>
        </NativeTextTree>
    );
};
