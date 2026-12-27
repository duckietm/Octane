import { type FC, useState } from 'react';
import { FaChevronDown, FaChevronUp, FaTrophy } from 'react-icons/fa';
import { localizeWithFallback } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../../common/ToggleButton';

export interface HandheldHighScoreBoard {
    objectId: number;
    caption: string;
    usersHeader: string;
    scoreHeader: string;
    rows: { users: string; score: string }[];
}

export interface HandheldHighScoreViewProps {
    boards: HandheldHighScoreBoard[];
}

/**
 * The high score boards of the room on a phone: one dark-glass card under the top bar (at the left on its side), so
 * the game below stays in view. Each board the room shows is a chip; the ranks are rows with a place, the players and
 * the score. The boards come and go with the furni, as on the desktop; the card folds to a small trophy bar instead of
 * closing, since the desktop windows have no close either.
 */
export const HandheldHighScoreView: FC<HandheldHighScoreViewProps> = ({ boards }) => {
    const [chosen, setChosen] = useState<number | null>(null);
    const [folded, setFolded] = useState(false);
    const board = boards.find((entry) => entry.objectId === chosen) ?? boards[boards.length - 1];

    if (!board) return null;

    const foldLabel = folded
        ? localizeWithFallback('octane.handheld.drawer.more', 'Show everything')
        : localizeWithFallback('octane.handheld.drawer.less', 'Show less');

    return (
        <NativeTextTree>
            <section aria-label={board.caption} className="octane-handheld-fw-score" data-folded={folded || undefined}>
                <header className="octane-handheld-fw-score__head">
                    <FaTrophy aria-hidden="true" className="octane-handheld-fw-score__trophy" />
                    <h2 className="octane-handheld-fw-score__title">{board.caption}</h2>
                    <BaseButton aria-expanded={!folded} aria-label={foldLabel} className="octane-handheld-fw-score__fold" onClick={() => setFolded(!folded)}>
                        {folded ? <FaChevronDown aria-hidden="true" /> : <FaChevronUp aria-hidden="true" />}
                    </BaseButton>
                </header>
                {!folded && (
                    <>
                        {boards.length > 1 && (
                            <fieldset className="octane-handheld-fw-score__chips min-w-auto">
                                {boards.map((entry, index) => (
                                    <ToggleButton
                                        key={entry.objectId}
                                        className="octane-handheld-fw-score__chip"
                                        pressed={entry === board}
                                        onPressedChange={() => setChosen(entry.objectId)}
                                    >
                                        {`${index + 1}`}
                                    </ToggleButton>
                                ))}
                            </fieldset>
                        )}
                        {/* biome-ignore-start lint/a11y/useFocusableInteractive: a read-only table: its rows and headers take no focus; the rule counts the roles as interactive */}
                        {/* biome-ignore-start lint/a11y/useSemanticElements: the board is boxes its sheet lays out; table elements would bring the table layout with them */}
                        <div className="octane-handheld-fw-score__table" role="table">
                            <div className="octane-handheld-fw-score__row is-head" role="row">
                                <span role="columnheader">#</span>
                                <span role="columnheader">{board.usersHeader}</span>
                                <span role="columnheader">{board.scoreHeader}</span>
                            </div>
                            <div className="octane-handheld-fw-score__rows" role="rowgroup">
                                {board.rows.map((row, index) => (
                                    // biome-ignore lint/suspicious/noArrayIndexKey: a row is a rank of the board, and a team and its score can repeat
                                    <div key={index} className="octane-handheld-fw-score__row" data-rank={index < 3 ? index + 1 : undefined} role="row">
                                        <span className="octane-handheld-fw-score__rank" role="cell">
                                            {index + 1}
                                        </span>
                                        <span className="octane-handheld-fw-score__users" role="cell">
                                            {row.users}
                                        </span>
                                        <span className="octane-handheld-fw-score__score" role="cell">
                                            {row.score}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        {/* biome-ignore-end lint/a11y/useSemanticElements: the board is boxes its sheet lays out; table elements would bring the table layout with them */}
                        {/* biome-ignore-end lint/a11y/useFocusableInteractive: a read-only table: its rows and headers take no focus; the rule counts the roles as interactive */}
                    </>
                )}
            </section>
        </NativeTextTree>
    );
};
