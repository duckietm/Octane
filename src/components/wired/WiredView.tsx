import type { FC } from 'react';
import { lazy, Suspense } from 'react';
import { useWired } from '../../hooks';

// Every trigger, action, condition, selector, addon and variable layout is downloaded the first time a
// builder opens a wired furni. This view stays mounted for everyone so it keeps listening for the box
// being opened, but a player who never edits wired never pays for the editor.
const WiredPanel = lazy(() => import('./WiredPanel').then((module) => ({ default: module.WiredPanel })));

export const WiredView: FC<{}> = (props) => {
    const { trigger = null } = useWired('trigger');

    if (!trigger) return null;

    return (
        <Suspense fallback={null}>
            <WiredPanel trigger={trigger} />
        </Suspense>
    );
};
