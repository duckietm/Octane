import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DraggableWindow, raiseCoveredWindow } from './DraggableWindow';

const windowOf = (key: string) => document.querySelector<HTMLElement>(`[data-window-key="${key}"]`);
const place = (key: string, left: number) =>
    vi.spyOn(windowOf(key), 'getBoundingClientRect').mockReturnValue({ left, right: left + 100, top: 0, bottom: 100 } as DOMRect);

beforeEach(() => {
    const container = document.createElement('div');

    container.id = 'draggable-windows-container';
    document.body.appendChild(container);
    render(
        <>
            <DraggableWindow uniqueKey="first" />
            <DraggableWindow uniqueKey="second" />
        </>
    );
});

afterEach(() => {
    cleanup();
    document.getElementById('draggable-windows-container')?.remove();
});

describe('raiseCoveredWindow', () => {
    it('raises a window another one lies over', () => {
        place('first', 0);
        place('second', 50);

        expect(raiseCoveredWindow('first')).toBe(true);
        expect(Number(windowOf('first').style.zIndex)).toBeGreaterThan(Number(windowOf('second').style.zIndex));
        expect(raiseCoveredWindow('first')).toBe(false);
    });

    it('leaves a window in full view, or one that is not open', () => {
        place('first', 0);
        place('second', 200);

        expect(raiseCoveredWindow('first')).toBe(false);
        expect(raiseCoveredWindow('third')).toBe(false);
    });
});
