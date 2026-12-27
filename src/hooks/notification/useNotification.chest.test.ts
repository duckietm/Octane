/* @vitest-environment jsdom */
import { GetLocalizationManager } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SanitizeHtml } from '../../api';
import { chestNotificationText, getChestNotification } from '../../api/notification/ChestNotification';

describe('chest notification text', () => {
    // The real manager replaces each %parameter% with its value, as the hotel texts do.
    beforeEach(() => {
        vi.mocked(GetLocalizationManager).mockReturnValue({
            getValueWithParameters: (key: string, parameters: string[] = [], replacements: string[] = []) =>
                (parameters ?? []).reduce(
                    (text, parameter, index) => text.replace(`%${parameter}%`, replacements[index]),
                    key === 'chest.text' ? '%user_name% filled %chest_name%' : key
                )
        } as never);
    });

    it('keeps the chest and actor names as text in the HTML bubble', () => {
        const text = chestNotificationText('chest.text', '<a href="https://evil.example">Win</a>', '<img src=x>');
        const container = document.createElement('div');

        container.innerHTML = SanitizeHtml(text);

        expect(container.querySelector('a, img')).toBeNull();
        expect(container.textContent).toBe('<img src=x> filled <a href="https://evil.example">Win</a>');
    });

    it('names an unnamed chest with the fallback text', () => {
        expect(chestNotificationText('chest.text', '', 'someone')).toBe('someone filled wiredchests.notification.unnamed');
    });

    it('shows each reason with its own official icon and goes to the room of the chest', () => {
        const kinds = [0, 1, 2, 3, 4].map((reason) => getChestNotification(reason, 'Dune', 'Paul', 55));

        expect(kinds[1]).toMatchObject({ message: 'Paul donated to Dune', linkUrl: 'navigator/goto/55' });
        expect(kinds[1]?.iconUrl).toContain('icon_chest_donation');
        expect(kinds[4]?.iconUrl).toContain('icon_chest_wired_transaction');
        expect(new Set(kinds.map((kind) => kind?.iconUrl)).size).toBe(5);
    });

    it('links nowhere without a room, and shows nothing for an unknown reason', () => {
        expect(getChestNotification(0, 'Dune', '', 0)?.linkUrl).toBeNull();
        expect(getChestNotification(9, 'Dune', '', 55)).toBeNull();
    });
});
