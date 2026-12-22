import { act, render, screen, waitFor } from '@testing-library/react';
import { useCallback, useEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createSharedFieldsHook, registerSharedHook, SharedHookRegistry, useSharedHook, useSharedHookFields } from './useSharedHook';

describe('useSharedHook', () => {
    it('runs the source hook once and shares its Zustand-backed snapshot', async () => {
        const mounted = vi.fn();

        const useCounterSource = () => {
            const [count, setCount] = useState(0);

            useEffect(() => {
                mounted();
            }, []);

            return { count, setCount };
        };

        const Counter = ({ label }: { label: string }) => {
            const { count, setCount } = useSharedHook(useCounterSource);

            return (
                <button type="button" data-testid={label} onClick={() => setCount((value) => value + 1)}>
                    {count}
                </button>
            );
        };

        registerSharedHook(useCounterSource);

        const view = render(
            <SharedHookRegistry fallback={<span>loading</span>}>
                <span>shell</span>
            </SharedHookRegistry>
        );

        await waitFor(() => expect(mounted).toHaveBeenCalledTimes(1));

        view.rerender(
            <SharedHookRegistry fallback={<span>loading</span>}>
                <Counter label="first" />
                <Counter label="second" />
            </SharedHookRegistry>
        );

        expect(screen.queryByText('loading')).not.toBeInTheDocument();
        expect(screen.getByTestId('first')).toHaveTextContent('0');
        expect(screen.getByTestId('second')).toHaveTextContent('0');
        expect(mounted).toHaveBeenCalledTimes(1);

        act(() => screen.getByTestId('first').click());

        expect(screen.getByTestId('first')).toHaveTextContent('1');
        expect(screen.getByTestId('second')).toHaveTextContent('1');
    });
    it('re-renders a consumer only when the part it selects changes', async () => {
        const useSource = () => {
            const [count, setCount] = useState(0);
            const [label, setLabel] = useState('a');
            const bump = useCallback(() => setCount((value) => value + 1), []);

            return { count, label, bump, setLabel };
        };
        const renders = { actions: 0, label: 0, all: 0 };
        let setLabel: (value: string) => void = null;
        let bump: () => void = null;

        // Only the action: a filter like useNotificationActions.
        const Actions = () => {
            renders.actions++;
            ({ bump } = useSharedHook(useSource, (state) => ({ bump: state.bump })));
            return null;
        };
        const Label = () => {
            renders.label++;
            const { label, setLabel: set } = useSharedHook(useSource, (state) => ({ label: state.label, setLabel: state.setLabel }));
            setLabel = set;
            return <span data-testid="label">{label}</span>;
        };
        const All = () => {
            renders.all++;
            const { count } = useSharedHook(useSource);
            return <span data-testid="count">{count}</span>;
        };

        registerSharedHook(useSource);
        render(
            <SharedHookRegistry fallback={<span>loading</span>}>
                <Actions />
                <Label />
                <All />
            </SharedHookRegistry>
        );
        await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('0'));
        const before = { ...renders };

        act(() => bump());

        expect(screen.getByTestId('count')).toHaveTextContent('1');
        expect(renders.all).toBe(before.all + 1);
        // Neither the action nor the label changed: those consumers stay as they were.
        expect(renders.actions).toBe(before.actions);
        expect(renders.label).toBe(before.label);

        act(() => setLabel('b'));

        expect(screen.getByTestId('label')).toHaveTextContent('b');
        expect(renders.label).toBe(before.label + 1);
        expect(renders.actions).toBe(before.actions);
    });

    it('does not re-render a full consumer when the source re-rendered without changing what it returns', async () => {
        let rerenderSource: () => void = null;
        const useSource = () => {
            const [, setTick] = useState(0);
            const value = 5;
            rerenderSource = () => setTick((tick) => tick + 1);
            return { value };
        };
        let renders = 0;
        const Reader = () => {
            renders++;
            const { value } = useSharedHook(useSource);
            return <span data-testid="value">{value}</span>;
        };

        registerSharedHook(useSource);
        render(
            <SharedHookRegistry>
                <Reader />
            </SharedHookRegistry>
        );
        await waitFor(() => expect(screen.getByTestId('value')).toHaveTextContent('5'));
        const before = renders;

        act(() => rerenderSource());

        expect(renders).toBe(before);
    });

    it('hands a fields consumer only the fields it named, and re-renders it only when one of them changes', async () => {
        let setCount: (value: number) => void = null;
        let setLabel: (value: string) => void = null;
        const useSource = () => {
            const [count, setCountState] = useState(0);
            const [label, setLabelState] = useState('a');
            setCount = setCountState;
            setLabel = setLabelState;
            return { count, label };
        };
        const seen: object[] = [];
        const Fields = () => {
            const fields = useSharedHookFields(useSource, ['label']);
            seen.push(fields);
            return <span data-testid="fields">{JSON.stringify(fields)}</span>;
        };
        const Everything = () => {
            const fields = useSharedHookFields(useSource, []);
            return <span data-testid="everything">{JSON.stringify(fields)}</span>;
        };

        registerSharedHook(useSource);
        render(
            <SharedHookRegistry>
                <Fields />
                <Everything />
            </SharedHookRegistry>
        );
        await waitFor(() => expect(screen.getByTestId('fields')).toHaveTextContent('{"label":"a"}'));
        expect(screen.getByTestId('everything')).toHaveTextContent('{"count":0,"label":"a"}');
        const before = seen.length;

        act(() => setCount(3));

        expect(screen.getByTestId('everything')).toHaveTextContent('{"count":3,"label":"a"}');
        expect(seen.length).toBe(before);

        act(() => setLabel('b'));

        expect(screen.getByTestId('fields')).toHaveTextContent('{"label":"b"}');
        expect(seen.length).toBe(before + 1);
    });

    it('builds a public hook that returns everything without names and only the named fields with them', async () => {
        let setCount: (value: number) => void = null;
        const useSource = () => {
            const [count, setCountState] = useState(0);
            setCount = setCountState;
            return { count, label: 'x' };
        };
        const useThing = createSharedFieldsHook(useSource);
        let labelRenders = 0;
        const Label = () => {
            labelRenders++;
            const { label } = useThing('label');
            return <span data-testid="label">{label}</span>;
        };
        const All = () => {
            const { count, label } = useThing();
            return <span data-testid="all">{`${count}${label}`}</span>;
        };

        registerSharedHook(useSource);
        render(
            <SharedHookRegistry>
                <Label />
                <All />
            </SharedHookRegistry>
        );
        await waitFor(() => expect(screen.getByTestId('all')).toHaveTextContent('0x'));
        const before = labelRenders;

        act(() => setCount(2));

        expect(screen.getByTestId('all')).toHaveTextContent('2x');
        expect(labelRenders).toBe(before);
    });
});
