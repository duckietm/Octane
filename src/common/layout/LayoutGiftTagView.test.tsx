/* @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('./LayoutAvatarImageView', () => ({ LayoutAvatarImageView: () => <i /> }));

import { LayoutGiftTagView } from './LayoutGiftTagView';

afterEach(cleanup);

it('opens the sender from the picture and from the name', () => {
    const onSenderClick = vi.fn();

    render(<LayoutGiftTagView figure="hd-180-1" message="hi" userName="Henk" onSenderClick={onSenderClick} />);

    const buttons = screen.getAllByRole('button');

    expect(buttons).toHaveLength(2);
    for (const button of buttons) fireEvent.click(button);
    expect(onSenderClick).toHaveBeenCalledTimes(2);
});

it('stays a plain card in the gift wrapping preview', () => {
    render(<LayoutGiftTagView figure="hd-180-1" message="hi" userName="Henk" />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
});
