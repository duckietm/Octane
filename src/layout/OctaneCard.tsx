import { type DetailedHTMLProps, type HTMLAttributes, type MouseEvent, type PropsWithChildren, type Ref, useImperativeHandle, useRef } from 'react';
import { DraggableWindow, DraggableWindowPosition, type DraggableWindowProps } from '../common';
import { BaseButton } from '../common/BaseButton';
import { CardResizeHandle } from '../common/card/CardResizeHandle';
import { classNames } from './classNames';
import { OctaneItemCountBadge } from './OctaneItemCountBadge';

type OctaneCardRootProps = PropsWithChildren<
    {
        ref?: Ref<HTMLDivElement>;
    } & DraggableWindowProps
> &
    DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;

const OctaneCardRoot = ({
    ref,
    uniqueKey = null,
    handleSelector = '.drag-handler',
    windowPosition = DraggableWindowPosition.CENTER,
    disableDrag = false,
    dragStyle = {},
    offsetLeft = 0,
    offsetTop = 0,
    initialPosition,
    unconstrainedPosition,
    onPositionChange,
    // The phone props belong to the window, never to the card's element.
    handheldSheet,
    handheldScale,
    handheldMaxScale,
    handheldPeek,
    className = null,
    children,
    ...rest
}: OctaneCardRootProps) => {
    const elementRef = useRef<HTMLDivElement>(null);
    useImperativeHandle(ref, () => elementRef.current);
    const isWired = className?.split(/\s+/).includes('octane-wired');
    const isResizable = !className?.split(/\s+/).includes('resize-none') && rest.style?.resize !== 'none';

    return (
        <DraggableWindow
            disableDrag={disableDrag}
            dragStyle={isWired ? dragStyle : { filter: 'drop-shadow(2.828px 2.828px 4px rgba(0, 0, 0, 0.349))', ...dragStyle }}
            handheldMaxScale={handheldMaxScale}
            handheldPeek={handheldPeek}
            handheldScale={handheldScale}
            handheldSheet={handheldSheet}
            handleSelector={handleSelector}
            initialPosition={initialPosition}
            offsetLeft={offsetLeft}
            offsetTop={offsetTop}
            onPositionChange={onPositionChange}
            unconstrainedPosition={unconstrainedPosition}
            uniqueKey={uniqueKey}
            windowPosition={windowPosition}
        >
            <div
                ref={elementRef}
                className={classNames(
                    'octane-card octane-card-shell flex flex-col min-w-full min-h-full max-w-full max-h-full',
                    !className?.includes('octane-card-frame-') && !className?.includes('octane-wired') && 'octane-card-frame-3',
                    className
                )}
                {...rest}
            >
                {children}
                {!isWired && isResizable && <CardResizeHandle uniqueKey={uniqueKey} elementRef={elementRef} />}
            </div>
        </DraggableWindow>
    );
};

type OctaneCardHeaderProps = {
    headerText: string;
    onCloseClick?: (event: MouseEvent) => void;
    ref?: Ref<HTMLDivElement>;
} & DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;

const OctaneCardHeader = ({ ref, headerText = '', onCloseClick = null, className = null, ...rest }: OctaneCardHeaderProps) => {
    const onMouseDown = (event: MouseEvent<HTMLElement>) => {
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
    };

    return (
        <div
            ref={ref}
            className={classNames(
                'octane-card-header-shell relative flex items-center justify-center flex-col drag-handler min-h-card-header max-h-card-header',
                className
            )}
        >
            <div className="flex items-center justify-center w-full ">
                <span className="octane-card-title text-white">{headerText}</span>
                <BaseButton
                    aria-label="close"
                    className="octane-card-close-button absolute flex items-center justify-center cursor-pointer"
                    onClick={onCloseClick}
                    onMouseDownCapture={onMouseDown}
                >
                    {/* A larger, invisible finger target; only the phone layout shows it. */}
                    <span aria-hidden="true" className="octane-card-close-hit" />
                </BaseButton>
            </div>
        </div>
    );
};

type OctaneCardContentProps = {
    isLoading?: boolean;
    ref?: Ref<HTMLDivElement>;
} & DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;

const OctaneCardContent = ({ ref, isLoading = false, className = null, children = null, ...rest }: OctaneCardContentProps) => {
    return (
        <div ref={ref} className={classNames('octane-card-content-shell flex flex-col overflow-auto p-2.5 h-full', className)} {...rest}>
            {isLoading && <div className="absolute top-0 left-0 z-10 opacity-50 size-full bg-muted" />}
            {children}
        </div>
    );
};

type OctaneCardTabsProps = {
    ref?: Ref<HTMLDivElement>;
} & DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;

const OctaneCardTabs = ({ ref, className = null, ...rest }: OctaneCardTabsProps) => {
    return (
        <div
            ref={ref}
            className={classNames('octane-card-tabs-shell justify-center gap-1 flex min-h-card-tabs max-h-card-tabs px-2 pt-1', className)}
            {...rest}
        />
    );
};

type OctaneCardTabItemProps = {
    isActive?: boolean;
    count?: number;
    ref?: Ref<HTMLDivElement>;
} & DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;

const OctaneCardTabItem = ({ ref, isActive = false, count = 0, className = null, children = null, ...rest }: OctaneCardTabItemProps) => {
    return (
        <div
            ref={ref}
            className={classNames(
                'octane-card-tab-item overflow-hidden relative cursor-pointer rounded-t-[8px] flex px-3 py-1.5 z-1',
                isActive && 'octane-card-tab-item-active -mb-px',
                className
            )}
            {...rest}
        >
            <div className="flex items-center justify-center shrink-0">{children}</div>
            {count > 0 && <OctaneItemCountBadge count={count} />}
        </div>
    );
};

export const OctaneCard = Object.assign(OctaneCardRoot, {
    Header: OctaneCardHeader,
    Content: OctaneCardContent,
    Tabs: OctaneCardTabs,
    TabItem: OctaneCardTabItem
});
