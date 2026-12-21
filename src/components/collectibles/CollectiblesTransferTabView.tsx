import { type FC, useState } from 'react';
import { localizeWithFallback } from '../../api';
import silverIcon from '../../assets/images/collectibles/pursearea_mid_silver_icon.png';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { canTransfer } from '../../hooks/collectibles/collectibles.helpers';
import { useCollectibles } from '../../hooks/collectibles/useCollectibles';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { useNotificationActions } from '../../hooks/notification';
import { CollectiblesLoadingView } from './CollectiblesLoadingView';
import { HandheldCollectiblesTransferView } from './HandheldCollectiblesTransferView';

/**
 * `TransferNftsTab`. The official tab moves every collectible of the collector wallet to an external
 * wallet for a silver fee; without a blockchain the wallet picker becomes the name of the user who gets
 * them.
 */
export const CollectiblesTransferTabView: FC = () => {
    const {
        transferFee = null,
        silver = 0,
        collectorWallet = '',
        transferPending = false,
        transfer = null
    } = useCollectibles('transferFee', 'silver', 'collectorWallet', 'transferPending', 'transfer');
    const { showConfirm = null } = useNotificationActions();
    const [recipient, setRecipient] = useState('');
    const isHandheld = useIsHandheld();

    if (transferFee === null) return <CollectiblesLoadingView />;

    const enabled = canTransfer(transferFee, silver, collectorWallet, transferPending, recipient);

    const onTransfer = () => {
        const name = recipient.trim();

        showConfirm?.(
            localizeWithFallback('collectibles.transfer.confirm.user', `Are you sure you want to transfer all your collectibles to ${name}?`, ['name'], [name]),
            () => {
                transfer?.(name);
                setRecipient('');
            },
            null,
            localizeWithFallback('collectibles.transfer', 'Transfer'),
            null,
            localizeWithFallback('collectibles.transfer', 'Transfer')
        );
    };

    if (isHandheld) {
        return (
            <HandheldCollectiblesTransferView
                canTransfer={enabled}
                fee={transferFee}
                recipient={recipient}
                onRecipient={setRecipient}
                onTransfer={onTransfer}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-collectibles-transfer" data-testid="collectibles-transfer">
                <div className="octane-collectibles-transfer-description">
                    {localizeWithFallback('collectibles.transfer.user.description', 'Transfer the collectibles of your Collector Wallet to another Habbo.')}
                </div>
                <div className="octane-collectibles-transfer-safe" />
                <div className="octane-collectibles-transfer-form">
                    <input
                        aria-label={localizeWithFallback('collectibles.transfer.recipient', 'Habbo name')}
                        className="octane-collectibles-search"
                        data-testid="collectibles-transfer-recipient"
                        placeholder={localizeWithFallback('collectibles.transfer.recipient', 'Habbo name')}
                        value={recipient}
                        onChange={(event) => setRecipient(event.target.value)}
                    />
                    <div className="octane-collectibles-transfer-fee">
                        {transferFee > 0 && (
                            <>
                                <span data-testid="collectibles-transfer-fee">{transferFee}</span>
                                <img alt="" draggable={false} src={silverIcon} />
                            </>
                        )}
                        <BaseButton className="octane-collectibles-button is-blue" disabled={!enabled} onClick={onTransfer}>
                            {localizeWithFallback('collectibles.transfer', 'Transfer')}
                        </BaseButton>
                    </div>
                </div>
            </div>
        </NativeTextTree>
    );
};
