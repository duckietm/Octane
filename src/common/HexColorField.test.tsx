/* @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HexColorField } from './HexColorField';

afterEach(cleanup);

const field = () => screen.getByRole('textbox', { name: 'Hex color' }) as HTMLInputElement;

describe('HexColorField', () => {
    it('shows the colour of the window and follows it', () => {
        const { rerender } = render(<HexColorField value={0x74f5f5} onChange={vi.fn()} />);

        expect(field().value).toBe('#74F5F5');

        rerender(<HexColorField value={0} onChange={vi.fn()} />);

        expect(field().value).toBe('#000000');
    });

    it('reports only whole colours and says when the text is not one', () => {
        const onChange = vi.fn();
        const onValidityChange = vi.fn();

        render(<HexColorField value={0} onChange={onChange} onValidityChange={onValidityChange} />);

        fireEvent.focus(field());
        fireEvent.change(field(), { target: { value: '#ff' } });

        expect(onChange).not.toHaveBeenCalled();
        expect(onValidityChange).toHaveBeenLastCalledWith(false);
        expect(field()).toHaveAttribute('aria-invalid', 'true');

        fireEvent.change(field(), { target: { value: 'ff8800' } });

        expect(onChange).toHaveBeenCalledWith(0xff8800);
        expect(onValidityChange).toHaveBeenLastCalledWith(true);
    });

    it('keeps what is being typed while the window colour changes, and tidies up on blur', () => {
        const { rerender } = render(<HexColorField value={0} onChange={vi.fn()} />);

        fireEvent.focus(field());
        fireEvent.change(field(), { target: { value: 'ff8800' } });
        // The window rounds the colour (the toner stores hue, saturation and lightness).
        rerender(<HexColorField value={0xff8801} onChange={vi.fn()} />);

        expect(field().value).toBe('ff8800');

        fireEvent.blur(field());

        expect(field().value).toBe('#FF8801');
    });
});
