import type { FC } from 'react';
import { CreateLinkEvent } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { flatText, GroupText } from '../GroupNativeLayout';
import { forumDetailParts } from './forumDetailParts';

/** The details line of a thread or forum row, drawn on the row's colour: its names open the profile (friendbar/user/<name>) and, as in AIR, look like the rest. */
export const ForumDetails: FC<{ html: string; background: number }> = ({ html, background }) => (
    <div className="octane-forum__details">
        {forumDetailParts(html).map(({ text, link }, index) =>
            link ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: the pieces are consecutive parts of one line.
                <BaseButton key={index} className="octane-forum__details-link" type="button" onClick={() => CreateLinkEvent(link)}>
                    <GroupText background={background} className="is-static" overrides={flatText(10)} text={text} x={0} y={0} />
                </BaseButton>
            ) : (
                // biome-ignore lint/suspicious/noArrayIndexKey: the pieces are consecutive parts of one line.
                <GroupText key={index} background={background} className="is-static" overrides={flatText(10)} text={text} x={0} y={0} />
            )
        )}
    </div>
);

/** The same line on a phone, in the sheet's own type. */
export const HandheldForumDetails: FC<{ html: string }> = ({ html }) => (
    <span className="octane-handheld-forum__row-details">
        {forumDetailParts(html).map(({ text, link }, index) =>
            link ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: the pieces are consecutive parts of one line.
                <BaseButton key={index} className="octane-handheld-forum__row-link" onClick={() => CreateLinkEvent(link)}>
                    <span>{text}</span>
                </BaseButton>
            ) : (
                // biome-ignore lint/suspicious/noArrayIndexKey: the pieces are consecutive parts of one line.
                <span key={index}>{text}</span>
            )
        )}
    </span>
);
