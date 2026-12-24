import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WIRED_FX_CATEGORY } from '../../../../api';
import { chooseHierarchicalOption } from '../../../../test-utils/chooseHierarchicalOption';
import { selectOption } from '../../../../test-utils/selectOption';

const setIntParams = vi.fn();
const setStringParam = vi.fn();
/** Our former sixteen-param order, as the official 23-int layout the box now sends and saves (plus update mask and renderer). */
const official = (l: number[], updateMask = 0, renderer = 0) => {
    const holder = l[0] === 1 ? 0 : 1;
    const word = (value: number) => (value < 0 ? -1 : 0);

    return [
        holder,
        l[1],
        l[2],
        updateMask,
        0,
        l[3],
        l[4],
        l[5],
        l[6],
        renderer,
        word(l[8]),
        l[8],
        word(l[9]),
        l[9],
        l[10],
        l[11],
        l[12] === 1 ? -10 : holder,
        l[13] === 1 ? -10 : holder,
        word(l[14]),
        l[14],
        l[7],
        l[15],
        0
    ];
};

let trigger: { stringData: string; intData: number[] } | null = null;
let baseProps: { save: () => void; validate?: () => boolean } | null = null;

const localized: string[] = [];

vi.mock('../../../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../../../api')>();

    return {
        ...actual,
        localizeWithFallback: (...args: Parameters<typeof actual.localizeWithFallback>) => {
            localized.push(args[0]);

            return actual.localizeWithFallback(...args);
        }
    };
});

vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger, setIntParams, setStringParam }),
    useWiredTools: () => ({
        userVariableDefinitions: [{ itemId: 300, name: 'max_hp', availability: 0, hasValue: true }],
        furniVariableDefinitions: [],
        roomVariableDefinitions: [{ itemId: 500, name: 'boss_max', availability: 0, hasValue: true }]
    })
}));

vi.mock('../../../../common', () => ({
    Text: ({ children }: PropsWithChildren) => <span>{children}</span>
}));

vi.mock('./WiredExtraBaseView', () => ({
    WiredExtraBaseView: (props: PropsWithChildren<{ save: () => void; validate?: () => boolean; headerOption?: ReactNode }>) => {
        baseProps = { save: props.save, validate: props.validate };
        return (
            <div>
                {props.headerOption}
                {props.children}
            </div>
        );
    }
}));

// jsdom has no canvas; the preview's own drawing is covered by WiredVariableFxPreview.test.ts.
vi.mock('./WiredVariableFxPreview', () => ({
    WiredVariableFxPreview: () => <div data-testid="fx-preview" />
}));

vi.mock('../WiredVariablePicker', () => ({
    WiredVariablePicker: (props: {
        entries: { token: string; children?: { token: string }[] }[];
        selectedToken: string;
        onSelect: (entry: { token: string }) => void;
        recentScope: string;
    }) => (
        <div data-testid={`picker-${props.recentScope}`} data-selected={props.selectedToken}>
            {props.entries
                .flatMap((entry) => (entry.children?.length ? entry.children : [entry]))
                .map((entry) => (
                    <button key={entry.token} type="button" onClick={() => props.onSelect(entry)}>
                        {entry.token}
                    </button>
                ))}
        </div>
    )
}));

import { WiredExtraVariableFxView } from './WiredExtraVariableFxView';

describe('WiredExtraVariableFxView', () => {
    afterEach(cleanup);

    beforeEach(() => {
        setIntParams.mockClear();
        setStringParam.mockClear();
        baseProps = null;
        trigger = { stringData: '', intData: [] };
    });

    it("saves the defaults as the official params and four empty tokens, with the style's own default colour", () => {
        render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.PROGRESS_BAR} />);

        baseProps.save();

        // AIR's classic bar starts green (colour id 1) at medium width.
        expect(setIntParams).toHaveBeenCalledWith(official([0, 2, 0, 3000, 0, 1, 2, 0, 0, 100, 0, 0, 0, 0, 0, 0], 7));
        expect(setStringParam).toHaveBeenCalledWith('\t\t\t');
    });

    it('shows what the box stored and writes edits back in wire order', () => {
        trigger = { stringData: 'custom:300\t\t\t', intData: official([0, 1, 1, 2500, 1, 3, 3, 4, 10, 250, 1, 0, 0, 0, 0, 0]) };

        render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.PROGRESS_BAR} />);

        expect((screen.getByTestId('fx-min') as HTMLInputElement).value).toBe('10');
        expect((screen.getByTestId('fx-max') as HTMLInputElement).value).toBe('250');
        expect(screen.getByTestId('fx-segments')).toHaveTextContent('4');
        expect(screen.getByTestId('picker-variable-fx-override-min').getAttribute('data-selected')).toBe('custom:300');

        fireEvent.change(screen.getByTestId('fx-max'), { target: { value: '300' } });
        fireEvent.change(screen.getByTestId('fx-show-duration'), { target: { value: '99999' } });
        baseProps.save();

        // Style 1 is the block bar, so the renderer goes out as the block (2).
        expect(setIntParams).toHaveBeenCalledWith(official([0, 1, 1, 20000, 1, 3, 3, 4, 10, 300, 1, 0, 0, 0, 0, 0], 0, 2));
        expect(setStringParam).toHaveBeenCalledWith('custom:300\t\t\t');
    });

    it('refuses a maximum that is not above the minimum, except where there is no range', () => {
        render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.HEALTH_POINTS} />);

        fireEvent.change(screen.getByTestId('fx-max'), { target: { value: '0' } });

        let valid = true;
        act(() => {
            valid = baseProps.validate();
        });
        expect(valid).toBe(false);
        expect(screen.getByText('The maximum has to be above the minimum.')).toBeTruthy();
        cleanup();

        render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.NUMBER_DISPLAY} />);

        expect(screen.queryByTestId('fx-max')).toBeNull();
        expect(baseProps.validate()).toBe(true);
    });

    it('offers only user-made variables for the audience and the room ones for a room-wide override', () => {
        trigger = { stringData: '', intData: official([0, 4, 0, 3000, 0, -1, 2, 0, 0, 100, 0, 1, 0, 1, 0, 0]) };

        render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.STATUS_BAR} />);

        const audience = screen.getByTestId('picker-variable-fx-audience');
        expect(audience.textContent).toBe('custom:300');
        fireEvent.click(audience.querySelector('button'));
        fireEvent.change(screen.getByTestId('fx-audience-value'), { target: { value: '5' } });

        const overrideMax = screen.getByTestId('picker-variable-fx-override-max');
        expect(overrideMax.textContent).toBe('custom:500');
        fireEvent.click(overrideMax.querySelector('button'));

        baseProps.save();

        expect(setIntParams).toHaveBeenCalledWith(official([0, 4, 0, 3000, 0, -1, 2, 0, 0, 100, 0, 1, 0, 1, 5, 0], 0, 2));
        expect(setStringParam).toHaveBeenCalledWith('\tcustom:500\tcustom:300\t');
    });

    it("writes AIR's update mask, hover, status bar renderer and stack order", () => {
        trigger = { stringData: '', intData: official([0, 2, 1, 3000, 0, -1, 2, 0, 0, 100, 0, 0, 0, 0, 0, 0], 2) };

        render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.STATUS_BAR} />);

        fireEvent.click(screen.getByText('Variable decreased'));
        fireEvent.click(screen.getByTestId('fx-mouse-hover'));
        selectOption(screen.getAllByRole('combobox').find((select) => select.textContent === '2') as HTMLElement, '3');
        fireEvent.change(screen.getByTestId('fx-stack-order'), { target: { value: '-2' } });
        baseProps.save();

        const params = setIntParams.mock.calls[0][0] as number[];
        expect(params[3]).toBe(6);
        expect(params[4]).toBe(1);
        expect(params[9]).toBe(3);
        expect(params[22]).toBe(-2);
    });

    it('only shows the icon picker where the server reads one', () => {
        const { unmount } = render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.BOSS_BAR} />);
        chooseHierarchicalOption(screen.getByTestId('fx-icon'), 'misc skull');
        baseProps.save();
        expect(setStringParam).toHaveBeenCalledWith('\t\t\tmisc_skull');
        expect(screen.getByTestId('fx-icon')).toHaveTextContent('misc skull');

        // A campaign icon sits in its campaign's column and shows with its path.
        chooseHierarchicalOption(screen.getByTestId('fx-icon'), '(Christmas 2026)', 'santahat');
        baseProps.save();
        expect(setStringParam).toHaveBeenLastCalledWith('\t\t\txmas26.santahat');
        expect(screen.getByTestId('fx-icon')).toHaveTextContent('(Christmas 2026) > santahat');

        // So does the campaign's boss bar in the style menu.
        chooseHierarchicalOption(screen.getByTestId('fx-style'), '(Christmas 2026)', 'Snowman boss bar');
        expect(screen.getByTestId('fx-style')).toHaveTextContent('(Christmas 2026) > Snowman boss bar');
        unmount();

        render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.PROGRESS_BAR} />);
        expect(screen.queryByTestId('fx-icon')).toBeNull();
    });

    it("lays the box out as AIR's: preview, configurations and the user / furni switch", () => {
        render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.NUMBER_DISPLAY} />);

        expect(screen.getByTestId('fx-preview')).toBeTruthy();
        expect(screen.getByText('Configurations:')).toBeTruthy();
        // No icon yet: its alignment does not apply.
        expect(screen.getByText('Not applicable')).toBeTruthy();

        fireEvent.click(screen.getByTestId('fx-source-1'));
        baseProps.save();

        // The official target for a furni fx is 0.
        expect((setIntParams.mock.calls[0][0] as number[])[0]).toBe(0);
    });

    it("names a level's bar by the renderer texts", () => {
        const { container } = render(<WiredExtraVariableFxView category={WIRED_FX_CATEGORY.LEVELLING_PROGRESS} />);

        expect(localized).toEqual(
            expect.arrayContaining([
                'wiredfurni.params.variablefx.renderer.2',
                'wiredfurni.params.variablefx.renderer.3',
                'wiredfurni.params.variablefx.renderer.4'
            ])
        );
        expect(container).not.toBeEmptyDOMElement();
    });
});
