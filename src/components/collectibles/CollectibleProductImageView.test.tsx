/* @vitest-environment jsdom */

import type { CollectibleProductData } from '@octane/renderer';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GetAvatarRenderManager: () => ({
        isValidFigureSetForGender: (id: number) => id !== 99,
        getFigureStringWithFigureIds: (figure: string, gender: string, ids: number[]) => `${figure}+${gender}+${ids.join(',')}`
    })
}));
vi.mock('../../hooks/session/useSessionSnapshots', () => ({ useUserDataSnapshot: () => ({ figure: 'hd-1', gender: 'M', userName: 'Frank' }) }));
vi.mock('../../common', () => ({
    LayoutAvatarImageView: ({ figure }: { figure: string }) => <i data-testid="avatar">{figure}</i>,
    LayoutBadgeImageView: () => <i />,
    LayoutChatStyleImageView: ({ styleId }: { styleId: number }) => <i data-testid="style-icon">{styleId}</i>,
    LayoutFurniIconImageView: ({ productClassId }: { productClassId: number }) => <i data-testid="furni-icon">{productClassId}</i>,
    LayoutFurniImageView: ({ productClassId }: { productClassId: number }) => <i data-testid="furni">{productClassId}</i>,
    LayoutPetImageView: () => <i />
}));
vi.mock('./CollectibleEffectPreviewView', () => ({ CollectibleEffectPreviewView: ({ effect }: { effect: number }) => <i data-testid="effect">{effect}</i> }));

import { CollectibleProductImageView } from './CollectibleProductImageView';

const product = (productTypeId: number, itemTypeId: string, figureSetIds: number[] = []) =>
    ({ productCode: 'p', productTypeId, itemTypeId, figureSetIds, petFigure: '', rarity: '', score: 0, amount: 0 }) as unknown as CollectibleProductData;

afterEach(cleanup);

describe('CollectibleProductImageView', () => {
    it('puts an effect on the avatar', () => {
        render(<CollectibleProductImageView product={product(2, '12')} />);
        expect(screen.getByTestId('effect').textContent).toBe('12');
    });

    it('draws a chat style as a bubble with the own name, or the given one, and as its picture in a list', () => {
        const { container, rerender } = render(<CollectibleProductImageView product={product(9, '1006')} />);

        expect(container.querySelector('.bubble-1006 .username').textContent).toBe('Frank: ');
        rerender(<CollectibleProductImageView chatName="Evil Frank" product={product(9, '1006')} />);
        expect(container.querySelector('.bubble-1006 .username').textContent).toBe('Evil Frank: ');
        rerender(<CollectibleProductImageView icon product={product(9, '1006')} />);
        expect(screen.getByTestId('style-icon').textContent).toBe('1006');
    });

    it('puts clothing on the avatar without the sets of the other gender, and keeps the furni in a list', () => {
        const { rerender } = render(<CollectibleProductImageView product={product(11, '7', [5, 99])} />);

        expect(screen.getByTestId('avatar').textContent).toBe('hd-1+M+5');
        rerender(<CollectibleProductImageView icon product={product(11, '7', [5])} />);
        expect(screen.getByTestId('furni-icon').textContent).toBe('7');
    });
});
