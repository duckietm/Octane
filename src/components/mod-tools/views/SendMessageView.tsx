import { type ModeratorInitData, ModMessageMessageComposer } from '@octane/renderer';
import { type FC, useMemo, useRef, useState } from 'react';
import { isBlankModMessage, localizeWithFallback, MOD_TOOL_MESSAGE_MAX_LENGTH, SendMessageComposer } from '../../../api';
import sendMessagesXml from '../../../assets/mod-tools/xml/send_msgs.xml?raw';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { showModAlert } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldModSendMessageView } from '../handheld/HandheldModSanctionViews';
import { findNativeNode, type NativeNode, nativeCaption, nativeNumber, parseNativeLayout } from '../native/NativeLayout';
import { Native0Button, Native0Dropmenu, Native0Frame, Native0Input, Native0Text } from '../native/NativeWindow0';
import { NativeWindowShell } from '../native/NativeWindowShell';

const rectOf = (node: NativeNode) => ({
    x: nativeNumber(node, 'x'),
    y: nativeNumber(node, 'y'),
    width: nativeNumber(node, 'width'),
    height: nativeNumber(node, 'height')
});
/** `$pe._rfaec9bccb2e7a4`: the topic id the free message carries. */
const SEND_MESSAGE_TOPIC = -999;

export interface SendMessageProps {
    userId: number;
    userName: string;
    settings: ModeratorInitData;
    /** The report the message is about (-1: none). */
    issueId?: number;
    x: number;
    y: number;
    onClose: () => void;
}

// Classic v75 send_msgs window ($pe): the caption is "Msg To: <name>", the first focus of the field clears its hint text, a template from the menu replaces the field text,
// and sending an empty (or still hinted) field raises the alert; otherwise the message goes out with the issue id of the moderator tool and the window closes. The character
// count under the field is kept from the earlier message window.
export const SendMessageView: FC<SendMessageProps> = ({ userId, userName, settings, issueId = -1, x, y, onClose }) => {
    const root = useMemo(() => parseNativeLayout(sendMessagesXml), []);
    const menu = rectOf(findNativeNode(root, 'msgTemplatesSelect'));
    const input = findNativeNode(root, 'message_input');
    const send = findNativeNode(root, 'send_message_but');
    const [message, setMessage] = useState(nativeCaption(input));
    const [isHint, setIsHint] = useState(true);
    const [inputActive, setInputActive] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState(-1);
    const templates = settings.messageTemplates ?? [];

    // the window is disposed by its first send: a second click before it is gone must not send again
    const sentRef = useRef(false);
    const isHandheld = useIsHandheld();

    const onSend = () => {
        if (sentRef.current) return;

        if (isHint || isBlankModMessage(message)) {
            showModAlert(localizeWithFallback('octane.mod_tools.you_must_input_a_message_to', 'You must input a message to the user'));

            return;
        }

        sentRef.current = true;
        SendMessageComposer(new ModMessageMessageComposer(userId, message, SEND_MESSAGE_TOPIC, issueId));
        onClose();
    };

    // phone: the same field, templates and send on a page of the sheet
    if (isHandheld) {
        return (
            <HandheldModSendMessageView
                countText={
                    isHint ? '' : localizeWithFallback('modtools.native.chars', `${message.trim().length} characters`, ['count'], [`${message.trim().length}`])
                }
                message={isHint ? '' : message}
                placeholder={nativeCaption(input)}
                selectedTemplate={selectedTemplate}
                sendLabel={nativeCaption(send)}
                templateCaption={nativeCaption(findNativeNode(root, 'msgTemplatesSelect'))}
                templates={templates}
                title={localizeWithFallback('octane.mod_tools.msg_to_user_name', 'Msg To: %user_name%', ['user_name'], [String(userName)])}
                onClose={onClose}
                onFocus={() => {
                    if (isHint) {
                        setMessage('');
                        setIsHint(false);
                    }

                    setInputActive(true);
                }}
                onMessage={setMessage}
                onSend={onSend}
                onTemplate={(index) => {
                    setSelectedTemplate(index);
                    setMessage(templates[index]);
                    setIsHint(false);
                    setInputActive(true);
                }}
            />
        );
    }

    return (
        <NativeTextTree>
            <NativeWindowShell type="sendMessage" windowKey={userName} x={x} y={y}>
                <Native0Frame
                    caption={localizeWithFallback('octane.mod_tools.msg_to_user_name', 'Msg To: %user_name%', ['user_name'], [String(userName)])}
                    height={nativeNumber(root, 'height')}
                    width={nativeNumber(root, 'width')}
                    onClose={onClose}
                >
                    <Native0Input
                        active={inputActive}
                        height={nativeNumber(input, 'height')}
                        maxLength={MOD_TOOL_MESSAGE_MAX_LENGTH}
                        value={message}
                        width={nativeNumber(input, 'width')}
                        x={nativeNumber(input, 'x')}
                        y={nativeNumber(input, 'y')}
                        onChange={(value) => setMessage(value)}
                        onFocus={() => {
                            if (isHint) {
                                setMessage('');
                                setIsHint(false);
                            }

                            setInputActive(true);
                        }}
                    />
                    {!isHint && (
                        <Native0Text
                            color={0xffffff}
                            text={localizeWithFallback('modtools.native.chars', `${message.trim().length} characters`, ['count'], [`${message.trim().length}`])}
                            width={nativeNumber(input, 'width')}
                            x={nativeNumber(input, 'x')}
                            y={nativeNumber(input, 'y') + nativeNumber(input, 'height') + 4}
                        />
                    )}
                    <Native0Button
                        height={nativeNumber(send, 'height')}
                        label={nativeCaption(send)}
                        width={nativeNumber(send, 'width')}
                        x={nativeNumber(send, 'x')}
                        y={nativeNumber(send, 'y')}
                        onClick={onSend}
                    />
                    <Native0Dropmenu
                        caption={selectedTemplate >= 0 ? templates[selectedTemplate] : nativeCaption(findNativeNode(root, 'msgTemplatesSelect'))}
                        height={menu.height}
                        items={templates}
                        width={menu.width}
                        x={menu.x}
                        y={menu.y}
                        onSelect={(index) => {
                            setSelectedTemplate(index);
                            setMessage(templates[index]);
                            setIsHint(false);
                            setInputActive(true);
                        }}
                    />
                </Native0Frame>
            </NativeWindowShell>
        </NativeTextTree>
    );
};
