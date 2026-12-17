import { describe, expect, it, vi } from 'vitest';
import { botChatLength, clampBotChatDelay, getBotChatMaxLength } from './botChat';

const config = vi.hoisted(() => ({ value: undefined as unknown }));

vi.mock('../octane/GetConfigurationValue', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => config.value ?? fallback
}));

describe('botChat', () => {
    it('counts only the characters of lines that are not empty', () => {
        expect(botChatLength('ab\r\rcde')).toBe(5);
        expect(botChatLength('ab\n\ncd\r\nef')).toBe(6);
        expect(botChatLength('')).toBe(0);
    });

    it('reads the budget from the configuration and falls back to 120', () => {
        config.value = undefined;
        expect(getBotChatMaxLength()).toBe(120);
        config.value = 200;
        expect(getBotChatMaxLength()).toBe(200);
        config.value = 'nonsense';
        expect(getBotChatMaxLength()).toBe(120);
        config.value = -4;
        expect(getBotChatMaxLength()).toBe(120);
        config.value = undefined;
    });

    it('clamps the delay to what the emulator keeps', () => {
        expect(clampBotChatDelay(Number.NaN)).toBe(7);
        expect(clampBotChatDelay(0)).toBe(7);
        expect(clampBotChatDelay(30)).toBe(30);
        expect(clampBotChatDelay(10_000_000)).toBe(604800);
    });
});
