import type { FC } from 'react';

interface LayoutLimitedEditionStyledNumberViewProps {
    value: number;
}

export const LayoutLimitedEditionStyledNumberView: FC<LayoutLimitedEditionStyledNumberViewProps> = (props) => {
    const { value = 0 } = props;
    const numbers = value.toString().split('');

    return (
        <>
            {numbers.map((number, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the digits of one number, which can repeat.
                <i key={index} className={`limited-edition-number n-${number}`} />
            ))}
        </>
    );
};
