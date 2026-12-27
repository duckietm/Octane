import { CreateLinkEvent } from '@octane/renderer';
import type { DetailedHTMLProps, HTMLAttributes, PropsWithChildren, Ref } from 'react';
import { classNames } from '../../layout';

type ToolbarItemViewProps = PropsWithChildren<{
    icon: string;
    ref?: Ref<HTMLDivElement>;
}> &
    DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;

export const ToolbarItemView = ({ ref, icon = null, className = null, onClick = null, ...rest }: ToolbarItemViewProps) => {
    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a toolbar entry, a pointer target the toolbar sheets style as this element
        <div
            ref={ref}
            className={classNames('cursor-pointer relative', `octane-icon icon-${icon}`, className)}
            onClick={(event) => {
                onClick?.(event);
                // The room tools panel folds away whenever a toolbar entry is used.
                CreateLinkEvent('room-tools/collapse');
            }}
            {...rest}
        />
    );
};
