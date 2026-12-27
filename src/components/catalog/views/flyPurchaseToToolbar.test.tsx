/* @vitest-environment jsdom */
import { type OctaneToolbarAnimateIconEvent, ToolbarIconEnum } from '@octane/renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockEventDispatcher } from '../../../octane-renderer.mock';
import { flyPurchaseToToolbar } from './flyPurchaseToToolbar';

const preview = (html: string) => {
    const element = document.createElement('div');

    element.innerHTML = html;
    document.body.append(element);

    return element;
};

describe('the picture of a bought product on its way to the toolbar', () => {
    afterEach(() => {
        document.body.replaceChildren();
        vi.restoreAllMocks();
    });

    it.each([
        ['an image', '<img src="https://test.local/chair.png">'],
        ['a background', '<div style="background-image: url(https://test.local/chair.png)"></div>']
    ])('flies %s to the inventory', (_kind, html) => {
        const dispatch = vi.spyOn(mockEventDispatcher, 'dispatchEvent');

        flyPurchaseToToolbar(preview(html), false);

        const event = dispatch.mock.calls[0][0] as OctaneToolbarAnimateIconEvent;

        expect(event.image.src).toBe('https://test.local/chair.png');
        expect(event.iconName).toBe(ToolbarIconEnum.INVENTORY);
    });

    it('flies an effect to the Me menu', () => {
        const dispatch = vi.spyOn(mockEventDispatcher, 'dispatchEvent');

        flyPurchaseToToolbar(preview('<img src="https://test.local/fx.png">'), true);

        expect((dispatch.mock.calls[0][0] as OctaneToolbarAnimateIconEvent).iconName).toBe(ToolbarIconEnum.ME_MENU);
    });

    it('does nothing without a picture', () => {
        const dispatch = vi.spyOn(mockEventDispatcher, 'dispatchEvent');

        flyPurchaseToToolbar(preview('<span>text</span>'), false);
        flyPurchaseToToolbar(null, false);

        expect(dispatch).not.toHaveBeenCalled();
    });
});
