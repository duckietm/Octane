import { lazyPanel } from '../../common/lazyPanel';

/**
 * The trax machine's window: the song list, the channel grid, the sample rack and the playback.
 * Only a player who composes ever opens it, so it arrives on the first open - started earlier, on
 * intent, by whoever offers the entry.
 */
export const { Panel: TraxEditorPanel, prefetch: prefetchTraxEditor } = lazyPanel(() =>
    import('./TraxEditorPanel').then((module) => ({ default: module.TraxEditorPanel }))
);
