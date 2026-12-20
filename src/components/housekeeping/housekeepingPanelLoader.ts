import { lazyPanel } from '../../common/lazyPanel';

/**
 * The housekeeping window and its tabs. Players never download them; an operator starts the
 * download by reaching for the toolbar entry, so the window is there on the click.
 */
export const { Panel: HousekeepingPanel, prefetch: prefetchHousekeeping } = lazyPanel(() =>
    import('./HousekeepingPanel').then((module) => ({ default: module.HousekeepingPanel }))
);
