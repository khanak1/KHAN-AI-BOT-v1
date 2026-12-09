const { sendInteractiveButtons } = require('../lib/buttons');
const config = require('../config');
const { cmd } = require('../command');
const { saveSettings } = require('../lib/custom-settings');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

const DEFAULT_EMOJIS = '😊,👍,😂,💯,🔥,🙏,🎉,👏,😎,❤️';

function formatBool(val) {
    return String(val).toLowerCase() === 'true' ? '✅ ON' : '❌ OFF';
}

// =====================================================
// 1. AUTO MESSAGE REACT LIVE CONTROL
// =====================================================
cmd({
    pattern: 'autoreact',
    alias: ['automsgreact', 'msgreact'],
    desc: 'Control automatic emoji reactions on incoming messages',
    category: 'owner',
    react: '⚡',
    filename: __filename
}, async (conn, mek, m, { args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const sub = (args[0] || 'status').toLowerCase();

    if (sub === 'on' || sub === 'true') {
        config.AUTO_REACT = 'true';
        saveSettings({ AUTO_REACT: 'true' });
        return reply(
            `✅ *Auto Message React ON ho gaya hai!*\n` +
            `• Scope: *${config.AUTO_REACT_SCOPE || 'all'}*\n` +
            `• Heart Mode: ${formatBool(config.HEART_REACT)}\n` +
            `• Custom Emojis: ${formatBool(config.CUSTOM_REACT)}`
        );
    }

    if (sub === 'off' || sub === 'false') {
        config.AUTO_REACT = 'false';
        config.CUSTOM_REACT = 'false';
        config.HEART_REACT = 'false';
        saveSettings({ AUTO_REACT: 'false', CUSTOM_REACT: 'false', HEART_REACT: 'false' });
        return reply('❌ *Auto Message React OFF ho gaya hai.*');
    }

    if (sub === 'mode' || sub === 'scope') {
        const mode = (args[1] || '').toLowerCase();
        if (!['all', 'inbox', 'groups'].includes(mode)) {
            return reply('ℹ️ Usage:\n`.autoreact mode all` (Inbox + Groups)\n`.autoreact mode inbox` (Sirf DM)\n`.autoreact mode groups` (Sirf Groups)');
        }
        config.AUTO_REACT_SCOPE = mode;
        saveSettings({ AUTO_REACT_SCOPE: mode });
        return reply(`✅ Auto Message React scope *${mode}* set ho gaya hai.`);
    }

    if (sub === 'heart') {
        const state = (args[1] || 'on').toLowerCase();
        if (state === 'on' || state === 'true') {
            config.AUTO_REACT = 'true';
            config.HEART_REACT = 'true';
            config.CUSTOM_REACT = 'false';
            saveSettings({ AUTO_REACT: 'true', HEART_REACT: 'true', CUSTOM_REACT: 'false' });
            return reply('❤️ *Heart-only Auto React ON ho gaya hai!*');
        }
        config.HEART_REACT = 'false';
        saveSettings({ HEART_REACT: 'false' });
        return reply('✅ Heart-only mode OFF kar diya gaya hai.');
    }

    if (sub === 'emoji' || sub === 'emojis' || sub === 'set') {
        const raw = args.slice(1).join(' ').trim();
        if (!raw) {
            return reply('ℹ️ Usage: `.autoreact emoji 🔥,❤️,😂,💯` ya `.autoreact emoji default`');
        }
        if (raw.toLowerCase() === 'default') {
            config.CUSTOM_REACT = 'false';
            config.CUSTOM_REACT_EMOJIS = DEFAULT_EMOJIS;
            saveSettings({ CUSTOM_REACT: 'false', CUSTOM_REACT_EMOJIS: DEFAULT_EMOJIS });
            return reply(`✅ Default emojis restore ho gaye:\n${DEFAULT_EMOJIS}`);
        }
        const cleaned = raw
            .split(/[,\s]+/)
            .map(e => e.trim())
            .filter(Boolean)
            .join(',');
        if (!cleaned) return reply('❌ Valid emojis enter karein, maslan: `.autoreact emoji 🔥,❤️,😂`');

        config.AUTO_REACT = 'true';
        config.CUSTOM_REACT = 'true';
        config.HEART_REACT = 'false';
        config.CUSTOM_REACT_EMOJIS = cleaned;
        saveSettings({
            AUTO_REACT: 'true',
            CUSTOM_REACT: 'true',
            HEART_REACT: 'false',
            CUSTOM_REACT_EMOJIS: cleaned
        });
        return reply(`✅ *Custom Auto-React Emojis set ho gaye!*\nEmojis: ${cleaned}`);
    }

    const pfx = config.PREFIX || '.';
    return await sendInteractiveButtons(conn, mek.key.remoteJid, {
        quoted: mek,
        text:
            `*⚡ Auto Message React Settings*\n\n` +
            `• Auto React: ${formatBool(config.AUTO_REACT)}\n` +
            `• Scope: *${config.AUTO_REACT_SCOPE || 'all'}*\n` +
            `• Heart Mode: ${formatBool(config.HEART_REACT)}\n` +
            `• Custom Emojis Mode: ${formatBool(config.CUSTOM_REACT)}\n` +
            `• Emojis: ${config.CUSTOM_REACT_EMOJIS || DEFAULT_EMOJIS}`,
        buttons: [
            { text: '✅ React ON', id: `${pfx}autoreact on` },
            { text: '❌ React OFF', id: `${pfx}autoreact off` },
            { text: '❤️ Heart Mode', id: `${pfx}autoreact heart on` },
            { text: '💬 Inbox Only', id: `${pfx}autoreact mode inbox` },
            { text: '👥 Groups Only', id: `${pfx}autoreact mode groups` }
        ]
    });
});

// =====================================================
// 2. ANTI VIEW-ONCE LIVE CONTROL
// =====================================================
cmd({
    pattern: 'antivv',
    alias: ['antiviewonce'],
    desc: 'Enable/disable automatic Anti-View-Once media saver',
    category: 'owner',
    react: '👁️',
    filename: __filename
}, async (conn, mek, m, { args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const sub = (args[0] || 'status').toLowerCase();

    if (sub === 'on' || sub === 'true') {
        config.ANTI_VV = 'true';
        saveSettings({ ANTI_VV: 'true' });
        return reply(
            `✅ *Auto Anti-View-Once ON ho gaya hai!*\n` +
            `• Delivery Mode: *${config.ANTI_VV_MODE || 'dm'}* (${(config.ANTI_VV_MODE || 'dm') === 'dm' ? 'Owner DM' : 'Same Chat'})\n` +
            `Ab koi bhi view-once photo, video ya voice note automatically unlock ho kar save ho jayegi.`
        );
    }

    if (sub === 'off' || sub === 'false') {
        config.ANTI_VV = 'false';
        saveSettings({ ANTI_VV: 'false' });
        return reply('❌ *Auto Anti-View-Once OFF ho gaya hai.* (Aap phir bhi `.vv` reply se manually unlock kar sakte hain.)');
    }

    if (sub === 'mode') {
        const mode = (args[1] || '').toLowerCase();
        if (!['dm', 'same'].includes(mode)) {
            return reply('ℹ️ Usage:\n`.antivv mode dm` (Owner ke DM mein privately bheje)\n`.antivv mode same` (Ussi chat mein unlock kare)');
        }
        config.ANTI_VV_MODE = mode;
        saveSettings({ ANTI_VV_MODE: mode });
        return reply(`✅ Anti-View-Once mode *${mode}* set ho gaya hai.`);
    }

    const pfx = config.PREFIX || '.';
    return await sendInteractiveButtons(conn, mek.key.remoteJid, {
        quoted: mek,
        text:
            `*👁️ Anti-View-Once Settings*\n\n` +
            `• Auto Anti-VV: ${formatBool(config.ANTI_VV)}\n` +
            `• Mode: *${config.ANTI_VV_MODE || 'dm'}*\n` +
            `• Manual unlock: Kisi bhi view-once par \`${pfx}vv\` reply karein`,
        buttons: [
            { text: '✅ Anti-VV ON', id: `${pfx}antivv on` },
            { text: '❌ Anti-VV OFF', id: `${pfx}antivv off` },
            { text: '📩 Send to Owner DM', id: `${pfx}antivv mode dm` },
            { text: '💬 Reveal in Same Chat', id: `${pfx}antivv mode same` }
        ]
    });
});

// =====================================================
// 3. AUTO STATUS SEEN / REACT / REPLY LIVE CONTROL
// =====================================================
cmd({
    pattern: 'autostatus',
    alias: ['statusauto'],
    desc: 'Control auto status seen, react, and reply live',
    category: 'owner',
    react: '👀',
    filename: __filename
}, async (conn, mek, m, { args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const target = (args[0] || 'status').toLowerCase();
    const state = (args[1] || '').toLowerCase();

    if (target === 'seen' && ['on', 'off'].includes(state)) {
        const val = state === 'on' ? 'true' : 'false';
        config.AUTO_STATUS_SEEN = val;
        saveSettings({ AUTO_STATUS_SEEN: val });
        return reply(`✅ Auto Status Seen ab ${formatBool(val)} hai.`);
    }

    if (target === 'react' && ['on', 'off'].includes(state)) {
        const val = state === 'on' ? 'true' : 'false';
        config.AUTO_STATUS_REACT = val;
        saveSettings({ AUTO_STATUS_REACT: val });
        return reply(`✅ Auto Status React ab ${formatBool(val)} hai.`);
    }

    if (target === 'reply' && ['on', 'off'].includes(state)) {
        const val = state === 'on' ? 'true' : 'false';
        config.AUTO_STATUS_REPLY = val;
        saveSettings({ AUTO_STATUS_REPLY: val });
        return reply(`✅ Auto Status Reply ab ${formatBool(val)} hai.`);
    }

    if (target === 'save' && ['on', 'off'].includes(state)) {
        const val = state === 'on' ? 'true' : 'false';
        config.AUTO_STATUS_SAVE = val;
        saveSettings({ AUTO_STATUS_SAVE: val });
        return reply(`✅ Auto Status Save (to Owner DM) ab ${formatBool(val)} hai.`);
    }

    const pfx = config.PREFIX || '.';
    return await sendInteractiveButtons(conn, mek.key.remoteJid, {
        quoted: mek,
        text:
            `*👀 Auto Status Settings*\n\n` +
            `• Auto Status Seen: ${formatBool(config.AUTO_STATUS_SEEN)}\n` +
            `• Auto Status React: ${formatBool(config.AUTO_STATUS_REACT)}\n` +
            `• Auto Status Reply: ${formatBool(config.AUTO_STATUS_REPLY)}\n` +
            `• Auto Status Save (DM): ${formatBool(config.AUTO_STATUS_SAVE)}`,
        buttons: [
            { text: '👀 Seen ON', id: `${pfx}autostatus seen on` },
            { text: '🚫 Seen OFF', id: `${pfx}autostatus seen off` },
            { text: '❤️ React ON', id: `${pfx}autostatus react on` },
            { text: '❌ React OFF', id: `${pfx}autostatus react off` },
            { text: String(config.AUTO_STATUS_SAVE) === 'true' ? '💾 Save OFF' : '💾 Save ON', id: `${pfx}autostatus save ${String(config.AUTO_STATUS_SAVE) === 'true' ? 'off' : 'on'}` }
        ]
    });
});

// =====================================================
// 4. STATUS DOWNLOADER COMMAND
// =====================================================
cmd({
    pattern: 'statusdl',
    alias: ['savestatus', 'dlstatus', 'getstatus'],
    desc: 'Reply to any WhatsApp status to download/save it',
    category: 'downloader',
    react: '📥',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const ctxInfo = mek.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = ctxInfo?.quotedMessage;
        if (!quotedMsg) {
            return reply('❌ Kisi bhi WhatsApp status par reply karke `.statusdl` likhein.');
        }

        const inner =
            quotedMsg.ephemeralMessage?.message ||
            quotedMsg.viewOnceMessage?.message ||
            quotedMsg.viewOnceMessageV2?.message ||
            quotedMsg;

        const downloadBuf = async (mediaObj, mediaType) => {
            const stream = await downloadContentFromMessage(mediaObj, mediaType);
            let buffer = Buffer.from([]);
            for await (const chunk of stream) {
                buffer = Buffer.concat([buffer, chunk]);
            }
            return buffer;
        };

        if (inner.imageMessage) {
            const buffer = await downloadBuf(inner.imageMessage, 'image');
            return await conn.sendMessage(from, {
                image: buffer,
                caption: inner.imageMessage.caption || '📥 *Status Downloaded*'
            }, { quoted: mek });
        }

        if (inner.videoMessage) {
            const buffer = await downloadBuf(inner.videoMessage, 'video');
            return await conn.sendMessage(from, {
                video: buffer,
                caption: inner.videoMessage.caption || '📥 *Status Downloaded*'
            }, { quoted: mek });
        }

        if (inner.audioMessage) {
            const buffer = await downloadBuf(inner.audioMessage, 'audio');
            return await conn.sendMessage(from, {
                audio: buffer,
                mimetype: inner.audioMessage.mimetype || 'audio/mp4',
                ptt: Boolean(inner.audioMessage.ptt)
            }, { quoted: mek });
        }

        const textStatus = inner.conversation || inner.extendedTextMessage?.text;
        if (textStatus) {
            return await reply(`📥 *Saved Text Status:*\n\n${textStatus}`);
        }

        return reply('❌ Ye status format supported nahi hai.');
    } catch (error) {
        console.error('StatusDL error:', error);
        return reply(`❌ Status download error: ${error.message}`);
    }
});

// =====================================================
// 5. WHATSAPP CHANNEL JID RESOLVER & UPDATER
// =====================================================
cmd({
    pattern: 'channeljid',
    alias: ['getchanneljid', 'chjid'],
    desc: 'Get WhatsApp Channel @newsletter JID from invite link',
    category: 'owner',
    react: '📢',
    filename: __filename
}, async (conn, mek, m, { args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');
    try {
        const input = (args[0] || config.CHANNEL_INVITE_CODE || '').trim();
        const code = input.includes('whatsapp.com/channel/')
            ? input.split('whatsapp.com/channel/')[1].split(/[/?#]/)[0]
            : input;

        if (!code) {
            return reply('ℹ️ Usage: `.channeljid https://whatsapp.com/channel/0029VaHJSUeC6Zvq89X23w2k`');
        }

        const meta = await conn.newsletterMetadata('invite', code);
        if (!meta?.id) {
            return reply('❌ Channel JID fetch nahi ho saki. Link verify karein.');
        }

        config.CHANNEL_INVITE_CODE = code;
        config.CHANNEL_URL = `https://whatsapp.com/channel/${code}`;
        config.CHANNEL_JID = meta.id;
        if (meta.name) config.CHANNEL_NAME = meta.name;

        saveSettings({
            CHANNEL_INVITE_CODE: config.CHANNEL_INVITE_CODE,
            CHANNEL_URL: config.CHANNEL_URL,
            CHANNEL_JID: config.CHANNEL_JID,
            CHANNEL_NAME: config.CHANNEL_NAME
        });

        return reply(
            `✅ *Channel JID Updated & Saved!*

` +
            `• Name: *${config.CHANNEL_NAME}*
` +
            `• JID: \`${config.CHANNEL_JID}\`
` +
            `• Link: ${config.CHANNEL_URL}`
        );
    } catch (err) {
        console.error('channeljid error:', err);
        return reply(`❌ Error fetching channel JID: ${err.message}`);
    }
});

// =====================================================
// 6. SILENT STATUS SAVE CONTROL (.silentstatus)
// =====================================================
cmd({
    pattern: 'silentstatus',
    alias: ['quietstatus', 'secretstatus'],
    desc: 'Silently save any already-posted status to your DM when you reply with trigger words',
    category: 'owner',
    react: '🤫',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const pfx = config.PREFIX || '.';
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'on' || sub === 'true') {
        config.SILENT_STATUS_SAVE = 'true';
        saveSettings({ SILENT_STATUS_SAVE: 'true' });
        return reply('🤫 *Silent Status Save ON ho gaya hai!*\nKisi bhi status par trigger word (jaise `nice`, `wow`, `🔥`) reply karein — media chupke se aapke DM mein aa jayega.');
    }

    if (sub === 'off' || sub === 'false') {
        config.SILENT_STATUS_SAVE = 'false';
        saveSettings({ SILENT_STATUS_SAVE: 'false' });
        return reply('❌ *Silent Status Save OFF kar diya gaya hai.*');
    }

    if (sub === 'words' || sub === 'set') {
        const raw = args.slice(1).join(' ').trim();
        if (!raw) return reply('ℹ️ Usage: `.silentstatus words nice,wow,wah,🔥,❤️`');
        const cleaned = raw.split(/[,\s]+/).map(w => w.trim()).filter(Boolean).join(',');
        config.SILENT_STATUS_WORDS = cleaned;
        config.SILENT_STATUS_SAVE = 'true';
        saveSettings({ SILENT_STATUS_WORDS: cleaned, SILENT_STATUS_SAVE: 'true' });
        return reply(`✅ *Silent Status Triggers Updated!*
Words: ${cleaned}`);
    }

    return await sendInteractiveButtons(conn, from, {
        quoted: mek,
        text:
            `*🤫 Silent Status Save Settings*\n\n` +
            `• Status: ${formatBool(config.SILENT_STATUS_SAVE)}\n` +
            `• Triggers: ${config.SILENT_STATUS_WORDS}\n\n` +
            `Kisi bhi already-posted status par in mein se koi lafz/emoji reply karein — samne wale ko sirf compliment dikhega aur media chupke se aapke DM mein save ho jayega!\n\n` +
            `*Triggers badalne ke liye:* \`${pfx}silentstatus words nice,wow,🔥,❤️\``,
        buttons: [
            { text: '✅ Silent Save ON', id: `${pfx}silentstatus on` },
            { text: '❌ Silent Save OFF', id: `${pfx}silentstatus off` }
        ]
    });
});
