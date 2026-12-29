import type { FC } from 'react';
import { localizeWithFallback } from '../../api';
import frankImage from '../../assets/images/collectibles/image_frank_dont_know.png';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { formatCollectibleDate } from '../../hooks/collectibles/collectibles.helpers';
import { getCollectibleProductName, useCollectibles } from '../../hooks/collectibles/useCollectibles';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { CollectibleProductImageView } from './CollectibleProductImageView';
import { CollectiblesLoadingView } from './CollectiblesLoadingView';
import { HandheldCollectiblesRewardsView } from './HandheldCollectiblesRewardsView';

/** `RewardClaimsTab`: the level rewards waiting to be claimed and the claim all button. */
export const CollectiblesRewardsTabView: FC = () => {
    const {
        rewardClaims = null,
        claimAllPending = false,
        claimAllRewards = null,
        score = null
    } = useCollectibles('rewardClaims', 'claimAllPending', 'claimAllRewards', 'score');
    const isHandheld = useIsHandheld();

    if (rewardClaims === null || claimAllPending) return <CollectiblesLoadingView />;

    if (isHandheld) return <HandheldCollectiblesRewardsView claims={rewardClaims} score={score} onClaimAll={() => claimAllRewards?.()} />;

    return (
        <NativeTextTree>
            <div className="octane-collectibles-rewards" data-testid="collectibles-rewards">
                {rewardClaims.length > 0 ? (
                    <div className="octane-collectibles-reward-list">
                        {rewardClaims.map((claim) => {
                            const setName = localizeWithFallback(`collectibles.set.${claim.setId}`, claim.setName);

                            return (
                                <div key={claim.claimId} className="octane-collectibles-reward-item" data-testid="collectibles-reward-item">
                                    <div className="octane-collectibles-reward-icon">
                                        <CollectibleProductImageView icon product={claim.product} />
                                        <span className="octane-collectibles-reward-amount">{`x${claim.claimLimit - claim.claimedAmount}`}</span>
                                    </div>
                                    <div className="octane-collectibles-reward-texts">
                                        <span className="octane-collectibles-reward-name">{getCollectibleProductName(claim.product)}</span>
                                        {!!setName && (
                                            <span>
                                                <b>{localizeWithFallback('collectibles.claim.collection', 'Collection:')}</b> {setName}
                                            </span>
                                        )}
                                        {claim.validTo > 0 && (
                                            <span>
                                                <b>{localizeWithFallback('collectibles.claim.expiration', 'Expires:')}</b>{' '}
                                                {formatCollectibleDate(claim.validTo)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="octane-collectibles-rewards-empty">
                        <span>
                            {localizeWithFallback(
                                'collectibles.no_claims',
                                'There is nothing to claim. Come back later! We give monthly rewards based on your collector level.'
                            )}
                        </span>
                        <img alt="" draggable={false} src={frankImage} />
                    </div>
                )}
                {rewardClaims.length > 0 && (
                    <div className="octane-collectibles-reward-footer">
                        <BaseButton className="octane-collectibles-button is-blue" onClick={() => claimAllRewards?.()}>
                            {localizeWithFallback('collectibles.claim_all', 'Claim rewards')}
                        </BaseButton>
                    </div>
                )}
            </div>
        </NativeTextTree>
    );
};
