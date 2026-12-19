import { describe, expect, it } from 'vitest';
import {
    buildWiredUIInputOptions,
    type IWiredUIWindowData,
    isValidWiredUIInputSelection,
    joinWiredUIInputSelection,
    normalizeWiredUIIdentifier,
    parseWiredUIInputSelection,
    toWiredUIWindowData,
    validateWiredUIConfiguration,
    WIRED_UI_TYPE,
    wiredUICutscenePage,
    wiredUIDialogLook,
    wiredUIFullInputName,
    wiredUIInputFinishesLocally,
    wiredUIInputHidesLocally,
    wiredUIInputLabel,
    wiredUIOptionInputName
} from './WiredUI';
import { WIRED_UI_SUPPORTED_KEYS } from './WiredUIKeyboard';

const draft = (patch: Partial<IWiredUIWindowData>): IWiredUIWindowData => toWiredUIWindowData({ furniId: 1, body: 'Hello', ...patch });
const validate = (patch: Partial<IWiredUIWindowData>) => validateWiredUIConfiguration(draft(patch), WIRED_UI_SUPPORTED_KEYS);

describe('Wired UI data', () => {
    it('copies window data with defaults, a confirmation always having two buttons', () => {
        const data = toWiredUIWindowData({ type: WIRED_UI_TYPE.CONFIRMATION });

        expect(data.hasSecondary).toBe(true);
        expect(data.keys).toEqual([37, 38, 39, 40, 32]);
        expect(toWiredUIWindowData({ type: WIRED_UI_TYPE.NOTIFICATION }).hasSecondary).toBe(false);
    });

    it('normalizes identifiers and window groups', () => {
        expect(normalizeWiredUIIdentifier('My Window-1!', 40)).toBe('my_window1');
        expect(normalizeWiredUIIdentifier('abcdef', 3)).toBe('abc');
    });

    it('builds input names', () => {
        expect(wiredUIFullInputName({ type: 0, identifier: '' }, 'primary')).toBe('notification.primary');
        expect(wiredUIFullInputName({ type: 1, identifier: '' }, 'close')).toBe('warning.close');
        expect(wiredUIFullInputName({ type: 2, identifier: '' }, 'secondary')).toBe('confirmation.secondary');
        expect(wiredUIFullInputName({ type: 3, identifier: '' }, 'key_a')).toBe('keyboard.key_a');
        expect(wiredUIFullInputName({ type: 5, identifier: 'q1' }, 'yes')).toBe('cutscene.q1.yes');
        expect(
            wiredUIOptionInputName(
                [
                    { id: '', text: 'A' },
                    { id: 'b', text: 'B' }
                ],
                0
            )
        ).toBe('1');
        expect(
            wiredUIOptionInputName(
                [
                    { id: '', text: 'A' },
                    { id: 'b', text: 'B' }
                ],
                1
            )
        ).toBe('b');
        expect(wiredUIInputLabel('cutscene.q1.yes')).toBe('cutscene > q1 > yes');
    });

    it('finishes unlistened inputs locally and hides the right windows', () => {
        const listened = ['notification.primary'];

        expect(wiredUIInputFinishesLocally({ type: 0, identifier: '' }, 'primary', listened)).toBe(false);
        expect(wiredUIInputFinishesLocally({ type: 0, identifier: '' }, 'close', listened)).toBe(true);
        expect(wiredUIInputFinishesLocally({ type: 3, identifier: '' }, 'key_a', ['keyboard.key_a'])).toBe(true);
        expect(wiredUIInputHidesLocally(3, 'key_a')).toBe(false);
        expect(wiredUIInputHidesLocally(3, 'close')).toBe(true);
        expect(wiredUIInputHidesLocally(5, 'yes')).toBe(true);
        expect(wiredUIInputHidesLocally(1, 'primary')).toBe(true);
    });

    it('validates a configuration with the server error codes', () => {
        expect(validate({})).toBe(0);
        expect(validate({ title: 'x'.repeat(81) })).toBe(2);
        expect(validate({ windowGroup: 'x'.repeat(65) })).toBe(5);
        expect(validate({ windowGroup: 'Bad Group' })).toBe(10);
        expect(validate({ body: 'x'.repeat(2001) })).toBe(3);
        expect(validate({ primaryLabel: 'x'.repeat(41) })).toBe(4);
        expect(validate({ body: '' })).toBe(0);
        expect(validate({ body: '   ' })).toBe(0);
        expect(validate({ type: 3, body: '', keys: [] })).toBe(19);
        expect(validate({ type: 3, keys: [84] })).toBe(19);
        expect(validate({ type: 3, keys: [32, 32] })).toBe(19);
        expect(validate({ type: 3, body: '', keys: [32] })).toBe(0);
        const option = { id: '', text: 'Yes' };
        expect(validate({ type: 5, identifier: '', options: [option] })).toBe(23);
        expect(validate({ type: 5, identifier: 'q1', options: [] })).toBe(25);
        expect(validate({ type: 5, identifier: 'q1', options: Array.from({ length: 21 }, () => option) })).toBe(25);
        expect(validate({ type: 5, identifier: 'q1', options: [{ id: 'Bad', text: 'x' }] })).toBe(26);
        expect(validate({ type: 5, identifier: 'q1', options: [option, { id: '1', text: 'No' }] })).toBe(27);
        expect(validate({ type: 5, identifier: 'q1', options: [{ id: '', text: ' ' }] })).toBe(28);
        expect(validate({ type: 5, identifier: 'q1', options: [{ id: '', text: 'a\nb' }] })).toBe(28);
        // A cutscene has no window group, so a bad group is not its problem.
        expect(validate({ type: 5, identifier: 'q1', windowGroup: 'Bad Group', options: [option] })).toBe(0);
    });

    it('pages cutscene options: five on one page, else four a page', () => {
        expect(wiredUICutscenePage(5, 3)).toEqual({ paged: false, page: 0, pageCount: 1, start: 0, end: 5, padding: 0 });
        expect(wiredUICutscenePage(6, 0)).toEqual({ paged: true, page: 0, pageCount: 2, start: 0, end: 4, padding: 0 });
        expect(wiredUICutscenePage(6, 1)).toEqual({ paged: true, page: 1, pageCount: 2, start: 4, end: 6, padding: 2 });
        expect(wiredUICutscenePage(6, 9).page).toBe(1);
        expect(wiredUICutscenePage(6, -2).page).toBe(0);
    });

    it('takes the dialog look from the type', () => {
        expect(wiredUIDialogLook(0).color).toBe('#72c681');
        expect(wiredUIDialogLook(1).titleColor).toBe('#000000');
        expect(wiredUIDialogLook(2).buttonTextColor).toBe('#ffffff');
        expect(wiredUIDialogLook(7)).toBe(wiredUIDialogLook(2));
    });

    it('builds the input picker tree with the special keyboard keys last', () => {
        const options = buildWiredUIInputOptions([
            'keyboard.key_space',
            'notification.primary',
            'keyboard.key_up',
            'keyboard.key_b',
            'keyboard.key_a',
            'cutscene.q1.yes',
            ''
        ]);

        expect(options.map((option) => option.label)).toEqual(['keyboard', 'notification', 'cutscene']);
        expect(options[0].children?.map((option) => option.label)).toEqual(['key_a', 'key_b', 'key_up', 'key_space']);
        expect(options[2].children?.[0].children?.[0]).toEqual({ label: 'yes', value: 'cutscene.q1.yes' });
    });

    it('parses, joins and checks an input selection', () => {
        expect(parseWiredUIInputSelection('a.b\tc.d')).toEqual(['a.b', 'c.d']);
        expect(parseWiredUIInputSelection(null)).toEqual(['']);
        expect(joinWiredUIInputSelection(['a.b', 'c.d'])).toBe('a.b\tc.d');
        expect(isValidWiredUIInputSelection([''])).toBe(true);
        expect(isValidWiredUIInputSelection(['a.b', ''])).toBe(false);
        expect(isValidWiredUIInputSelection(['a.b', 'a.b'])).toBe(false);
        expect(isValidWiredUIInputSelection(Array.from({ length: 11 }, (_, index) => `a.${index}`))).toBe(false);
        expect(isValidWiredUIInputSelection(['a.b', 'c.d'])).toBe(true);
    });
});
