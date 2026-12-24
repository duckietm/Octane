import type { IRoomSession, RoomPreviewer } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { attemptBotPlacement, LocalizeText } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { ClassicScrollAreaView } from '../../../../common/scroll-area/ClassicScrollAreaView';
import { useInventoryBots, usePlayTestRestricted } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { OctaneButton } from '../../../../layout';
import { HandheldInventorySelectionView } from '../HandheldInventorySelectionView';
import { InventoryCategoryEmptyView } from '../InventoryCategoryEmptyView';
import { InventoryCategoryLoadingView } from '../InventoryCategoryLoadingView';
import { InventoryBotImageView } from './InventoryBotImageView';
import { InventoryBotItemView } from './InventoryBotItemView';

export const InventoryBotView: FC<{
    roomSession: IRoomSession;
    roomPreviewer: RoomPreviewer;
}> = (props) => {
    const { roomSession = null } = props;
    const [isVisible, setIsVisible] = useState(false);
    const { botItems = [], isLoaded = false, selectedBot = null, activate = null, deactivate = null } = useInventoryBots();
    const playTestRestricted = usePlayTestRestricted();
    const isHandheld = useIsHandheld();

    const canPlace = !!selectedBot && !!roomSession?.isRoomOwner && !playTestRestricted;

    useEffect(() => {
        if (!isVisible) return;
        const id = activate();
        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    useEffect(() => {
        setIsVisible(true);
        return () => setIsVisible(false);
    }, []);

    if (!botItems?.length) {
        if (!isLoaded) return <InventoryCategoryLoadingView />;

        return <InventoryCategoryEmptyView desc={LocalizeText('inventory.empty.bots.desc')} title={LocalizeText('inventory.empty.bots.title')} />;
    }

    // Phone layout: the grid, and the chosen bot as a bar with "place in room"; its picture opens the larger one.
    if (isHandheld) {
        return (
            <NativeTextTree>
                <div className="octane-handheld-inv__pane is-bots">
                    <div className="octane-handheld-inv__gridbox">
                        <div className="octane-handheld-inv__grid">
                            {botItems.map((item) => (
                                <InventoryBotItemView key={item.botData.id} botItem={item} />
                            ))}
                        </div>
                    </div>
                    {selectedBot && (
                        <HandheldInventorySelectionView
                            meta={selectedBot.botData.motto}
                            name={selectedBot.botData.name}
                            preview={<InventoryBotImageView figure={selectedBot.botData.figure} gender={selectedBot.botData.gender} preview />}
                            primary={{
                                key: 'place',
                                label: LocalizeText('inventory.bot.placetoroom'),
                                disabled: !canPlace,
                                onClick: () => attemptBotPlacement(selectedBot)
                            }}
                            thumb={<InventoryBotImageView figure={selectedBot.botData.figure} gender={selectedBot.botData.gender} />}
                        />
                    )}
                </div>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-inventory-animals is-bots">
                <div className="octane-inventory-animal-grid">
                    <ClassicScrollAreaView className="size-full">
                        <div className="octane-inventory-animal-cells">
                            {botItems.map((item) => (
                                <InventoryBotItemView key={item.botData.id} botItem={item} />
                            ))}
                        </div>
                    </ClassicScrollAreaView>
                </div>
                <div className="octane-inventory-animal-preview">
                    <div className="octane-inventory-animal-name">{selectedBot?.botData.name}</div>
                    <div
                        className="octane-inventory-animal-image"
                        onPointerDown={(event) => {
                            if (event.button === 0 && canPlace) attemptBotPlacement(selectedBot);
                        }}
                    >
                        {selectedBot && <InventoryBotImageView figure={selectedBot.botData.figure} gender={selectedBot.botData.gender} preview />}
                    </div>
                    <div className="octane-inventory-animal-description">{selectedBot?.botData.motto}</div>
                    <div className="octane-inventory-animal-actions">
                        <OctaneButton className="octane-inventory-animal-place" disabled={!canPlace} onClick={() => attemptBotPlacement(selectedBot)}>
                            {LocalizeText('inventory.bot.placetoroom')}
                        </OctaneButton>
                    </div>
                </div>
            </div>
        </NativeTextTree>
    );
};
