/* @vitest-environment jsdom */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../common', async (importOriginal) => ({ ...(await importOriginal<object>()), LayoutAvatarImageView: () => null }));
vi.mock('../toolbar/ToolbarMeView', () => ({
    ToolbarMeView: ({ children }: { children?: React.ReactNode }) => (
        <div>
            <span className="icon-me-clothing" />
            {children}
        </div>
    )
}));
vi.mock('../toolbar/ToolbarNewAdditionsLabel', () => ({ ToolbarNewAdditionsLabel: () => null }));

import type React from 'react';
import { getHelpBubbleAnchors, HELP_BUBBLE_ICON_ENUM } from '../../api/nux/HelpBubbles';
import { HandheldPurseView } from '../purse/views/HandheldPurseView';
import { HandheldRoomChipView } from '../room/widgets/room-tools/HandheldRoomChipView';
import { HandheldToolbarView } from '../toolbar/HandheldToolbarView';

afterEach(cleanup);

/** The steps of the server's new user tour (UserNuxEvent.keys). */
const TOUR_STEPS = [
    'BOTTOM_BAR_RECEPTION',
    'BOTTOM_BAR_NAVIGATOR',
    'CHAT_INPUT',
    'CHAT_HISTORY_BUTTON',
    'MEMENU_CLOTHES',
    'BOTTOM_BAR_CATALOGUE',
    'CREDITS_BUTTON',
    'DUCKETS_BUTTON',
    'DIAMONDS_BUTTON',
    'FRIENDS_BAR_ALL_FRIENDS'
];

describe('the new user tour on a phone', () => {
    it('finds the element of every step in the phone HUD', () => {
        const action = { label: '', onClick: () => undefined };

        render(
            <>
                <HandheldToolbarView
                    extras={[{ key: 'hotel_view', icon: 'habbo', label: 'Hotel view', onClick: () => undefined }]}
                    figure={null}
                    friendRequestCount={0}
                    hasRoomChat
                    inventoryCount={0}
                    isInRoom
                    isMeOpen
                    meCount={0}
                    messengerUnreadCount={0}
                    setMeOpen={() => undefined}
                    unseenAchievementCount={0}
                    useGuideTool={false}
                    onMessenger={() => undefined}
                />
                <HandheldPurseView
                    balances={[-1, 0, 5].map((type) => ({ type, amount: 1, onClick: () => undefined }))}
                    club={null}
                    earnings={{ ...action, unseen: false }}
                    help={action}
                    logout={action}
                    settingsLabel=""
                    settingsRows={[]}
                    short={false}
                    onSettingsLink={() => undefined}
                />
                <div className="octane-handheld-room-chip">
                    <HandheldRoomChipView canLike={false} fallbackUserCount={1} liked={false} roomName="Room" users={[]} />
                </div>
            </>
        );

        for (const step of TOUR_STEPS) {
            const selectors = getHelpBubbleAnchors(HELP_BUBBLE_ICON_ENUM[step], true);

            expect(
                selectors.some((selector) => document.querySelector(selector)),
                step
            ).toBe(true);
        }

        expect(document.querySelector(getHelpBubbleAnchors('RECEPTION', true)[0])?.getAttribute('aria-label')).toBe('Hotel view');
    });
});
