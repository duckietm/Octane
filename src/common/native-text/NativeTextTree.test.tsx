import { cleanup, render, screen } from '@testing-library/react';
import type { FC, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NativeTextTree } from './NativeTextTree';
import { forceNativeTextEnabled } from './nativeTextEnabled';

vi.mock('./NativeLabel', () => ({
    NativeLabel: ({ text, stateKey }: { text: string; stateKey: string }) => (
        <span data-state={stateKey} data-testid="label">
            {text}
        </span>
    )
}));

const Box: FC<{ children: ReactNode }> = ({ children }) => <section>{children}</section>;
const Titled: FC<{ children: string }> = ({ children }) => <h2 title={children}>{children}</h2>;

describe('NativeTextTree', () => {
    afterEach(() => {
        cleanup();
        forceNativeTextEnabled(null);
    });

    it('labels every text-only element, inside components too, and keeps running text, form fields and component text', () => {
        forceNativeTextEnabled(true);

        render(
            <NativeTextTree>
                <div>
                    <label className="field">Gebruikersnaam</label>
                    <input defaultValue="value" />
                    <Box>
                        <a href="#x">Wachtwoord vergeten?</a>
                        {['Een', 'Twee'].map((item) => (
                            <span key={item}>{item}</span>
                        ))}
                    </Box>
                    <p>
                        Hallo <b>wereld</b>
                    </p>
                    <select defaultValue="nl">
                        <option value="nl">Nederlands</option>
                    </select>
                    <Titled>Nieuws</Titled>
                </div>
            </NativeTextTree>
        );

        expect(screen.getAllByTestId('label').map((node) => node.textContent)).toEqual(['Gebruikersnaam', 'Wachtwoord vergeten?', 'Een', 'Twee']);
        expect(screen.getByText('Gebruikersnaam')).toHaveAttribute('data-state', 'field|||');
        expect(screen.getByRole('option')).toHaveTextContent('Nederlands');
        expect(screen.getByRole('heading')).toHaveAttribute('title', 'Nieuws');
        expect(screen.getByRole('textbox')).toHaveValue('value');
    });

    it('returns the tree as it is while native text is off', () => {
        forceNativeTextEnabled(false);

        render(
            <NativeTextTree>
                <span>Inloggen</span>
            </NativeTextTree>
        );

        expect(screen.queryByTestId('label')).toBeNull();
        expect(screen.getByText('Inloggen')).toBeInTheDocument();
    });
});

describe('NativeTextTree child lists', () => {
    afterEach(() => {
        cleanup();
        forceNativeTextEnabled(null);
        vi.restoreAllMocks();
    });

    it('keeps the order and state of a rebuilt list and logs no key warning', () => {
        forceNativeTextEnabled(true);
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const menu = (signs: boolean) => (
            <NativeTextTree>
                <div data-testid="menu">
                    {!signs && <span>Dansen</span>}
                    {signs && (
                        <>
                            {[1, 2].map((sign) => (
                                <b key={sign}>{`Bord ${sign}`}</b>
                            ))}
                            <span>Terug</span>
                        </>
                    )}
                    <input data-testid="field" defaultValue="" />
                </div>
            </NativeTextTree>
        );
        const { rerender } = render(menu(false));
        const field = screen.getByTestId('field') as HTMLInputElement;

        field.value = 'typed';
        rerender(menu(true));

        expect(screen.getAllByTestId('label').map((node) => node.textContent)).toEqual(['Bord 1', 'Bord 2', 'Terug']);
        expect((screen.getByTestId('field') as HTMLInputElement).value).toBe('typed');
        expect(error).not.toHaveBeenCalled();
    });
});

describe('NativeTextTree keeps what it does not convert', () => {
    afterEach(() => {
        cleanup();
        forceNativeTextEnabled(null);
        vi.restoreAllMocks();
    });

    it('does not remount a sibling when the first text appears next to it', () => {
        forceNativeTextEnabled(true);
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        // Nothing to convert at first (as a catalogue page before an offer is chosen), then a text appears.
        const layout = (chosen: boolean) => (
            <NativeTextTree>
                <div>
                    <div>{chosen && <span>Prijs</span>}</div>
                    <div>
                        <input data-testid="grid" defaultValue="" />
                    </div>
                    {chosen && (
                        <div>
                            <span>Totaal</span>
                        </div>
                    )}
                </div>
            </NativeTextTree>
        );
        const { rerender } = render(layout(false));
        const grid = screen.getByTestId('grid') as HTMLInputElement;

        grid.value = 'scrolled';
        rerender(layout(true));

        expect(screen.getByTestId('grid')).toBe(grid);
        expect((screen.getByTestId('grid') as HTMLInputElement).value).toBe('scrolled');
        expect(screen.getAllByTestId('label').map((node) => node.textContent)).toEqual(['Prijs', 'Totaal']);

        rerender(layout(false));

        expect(screen.getByTestId('grid')).toBe(grid);
        expect(error).not.toHaveBeenCalled();
    });
});

describe('NativeTextTree labels beside text-less elements', () => {
    afterEach(() => {
        cleanup();
        forceNativeTextEnabled(null);
    });

    it('labels the text next to a checkbox or icon, and keeps running text with markup as browser text', () => {
        forceNativeTextEnabled(true);

        const Box: FC<{ checked?: boolean }> = () => <input readOnly type="checkbox" />;

        render(
            <NativeTextTree>
                <div>
                    <label>
                        <Box checked /> Onthoud mij
                    </label>
                    <span>
                        {12} <i className="icon" />
                    </span>
                    <p>
                        Hallo <b>wereld</b>
                    </p>
                </div>
            </NativeTextTree>
        );

        expect(screen.getAllByTestId('label').map((node) => node.textContent)).toEqual([' Onthoud mij', '12 ']);
        expect(screen.getByRole('checkbox')).toBeInTheDocument();
        expect(screen.getByText('wereld').tagName).toBe('B');
    });

    it('asks for no keys for several children of its own, and keeps their state when one before them comes or goes', () => {
        forceNativeTextEnabled(true);

        const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const Notices: FC<{ gift: boolean }> = ({ gift }) => (
            <NativeTextTree>
                {gift && <div>Cadeau</div>}
                <div>
                    <p>Beveiligd</p>
                    <input aria-label="field" defaultValue="" />
                </div>
            </NativeTextTree>
        );

        const view = render(<Notices gift={true} />);
        const field = screen.getByRole('textbox');

        view.rerender(<Notices gift={false} />);

        expect(screen.getByRole('textbox')).toBe(field);
        expect(screen.getAllByTestId('label').map((node) => node.textContent)).toEqual(['Beveiligd']);
        expect(errors).not.toHaveBeenCalled();
        errors.mockRestore();
    });
});
