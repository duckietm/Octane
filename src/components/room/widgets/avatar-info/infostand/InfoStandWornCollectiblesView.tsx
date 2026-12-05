import type { CollectibleProductData, WornCollectibleData } from '@octane/renderer';
import { GetWornCollectiblesComposer, WornCollectiblesEvent } from '@octane/renderer';
import { FC, useEffect, useState } from 'react';
import { GetConfigurationValue, localizeWithFallback, SendMessageComposer } from '../../../../../api';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { getCollectibleProductName, useMessageEvent, wornCollectibleSerial } from '../../../../../hooks';

interface InfoStandWornCollectiblesViewProps {
    roomIndex: number;
}

/** The product fields the name lookup reads, from a worn entry. */
const asProduct = (item: WornCollectibleData): CollectibleProductData =>
    ({ productTypeId: item.productTypeId, itemTypeId: item.itemTypeId, productCode: item.productCode }) as CollectibleProductData;

/**
 * What the user wears that is a collectible: the avatar collectible and the numbered clothing, each with the serial
 * of their copy. Asked of the server when the infostand shows a user; nothing shows for a user who wears none.
 */
export const InfoStandWornCollectiblesView: FC<InfoStandWornCollectiblesViewProps> = (props) => {
    const { roomIndex } = props;
    const enabled = GetConfigurationValue<boolean>('infostand.collectibles.enabled', false);
    const [answer, setAnswer] = useState<{ roomIndex: number; items: WornCollectibleData[] }>(null);

    useEffect(() => {
        if (!enabled || roomIndex < 0) return;

        SendMessageComposer(new GetWornCollectiblesComposer(roomIndex));
    }, [enabled, roomIndex]);

    useMessageEvent<WornCollectiblesEvent>(WornCollectiblesEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.roomUnitId !== roomIndex) return;

        setAnswer({ roomIndex: parser.roomUnitId, items: [...parser.items] });
    });

    const items = enabled && answer?.roomIndex === roomIndex ? answer.items : [];

    if (!items.length) return null;

    return (
        <NativeTextTree>
            <>
                <div className="octane-infostand__rule" />
                <div className="octane-infostand__collectibles" aria-label={localizeWithFallback('infostand.collectibles.title', 'Collectibles')}>
                    <div className="octane-infostand__collectibles-title">{localizeWithFallback('infostand.collectibles.title', 'Collectibles')}</div>
                    {items.map((item) => {
                        const serial = wornCollectibleSerial(item.serial, item.seriesSize);

                        return (
                            <div key={`${item.avatar ? 'avatar' : 'item'}:${item.productCode}`} className="octane-infostand__collectible">
                                {item.avatar && (
                                    <span className="octane-infostand__collectible-kind">
                                        {localizeWithFallback('infostand.collectibles.avatar', 'Avatar')}:{' '}
                                    </span>
                                )}
                                <span className="octane-infostand__collectible-name">{getCollectibleProductName(asProduct(item))}</span>
                                {serial && <span className="octane-infostand__collectible-serial"> {serial}</span>}
                            </div>
                        );
                    })}
                </div>
            </>
        </NativeTextTree>
    );
};
