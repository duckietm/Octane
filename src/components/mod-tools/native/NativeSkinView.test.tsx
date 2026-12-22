import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NativeSkin } from './NativeSkin';
import { NativeSkinView } from './NativeSkinView';

const requested: string[] = [];

class FailingImage {
    public onload: (() => void) | null = null;
    public onerror: (() => void) | null = null;

    public set src(url: string) {
        requested.push(url);
        queueMicrotask(() => this.onerror?.());
    }
}

const skin = {} as NativeSkin;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('NativeSkinView', () => {
    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
        requested.length = 0;
    });

    it('asks for an atlas again after it failed to load, and leaves no unhandled rejection', async () => {
        const unhandled = vi.fn();

        process.on('unhandledRejection', unhandled);
        vi.stubGlobal('Image', FailingImage);

        const first = render(<NativeSkinView skin={skin} layout="frame" atlas="missing-atlas.png" width={10} height={10} />);

        await flush();
        first.unmount();

        render(<NativeSkinView skin={skin} layout="frame" atlas="missing-atlas.png" width={10} height={10} />);
        await flush();

        process.off('unhandledRejection', unhandled);

        expect(requested).toEqual(['missing-atlas.png', 'missing-atlas.png']);
        expect(unhandled).not.toHaveBeenCalled();
    });
});
