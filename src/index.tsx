import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from 'react-error-boundary';
import { App } from './App';
import { startHandheldWatcher } from './api/handheld/handheldWatcher';
import { LoadingView } from './components/loading/LoadingView';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false
        }
    }
});

import './css/habbo/HabboTheme.css';
import './css/index.css';

import './css/avatar-editor/AvatarEditorView.css';
import './css/backgrounds/BackgroundsView.css';
import './css/badges/BadgeLeaderboardView.css';
import './css/catalog/CatalogView.css';
import './css/catalog/BuildersBlocks.css';
import './css/catalog/CatalogExperience.css';
import './css/catalog/CatalogVipBuyView.css';
import './css/catalog/MarketplaceCatalog.css';
import './css/catalog/MarketplaceOfferDetails.css';
import './css/emustats/EmuStatsView.css';
import './css/floorplan-editor/FloorplanEditorView.css';

import './css/chat/Chats.css';
import './css/chat/ChatHistoryView.css';
import './css/chat/ChatInputMentionSelectorView.css';
import './css/chat/ChatInputHabbiconSelectorView.css';
import './css/mentions/MentionToasts.css';
import './css/room/FriendRequest.css';
import './css/mentions/MentionsPanel.css';
import './css/soundboard/Soundboard.css';

import './css/common/Buttons.css';
import './css/common/UbuntuDropmenu.css';
import './css/common/HierarchicalDropdown.css';
import './css/habbo/HabboSkin.css';
import './css/common/PrefixEffects.css';

import './css/forms/form_select.css';
import './css/forms/base-ui-autocomplete.css';
import './css/forms/base-ui-disclosure.css';
import './css/forms/base-ui-menus.css';

import './css/friends/FriendsView.css';
import './css/friends/FriendBarActivity.css';
import './css/friends/FriendBarRequests.css';
import './css/fortune-wheel/FortuneWheelView.css';
import './css/groups/GroupView.css';
import './css/groups/GroupManagement.css';
import './css/groups/GroupForum.css';

import './css/game-center/GameCenterView.css';

import './css/help/MyReports.css';
import './css/help/HelpView.css';
import './css/help/HelpIndex.css';
import './css/help/HabboWay.css';
import './css/talent/TalentTrack.css';
import './css/nux/Nux.css';
import './css/guide-tool/GuideTool.css';
import './css/guide-tool/GuardianChatReview.css';
import './css/housekeeping/HousekeepingView.css';

import './css/hotelview/HotelView.css';
import './css/hotelview/HotelDayNightScene.css';
import './css/hotelview/HotelViewChristmas.css';

import './css/login/LoginView.css';

import './css/icons/icons.css';

import './css/inventory/InventoryView.css';
import './css/inventory/InventoryAnimals.css';
import './css/livecam/LivecamView.css';
import './css/inventory/InventoryFurniByRoom.css';
import './css/inventory/InventoryPrefixes.css';
import './css/inventory/InventoryBadges.css';
import './css/inventory/InventoryFilters.css';
import './css/inventory/InventoryWiredTrade.css';

import './css/layout/LayoutTrophy.css';

import './css/octanecard/OctaneCardView.css';
import './css/achievements/AchievementsView.css';

import './css/notification/NotificationCenterView.css';
import './css/notification/HotelAlertToast.css';
import './css/notification/CaptionNotification.css';
import './css/notification/AlertActions.css';

import './css/purse/PurseView.css';
import './css/quests/QuestsView.css';
import './css/quests/RewardTrackView.css';
import './css/quests/SeasonalCalendarView.css';
import './css/radio/RadioView.css';

import './css/room/InfoStand.css';
import './css/room/NavigatorRoomInfo.css';
import './css/room/NavigatorRoomSettings.css';
import './css/room/RoomWidgets.css';
import './css/room/RentableSpaceWidget.css';
import './css/room/Poll.css';
import './css/room/Chooser.css';
import './css/room/WiredVariableFx.css';
import './css/room/WiredUI.css';
import './css/room/WiredContextMenu.css';
import './css/room/WiredCinematic.css';
import './css/room/WiredLeaderboard.css';
import './css/room/WiredLabel.css';
import './css/room/WiredContract.css';

import './css/slider.css';

import './css/toolbar/ToolBar.css';
import './css/user-profile/UserProfileView.css';
import './css/user-settings/UserSettingsView.css';

import './css/vault/VaultView.css';
import './css/widgets/FurnitureWidgets.css';
import './css/WiredView.css';
import './css/wired/WiredMessageEditor.css';
import './css/wired/WiredTraxSound.css';
import './css/wired-tools/WiredTable.css';
import './css/camera/CameraWidget.css';
import './css/catalog/CatalogGiftView.css';
import './css/catalog/MarketplacePostOfferView.css';
import './css/catalog/MarketplaceTokenDialogs.css';
import './css/catalog/VipBenefitsView.css';
import './css/room/VipRequired.css';
import './css/room/RespectFailed.css';
import './css/room/RoomStats.css';
import './css/notification/ErrorPopup.css';
import './css/catalog/CursedDragonAdoption.css';
import './css/first-login/FirstLoginSetup.css';
import './css/catalog/SpecialItemsDisplay.css';
import './css/catalog/CatalogAirText.css';
import './css/collectibles/Collectibles.css';
import './css/room/VimeoDisplay.css';
import './css/navigator/NavigatorView.css';
import './css/navigator/RaidProtection.css';
// After the window and toolbar styles, so the phone layout's rules win over the ones they adapt.
import './css/handheld/HandheldTokens.css';
import './css/handheld/Handheld.css';
import './css/handheld/HandheldSheet.css';
import './css/handheld/HandheldCatalog.css';
import './css/handheld/HandheldInventory.css';
import './css/handheld/HandheldLooks.css';
import './css/handheld/HandheldNavigator.css';
import './css/handheld/HandheldSocial.css';
import './css/handheld/HandheldProfile.css';
import './css/handheld/HandheldRewardTrack.css';
import './css/handheld/HandheldSettings.css';
import './css/handheld/HandheldBadgeCreator.css';
import './css/handheld/HandheldTalent.css';
import './css/handheld/HandheldForum.css';
import './css/handheld/HandheldProgress.css';
import './css/handheld/HandheldFrames.css';
import './css/handheld/HandheldRoomHud.css';
import './css/handheld/HandheldHud.css';
import './css/handheld/HandheldChat.css';
import './css/handheld/HandheldDrawer.css';
import './css/handheld/HandheldDialogs.css';
import './css/handheld/HandheldWindows.css';
import './css/handheld/HandheldFloorplan.css';
import './css/handheld/HandheldCamera.css';
import './css/handheld/HandheldHotelView.css';
import './css/handheld/HandheldCollectibles.css';
import './css/handheld/HandheldWiredTools.css';
import './css/handheld/HandheldAchievements.css';
import './css/handheld/HandheldMentions.css';
import './css/handheld/HandheldBuildHeight.css';
import './css/handheld/HandheldHousekeeping.css';
import './css/handheld/HandheldModTools.css';
import './css/handheld/HandheldFortuneWheel.css';
import './css/handheld/HandheldChatHistory.css';
import './css/handheld/HandheldRoomSettings.css';
import './css/handheld/HandheldInventoryDialogs.css';
import './css/handheld/HandheldShopDialogs.css';
import './css/handheld/HandheldRoomExtras.css';
import './css/handheld/HandheldHelp.css';
import './css/handheld/HandheldWiredEditor.css';
import './css/handheld/HandheldFurniWidgets.css';
import './css/handheld/HandheldFurniDialogs.css';
import './css/handheld/HandheldGroups.css';
import './css/handheld/HandheldLeftovers.css';
import './css/handheld/HandheldOnboarding.css';
import './css/handheld/HandheldClub.css';
import './css/handheld/HandheldPlayerWidgets.css';
import './css/handheld/HandheldRoomTools.css';
import './css/handheld/HandheldStaffTools.css';
import './css/handheld/HandheldAbout.css';
import './css/handheld/HandheldSnowWar.css';
import './css/handheld/HandheldWiredUI.css';
import './css/common/ClassicScrollbar.css';

document.documentElement.classList.add('has-classic-scrollbar');

// Mounted by bootstrap once the configuration is in; importing this module only loads the UI.
export const mountApp = (): void => {
    // The phone layout is decided before the first paint, so a phone never flashes the desktop layout.
    startHandheldWatcher();

    createRoot(document.getElementById('root')).render(
        <StrictMode>
            <QueryClientProvider client={queryClient}>
                <ErrorBoundary
                    fallbackRender={({ error }) => (
                        <LoadingView
                            isError={true}
                            message={`Something went wrong.\n${(error as Error)?.message ?? 'Unknown error'}`}
                            homeUrl={`${window.location.origin}/`}
                        />
                    )}
                >
                    <App />
                </ErrorBoundary>
            </QueryClientProvider>
        </StrictMode>
    );
};
