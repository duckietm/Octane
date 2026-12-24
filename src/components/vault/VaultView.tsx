import {
    AddLinkEventTracker,
    ClaimAllEarningsRewardsComposer,
    ClaimEarningsRewardComposer,
    EarningsCenterEvent,
    EarningsClaimResultEvent,
    type IEarningsEntry,
    type IEarningsReward,
    type ILinkEventTracker,
    IncomeRewardNotificationEvent,
    RemoveLinkEventTracker,
    RequestEarningsCenterComposer
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GetConfigurationValue, LocalizeText, NotificationBubbleType, SendMessageComposer } from '../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import imgAchievements from '../../assets/images/vault/achievements.png';
import imgBonusbag from '../../assets/images/vault/bonusbag.png';
import imgDailygift from '../../assets/images/vault/dailygift.png';
import imgDonations from '../../assets/images/vault/donations.png';
import imgGames from '../../assets/images/vault/games.png';
import imgGeneric from '../../assets/images/vault/generic.png';
import imgHcpayday from '../../assets/images/vault/hcpayday.png';
import imgLevel from '../../assets/images/vault/levelprogression.png';
import imgMarketplace from '../../assets/images/vault/marketplace.png';
import imgSurprise from '../../assets/images/vault/surprise.png';
import imgWiredChest from '../../assets/images/vault/wiredchest.png';
import { LayoutCurrencyIcon, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useMessageEvent, useNotificationActions, usePurse } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { ducketsToClaim, exceedsDucketLimit, hasClaimableEarnings, useEarningsIndicatorStore } from '../../state/earningsIndicatorStore';
import { HandheldVaultView } from './HandheldVaultView';

const localizeWithFallback = (key: string, fallback: string) => {
    const text = LocalizeText(key);
    return text && text !== key ? text : fallback;
};

interface EarningCategory {
    // Wire categoryKey — MUST match the emulator contract
    // (emulatore/docs/earnings-packet-contract.md).
    key: string;
    // Standard gamedata localization key (ExternalTexts). 'label' is only the
    // fallback shown when the key is missing in the active texts.
    textKey: string;
    label: string;
    img: string;
    // Placeholder currency icons used only before the server entry arrives.
    fallbackCurrencies: number[];
    // Only shown once the server sends the row enabled (AIR hides the agency row unless the hotel runs it).
    onlyWhenEnabled?: boolean;
    onlyWhenClaimable?: boolean;
}

// Fixed display order + icons/labels. Amounts, claimable state and the actual
// reward currencies come from the server (EarningsCenterEvent); these rows are
// the always-visible skeleton so the window matches the Habbo reference even
// before data lands. 'games' and 'club_job' have no standard earnings.*.label
// key — they use a custom key (add it to your texts) and fall back to Italian.
const CATEGORIES: EarningCategory[] = [
    {
        key: 'daily_gift',
        textKey: 'earnings.dailygift.label',
        get label() {
            return localizeWithFallback('octane.vault.daily_gift', 'Daily gift');
        },
        img: imgDailygift,
        fallbackCurrencies: [5]
    },
    { key: 'games', textKey: 'earnings.games.label', label: 'Giochi', img: imgGames, fallbackCurrencies: [0] },
    { key: 'achievements', textKey: 'earnings.achievements.label', label: 'Traguardi', img: imgAchievements, fallbackCurrencies: [5, 0] },
    { key: 'marketplace', textKey: 'earnings.marketplace.label', label: 'Mercatino', img: imgMarketplace, fallbackCurrencies: [0] },
    {
        key: 'hc_payday',
        textKey: 'earnings.hc.label',
        get label() {
            return localizeWithFallback('octane.vault.hc_payday_bonus', 'HC payday bonus');
        },
        img: imgHcpayday,
        fallbackCurrencies: [0]
    },
    {
        key: 'level_progress',
        textKey: 'earnings.levelprogression.label',
        get label() {
            return localizeWithFallback('octane.vault.level_progression', 'Level progression');
        },
        img: imgLevel,
        fallbackCurrencies: [5, 0]
    },
    { key: 'donations', textKey: 'earnings.donations.label', label: 'Donazioni', img: imgDonations, fallbackCurrencies: [0] },
    {
        key: 'bonus_bag',
        textKey: 'earnings.bonusbag.label',
        get label() {
            return localizeWithFallback('octane.vault.bonus_bag', 'Bonus bag');
        },
        img: imgBonusbag,
        fallbackCurrencies: [0]
    },
    {
        key: 'mystery_boxes',
        textKey: 'earnings.surpriseboxes.label',
        get label() {
            return localizeWithFallback('octane.vault.surprise_boxes', 'Surprise boxes');
        },
        img: imgSurprise,
        fallbackCurrencies: [5, 0]
    },
    {
        key: 'club_job',
        textKey: 'earnings.clubwork.label',
        get label() {
            return localizeWithFallback('octane.vault.club_and_work', 'Club and work');
        },
        img: imgGeneric,
        fallbackCurrencies: [0]
    },
    // AIR earnings category 13: the credits wired gives with that earnings category wait here (games is category 11).
    { key: 'agency', textKey: 'earnings.agency.label', label: 'Agenzia', img: imgGeneric, fallbackCurrencies: [-1], onlyWhenEnabled: true },
    {
        key: 'wired_chest',
        textKey: 'earnings.wiredchest.label',
        label: 'Wired Chests',
        img: imgWiredChest,
        fallbackCurrencies: [-1],
        onlyWhenClaimable: true
    }
];

const isClaimable = (entry: IEarningsEntry | undefined): boolean => !!entry?.enabled && entry.claimable;

/** The rows the window shows: every fixed row, a conditional row only once the server enabled it or (`shownKeys`) it had something to claim. */
const visibleEarningCategories = (entries: ReadonlyMap<string, IEarningsEntry>, shownKeys: ReadonlySet<string>): EarningCategory[] =>
    CATEGORIES.filter((category) => {
        if (category.onlyWhenClaimable) return shownKeys.has(category.key) || isClaimable(entries.get(category.key));

        return !category.onlyWhenEnabled || !!entries.get(category.key)?.enabled;
    });

const NO_KEYS: ReadonlySet<string> = new Set();

// Map a server reward type to a LayoutCurrencyIcon `type`. Returns null for
// rewards that aren't a currency (badge / item) — those show just the amount.
const rewardCurrencyType = (reward: IEarningsReward): number | string | null => {
    switch (reward.type) {
        case 'credits':
            return -1;
        case 'pixels':
            return 0;
        case 'points':
            return reward.pointsType;
        case 'hc_days':
            return 'hc';
        default:
            return null;
    }
};

const ALL_CLAIMS = '*';
const CLAIM_TIMEOUT_MS = 10000;

export const VaultView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [entries, setEntries] = useState<IEarningsEntry[]>([]);

    const entriesByKey = useMemo(() => {
        const map = new Map<string, IEarningsEntry>();
        for (const entry of entries) map.set(entry.categoryKey, entry);
        return map;
    }, [entries]);

    const [shownKeys, setShownKeys] = useState<ReadonlySet<string>>(NO_KEYS);

    if (!isVisible) {
        if (shownKeys.size) setShownKeys(NO_KEYS);
    } else {
        const added = CATEGORIES.filter(({ key, onlyWhenClaimable }) => onlyWhenClaimable && !shownKeys.has(key) && isClaimable(entriesByKey.get(key)));

        if (added.length) setShownKeys(new Set([...shownKeys, ...added.map(({ key }) => key)]));
    }

    const categories = visibleEarningCategories(entriesByKey, shownKeys);

    // Claims waiting for their result: a double click, or Claim then Claim all, sent the packet two or three times.
    const [pendingClaims, setPendingClaims] = useState<ReadonlySet<string>>(new Set());
    const claimingAll = pendingClaims.has(ALL_CLAIMS);
    const anyClaimable = useMemo(() => entries.some((entry) => entry.enabled && entry.claimable), [entries]) && pendingClaims.size === 0;
    const { showSingleBubble = null, showConfirm = null } = useNotificationActions();
    const { purse = null } = usePurse('purse');
    const firstStatus = useRef(true);
    const isHandheld = useIsHandheld();

    // AIR SessionDataManager asks for the income reward status at login, so the purse indicator knows of rewards
    // that were already waiting.
    useEffect(() => {
        SendMessageComposer(new RequestEarningsCenterComposer());
    }, []);

    useMessageEvent<EarningsCenterEvent>(
        EarningsCenterEvent,
        useCallback((event: EarningsCenterEvent) => {
            const parser = event.getParser();
            if (!parser) return;
            setEntries(parser.entries ?? []);

            // AIR EarningsController.onIncomeRewardStatus: only the first status lights the indicator.
            if (!firstStatus.current) return;
            firstStatus.current = false;
            useEarningsIndicatorStore.getState().setShowing(hasClaimableEarnings(parser.entries ?? []));
        }, [])
    );

    // AIR EarningsController.onIncomeRewardNotification: the notification.earning.new bubble links to the vault; an
    // open window refreshes, a closed one lights the purse indicator.
    useMessageEvent<IncomeRewardNotificationEvent>(
        IncomeRewardNotificationEvent,
        useCallback(() => {
            showSingleBubble?.(
                localizeWithFallback('notification.earning.new', 'You have received new earnings! Click to see them'),
                NotificationBubbleType.EARNING,
                null,
                'habboUI/open/vault'
            );

            if (isVisible) {
                SendMessageComposer(new RequestEarningsCenterComposer());
                return;
            }

            useEarningsIndicatorStore.getState().setShowing(true);
        }, [isVisible, showSingleBubble])
    );

    // AIR EarningsController.showEarnings: opening the window clears the indicator.
    useEffect(() => {
        if (isVisible) useEarningsIndicatorStore.getState().setShowing(false);
    }, [isVisible]);

    useMessageEvent<EarningsClaimResultEvent>(
        EarningsClaimResultEvent,
        useCallback((event: EarningsClaimResultEvent) => {
            const parser = event.getParser();
            if (!parser) return;

            setPendingClaims(new Set());
            setEntries((prev) => {
                const next = prev.slice();

                for (const result of parser.results) {
                    if (result.hasEntry && result.entry) {
                        const idx = next.findIndex((e) => e.categoryKey === result.entry.categoryKey);
                        if (idx >= 0) next[idx] = result.entry;
                        else next.push(result.entry);
                    } else if (result.success) {
                        // No refreshed entry but the claim worked — mark it spent.
                        const idx = next.findIndex((e) => e.categoryKey === result.categoryKey);
                        if (idx >= 0) next[idx] = { ...next[idx], claimable: false };
                    }
                }

                return next;
            });
        }, [])
    );

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 3) return;
                if (parts[2] !== 'vault') return;

                switch (parts[1]) {
                    case 'open':
                        setIsVisible(true);
                        return;
                    case 'close':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => !prevValue);
                        return;
                }
            },
            eventUrlPrefix: 'habboUI/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    // Ask the server for fresh earnings every time the window opens.
    useEffect(() => {
        if (!isVisible) return;
        SendMessageComposer(new RequestEarningsCenterComposer());
    }, [isVisible]);

    useEffect(() => {
        if (!pendingClaims.size) return;

        // A result that never comes must not keep the buttons locked.
        const timeout = setTimeout(() => setPendingClaims(new Set()), CLAIM_TIMEOUT_MS);

        return () => clearTimeout(timeout);
    }, [pendingClaims]);

    // AIR EarningsView: claiming over the ducket soft limit loses duckets, so that claim is confirmed first.
    const confirmOverLimit = (categoryKey: string, claim: () => void) => {
        const softLimit = GetConfigurationValue<number>('duckets.soft_limit', 0);
        const current = purse?.activityPoints?.get(0) ?? 0;

        if (!exceedsDucketLimit(ducketsToClaim(entries, categoryKey), current, softLimit)) {
            claim();

            return;
        }

        showConfirm(
            localizeWithFallback(
                'earning.exceeding_limit',
                'Claiming these earnings takes you over the Ducket limit, so you will lose Duckets. Do you want to continue?'
            ),
            claim,
            null,
            null,
            null,
            localizeWithFallback('generic.alert.title', 'Notice')
        );
    };

    const claimOne = (categoryKey: string) =>
        confirmOverLimit(categoryKey, () => {
            setPendingClaims((prev) => new Set(prev).add(categoryKey));
            SendMessageComposer(new ClaimEarningsRewardComposer(categoryKey));
        });

    const claimAll = () =>
        confirmOverLimit(null, () => {
            setPendingClaims(new Set([ALL_CLAIMS]));
            SendMessageComposer(new ClaimAllEarningsRewardsComposer());
        });

    if (!isVisible) return null;

    if (isHandheld) {
        return (
            <HandheldVaultView
                canClaimAll={anyClaimable}
                claimAllLabel={localizeWithFallback('earnings.claim.all', 'Richiedili Tutti')}
                claimLabel={localizeWithFallback('earnings.claim.button', 'Riscatta')}
                rows={categories.map((category) => {
                    const entry = entriesByKey.get(category.key) ?? null;
                    const rewards = entry?.rewards ?? [];

                    return {
                        key: category.key,
                        label: localizeWithFallback(category.textKey, category.label),
                        picture: category.img,
                        canClaim: !!entry && entry.enabled && entry.claimable && !claimingAll && !pendingClaims.has(category.key),
                        rewards: rewards.length
                            ? rewards.map((reward, index) => ({ key: String(index), currency: rewardCurrencyType(reward), amount: reward.amount }))
                            : category.fallbackCurrencies.map((currency, index) => ({ key: String(index), currency, amount: 0 }))
                    };
                })}
                title={localizeWithFallback('earnings.title', 'Guadagni')}
                onClaim={claimOne}
                onClaimAll={claimAll}
                onClose={() => setIsVisible(false)}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                className="octane-vault min-w-0 w-[min(430px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)]"
                theme="primary-slim"
                uniqueKey="vault"
            >
                <OctaneCardHeaderView headerText={localizeWithFallback('earnings.title', 'Guadagni')} onCloseClick={() => setIsVisible(false)} />
                <OctaneCardContentView className="octane-vault-content flex flex-col gap-0.75 text-black">
                    {categories.map((category) => {
                        const entry = entriesByKey.get(category.key) ?? null;
                        const canClaim = !!entry && entry.enabled && entry.claimable && !claimingAll && !pendingClaims.has(category.key);
                        const rewards = entry?.rewards ?? [];

                        return (
                            <div key={category.key} className="flex items-center gap-2">
                                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[5px] border border-[#9aa0a8] bg-white px-1.5 py-1">
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-black/15 bg-white">
                                        <img src={category.img} alt="" className="max-h-5 max-w-5 object-contain image-rendering-pixelated" />
                                    </span>
                                    <Text bold className="truncate octane-vault__label">
                                        {localizeWithFallback(category.textKey, category.label)}
                                    </Text>
                                </div>
                                <div className="flex min-w-23 shrink-0 items-center justify-end gap-2.5">
                                    {rewards.length > 0
                                        ? rewards.map((reward, index) => {
                                              const currencyType = rewardCurrencyType(reward);
                                              return (
                                                  // biome-ignore lint/suspicious/noArrayIndexKey: a category's rewards come in the server's order with no id, and a reward type can repeat.
                                                  <span key={index} className="flex items-center gap-1">
                                                      {currencyType !== null && <LayoutCurrencyIcon type={currencyType} />}
                                                      <Text bold className="octane-vault__value">
                                                          {reward.amount}
                                                      </Text>
                                                  </span>
                                              );
                                          })
                                        : category.fallbackCurrencies.map((currency) => (
                                              <span key={currency} className="flex items-center gap-1">
                                                  <LayoutCurrencyIcon type={currency} />
                                                  <Text bold className="octane-vault__value">
                                                      0
                                                  </Text>
                                              </span>
                                          ))}
                                </div>
                                <BaseButton
                                    type="button"
                                    disabled={!canClaim}
                                    onClick={canClaim ? () => claimOne(category.key) : undefined}
                                    className="octane-vault__claim shrink-0"
                                >
                                    {localizeWithFallback('earnings.claim.button', 'Riscatta')}
                                </BaseButton>
                            </div>
                        );
                    })}
                    <div className="flex justify-center pt-1">
                        <BaseButton type="button" disabled={!anyClaimable} onClick={anyClaimable ? claimAll : undefined} className="octane-vault__claim-all">
                            {localizeWithFallback('earnings.claim.all', 'Richiedili Tutti')}
                        </BaseButton>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
