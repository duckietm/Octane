import { type ComponentType, lazy } from 'react';

/**
 * A panel whose body is downloaded the first time it is opened, paired with a prefetch the
 * opener can start on intent.
 *
 * `React.lazy` alone moves the bytes out of the initial bundle but pays for them at the click:
 * the window is not there for as long as the chunk takes to arrive, which reads as the panel
 * hesitating. Starting the same `import()` when the pointer enters the button that opens it
 * removes that wait - hover to click is hundreds of milliseconds, far longer than the fetch -
 * and costs nothing to anyone who never goes near the button.
 *
 * Both sides share one promise, so prefetching and rendering never download twice:
 *
 *     export const { Panel, prefetch } = lazyPanel(() => import('./FooPanel').then((m) => ({ default: m.FooPanel })));
 *
 * Put the call in a leaf module of its own, not in the view: the opener imports `prefetch` and
 * must not pull the view's own module graph along with it.
 */
export const lazyPanel = <P>(load: () => Promise<{ default: ComponentType<P> }>) => {
    let started: Promise<{ default: ComponentType<P> }> | null = null;
    const start = () => {
        started ??= load();

        return started;
    };

    return { Panel: lazy(start), prefetch: () => void start() } as const;
};

/**
 * The handlers that start a prefetch, to spread on whatever opens the panel. Pointer entering
 * covers the mouse, focus covers the keyboard, and touch start covers a tap - where the gap to
 * the click is shortest, but still a frame or two of head start.
 *
 * Every one of them calls the same memoised loader, so firing several is free.
 */
export const prefetchOnIntent = (prefetch: () => void) => ({
    onFocus: prefetch,
    onPointerEnter: prefetch,
    onTouchStart: prefetch
});
