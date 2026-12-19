import { type FC, useMemo } from 'react';
import { Column, type ColumnProps } from '..';

export const OctaneCardContentView: FC<ColumnProps> = (props) => {
    const { overflow = 'auto', classNames = [], ...rest } = props;

    const getClassNames = useMemo(() => {
        // Theme Changer
        const newClassNames: string[] = ['container-fluid', 'octane-card-content-shell', 'h-full p-2.5 overflow-auto'];

        if (classNames.length) newClassNames.push(...classNames);

        return newClassNames;
    }, [classNames]);

    return <Column classNames={getClassNames} overflow={overflow} {...rest} />;
};
