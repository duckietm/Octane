import { cleanup, render, screen } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    setSourceTypes: vi.fn(),
    base: null as null | { requiresFurni: number; save: () => void }
}));

vi.mock('../../../../api', () => ({
    CreateLinkEvent: vi.fn(),
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0, STUFF_SELECTION_OPTION_BY_ID: 1 }
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger: { id: 1 }, setIntParams: mocks.setIntParams, setStringParam: mocks.setStringParam, setSourceTypes: mocks.setSourceTypes })
}));

vi.mock('../../../../common', () => ({
    Button: ({ children }: PropsWithChildren) => <button type="button">{children}</button>,
    Text: ({ children }: PropsWithChildren) => <span>{children}</span>
}));

vi.mock('../WiredAdvancedSourceRows', () => ({
    hasWiredAdvancedSources: () => true,
    WiredAdvancedSourceRows: ({ furniTitles }: { furniTitles: Record<number, string> }) => <div>{furniTitles[0]}</div>
}));

vi.mock('./WiredTriggerBaseView', () => ({
    WiredTriggerBaseView: (props: PropsWithChildren<{ requiresFurni: number; save: () => void; footer?: ReactNode }>) => {
        mocks.base = props;

        return (
            <div>
                {props.children}
                {props.footer}
            </div>
        );
    }
}));

import { WiredTriggerTransactionCompleteView } from './WiredTriggerTransactionCompleteView';
import { WiredTriggerTransactionFailView } from './WiredTriggerTransactionFailView';

describe('transaction triggers', () => {
    afterEach(cleanup);

    it.each([
        ['complete', WiredTriggerTransactionCompleteView],
        ['fail', WiredTriggerTransactionFailView]
    ])('%s: picks the contracts it listens to and saves them as the picked furni', (_name, View) => {
        mocks.setSourceTypes.mockClear();
        render(<View />);

        expect(mocks.base.requiresFurni).toBe(1);
        expect(screen.getByText('wiredfurni.params.sources.furni.title.contracts')).toBeTruthy();
        mocks.base.save();

        expect(mocks.setIntParams).toHaveBeenLastCalledWith([]);
        expect(mocks.setStringParam).toHaveBeenLastCalledWith('');
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [100], users: [] });
    });
});
