/**
 * Trigger editor codes as the official AIR client numbers them (TriggerConfCodes, build
 * WIN63-202610131318). Triggers the official client does not have use 1000 and up.
 */
export const WiredTriggerLayout = {
    AVATAR_SAYS_SOMETHING: 0,
    AVATAR_WALKS_ON_FURNI: 1,
    AVATAR_WALKS_OFF_FURNI: 2,
    EXECUTE_ONCE: 3,
    TOGGLE_FURNI: 4,
    EXECUTE_PERIODICALLY: 6,
    AVATAR_ENTERS_ROOM: 7,
    GAME_STARTS: 8,
    GAME_ENDS: 9,
    SCORE_ACHIEVED: 10,
    COLLISION: 11,
    EXECUTE_PERIODICALLY_LONG: 12,
    BOT_REACHED_STUFF: 13,
    BOT_REACHED_AVATAR: 14,
    RECEIVE_SIGNAL: 17,
    AVATAR_LEAVES_ROOM: 23,
    EXECUTE_PERIODICALLY_SHORT: 19,
    CLICK_FURNI: 18,
    CLICK_TILE: 21,
    CLICK_USER: 24,
    USER_PERFORMS_ACTION: 16,
    CLOCK_COUNTER: 15,
    VARIABLE_CHANGED: 22,
    USER_GETS_HANDITEM: 1001,
    DICE_ROLLED: 1000,
    PRESS_KEYBIND: 1002,
    TRANSACTION_COMPLETE: 25,
    TRANSACTION_FAIL: 26,
    /**
     * Team wins and team loses take no settings. They used to answer CUSTOM, which shares code 13
     * with the bot-reached trigger, so the window asked them which bot had arrived.
     */
    TEAM_GAME_RESULT: 1003,
    /** The long one-shot timer, in 5-second steps; it used to borrow EXECUTE_ONCE and its half seconds. */
    EXECUTE_ONCE_LONG: 1004,
    /** Say your username: the keyword dialog without the keyword and the match mode it never read. */
    AVATAR_SAYS_USERNAME: 1005,
    /**
     * Furni state is changed by anyone or anything, wired effects included; TOGGLE_FURNI (4) only
     * answers a user's click. The emulator registers it on wf_trg_state_changed.
     */
    STATE_CHANGE: 20,
    /** Official: fires once when the room loads, before any other trigger. */
    ROOM_INITIALIZED: 28,
    /** Official WIRED Link triggers: a picked Link received a message / a dataframe. */
    RECEIVE_LINK_MESSAGE: 29,
    RECEIVE_LINK_DATAFRAME: 30,
    /** Official Wired UI triggers (wf_trg_ui_closed, wf_trg_ui_input): a picked window closed by its user / one of its inputs. */
    UI_CLOSED: 32,
    UI_INPUT: 33,
    /** Official wf_trg_group_membership: a user joins / leaves the room's group or a picked group. */
    GROUP_MEMBERSHIP: 31,
    /** Official wf_trg_click_context_menu (USER_CLICKS_CONTEXT_MENU): a user clicks a WIRED menu button. */
    CLICK_CONTEXT_MENU: 35,
    /** Official wf_trg_cine_skip_camera (USER_SKIPS_CAMERA_CONTROL): a user skips the cinematic camera. */
    USER_SKIPS_CAMERA_CONTROL: 34
};
