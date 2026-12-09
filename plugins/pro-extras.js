const config = require('../config');
const { cmd } = require('../command');
const { saveSettings } = require('../lib/custom-settings');
const { sendInteractiveButtons } = require('../lib/buttons');
const {
    readStore,
    normalizePhone,
    setChatEmojis,
    deleteChatEmojis,
    setCustomReply,
    deleteCustomReply,
    addStatusSaveNum,
    removeStatusSaveNum
} = require('../lib/pro-store');

function badge(val) {
    return String(val).toLowerCase() === 'true' ? '✅ ON' : '❌ OFF';
}

// =====================================================
// 1. PER-NUMBER / PER-GROUP CUSTOM EMOJI
// =====================================================
cmd({
    pattern: 'setemoji',
    alias: ['chatemoji', 'numemoji'],
    desc: 'Set custom auto-react emoji(s) for a specific number or current chat/group',
    category: 'owner',
    react: '🎭',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, isGroup, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');
    if (!args.length) {
        return reply(
            'ℹ️ *Usage:*\n' +
            '• Kisi number ke liye: `.setemoji 03001234567 ❤️,🔥`\n' +
            '• Current DM ya Group ke liye: `.setemoji 😂,🔥,💯`'
        );
    }

    let targetKey = from;
    let emojiInput = args.join(' ');

    // Check if first argument is a phone number (10+ digits)
    const firstDigits = normalizePhone(args[0]);
    if (firstDigits.length >= 10 && args.length >= 2) {
        targetKey = firstDigits;
        emojiInput = args.slice(1).join(' ');
    } else if (!isGroup && from.endsWith('@s.whatsapp.net')) {
        targetKey = from.split('@')[0];
    }

    const emojis = emojiInput
        .split(/[,\s]+/)
        .map(e => e.trim())
        .filter(Boolean);

    if (!emojis.length) {
        return reply('❌ Valid emoji(s) enter karein, maslan: `.setemoji 03001234567 ❤️,🔥`');
    }

    setChatEmojis(targetKey, emojis);
    return reply(
        `✅ *Custom Emoji Saved!*\n` +
        `• Target: \`${targetKey}\`\n` +
        `• Emojis: ${emojis.join(' ')}\n` +
        `Ab is chat/number par auto-react inhi emojis se hoga.`
    );
});

cmd({
    pattern: 'delemoji',
    alias: ['rmemoji', 'clearemoji'],
    desc: 'Remove custom emoji for a number/chat (or all)',
    category: 'owner',
    react: '🗑️',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, isGroup, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    if ((args[0] || '').toLowerCase() === 'all') {
        deleteChatEmojis('all');
        return reply('✅ Tamam per-chat custom emojis clear kar diye gaye hain.');
    }

    let targetKey = from;
    if (args[0]) {
        const d = normalizePhone(args[0]);
        targetKey = d.length >= 10 ? d : args[0].trim();
    } else if (!isGroup && from.endsWith('@s.whatsapp.net')) {
        targetKey = from.split('@')[0];
    }

    const removed = deleteChatEmojis(targetKey);
    if (!removed) return reply(`ℹ️ \`${targetKey}\` ke liye koi custom emoji set nahi tha.`);
    return reply(`✅ \`${targetKey}\` ka custom emoji hata diya gaya hai.`);
});

cmd({
    pattern: 'emojilist',
    alias: ['chatemojis'],
    desc: 'List all per-number and per-group custom emojis',
    category: 'owner',
    react: '📋',
    filename: __filename
}, async (conn, mek, m, { isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const map = readStore().chatEmojis;
    const entries = Object.entries(map);
    if (!entries.length) {
        return reply('ℹ️ Abhi kisi number ya group ke liye alag emoji set nahi hai.\nSet karne ke liye: `.setemoji 03001234567 ❤️,🔥`');
    }
    const lines = entries.map(([k, arr], i) => `${i + 1}. \`${k}\` → ${arr.join(' ')}`);
    return reply(`*🎭 Per-Chat Custom Emojis (${entries.length})*\n\n${lines.join('\n')}`);
});

// =====================================================
// 2. AUTO STATUS SAVE FILTER COMMANDS
// =====================================================
cmd({
    pattern: 'statussaveadd',
    alias: ['addstatussave', 'savestatusnum'],
    desc: 'Restrict Auto Status Save to specific phone number(s)',
    category: 'owner',
    react: '💾',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const raw = args[0] || (from.endsWith('@s.whatsapp.net') ? from.split('@')[0] : '');
    const num = normalizePhone(raw);
    if (num.length < 10) {
        return reply('ℹ️ Usage: `.statussaveadd 03001234567` (sirf is number ke statuses auto-save honge)');
    }

    const list = addStatusSaveNum(num);
    config.AUTO_STATUS_SAVE = 'true';
    saveSettings({ AUTO_STATUS_SAVE: 'true' });

    return reply(
        `✅ *Auto Status Save Filter Updated!*\n` +
        `➕ Added: \`+${num}\`\n` +
        `📋 Total Filtered Numbers: *${list.length}*\n` +
        `• Auto Status Save: ✅ ON\n` +
        `_(Sab contacts ke statuses save karne ke liye \`.statussavedel all\` likhein.)_`
    );
});

cmd({
    pattern: 'statussavedel',
    alias: ['delstatussave'],
    desc: 'Remove number from Auto Status Save filter (or clear all)',
    category: 'owner',
    react: '🗑️',
    filename: __filename
}, async (conn, mek, m, { args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');
    if (!args[0]) return reply('ℹ️ Usage: `.statussavedel 03001234567` ya `.statussavedel all`');

    if (args[0].toLowerCase() === 'all') {
        removeStatusSaveNum('all');
        return reply('✅ Filter clear ho gaya — ab sabhi contacts ke statuses auto-save honge (jab Auto Status Save ON ho).');
    }

    const ok = removeStatusSaveNum(args[0]);
    return reply(ok ? '✅ Number filter se hata diya gaya hai.' : 'ℹ️ Ye number filter list mein nahi tha.');
});

// =====================================================
// 3. LIVE CUSTOM AUTO-REPLY MANAGER
// =====================================================
cmd({
    pattern: 'addreply',
    alias: ['setreply', 'newreply'],
    desc: 'Add a live custom auto-reply (Usage: .addreply trigger | reply text)',
    category: 'owner',
    react: '💬',
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    if (!q || !q.includes('|')) {
        return reply('ℹ️ *Usage:*\n`.addreply salam | Walaikum Assalam! Kaise hain aap?`\n`.addreply info | Ye ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 bot hai!`');
    }

    const idx = q.indexOf('|');
    const trigger = q.slice(0, idx).trim();
    const responseText = q.slice(idx + 1).trim();

    if (!trigger || !responseText) {
        return reply('❌ Trigger aur reply dono likhein, beech mein `|` lagayein.');
    }

    setCustomReply(trigger, responseText);
    config.CUSTOM_AUTO_REPLY = 'true';
    saveSettings({ CUSTOM_AUTO_REPLY: 'true' });

    return reply(
        `✅ *Custom Auto-Reply Saved!*\n` +
        `• Trigger: \`${trigger.toLowerCase()}\`\n` +
        `• Reply: ${responseText}\n` +
        `• Custom Auto-Reply: ✅ ON`
    );
});

cmd({
    pattern: 'delreply',
    alias: ['rmreply', 'removereply'],
    desc: 'Delete a saved custom auto-reply (or all)',
    category: 'owner',
    react: '🗑️',
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');
    if (!q) return reply('ℹ️ Usage: `.delreply salam` ya `.delreply all`');

    const ok = deleteCustomReply(q);
    if (!ok) return reply(`ℹ️ \`${q.trim().toLowerCase()}\` naam ka koi auto-reply nahi mila.`);
    return reply(q.trim().toLowerCase() === 'all'
        ? '✅ Tamam custom auto-replies delete kar diye gaye hain.'
        : `✅ \`${q.trim().toLowerCase()}\` auto-reply delete ho gaya hai.`);
});

cmd({
    pattern: 'replylist',
    alias: ['customreply', 'replies'],
    desc: 'View or toggle live custom auto-replies',
    category: 'owner',
    react: '📜',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const pfx = config.PREFIX || '.';
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on' || sub === 'off') {
        const val = sub === 'on' ? 'true' : 'false';
        config.CUSTOM_AUTO_REPLY = val;
        saveSettings({ CUSTOM_AUTO_REPLY: val });
        return reply(`✅ Custom Auto-Reply ab ${badge(val)} hai.`);
    }

    const entries = Object.entries(readStore().customReplies);
    const bodyText =
        `*💬 Custom Auto-Replies (${entries.length})*\n` +
        `• Status: ${badge(config.CUSTOM_AUTO_REPLY)}\n\n` +
        (entries.length
            ? entries.map(([k, v], i) => `${i + 1}. \`${k}\` → ${v}`).join('\n')
            : '_Koi custom reply add nahi hai. Add karne ke liye:_ `.addreply salam | Walaikum Assalam!`');

    return await sendInteractiveButtons(conn, from, {
        quoted: mek,
        text: bodyText,
        buttons: [
            { text: '✅ Replies ON', id: `${pfx}replylist on` },
            { text: '❌ Replies OFF', id: `${pfx}replylist off` },
            { text: '🧹 Clear All', id: `${pfx}delreply all` }
        ]
    });
});

// =====================================================
// 4. ANTI-EDIT MESSAGE LOGGER (.antiedit)
// =====================================================
cmd({
    pattern: 'antiedit',
    alias: ['editlog'],
    desc: 'Log original and edited messages to Owner DM when someone edits a message',
    category: 'owner',
    react: '✏️',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const pfx = config.PREFIX || '.';
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on' || sub === 'true') {
        config.ANTI_EDIT = 'true';
        saveSettings({ ANTI_EDIT: 'true' });
        return reply('✏️ *Anti-Edit Logger ON ho gaya hai!*\nAb koi bhi message edit karega to purana aur naya message dono aapke DM mein aa jayenge.');
    }
    if (sub === 'off' || sub === 'false') {
        config.ANTI_EDIT = 'false';
        saveSettings({ ANTI_EDIT: 'false' });
        return reply('❌ *Anti-Edit Logger OFF kar diya gaya hai.*');
    }

    return await sendInteractiveButtons(conn, from, {
        quoted: mek,
        text:
            `*✏️ Anti-Edit Message Logger*\n\n` +
            `• Status: ${badge(config.ANTI_EDIT)}\n` +
            `Jab koi apna message bhej kar edit karega to purana aur naya dono text aapke DM mein log honge.`,
        buttons: [
            { text: '✅ Anti-Edit ON', id: `${pfx}antiedit on` },
            { text: '❌ Anti-Edit OFF', id: `${pfx}antiedit off` }
        ]
    });
});
