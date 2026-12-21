/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sent: { name: string; args: unknown[] }[] = [];
const wearClothingOnceBound = vi.fn();
let boundFurnitureNames: string[] = [];

vi.mock('@octane/renderer', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@octane/renderer')>();
    const composer = (name: string) =>
        class {
            public readonly name = name;
            public readonly args: unknown[];
            constructor(...args: unknown[]) {
                this.args = args;
            }
        };

    return {
        ...actual,
        RedeemItemClothingComposer: composer('RedeemItemClothingComposer'),
        UserFigureComposer: composer('UserFigureComposer'),
        GetSessionDataManager: () => ({ figure: 'hd-180-1', gender: 'M' }),
        GetAvatarRenderManager: () => Object.assign(actual.GetAvatarRenderManager(), { isValidFigureSetForGender: () => true })
    };
});

vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../api')>()),
    SendMessageComposer: (message: { name: string; args: unknown[] }) => sent.push(message),
    GetFurnitureDataForRoomObject: () => ({ className: 'clothing_nfttophat', customParams: '4972' }),
    BuildPurchasableClothingFigure: (figure: string, sets: number[]) => `${figure}.ha-${sets.join('-')}`,
    LocalizeText: (key: string) => key
}));

vi.mock('../../../../../hooks', () => ({
    useRoom: () => ({ roomSession: { roomId: 5 } }),
    useAvatarEditor: () => ({ boundFurnitureNames, wearClothingOnceBound })
}));

vi.mock('../../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));

import { PurchasableClothingConfirmView } from './PurchasableClothingConfirmView';

describe('PurchasableClothingConfirmView', () => {
    beforeEach(() => {
        sent.length = 0;
        wearClothingOnceBound.mockReset();
        boundFurnitureNames = [];
    });

    afterEach(cleanup);

    it('redeems the furni and leaves the look for the server to confirm', () => {
        const onClose = vi.fn();

        render(<PurchasableClothingConfirmView objectId={7} onClose={onClose} />);
        fireEvent.click(screen.getByRole('button', { name: 'useproduct.widget.bind_clothing' }));

        expect(sent.map((message) => message.name)).toEqual(['RedeemItemClothingComposer']);
        expect(sent[0].args).toEqual([7]);
        expect(wearClothingOnceBound).toHaveBeenCalledWith('clothing_nfttophat', 'hd-180-1.ha-4972', 'M');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('puts on clothing that is already bound without the dialog', () => {
        boundFurnitureNames = ['clothing_nfttophat'];
        const onClose = vi.fn();

        render(<PurchasableClothingConfirmView objectId={7} onClose={onClose} />);

        expect(screen.queryByRole('button', { name: 'useproduct.widget.bind_clothing' })).toBeNull();
        expect(sent.map((message) => message.name)).toEqual(['UserFigureComposer']);
        expect(sent[0].args).toEqual(['M', 'hd-180-1.ha-4972']);
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
