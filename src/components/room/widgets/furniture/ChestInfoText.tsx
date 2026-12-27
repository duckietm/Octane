import type { FC } from 'react';
import { localizeWithFallback } from '../../../../api/utils/localizeWithFallback';
import { HtmlContent } from '../../../../common/HtmlContent';
import { CAPACITY_INFO, type ChestInfoTexts, LOCK_INFO } from './FurnitureChest.helpers';

const ChestInfoBlock: FC<{ info: ChestInfoTexts; titleClassName: string; textClassName: string; rulesClassName: string; hideTitle?: boolean }> = ({
    info,
    titleClassName,
    textClassName,
    rulesClassName,
    hideTitle = false
}) => (
    <>
        {!hideTitle && <span className={titleClassName}>{localizeWithFallback(info.title.key, info.title.fallback)}</span>}
        <HtmlContent
            html={localizeWithFallback(info.description.key, info.description.fallback)}
            policy="links"
            render={<p className={`${textClassName} m-0`} />}
        />
        <ul className={rulesClassName}>
            {info.rules.map(({ key, fallback }) => (
                <HtmlContent key={key} html={localizeWithFallback(key, fallback)} policy="links" render={<li />} />
            ))}
        </ul>
    </>
);

/**
 * What the lock and the capacity of a wired chest do (AIR lock_info_bubble). The hotel's rules carry their own numbers,
 * bold words and links into the wired menu. On a phone the card already has the first title.
 */
export const ChestInfoText: FC<{ titleClassName: string; textClassName: string; rulesClassName: string; hideLockTitle?: boolean }> = ({
    hideLockTitle = false,
    ...classNames
}) => (
    <>
        <ChestInfoBlock {...classNames} hideTitle={hideLockTitle} info={LOCK_INFO} />
        <ChestInfoBlock {...classNames} info={CAPACITY_INFO} />
    </>
);
