/* @vitest-environment jsdom */

import type { HabboGroupEntryData } from '@octane/renderer';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroupsContainerView } from './GroupsContainerView';

const createLinkEvent = vi.hoisted(() => vi.fn());
const sent = vi.hoisted(() => ({ ids: [] as number[] }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    CreateLinkEvent: createLinkEvent,
    GroupInformationComposer: class {
        constructor(public groupId: number) {}
    }
}));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    SendMessageComposer: (composer: { groupId?: number }) => {
        if (typeof composer?.groupId === 'number') sent.ids.push(composer.groupId);
    }
}));
vi.mock('../../common', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    LayoutBadgeImageView: () => <i />
}));
vi.mock('../groups/views/GroupInformationView', () => ({ GroupInformationView: () => null }));

describe('GroupsContainerView without groups', () => {
    afterEach(() => {
        cleanup();
        createLinkEvent.mockClear();
    });

    it('tells the user they have no group and opens the group rooms', () => {
        render(<GroupsContainerView itsMe groups={[]} onLeaveGroup={() => undefined} />);

        expect(screen.getByText('You are not a member of any group yet.')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'View groups' }));

        expect(createLinkEvent).toHaveBeenCalledWith('navigator/search/hotel_view/group:');
    });

    it('words the caption for another user and shows the bundled group picture', () => {
        const { container } = render(<GroupsContainerView itsMe={false} groups={[]} onLeaveGroup={() => undefined} />);

        expect(screen.getByText('This user is not a member of any group.')).toBeInTheDocument();
        expect(container.querySelector('.octane-extended-profile-no-groups__picture')).toHaveAttribute('src', expect.stringContaining('ext_profile_grouppic'));
    });
});

describe('GroupsContainerView with groups', () => {
    afterEach(() => {
        cleanup();
        sent.ids = [];
    });

    const group = (groupId: number) => ({ groupId, badgeCode: 'b0', favourite: false }) as unknown as HabboGroupEntryData;

    it('keeps the open group when the profile sends the same groups again', () => {
        const { container, rerender } = render(<GroupsContainerView itsMe groups={[group(1), group(2), group(3)]} onLeaveGroup={() => undefined} />);
        const tiles = () => container.querySelectorAll('.octane-extended-profile-groups__item');

        fireEvent.click(tiles()[2]);
        // The favourite toggle answers with the profile again: a new list with the same groups.
        rerender(<GroupsContainerView itsMe groups={[group(1), group(2), group(3)]} onLeaveGroup={() => undefined} />);

        expect(tiles()[2].className).toContain('active');
        expect(sent.ids.at(-1)).toBe(3);
    });

    it('falls back to the first group when the open one is gone', () => {
        const { container, rerender } = render(<GroupsContainerView itsMe groups={[group(1), group(2)]} onLeaveGroup={() => undefined} />);

        fireEvent.click(container.querySelectorAll('.octane-extended-profile-groups__item')[1]);
        rerender(<GroupsContainerView itsMe groups={[group(1), group(4)]} onLeaveGroup={() => undefined} />);

        expect(sent.ids.at(-1)).toBe(1);
    });
});
