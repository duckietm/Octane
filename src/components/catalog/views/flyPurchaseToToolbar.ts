import { GetEventDispatcher, OctaneToolbarAnimateIconEvent, ToolbarIconEnum } from '@octane/renderer';

/** The address of the picture drawn in this box: an image, a canvas or a background. */
const pictureUrl = (element: Element): string | null => {
    if (element instanceof HTMLImageElement) return element.src || null;

    if (element instanceof HTMLCanvasElement) {
        try {
            return element.toDataURL();
        } catch {
            return null;
        }
    }

    return /url\(["']?(.*?)["']?\)/.exec(getComputedStyle(element).backgroundImage)?.[1] || null;
};

/** AIR HabboToolbar.createTransitionToIcon: sends the picture of a bought product from its dialog to a toolbar icon. */
export const flyPurchaseToToolbar = (preview: Element | null, isEffect: boolean): void => {
    if (!preview) return;

    for (const element of [...preview.querySelectorAll('*')]) {
        const url = pictureUrl(element);

        if (!url) continue;

        const image = new Image();
        const bounds = element.getBoundingClientRect();
        const event = new OctaneToolbarAnimateIconEvent(image, bounds.x, bounds.y);

        image.src = url;
        event.iconName = isEffect ? ToolbarIconEnum.ME_MENU : ToolbarIconEnum.INVENTORY;
        GetEventDispatcher().dispatchEvent(event);

        return;
    }
};
