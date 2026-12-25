import type { CSSProperties, FC, ReactNode } from 'react';
import { localizeWithFallback } from '../../../api';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Radio } from '../../../common/Radio';
import { HandheldHelpButton, HandheldHelpPage, HandheldHelpSheet } from '../HandheldHelpParts';
import { LibraryImageView } from './HabboWayPagerView';

/** One dot per page, the page on screen lit; 0 lights none (the last page). */
const PageDots: FC<{ count: number; position: number; label: string }> = ({ count, position, label }) => (
    <div className="octane-handheld-help__dots">
        <span className="octane-handheld-help__dots-label">{label}</span>
        <span aria-hidden="true" className="octane-handheld-help__dots-row">
            {Array.from({ length: count }, (_, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a dot is the page number it stands for.
                <span key={index} data-state={index + 1 === position ? 'current' : index + 1 < position || position === 0 ? 'done' : 'next'} />
            ))}
        </span>
    </div>
);

const pageLabel = (page: number, count: number) =>
    localizeWithFallback('octane.handheld.help.page', 'Page %page% of %count%', ['page', 'count'], [String(page), String(count)]);

/** The last page of a booklet: its title, its picture and its text. */
const FinalPage: FC<{ title: string; image: string; text: string }> = ({ title, image, text }) => (
    <div className="octane-handheld-help__final">
        <h2 className="octane-handheld-help__title">{title}</h2>
        <LibraryImageView className="octane-handheld-help__final-picture" src={image} />
        <p className="octane-handheld-help__lead">{text}</p>
    </div>
);

/** Previous (hidden on the first page, as on the desktop) and the main action of a booklet page. */
const PagerBar: FC<{ onPrevious?: () => void; previousLabel?: string; next: ReactNode }> = ({ onPrevious, previousLabel, next }) => (
    <>
        {onPrevious ? (
            <HandheldHelpButton data-testid="help-pager-previous" tone="secondary" onClick={onPrevious}>
                {previousLabel}
            </HandheldHelpButton>
        ) : null}
        {next}
    </>
);

interface HandheldHabboWayViewProps {
    page: number;
    finalPage: number;
    library: string;
    images: { correct: string; wrong: string; dove: string };
    onPage: (page: number) => void;
    onClose: () => void;
    onStartQuiz: () => void;
}

/** The Habbo Way on a phone: a page of what is right and what is wrong at a time, Previous / Next in the bar, the quiz at the end. */
export const HandheldHabboWayView: FC<HandheldHabboWayViewProps> = ({ page, finalPage, library, images, onPage, onClose, onStartQuiz }) => {
    const isFinal = page >= finalPage;
    const next = localizeWithFallback('habbo.way.next.button', 'Show next');

    return (
        <NativeTextTree>
            <HandheldHelpSheet
                className="is-booklet"
                title={localizeWithFallback('habbo.way.frame.title', 'The Habbo Way')}
                uniqueKey="habbo-way"
                onClose={onClose}
            >
                <HandheldHelpPage
                    actions={
                        isFinal ? (
                            <PagerBar
                                next={
                                    <HandheldHelpButton className="is-wide" data-testid="help-start-quiz" tone="primary" onClick={onStartQuiz}>
                                        {localizeWithFallback('habbo.way.quiz.button', 'Start the quiz')}
                                    </HandheldHelpButton>
                                }
                                previousLabel={localizeWithFallback('habbo.way.back.button', 'Back')}
                                onPrevious={() => onPage(finalPage - 1)}
                            />
                        ) : (
                            <PagerBar
                                next={
                                    <HandheldHelpButton
                                        className="is-wide"
                                        data-testid="help-pager-next"
                                        tone="primary"
                                        onClick={() => onPage(Math.min(finalPage, page + 1))}
                                    >
                                        {next}
                                    </HandheldHelpButton>
                                }
                                previousLabel={localizeWithFallback('habbo.way.previous.button', 'Previous')}
                                onPrevious={page > 0 ? () => onPage(page - 1) : undefined}
                            />
                        )
                    }
                    testId="help-habboway"
                >
                    <div className="octane-handheld-help__booklet-head">
                        <span className="octane-handheld-help__caption">{localizeWithFallback('habbo.way.frame.subtitle', 'WHAT IS RIGHT AND WRONG')}</span>
                        <img alt="" className="octane-handheld-help__dove" draggable={false} src={images.dove} />
                    </div>
                    <PageDots
                        count={finalPage}
                        label={isFinal ? localizeWithFallback('habbo.way.end.title', 'Take the quiz to win the badge!') : pageLabel(page + 1, finalPage)}
                        position={isFinal ? 0 : page + 1}
                    />
                    {!isFinal && (
                        <div className="octane-handheld-help__booklet">
                            <LibraryImageView key={page} className="octane-handheld-help__booklet-picture" src={`${library}habboway/page_${page}.png`} />
                            <div className="octane-handheld-help__rules">
                                <div className="octane-handheld-help__rule" data-tone="right">
                                    <span className="octane-handheld-help__rule-title">
                                        <img alt="" draggable={false} src={images.correct} />
                                        <span>{localizeWithFallback(`habbo.way.page.${page}.correct.title`, '')}</span>
                                    </span>
                                    <p>{localizeWithFallback(`habbo.way.page.${page}.correct.description`, '')}</p>
                                </div>
                                <div className="octane-handheld-help__rule" data-tone="wrong">
                                    <span className="octane-handheld-help__rule-title">
                                        <img alt="" draggable={false} src={images.wrong} />
                                        <span>{localizeWithFallback(`habbo.way.page.${page}.wrong.title`, '')}</span>
                                    </span>
                                    <p>{localizeWithFallback(`habbo.way.page.${page}.wrong.description`, '')}</p>
                                </div>
                            </div>
                        </div>
                    )}
                    {isFinal && (
                        <FinalPage
                            image={`${library}habboway/quiz_title.png`}
                            text={localizeWithFallback('habbo.way.end.content', 'Now that you know the Habbo Way, test your knowledge.')}
                            title={localizeWithFallback('habbo.way.end.title', 'Take the quiz to win the badge!')}
                        />
                    )}
                </HandheldHelpPage>
            </HandheldHelpSheet>
        </NativeTextTree>
    );
};

interface HandheldSafetyBookletViewProps {
    page: number;
    finalPage: number;
    library: string;
    quizDisabled: boolean;
    infoIcon: string;
    onPage: (page: number) => void;
    onClose: () => void;
    /** The main action of the last page: the quiz, or (with the quiz off) "Read it!". */
    onFinish: () => void;
}

/** The safety booklet on a phone: a tip per page with its picture, the note about the quiz, and the quiz (or "Read it!") at the end. */
export const HandheldSafetyBookletView: FC<HandheldSafetyBookletViewProps> = ({
    page,
    finalPage,
    library,
    quizDisabled,
    infoIcon,
    onPage,
    onClose,
    onFinish
}) => {
    const isFinal = page >= finalPage;
    const back = () => onPage(Math.max(0, page - 1));

    return (
        <NativeTextTree>
            <HandheldHelpSheet
                className="is-booklet"
                title={localizeWithFallback('safety.booklet.frame.title', 'Stay safe in Habbo')}
                uniqueKey="safety-booklet"
                onClose={onClose}
            >
                <HandheldHelpPage
                    actions={
                        isFinal ? (
                            <PagerBar
                                next={
                                    <HandheldHelpButton className="is-wide" data-testid="help-start-quiz" tone="primary" onClick={onFinish}>
                                        {quizDisabled
                                            ? localizeWithFallback('habbo.way.ok.button', 'Read it!')
                                            : localizeWithFallback('habbo.way.quiz.button', 'Start the quiz')}
                                    </HandheldHelpButton>
                                }
                                previousLabel={localizeWithFallback('habbo.way.back.button', 'Back')}
                                onPrevious={back}
                            />
                        ) : (
                            <PagerBar
                                next={
                                    <HandheldHelpButton
                                        className="is-wide"
                                        data-testid="help-pager-next"
                                        tone="primary"
                                        onClick={() => onPage(Math.min(finalPage, page + 1))}
                                    >
                                        {localizeWithFallback('habbo.way.next.button', 'Show next')}
                                    </HandheldHelpButton>
                                }
                                previousLabel={localizeWithFallback('habbo.way.previous.button', 'Previous')}
                                onPrevious={page > 0 ? back : undefined}
                            />
                        )
                    }
                    testId="help-safety"
                >
                    <div className="octane-handheld-help__booklet-head">
                        <span className="octane-handheld-help__caption">{localizeWithFallback('safety.booklet.frame.subtitle', 'SAFETY GUIDE')}</span>
                        <LibraryImageView className="octane-handheld-help__dove" src={`${library}safetyquiz/${isFinal ? 'safety_on' : 'safety_off'}.png`} />
                    </div>
                    <PageDots
                        count={finalPage}
                        label={isFinal ? localizeWithFallback('safety.booklet.end.title', 'Now take our quiz!') : pageLabel(page + 1, finalPage)}
                        position={isFinal ? 0 : page + 1}
                    />
                    {!quizDisabled && (
                        <div className="octane-handheld-help__tip">
                            <img alt="" draggable={false} src={infoIcon} />
                            <span>
                                {localizeWithFallback('safety.booklet.explanation.1', 'The safety quiz is at the end of this booklet.')}{' '}
                                {localizeWithFallback('safety.booklet.explanation.2', 'It looks hard, but you can try again straight away.')}
                            </span>
                        </div>
                    )}
                    {!isFinal && (
                        <div className="octane-handheld-help__booklet is-safety">
                            <LibraryImageView key={page} className="octane-handheld-help__booklet-picture" src={`${library}safetyquiz/page_${page}.png`} />
                            <div className="octane-handheld-help__rule" data-tone="plain">
                                <span className="octane-handheld-help__rule-title">
                                    <span>{localizeWithFallback(`safety.booklet.page.${page}.title`, '')}</span>
                                </span>
                                <p>{localizeWithFallback(`safety.booklet.page.${page}.description`, '')}</p>
                            </div>
                        </div>
                    )}
                    {isFinal && (
                        <FinalPage
                            image={`${library}safetyquiz/start_quiz.png`}
                            text={
                                quizDisabled
                                    ? localizeWithFallback('safety.booklet.ok.content', 'Remember these rules and you will get the best out of Habbo!')
                                    : localizeWithFallback('safety.booklet.end.content', 'Now that you know our safety tips, take the quiz.')
                            }
                            title={
                                quizDisabled
                                    ? localizeWithFallback('safety.booklet.ok.title', 'Thanks for reading!')
                                    : localizeWithFallback('safety.booklet.end.title', 'Now take our quiz!')
                            }
                        />
                    )}
                </HandheldHelpPage>
            </HandheldHelpSheet>
        </NativeTextTree>
    );
};

export interface HandheldQuizAnswer {
    answer: number;
    text: string;
}

export interface HandheldQuizAnalysisItem {
    questionId: number;
    question: string;
    answer: string;
    explanation: string;
}

interface HandheldHabboWayQuizViewProps {
    caption: string;
    kind: 'question' | 'success' | 'failure' | 'analysis' | 'locked';
    /** The bar over the page: "PART 2/5" with its share filled, or the heading of the analysis; null hides it. */
    indicator: { text: string; ratio: number | null } | null;
    indicatorImage: string;
    question?: { text: string; image: string; answers: HandheldQuizAnswer[]; selected: number | null };
    result?: { title: string; advice: string; image: string };
    analysis?: HandheldQuizAnalysisItem[];
    images: { decline: string; explanation: string };
    labels: { previous: string; next: string; review: string; exit: string; wait: string };
    canPrevious: boolean;
    canNext: boolean;
    onSelect: (answer: number) => void;
    onPrevious: () => void;
    onNext: () => void;
    onReview: () => void;
    onClose: () => void;
}

/** The quiz on a phone: a progress bar, the question and its answers as big radio rows, then the result or the review of the wrong answers. */
export const HandheldHabboWayQuizView: FC<HandheldHabboWayQuizViewProps> = (props) => {
    const {
        caption,
        kind,
        indicator,
        indicatorImage,
        question,
        result,
        analysis,
        images,
        labels,
        canPrevious,
        canNext,
        onSelect,
        onPrevious,
        onNext,
        onReview,
        onClose
    } = props;
    const exit = (
        <HandheldHelpButton className="is-wide" data-testid="help-quiz-exit" tone={kind === 'failure' ? 'secondary' : 'primary'} onClick={onClose}>
            {labels.exit}
        </HandheldHelpButton>
    );
    let actions: ReactNode = exit;

    if (kind === 'question') {
        actions = (
            <>
                <HandheldHelpButton data-testid="help-quiz-previous" disabled={!canPrevious} tone="secondary" onClick={onPrevious}>
                    {labels.previous}
                </HandheldHelpButton>
                <HandheldHelpButton className="is-wide" data-testid="help-quiz-next" disabled={!canNext} tone="primary" onClick={onNext}>
                    {labels.next}
                </HandheldHelpButton>
            </>
        );
    } else if (kind === 'failure') {
        actions = (
            <>
                {exit}
                <HandheldHelpButton className="is-wide" data-testid="help-quiz-review" tone="primary" onClick={onReview}>
                    {labels.review}
                </HandheldHelpButton>
            </>
        );
    }

    return (
        <NativeTextTree>
            <HandheldHelpSheet className="is-quiz" title={caption} uniqueKey="habbo-way-quiz" onClose={onClose}>
                {indicator && (
                    <div className="octane-handheld-help__steps is-quiz" data-testid="help-quiz-progress">
                        <span className="octane-handheld-help__steps-label">
                            <LibraryImageView className="octane-handheld-help__steps-icon" src={indicatorImage} />
                            <span>{indicator.text}</span>
                        </span>
                        {indicator.ratio !== null && (
                            <span
                                aria-hidden="true"
                                className="octane-handheld-help__bar-track"
                                style={{ '--hh-fill': `${Math.round(Math.min(1, Math.max(0, indicator.ratio)) * 100)}%` } as CSSProperties}
                            >
                                <span className="octane-handheld-help__bar-fill" />
                            </span>
                        )}
                    </div>
                )}
                <HandheldHelpPage actions={actions} testId={`help-quiz-${kind}`}>
                    {kind === 'question' && question && (
                        <>
                            <div className="octane-handheld-help__question">
                                <LibraryImageView className="octane-handheld-help__question-picture" src={question.image} />
                                <h2 className="octane-handheld-help__title">{question.text}</h2>
                            </div>
                            <div className="octane-handheld-help__answers">
                                {question.answers.map(({ answer, text }) => (
                                    <label key={answer} className="octane-handheld-help__answer" data-checked={question.selected === answer}>
                                        <Radio checked={question.selected === answer} name="habboway-quiz-answer" onCheckedChange={() => onSelect(answer)} />
                                        <span>{text}</span>
                                    </label>
                                ))}
                            </div>
                        </>
                    )}
                    {(kind === 'success' || kind === 'failure') && result && (
                        <div className="octane-handheld-help__final" data-tone={kind}>
                            <h2 className="octane-handheld-help__score">{result.title}</h2>
                            {!!result.advice && <p className="octane-handheld-help__lead">{result.advice}</p>}
                            <LibraryImageView className="octane-handheld-help__final-picture" src={result.image} />
                        </div>
                    )}
                    {kind === 'analysis' &&
                        analysis?.map((item) => (
                            <div key={item.questionId} className="octane-handheld-help__review">
                                <p className="octane-handheld-help__review-question">{item.question}</p>
                                <p className="octane-handheld-help__review-answer">
                                    <img alt="" draggable={false} src={images.decline} />
                                    <span>{item.answer}</span>
                                </p>
                                <p className="octane-handheld-help__review-explanation">
                                    <LibraryImageView src={images.explanation} />
                                    <span>{item.explanation}</span>
                                </p>
                            </div>
                        ))}
                    {kind === 'locked' && (
                        <div className="octane-handheld-help__final">
                            <p className="octane-handheld-help__lead">{labels.wait}</p>
                        </div>
                    )}
                </HandheldHelpPage>
            </HandheldHelpSheet>
        </NativeTextTree>
    );
};
