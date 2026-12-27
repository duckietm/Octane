import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const stub = vi.hoisted(() => (name: string) => () => <div data-testid={name} />);

vi.mock('../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));
vi.mock('../catalog/views/targeted-offer/OfferView', () => ({ OfferView: stub('offer') }));
vi.mock('../groups/views/GroupRoomInformationView', () => ({ GroupRoomInformationView: stub('group') }));
vi.mock('../notification-center/NotificationCenterView', () => ({ NotificationCenterView: stub('notifications') }));
vi.mock('../purse/PurseView', () => ({ PurseView: stub('purse') }));
vi.mock('../purse/views/PurseNoticesView', () => ({ PurseNoticesView: stub('notices') }));
vi.mock('../room/widgets/mysterybox/MysteryBoxExtensionView', () => ({ MysteryBoxExtensionView: stub('mysterybox') }));
vi.mock('../room/widgets/room-promotes/RoomPromotesWidgetView', () => ({ RoomPromotesWidgetView: stub('promotes') }));

import { useWiredCinematicStore } from '../../hooks/wired/wiredCinematicStore';
import { RightSideView } from './RightSideView';

const WIDGETS = ['notices', 'group', 'mysterybox', 'offer', 'promotes'];

describe('RightSideView', () => {
    afterEach(() => {
        cleanup();
        act(() => useWiredCinematicStore.getState().reset());
    });

    it('hides the widgets while a wired cinematic controls the camera and brings the same ones back', () => {
        render(<RightSideView />);

        const group = screen.getByTestId('group');

        act(() => useWiredCinematicStore.setState({ controlled: true }));

        for (const widget of WIDGETS) expect(screen.getByTestId(widget).closest('.hidden')).not.toBeNull();

        expect(screen.getByTestId('purse').closest('.hidden')).toBeNull();
        expect(screen.getByTestId('notifications').closest('.hidden')).toBeNull();

        act(() => useWiredCinematicStore.setState({ controlled: false }));

        expect(screen.getByTestId('group')).toBe(group);
        for (const widget of WIDGETS) expect(screen.getByTestId(widget).closest('.hidden')).toBeNull();
    });
});
