import type { FC } from 'react';
import { LayoutCurrencyIcon } from '../../common/layout/LayoutCurrencyIcon';
import { HandheldFurniButton, HandheldFurniSheet } from '../room/widgets/furniture/handheld/HandheldFurniDialogParts';

export interface HandheldVaultReward {
    key: string;
    /** LayoutCurrencyIcon type, or null for a reward that is no currency. */
    currency: number | string | null;
    amount: number | string;
}

export interface HandheldVaultRow {
    key: string;
    label: string;
    picture: string;
    rewards: HandheldVaultReward[];
    canClaim: boolean;
}

export interface HandheldVaultViewProps {
    title: string;
    rows: HandheldVaultRow[];
    claimLabel: string;
    claimAllLabel: string;
    canClaimAll: boolean;
    onClaim: (key: string) => void;
    onClaimAll: () => void;
    onClose: () => void;
}

/**
 * The earnings window on a phone: a sheet with one card per earnings category (its picture, name, what waits there
 * and a 44 px claim button that turns green when something can be claimed) and "claim all" in the bottom bar. VaultView
 * keeps the packets, the pending claims and the ducket-limit confirm.
 */
export const HandheldVaultView: FC<HandheldVaultViewProps> = ({ title, rows, claimLabel, claimAllLabel, canClaimAll, onClaim, onClaimAll, onClose }) => (
    <HandheldFurniSheet
        actions={
            <HandheldFurniButton disabled={!canClaimAll} tone="primary" onClick={canClaimAll ? onClaimAll : undefined}>
                {claimAllLabel}
            </HandheldFurniButton>
        }
        className="octane-handheld-fd-vault"
        testId="handheld-vault"
        title={title}
        uniqueKey="vault"
        onClose={onClose}
    >
        <ul className="octane-handheld-fd-vault__list">
            {rows.map((row) => (
                <li key={row.key} className={`octane-handheld-fd-vault__row${row.canClaim ? ' is-claimable' : ''}`} data-category={row.key}>
                    <span className="octane-handheld-fd-vault__picture">
                        <img alt="" draggable={false} src={row.picture} />
                    </span>
                    <div className="octane-handheld-fd-vault__texts">
                        <span className="octane-handheld-fd-vault__label">{row.label}</span>
                        <span className="octane-handheld-fd-vault__rewards">
                            {row.rewards.map((reward) => (
                                <span key={reward.key} className="octane-handheld-fd-vault__reward">
                                    {reward.currency !== null && <LayoutCurrencyIcon type={reward.currency} />}
                                    <strong>{reward.amount}</strong>
                                </span>
                            ))}
                        </span>
                    </div>
                    <HandheldFurniButton
                        className="octane-handheld-fd-vault__claim"
                        disabled={!row.canClaim}
                        tone={row.canClaim ? 'primary' : 'plain'}
                        onClick={row.canClaim ? () => onClaim(row.key) : undefined}
                    >
                        {claimLabel}
                    </HandheldFurniButton>
                </li>
            ))}
        </ul>
    </HandheldFurniSheet>
);
