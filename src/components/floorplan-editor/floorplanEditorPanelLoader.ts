import { lazyPanel } from '../../common/lazyPanel';

/**
 * The floor plan editor's window, reducer and live preview. Only a room owner ever opens it, so it
 * is downloaded on the first open - and started earlier, on intent, by whoever offers the entry.
 */
export const { Panel: FloorplanEditorPanel, prefetch: prefetchFloorplanEditor } = lazyPanel(() =>
    import('./FloorplanEditorPanel').then((module) => ({ default: module.FloorplanEditorPanel }))
);
