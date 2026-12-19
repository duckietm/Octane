/**
 * What a `common/NumberInput` shows for a number, in the locale the test is running under.
 *
 * The field formats through `Intl.NumberFormat`, so a fractional value reads `1.5` on an English
 * machine and `1,5` on an Italian one. A test that compares the field against a hand-written
 * `'1.5'` therefore passes in CI and fails on half the development machines. Build the expectation
 * with this instead: it uses the same options the field does, so it says what the field says
 * wherever it runs.
 *
 *   expect(input.value).toBe(numberInputText(1.5));
 *
 * Whole numbers need no help - every locale writes `20` the same way.
 */
export const numberInputText = (value: number): string => value.toLocaleString(undefined, { useGrouping: false, maximumFractionDigits: 20 });
