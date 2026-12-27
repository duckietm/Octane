import type { FC } from 'react';

export const OctaneLimitedEditionStyledNumberView: FC<{
    value: number;
}> = (props) => {
    const { value = 0 } = props;

    return (
        <>
            {value
                .toString()
                .split('')
                .map((number, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the digits of one number, which repeat
                    <i key={index} className={`limited-edition-number n-${number}`} />
                ))}
        </>
    );
};
