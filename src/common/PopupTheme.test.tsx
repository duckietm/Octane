import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PopupThemeContext } from './PopupTheme';
import { Select } from './Select';

const openList = () => {
    fireEvent.click(screen.getByRole('combobox', { name: 'Colour' }));

    return document.querySelector('.octane-select-popup') as HTMLElement;
};

const list = (
    <Select aria-label="Colour" value="a" onChange={() => undefined}>
        <option value="a">Test 1</option>
        <option value="b">Test 2</option>
    </Select>
);

describe('the colours of a list opened from a themed window', () => {
    afterEach(cleanup);

    it('hands the class and variables of the window to the opened list', () => {
        const theme = { className: 'octane-wired--theme-rose', style: { '--wired-theme-field': '#fffdfe' } as object };

        render(<PopupThemeContext value={theme}>{list}</PopupThemeContext>);

        const popup = openList();

        expect(popup).toHaveClass('octane-popup--themed', 'octane-wired--theme-rose');
        expect(popup.style.getPropertyValue('--wired-theme-field')).toBe('#fffdfe');
    });

    it('stays as it was outside one', () => {
        render(list);
        expect(openList()).not.toHaveClass('octane-popup--themed');
    });
});
