import type { FC } from 'react';
import { useWired } from '../../../hooks';
import { hasWiredAdvancedSources, WiredAdvancedSourceRows } from './WiredAdvancedSourceRows';

export { hasWiredAdvancedSources };

/** AIR furniSelectionTitle of the six Wired UI boxes: "Select a WIRED window:". */
export const WIRED_UI_FURNI_SOURCE_TITLE = 'wiredfurni.params.sources.furni.title.wired_ui';

/**
 * The advanced section of the Wired UI boxes: the furni and user sources the server allows for the box, the furni rows
 * titled for the window furni. Nothing when the server sends no sources.
 */
export const WiredUISourceRows: FC<{}> = () => {
    const { trigger = null } = useWired('trigger');

    if (!hasWiredAdvancedSources(trigger)) return null;

    const furniSlots = trigger?.inputSourcesConf?.furniAllowed?.length ?? 0;
    const furniTitles = Object.fromEntries(Array.from({ length: furniSlots }, (_, slot) => [slot, WIRED_UI_FURNI_SOURCE_TITLE]));

    return <WiredAdvancedSourceRows furniTitles={furniTitles} />;
};
