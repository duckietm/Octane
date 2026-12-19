import { render } from '@testing-library/react';
import { type CSSProperties, type FC, useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { isRoomCovered } from '../../api/handheld/handheldRoomRendering';
import { useHandheldRoomCover } from './useHandheldRoomCover';

const Sheet: FC<{ fullScreen: boolean; style: CSSProperties }> = ({ fullScreen, style }) => {
    const ref = useRef<HTMLDivElement>(null);

    useHandheldRoomCover(ref, fullScreen);

    return <div ref={ref} style={style} />;
};

const OPAQUE: CSSProperties = { backgroundColor: 'rgb(14, 63, 82)' };

describe('useHandheldRoomCover', () => {
    it('covers the room while an opaque full-screen sheet is open, and uncovers it when it closes', () => {
        const view = render(<Sheet fullScreen style={OPAQUE} />);

        expect(isRoomCovered()).toBe(true);

        view.unmount();
        expect(isRoomCovered()).toBe(false);
    });

    it('follows the full-screen flag (placed, not put aside)', () => {
        const view = render(<Sheet fullScreen={false} style={OPAQUE} />);

        expect(isRoomCovered()).toBe(false);

        view.rerender(<Sheet fullScreen style={OPAQUE} />);
        expect(isRoomCovered()).toBe(true);

        view.rerender(<Sheet fullScreen={false} style={OPAQUE} />);
        expect(isRoomCovered()).toBe(false);

        view.unmount();
    });

    it('never covers through a see-through or hidden layer (the camera viewfinder, a dim card layer)', () => {
        const seeThrough = render(<Sheet fullScreen style={{ background: 'none' }} />);
        const dim = render(<Sheet fullScreen style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)' }} />);
        const hidden = render(<Sheet fullScreen style={{ ...OPAQUE, visibility: 'hidden' }} />);

        expect(isRoomCovered()).toBe(false);

        seeThrough.unmount();
        dim.unmount();
        hidden.unmount();
    });
});
