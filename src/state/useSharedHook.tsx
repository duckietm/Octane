import { OctaneLogger } from '@octane/renderer';
import { type ReactNode, Suspense, useLayoutEffect, useSyncExternalStore } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { createStore, type StoreApi } from 'zustand/vanilla';

type SourceHook<T> = () => T;

interface SharedHookResource<T> {
    Host: () => null;
    ready: boolean;
    readyPromise: Promise<void>;
    /** Lets consumers through, with whatever the store holds. */
    markReady(): void;
    request(): void;
    store: StoreApi<T>;
}

const resources = new WeakMap<SourceHook<unknown>, SharedHookResource<unknown>>();
const requestedResources = new Set<SharedHookResource<unknown>>();
const registryListeners = new Set<() => void>();
let registryVersion = 0;
let notificationQueued = false;

const emitRegistryChange = () => {
    notificationQueued = false;
    registryVersion++;
    for (const listener of registryListeners) listener();
};

const queueRegistryChange = () => {
    if (notificationQueued) return;

    notificationQueued = true;
    queueMicrotask(emitRegistryChange);
};

const subscribeRegistry = (listener: () => void) => {
    registryListeners.add(listener);

    return () => registryListeners.delete(listener);
};

const getRegistrySnapshot = () => registryVersion;

/** A host renders nothing, so neither does a host that failed. */
const HostFallback = () => null;

const createSharedHookResource = <T,>(useSourceHook: SourceHook<T>): SharedHookResource<T> => {
    let resolveReady: () => void;
    const readyPromise = new Promise<void>((resolve) => {
        resolveReady = resolve;
    });
    const store = createStore<T>(() => ({}) as T);
    const resource: SharedHookResource<T> = {
        Host: null,
        ready: false,
        readyPromise,
        markReady: () => {
            if (resource.ready) return;

            resource.ready = true;
            resolveReady();
        },
        request: () => {
            if (requestedResources.has(resource as SharedHookResource<unknown>)) return;

            requestedResources.add(resource as SharedHookResource<unknown>);
            queueRegistryChange();
        },
        store
    };

    // biome-ignore lint/correctness/noComponentHookFactories: one host per source hook, built once and kept in `resources`.
    const SharedHookHost = () => {
        const snapshot = useSourceHook();

        useLayoutEffect(() => {
            store.setState(snapshot, true);
            resource.markReady();
        }, [snapshot]);

        return null;
    };
    resource.Host = SharedHookHost;

    return resource;
};

const getSharedHookResource = <T,>(useSourceHook: SourceHook<T>): SharedHookResource<T> => {
    let resource = resources.get(useSourceHook as SourceHook<unknown>) as SharedHookResource<T>;

    if (!resource) {
        resource = createSharedHookResource(useSourceHook);
        resources.set(useSourceHook as SourceHook<unknown>, resource as SharedHookResource<unknown>);
    }

    return resource;
};

/**
 * Register a shared source while its module is evaluated. The registry can
 * then mount the source before a feature consumes it, avoiding a full-app
 * Suspense fallback when that feature is opened for the first time.
 */
export const registerSharedHook = <T,>(useSourceHook: SourceHook<T>) => {
    getSharedHookResource(useSourceHook).request();
};

const selectAll = <T,>(state: T): T => state;

/**
 * The shared source's latest result, or the part of it `select` picks. Either way the consumer re-renders only when
 * what it reads changes (compared shallowly, one level deep): a filter that picks the actions does not re-render when
 * the source's state changes, and nobody re-renders when the source re-rendered without changing anything it returns.
 */
export function useSharedHook<T>(useSourceHook: SourceHook<T>): T;
export function useSharedHook<T, S>(useSourceHook: SourceHook<T>, select: (state: T) => S): S;
export function useSharedHook<T, S>(useSourceHook: SourceHook<T>, select?: (state: T) => S): S | T {
    const resource = getSharedHookResource(useSourceHook);

    resource.request();

    if (!resource.ready) throw resource.readyPromise;

    return useStore(resource.store, useShallow((select ?? selectAll) as (state: T) => S | T));
}

const pickFields = <T extends object, K extends keyof T>(state: T, keys: readonly K[]): Pick<T, K> => {
    const picked = {} as Pick<T, K>;

    for (const key of keys) picked[key] = state[key];

    return picked;
};

/**
 * `useSharedHook` for a source that returns an object: the fields named in `keys`, or the whole object when there are
 * none. The consumer re-renders only when one of the named fields changes.
 */
export const useSharedHookFields = <T extends object, K extends keyof T>(useSourceHook: SourceHook<T>, keys: readonly K[]): T | Pick<T, K> =>
    useSharedHook(useSourceHook, (state) => (keys.length ? pickFields(state, keys) : state));

/** A shared hook that hands out its whole source, or only the fields a caller names. */
export interface SharedFieldsHook<T extends object> {
    (): T;
    <K extends keyof T>(...keys: [K, ...K[]]): Pick<T, K>;
}

/**
 * The public hook of a shared source: `useFoo()` returns everything (and re-renders on every change of it),
 * `useFoo('a', 'b')` returns only those fields and re-renders only when one of them changes.
 */
export const createSharedFieldsHook = <T extends object>(useSourceHook: SourceHook<T>): SharedFieldsHook<T> => {
    // biome-ignore lint/correctness/noComponentHookFactories: the factory runs once at module scope and its result is the hook.
    function useSharedFields<K extends keyof T>(...keys: K[]): T | Pick<T, K> {
        return useSharedHookFields(useSourceHook, keys);
    }

    return useSharedFields as SharedFieldsHook<T>;
};

export const SharedHookRegistry = ({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) => {
    useSyncExternalStore(subscribeRegistry, getRegistrySnapshot, getRegistrySnapshot);

    return (
        <>
            {[...requestedResources].map((resource, index) => {
                const Host = resource.Host;

                return (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the set only grows, so a host keeps its position for the whole session.
                    <Suspense fallback={null} key={index}>
                        <ErrorBoundary
                            FallbackComponent={HostFallback}
                            onError={(error) => {
                                // A host that throws before its first layout effect never
                                // resolves readyPromise, and every consumer of that hook
                                // stays suspended - MainView sits on "Loading..." for the
                                // rest of the session. Let them through with the empty
                                // default snapshot instead.
                                OctaneLogger.error('[SharedHook] host crashed', error);
                                resource.markReady();
                            }}
                        >
                            <Host />
                        </ErrorBoundary>
                    </Suspense>
                );
            })}
            <Suspense fallback={fallback}>{children}</Suspense>
        </>
    );
};
