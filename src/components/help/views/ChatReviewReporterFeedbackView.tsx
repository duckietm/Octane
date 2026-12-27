import type { FC } from 'react';
import { guardianText, reporterFeedbackText } from '../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../api/handheld/handheldWindowFit';
import bullyIllustration from '../../../assets/images/guide-tool/chat-review/illustrations-bully.png';
import notificationIcon from '../../../assets/images/guide-tool/chat-review/notification.png';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../common';
import { HtmlContent } from '../../../common/HtmlContent';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useHelp } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldGuardianNote, HandheldGuardianNoticeView } from './HandheldHelpStatusViews';

/**
 * AIR chat_review_reporter_feedback (ChatReviewReporterFeedbackCtrl): what became of a bully
 * report, for the creation result (sent, blocked, no chat, already reported), the reporting
 * status (blocked, too quick) and the verdict of the guardians (valid, invalid).
 */
export const ChatReviewReporterFeedbackView: FC = () => {
    const { bullyReportFeedback = null, setBullyReportFeedback = null } = useHelp('bullyReportFeedback', 'setBullyReportFeedback');
    const isHandheld = useIsHandheld();

    if (!bullyReportFeedback) return null;

    const close = () => setBullyReportFeedback(null);

    if (isHandheld) {
        return (
            <HandheldGuardianNoticeView
                bodyHtml={reporterFeedbackText(bullyReportFeedback, 'body')}
                caption={reporterFeedbackText(bullyReportFeedback, 'caption')}
                closeLabel={guardianText('alert.close.button')}
                illustration={bullyIllustration}
                testId="help-reporter-feedback"
                title={guardianText('guide.bully.request.reporter.title')}
                onClose={close}
            >
                <HandheldGuardianNote icon={notificationIcon} text={reporterFeedbackText(bullyReportFeedback, 'note')} />
            </HandheldGuardianNoticeView>
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                className="octane-guardian-feedback"
                theme="primary-slim"
                uniqueKey="chat-review-reporter-feedback"
            >
                <OctaneCardHeaderView headerText={guardianText('guide.bully.request.reporter.title')} onCloseClick={close} />
                <OctaneCardContentView className="text-black">
                    <div className="octane-guardian-feedback__content">
                        <div className="octane-guardian-feedback__text">
                            <div className="octane-guardian-feedback__caption">{reporterFeedbackText(bullyReportFeedback, 'caption')}</div>
                            <HtmlContent
                                html={reporterFeedbackText(bullyReportFeedback, 'body')}
                                policy="text"
                                render={<div className="octane-guardian-feedback__body" />}
                            />
                        </div>
                        <img alt="" className="octane-guardian-feedback__illustration" draggable={false} src={bullyIllustration} />
                    </div>
                    <div className="octane-guardian-feedback__note">
                        <img alt="" draggable={false} src={notificationIcon} />
                        <span>{reporterFeedbackText(bullyReportFeedback, 'note')}</span>
                    </div>
                    <Button className="self-center" variant="secondary" onClick={close}>
                        {guardianText('alert.close.button')}
                    </Button>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
