import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NameChangePreviewView } from './NameChangePreviewView';

vi.mock('../../../../hooks/session/useSessionSnapshots', () => ({
    useUserDataSnapshot: () => ({ figure: 'hd-180-1', gender: 'M', userName: 'OldName' })
}));

vi.mock('../../../../common/layout/LayoutAvatarImageView', () => ({
    LayoutAvatarImageView: ({ figure }: { figure: string }) => <i data-testid="avatar">{figure}</i>
}));

afterEach(cleanup);

describe('NameChangePreviewView', () => {
    it('shows the own avatar with the picked name in a bubble', () => {
        render(<NameChangePreviewView name=" NewName " />);

        expect(screen.getByText('NewName')).toBeTruthy();
        expect(screen.getByTestId('avatar').textContent).toBe('hd-180-1');
    });

    it('shows the current name while the field is empty', () => {
        render(<NameChangePreviewView name="" />);

        expect(screen.getByText('OldName')).toBeTruthy();
    });
});
