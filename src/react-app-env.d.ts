declare module '*.png' {
    const src: string;
    export default src;
}

declare module '*.gif' {
    const src: string;
    export default src;
}

declare module '*.jpg' {
    const src: string;
    export default src;
}

declare module '*.jpeg' {
    const src: string;
    export default src;
}

declare module '*.svg' {
    const src: string;
    export default src;
}

declare module '*.webp' {
    const src: string;
    export default src;
}

declare module '*.css';

interface Window {
    OctaneConfig?: Record<string, unknown>;
    OctaneSecureApiUrl?: string;
    OctaneClientMode?: import('./secure-assets').OctaneClientMode;
    OctanePlugins?: import('./components/plugins/OctanePluginApi').IOctanePluginApi;
    // Aliases for external scripts written against the old Nitro globals.
    NitroConfig?: Record<string, unknown>;
    NitroSecureApiUrl?: string;
    NitroClientMode?: import('./secure-assets').OctaneClientMode;
    NitroPlugins?: import('./components/plugins/OctanePluginApi').IOctanePluginApi;
    // Written by asset-loader.js before the bundle runs, then by the boot and the secure fetch.
    __octaneLoaderBase?: string;
    __octaneClientMode?: Partial<import('./secure-assets').OctaneClientMode>;
    __octaneBootDebug?: string;
    __octaneSecureDebug?: string;
    __octaneSecureDebugLog?: string[];
    // The AdSense queue: its script replaces the array with its own object.
    adsbygoogle?: unknown[];
}

interface ImportMeta {
    glob: (pattern: string, options?: { eager?: boolean; import?: string }) => Record<string, string>;
}
