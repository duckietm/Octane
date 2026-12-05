import { FC } from 'react';
import { WidgetErrorBoundary } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { FurnitureContextMenuView } from './context-menu/FurnitureContextMenuView';
import { FurnitureAreaHideView } from './FurnitureAreaHideView';
import { FurnitureBackgroundColorView } from './FurnitureBackgroundColorView';
import { FurnitureBadgeDisplayView } from './FurnitureBadgeDisplayView';
import { FurnitureChestView } from './FurnitureChestView';
import { FurnitureCraftingView } from './FurnitureCraftingView';
import { FurnitureDimmerView } from './FurnitureDimmerView';
import { FurnitureEcotronBoxView } from './FurnitureEcotronBoxView';
import { FurnitureExchangeCreditView } from './FurnitureExchangeCreditView';
import { FurnitureExternalImageView } from './FurnitureExternalImageView';
import { FurnitureFootballGateView } from './FurnitureFootballGateView';
import { FurnitureFriendFurniView } from './FurnitureFriendFurniView';
import { FurnitureGiftOpeningView } from './FurnitureGiftOpeningView';
import { FurnitureHighScoreView } from './FurnitureHighScoreView';
import { FurnitureInternalLinkView } from './FurnitureInternalLinkView';
import { FurnitureMannequinView } from './FurnitureMannequinView';
import { FurnitureRecolorView } from './FurnitureRecolorView';
import { FurnitureRentableSpaceView } from './FurnitureRentableSpaceView';
import { FurnitureRoomLinkView } from './FurnitureRoomLinkView';
import { FurnitureSpamWallPostItView } from './FurnitureSpamWallPostItView';
import { FurnitureStackHeightView } from './FurnitureStackHeightView';
import { FurnitureStickieView } from './FurnitureStickieView';
import { FurnitureTeleportRelinkView } from './FurnitureTeleportRelinkView';
import { FurnitureTrophyView } from './FurnitureTrophyView';
import { FurnitureVimeoDisplayView } from './FurnitureVimeoDisplayView';
import { FurnitureWiredChestRewardView } from './FurnitureWiredChestRewardView';
import { FurnitureYoutubeDisplayView } from './FurnitureYoutubeDisplayView';
import { FurniturePlaylistEditorWidgetView } from './playlist-editor/FurniturePlaylistEditorWidgetView';

export const FurnitureWidgetsView: FC<{}> = (props) => {
    return (
        <NativeTextTree>
            <>
                <WidgetErrorBoundary name="FurnitureAreaHide">
                    <FurnitureAreaHideView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureBackgroundColor">
                    <FurnitureBackgroundColorView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureBadgeDisplay">
                    <FurnitureBadgeDisplayView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureChest">
                    <FurnitureChestView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureWiredChestReward">
                    <FurnitureWiredChestRewardView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureRecolor">
                    <FurnitureRecolorView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureTeleportRelink">
                    <FurnitureTeleportRelinkView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureCrafting">
                    <FurnitureCraftingView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureDimmer">
                    <FurnitureDimmerView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureEcotronBox">
                    <FurnitureEcotronBoxView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureExchangeCredit">
                    <FurnitureExchangeCreditView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureExternalImage">
                    <FurnitureExternalImageView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureFootballGate">
                    <FurnitureFootballGateView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureFriendFurni">
                    <FurnitureFriendFurniView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureGiftOpening">
                    <FurnitureGiftOpeningView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureHighScore">
                    <FurnitureHighScoreView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureInternalLink">
                    <FurnitureInternalLinkView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureMannequin">
                    <FurnitureMannequinView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurniturePlaylistEditorWidget">
                    <FurniturePlaylistEditorWidgetView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureRentableSpace">
                    <FurnitureRentableSpaceView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureRoomLink">
                    <FurnitureRoomLinkView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureSpamWallPostIt">
                    <FurnitureSpamWallPostItView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureStackHeight">
                    <FurnitureStackHeightView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureStickie">
                    <FurnitureStickieView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureTrophy">
                    <FurnitureTrophyView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureContextMenu">
                    <FurnitureContextMenuView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureYoutubeDisplay">
                    <FurnitureYoutubeDisplayView />
                </WidgetErrorBoundary>
                <WidgetErrorBoundary name="FurnitureVimeoDisplay">
                    <FurnitureVimeoDisplayView />
                </WidgetErrorBoundary>
            </>
        </NativeTextTree>
    );
};
