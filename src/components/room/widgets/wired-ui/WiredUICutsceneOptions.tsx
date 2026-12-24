import type { FC } from 'react';
import type { IWiredUIOption } from '../../../../api/wired/WiredUI';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';

/** What the options bar shows, the same on the desktop and on a phone. */
export interface WiredUICutsceneContent {
    title: string;
    /** The options of the page on screen, with their index in the whole list. */
    options: { index: number; option: IWiredUIOption }[];
    /** Blank tiles that pad a short last page. */
    padding: number;
    paged: boolean;
    page: number;
    pageCount: number;
    busy: boolean;
    previousLabel: string;
    nextLabel: string;
    onChoose: (index: number) => void;
    onPrevious: () => void;
    onNext: () => void;
}

/** The option tiles and the pager, shared by both layouts (`className` is the block of the layout's classes). */
export const WiredUICutsceneOptions: FC<{ content: WiredUICutsceneContent; className: string }> = ({ content, className }) => (
    <NativeTextTree>
        <div className={`${className}__options`}>
            {content.options.map(({ index, option }) => (
                <BaseButton key={index} className={`${className}__option`} disabled={content.busy} onClick={() => content.onChoose(index)}>
                    {option.text}
                </BaseButton>
            ))}
            {Array.from({ length: content.padding }, (_, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: blank tiles that pad a short page differ only by position
                <span key={`blank-${index}`} aria-hidden="true" className={`${className}__option is-blank`} />
            ))}
        </div>
        {content.paged && (
            <div className={`${className}__pager`}>
                <BaseButton className={`${className}__page-button`} disabled={content.busy || content.page <= 0} onClick={content.onPrevious}>
                    {content.previousLabel}
                </BaseButton>
                <span className={`${className}__page`}>
                    {content.page + 1} / {content.pageCount}
                </span>
                <BaseButton className={`${className}__page-button`} disabled={content.busy || content.page >= content.pageCount - 1} onClick={content.onNext}>
                    {content.nextLabel}
                </BaseButton>
            </div>
        )}
    </NativeTextTree>
);
