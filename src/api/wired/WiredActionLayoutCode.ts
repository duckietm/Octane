/**
 * Official action codes (AIR ActionTypeCodes, build WIN63-202610131318). Codes from 1000 up are our
 * own actions: 1000 plus the code they had before the official table, so they stay traceable.
 */
export const WiredActionLayoutCode = {
    TOGGLE_FURNI_STATE: 0,
    RESET: 1,
    SET_FURNI_STATE: 3,
    MOVE_FURNI: 4,
    GIVE_SCORE: 6,
    CHAT: 7,
    TELEPORT: 8,
    JOIN_TEAM: 9,
    LEAVE_TEAM: 10,
    CHASE: 11,
    FLEE: 12,
    MOVE_AND_ROTATE_FURNI: 13,
    GIVE_SCORE_TO_PREDEFINED_TEAM: 14,
    TOGGLE_TO_RANDOM_STATE: 15,
    MOVE_FURNI_TO: 16,
    GIVE_REWARD: 17,
    CALL_ANOTHER_STACK: 18,
    KICK_FROM_ROOM: 19,
    MUTE_USER: 20,
    BOT_TELEPORT: 21,
    BOT_MOVE: 22,
    BOT_TALK: 23,
    BOT_GIVE_HAND_ITEM: 24,
    BOT_FOLLOW_AVATAR: 25,
    BOT_CHANGE_FIGURE: 26,
    BOT_TALK_DIRECT_TO_AVTR: 27,
    CONTROL_CLOCK: 28,
    SET_ALTITUDE: 29,
    SEND_SIGNAL: 30,
    FREEZE: 31,
    UNFREEZE: 32,
    RELATIVE_MOVE: 33,
    FURNI_TO_FURNI: 34,
    FURNI_TO_USER: 35,
    NEG_CALL_ANOTHER_STACK: 36,
    NEG_SEND_SIGNAL: 37,
    ADJUST_CLOCK: 38,
    GIVE_VARIABLE: 39,
    REMOVE_VARIABLE: 40,
    CHANGE_VARIABLE_VALUE: 41,
    MOVE_ROTATE_USER: 42,
    USER_TO_FURNI: 43,
    TELEPORT_TO_ROOM: 44,
    GIVE_CURRENCY_FROM_CHEST: 45,
    GIVE_FURNI_FROM_CHEST: 46,
    INIT_TRANSACTION: 47,
    CANCEL_TRANSACTION: 48,
    WRITE_TO_LOGS: 49,
    /** AIR's negative code of Write to Logs; AIR ActionTypes.getByCode opens the same editor for it. */
    WRITE_TO_LOGS_NEGATIVE: 50,
    PROGRESS_ACHIEVEMENT: 51,
    /** Official give effect (wf_act_give_effect). */
    EFFECT_ID: 52,
    OVERRIDE_HEIGHT: 53,
    CLICK_SETTINGS: 54,
    PLACE_FURNI: 55,
    REMOVE_FURNI: 56,
    MOVE_FURNI_AS_GROUP: 57,
    PROGRESS_REWARD_TRACK: 58,
    RESET_REWARD_TRACK: 59,
    CHANGE_OPACITY: 61,
    SET_FURNI_HIGHLIGHT: 62,
    /** Official WIRED Link actions. */
    SEND_LINK_MESSAGE: 63,
    SEND_LINK_DATAFRAME: 64,
    /** Official Wired UI actions (wf_act_open_ui, wf_act_close_ui). */
    OPEN_UI: 67,
    CLOSE_UI: 68,
    /** Official group boxes (wf_act_invite_group, wf_act_remove_group). */
    INVITE_TO_GROUP: 65,
    REMOVE_FROM_GROUP: 66,
    /** Official wf_act_pet_move: the named / selected pets walk to the picked furni. */
    PET_MOVE: 77,
    /** Official wf_act_user_walk_to_furni (only while WIRED controls the user's camera); ours is WALK_TO_FURNI (1115). */
    USER_WALK_TO_FURNI: 78,
    /** Official wf_act_move_furni_towards. */
    MOVE_FURNI_TOWARDS: 81,
    /** Official wf_act_set_speech_visibility. */
    SET_SPEECH_VISIBILITY: 82,
    /** Official wf_act_give_user_effect / wf_act_give_user_effect_sandbox. */
    GIVE_USER_EFFECT: 83,
    GIVE_USER_EFFECT_SANDBOX: 84,
    /** Official wf_act_play_trax_sound. */
    PLAY_TRAX_SOUND: 85,
    /** Official cinematic camera actions (wf_act_cine_*); the code is also the camera operation's code. */
    STOP_CAMERA_CONTROL: 70,
    CAMERA_SHAKE: 71,
    MOVE_CAMERA: 72,
    CAMERA_FOLLOWS_OBJECT: 73,
    ZOOM_CAMERA: 74,
    CAMERA_FX: 75,
    CONTROL_USER_CAMERA: 76,
    DARKNESS: 79,
    CINEMATIC_SPEECH: 80,
    CLOSE_CINEMATIC_SPEECH: 86,

    // Ours.
    SET_ROLLER_SPEED: 1088,
    BOT_DANCE: 1089,
    GIVE_POINTS_TYPE: 1090,
    GIVE_OR_TAKE_FURNI: 1091,
    PLAY_YOUTUBE: 1092,
    QUICK_BOPPER: 1093,
    SET_ROOM_AD: 1094,
    WALK_TO_FURNI: 1115,
    USER_TARGET: 1116,
    MOVE_USER_TILES: 1117,
    EFFECT_AMOUNT: 1118,
    EFFECT_BADGE: 1119,
    EFFECT_TAG: 1120,
    EFFECT_MESSAGE: 1122,
    EFFECT_TEXT: 1123,
    ALL_USERS_LEAVE_TEAM: 1124,
    MODIFY_ARRAY: 1126,
    /** Ours (wf_act_move_group_step): the selected furni step one tile in a compass direction. */
    MOVE_FURNI_GROUP_STEP: 1154,
    /** Ours (wf_act_spawn_furni): mint a new furni by base item id. */
    SPAWN_FURNI: 1155,
    /** Ours (wf_act_pickup_furni): pick the furni up into its owner's inventory. */
    PICKUP_FURNI: 1156,
    /** Ours (wf_act_give_handitem): it shared the official give effect's code (52). */
    GIVE_HAND_ITEM: 1157
};
