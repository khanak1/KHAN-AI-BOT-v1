const fs = require('fs');
const { applySavedSettings } = require('./lib/custom-settings');
if (fs.existsSync('config.env')) require('dotenv').config({ path: './config.env' });

function convertToBool(text, fault = 'true') {
    return text === fault ? true : false;
}

const config = {
    // Session & Auth
    SESSION_ID: process.env.SESSION_ID || "",

    // Bot Configuration
    PREFIX: process.env.PREFIX || ".",
    BOT_NAME: process.env.BOT_NAME || "ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭",
    OWNER_NUMBER: process.env.OWNER_NUMBER || "923556159234",
    OWNER_NAME: process.env.OWNER_NAME || "Afzaal Khan",
    DESCRIPTION: process.env.DESCRIPTION || "*© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 | By Afzaal Khan*",

    // WhatsApp Channel Configuration (auto-resolves JID on connect)
    CHANNEL_INVITE_CODE: process.env.CHANNEL_INVITE_CODE || "0029VaHJSUeC6Zvq89X23w2k",
    CHANNEL_URL: process.env.CHANNEL_URL || "https://whatsapp.com/channel/0029VaHJSUeC6Zvq89X23w2k",
    CHANNEL_NAME: process.env.CHANNEL_NAME || "The'w Khan 🪽💜",
    CHANNEL_JID: process.env.CHANNEL_JID || "",

    // Alive Message
    ALIVE_IMG: process.env.ALIVE_IMG || "",
    LIVE_MSG: process.env.LIVE_MSG || "> ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 IS ACTIVE AND ALIVE ⚡\n\nPowered by Afzaal Khan",

    // Mode Settings
    MODE: process.env.MODE || "public", // public, private, inbox, groups
    PUBLIC_MODE: process.env.PUBLIC_MODE || "true",
    ALWAYS_ONLINE: process.env.ALWAYS_ONLINE || "true",

    // Message Features
    READ_MESSAGE: process.env.READ_MESSAGE || "false",
    AUTO_TYPING: process.env.AUTO_TYPING || "false",
    AUTO_RECORDING: process.env.AUTO_RECORDING || "false",
    AUTO_VOICE: process.env.AUTO_VOICE || "false",
    AUTO_STICKER: process.env.AUTO_STICKER || "false",
    AUTO_REPLY: process.env.AUTO_REPLY || "false",

    // Reaction Settings (Auto Message React)
    AUTO_REACT: process.env.AUTO_REACT || "true",
    AUTO_REACT_SCOPE: process.env.AUTO_REACT_SCOPE || "all", // all | inbox | groups
    HEART_REACT: process.env.HEART_REACT || "false",
    CUSTOM_REACT: process.env.CUSTOM_REACT || "false",
    CUSTOM_REACT_EMOJIS: process.env.CUSTOM_REACT_EMOJIS || "💝,💖,💗,❤️‍🔥,❤️‍🩹,❤️,🩷,🧡,💛,💚,💙,🩵,💜,🤎,🖤,🤍",

    // Status Features
    AUTO_STATUS_SEEN: process.env.AUTO_STATUS_SEEN || "true",
    AUTO_STATUS_REACT: process.env.AUTO_STATUS_REACT || "true",
    AUTO_STATUS_REPLY: process.env.AUTO_STATUS_REPLY || "false",
    AUTO_STATUS_SAVE: process.env.AUTO_STATUS_SAVE || "false",
    SILENT_STATUS_SAVE: process.env.SILENT_STATUS_SAVE || "true",
    SILENT_STATUS_WORDS: process.env.SILENT_STATUS_WORDS || "nice,wow,wah,awesome,mast,zabardast,🔥,❤️,😍,👌",
    AUTO_STATUS__MSG: process.env.AUTO_STATUS__MSG || "*🎉👀 Seen by ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 🚀🔥*",

    // Anti Features
    ANTI_LINK: process.env.ANTI_LINK || "false",
    ANTI_BAD: process.env.ANTI_BAD || "false",
    ANTI_BAD_WORD: process.env.ANTI_BAD_WORD || process.env.ANTI_BAD || "false",
    ANTI_DELETE: process.env.ANTI_DELETE || "true",
    ANTI_VV: process.env.ANTI_VV || "true", // Auto Anti View-Once
    ANTI_VV_MODE: process.env.ANTI_VV_MODE || "dm", // 'dm' (Owner DM) or 'same' (same chat)
    DELETE_LINKS: process.env.DELETE_LINKS || "false",

    // Pro Protection & Automation Settings
    ANTI_CALL: process.env.ANTI_CALL || "true",
    ANTI_EDIT: process.env.ANTI_EDIT || "true",
    CUSTOM_AUTO_REPLY: process.env.CUSTOM_AUTO_REPLY || "false",
    AUTO_DL: process.env.AUTO_DL || "false",
    GHOST_MODE: process.env.GHOST_MODE || "false",
    REMOVEBG_API_KEY: process.env.REMOVEBG_API_KEY || "",
    GROQ_API_KEY: process.env.GROQ_API_KEY || "",
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || "",
    OCR_API_KEY: process.env.OCR_API_KEY || "helloworld",
    GROUP_WELCOME: process.env.GROUP_WELCOME || "false",
    CMD_COOLDOWN_MS: process.env.CMD_COOLDOWN_MS || "1200",
    REACT_DELAY_MS: process.env.REACT_DELAY_MS || "800",
    AUTO_REACT_BLACKLIST: process.env.AUTO_REACT_BLACKLIST || "",
    AUTO_REACT_WHITELIST: process.env.AUTO_REACT_WHITELIST || "",
    AUTO_REACT_GROUPS: process.env.AUTO_REACT_GROUPS || "",
    REACT_ALL_CHATS: process.env.REACT_ALL_CHATS || "true",
    REACT_SAVED_NUMS: process.env.REACT_SAVED_NUMS || "false",
    REACT_ALL_GROUPS: process.env.REACT_ALL_GROUPS || "false",
    REACT_SAVED_GROUPS: process.env.REACT_SAVED_GROUPS || "false",

    // Anti-Delete Settings
    ANTI_DEL_PATH: process.env.ANTI_DEL_PATH || "log", // 'log' or 'same'
};

module.exports = applySavedSettings(config);
