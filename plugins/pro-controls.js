const config = require('../config');
const { cmd } = require('../command');
const { saveSettings } = require('../lib/custom-settings');
const { sendInteractiveButtons, getDefaultBanner } = require('../lib/buttons');

function badge(val) {
    return String(val).toLowerCase() === 'true' ? '✅ ON' : '❌ OFF';
}

function parseList(raw) {
    return String(raw || '')
        .split(',')
        .map(v => v.trim())
        .filter(Boolean);
}

function saveList(key, arr) {
    const clean = [...new Set(arr.map(v => v.trim()).filter(Boolean))].join(',');
    config[key] = clean;
    saveSettings({ [key]: clean });
    return clean;
}

// =====================================================
// 1. ALL-IN-ONE OWNER CONTROL PANEL (.panel / .settings)
// =====================================================
cmd({
    pattern: 'panel',
    alias: ['settings', 'control', 'dashboard'],
    desc: 'All-in-one owner control panel for bot settings',
    category: 'owner',
    react: '🎛️',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const pfx = config.PREFIX || '.';
    const action = (args[0] || '').toLowerCase();
    const val = (args[1] || '').toLowerCase();

    // Quick sub-actions from buttons or text
    if (action === 'mode' && ['public', 'private', 'inbox', 'groups'].includes(val)) {
        config.MODE = val;
        saveSettings({ MODE: val });
        return reply(`✅ Bot Mode ab *${val.toUpperCase()}* set ho gaya hai.`);
    }
    if (action === 'antidelete' && ['on', 'off'].includes(val)) {
        const b = val === 'on' ? 'true' : 'false';
        config.ANTI_DELETE = b;
        saveSettings({ ANTI_DELETE: b });
        return reply(`✅ Anti-Delete ab ${badge(b)} hai.`);
    }
    if (action === 'autotyping' && ['on', 'off'].includes(val)) {
        const b = val === 'on' ? 'true' : 'false';
        config.AUTO_TYPING = b;
        saveSettings({ AUTO_TYPING: b });
        return reply(`✅ Auto-Typing ab ${badge(b)} hai.`);
    }
    if (action === 'antilink' && ['on', 'off'].includes(val)) {
        const b = val === 'on' ? 'true' : 'false';
        config.ANTI_LINK = b;
        saveSettings({ ANTI_LINK: b });
        return reply(`✅ Anti-Link ab ${badge(b)} hai.`);
    }

    const blCount = parseList(config.AUTO_REACT_BLACKLIST).length;
    const wlCount = parseList(config.AUTO_REACT_WHITELIST).length;

    const panelText =
        `╭━━━〔 *🎛️ ${config.BOT_NAME} PANEL* 〕━━━┈⊷\n` +
        `┃ 👑 *Owner:* ${config.OWNER_NAME}\n` +
        `┃ 🌐 *Mode:* ${(config.MODE || 'public').toUpperCase()}\n` +
        `┃\n` +
        `┃ ⚡ *Auto Message React:* ${badge(config.AUTO_REACT)} (${config.AUTO_REACT_SCOPE || 'all'})\n` +
        `┃ 🚫 *React Blacklist / Whitelist:* ${blCount} / ${wlCount}\n` +
        `┃ 👁️ *Auto Anti-View-Once:* ${badge(config.ANTI_VV)} (${config.ANTI_VV_MODE || 'dm'})\n` +
        `┃ 👀 *Auto Status Seen:* ${badge(config.AUTO_STATUS_SEEN)}\n` +
        `┃ ❤️ *Auto Status React:* ${badge(config.AUTO_STATUS_REACT)}\n` +
        `┃ 🗑️ *Anti-Delete:* ${badge(config.ANTI_DELETE)}\n` +
        `┃ 📞 *Anti-Call:* ${badge(config.ANTI_CALL)}\n` +
        `┃ 👋 *Group Welcome:* ${badge(config.GROUP_WELCOME)}\n` +
        `┃ 🔗 *Anti-Link:* ${badge(config.ANTI_LINK)}\n` +
        `┃ ⌨️ *Auto-Typing:* ${badge(config.AUTO_TYPING)}\n` +
        `┃ ⏱️ *Cooldown / React Delay:* ${config.CMD_COOLDOWN_MS || 1200}ms / ${config.REACT_DELAY_MS || 800}ms\n` +
        `╰━━━━━━━━━━━━━━━━━━━━┈⊷\n\n` +
        `*Quick Commands:*\n` +
        `• \`${pfx}panel mode public|private|inbox|groups\`\n` +
        `• \`${pfx}panel antidelete on|off\`\n` +
        `• \`${pfx}panel autotyping on|off\`\n` +
        `• \`${pfx}panel antilink on|off\``;

    return await sendInteractiveButtons(conn, from, {
        image: getDefaultBanner(),
        text: panelText,
        quoted: mek,
        buttons: [
            { text: config.MODE === 'private' ? '🌐 Public Mode' : '🔒 Private Mode', id: `${pfx}panel mode ${config.MODE === 'private' ? 'public' : 'private'}` },
            { text: '⚡ Auto React', id: `${pfx}autoreact` },
            { text: '👁️ Anti-VV', id: `${pfx}antivv` },
            { text: '📞 Anti-Call', id: `${pfx}anticall` },
            { text: '👋 Welcome', id: `${pfx}welcome` }
        ]
    });
});

// =====================================================
// 2. ANTI-CALL PROTECTION (.anticall)
// =====================================================
cmd({
    pattern: 'anticall',
    alias: ['rejectcall', 'nocall'],
    desc: 'Auto-reject incoming WhatsApp calls (owner exempt)',
    category: 'owner',
    react: '📵',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const pfx = config.PREFIX || '.';
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'on' || sub === 'true') {
        config.ANTI_CALL = 'true';
        saveSettings({ ANTI_CALL: 'true' });
        return reply('📵 *Anti-Call ON ho gaya hai!*\nAb koi bhi unknown voice/video call aane par auto-reject ho kar polite message chala jayega.');
    }

    if (sub === 'off' || sub === 'false') {
        config.ANTI_CALL = 'false';
        saveSettings({ ANTI_CALL: 'false' });
        return reply('❌ *Anti-Call OFF kar diya gaya hai.*');
    }

    return await sendInteractiveButtons(conn, from, {
        quoted: mek,
        text:
            `*📵 Anti-Call Protection*\n\n` +
            `• Status: ${badge(config.ANTI_CALL)}\n` +
            `• Owner Exempt: ✅ Yes\n` +
            `Unknown voice/video calls automatically reject ho kar auto-message chala jata hai.`,
        buttons: [
            { text: '✅ Anti-Call ON', id: `${pfx}anticall on` },
            { text: '❌ Anti-Call OFF', id: `${pfx}anticall off` }
        ]
    });
});

// =====================================================
// 3. GROUP WELCOME & GOODBYE (.welcome)
// =====================================================
cmd({
    pattern: 'welcome',
    alias: ['goodbye', 'setwelcome'],
    desc: 'Enable/disable group welcome & goodbye banner cards',
    category: 'owner',
    react: '👋',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, isGroup, isAdmins, reply }) => {
    if (!isOwner && !(isGroup && isAdmins)) {
        return reply('❌ Ye command sirf Bot Owner ya Group Admin use kar sakta hai.');
    }

    const pfx = config.PREFIX || '.';
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'on' || sub === 'true') {
        config.GROUP_WELCOME = 'true';
        saveSettings({ GROUP_WELCOME: 'true' });
        return reply('👋 *Group Welcome & Goodbye ON ho gaya hai!*\nAb naye members join hone par aapke banner ke sath welcome card jayega.');
    }

    if (sub === 'off' || sub === 'false') {
        config.GROUP_WELCOME = 'false';
        saveSettings({ GROUP_WELCOME: 'false' });
        return reply('❌ *Group Welcome & Goodbye OFF kar diya gaya hai.*');
    }

    return await sendInteractiveButtons(conn, from, {
        quoted: mek,
        text:
            `*👋 Group Welcome & Goodbye*\n\n` +
            `• Status: ${badge(config.GROUP_WELCOME)}\n` +
            `Naye members ke join hone par custom banner + mention welcome card bhejta hai.`,
        buttons: [
            { text: '✅ Welcome ON', id: `${pfx}welcome on` },
            { text: '❌ Welcome OFF', id: `${pfx}welcome off` }
        ]
    });
});

// =====================================================
// 4. AUTO-REACT WHITELIST / BLACKLIST
// =====================================================
cmd({
    pattern: 'reactblock',
    alias: ['blreact', 'noreact'],
    desc: 'Exclude current chat/group or number from Auto-React',
    category: 'owner',
    react: '🚫',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const target = args[0] ? args[0].replace(/[^0-9@a-zA-Z._-]/g, '') : from;
    const list = parseList(config.AUTO_REACT_BLACKLIST);
    if (!list.includes(target)) list.push(target);
    saveList('AUTO_REACT_BLACKLIST', list);

    return reply(`🚫 *Auto-React Blacklist Updated!*\n\`${target}\` par ab auto-react nahi hoga.`);
});

cmd({
    pattern: 'reactunblock',
    alias: ['unblreact'],
    desc: 'Remove current chat/group or number from Auto-React blacklist',
    category: 'owner',
    react: '✅',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    if ((args[0] || '').toLowerCase() === 'clear') {
        saveList('AUTO_REACT_BLACKLIST', []);
        return reply('✅ Auto-React Blacklist poori clear kar di gayi hai.');
    }

    const target = args[0] ? args[0].replace(/[^0-9@a-zA-Z._-]/g, '') : from;
    const list = parseList(config.AUTO_REACT_BLACKLIST).filter(x => x !== target);
    saveList('AUTO_REACT_BLACKLIST', list);

    return reply(`✅ \`${target}\` ko Auto-React Blacklist se hata diya gaya hai.`);
});

cmd({
    pattern: 'reactallow',
    alias: ['wlreact'],
    desc: 'Whitelist current chat/group or number for Auto-React (or clear)',
    category: 'owner',
    react: '⭐',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    if ((args[0] || '').toLowerCase() === 'clear') {
        saveList('AUTO_REACT_WHITELIST', []);
        return reply('✅ Auto-React Whitelist clear ho gayi — ab sab chats par auto-react chalega (blacklist ke ilawa).');
    }

    const target = args[0] ? args[0].replace(/[^0-9@a-zA-Z._-]/g, '') : from;
    const list = parseList(config.AUTO_REACT_WHITELIST);
    if (!list.includes(target)) list.push(target);
    saveList('AUTO_REACT_WHITELIST', list);

    return reply(`⭐ *Auto-React Whitelist Updated!*\nAb sirf whitelisted chats par auto-react hoga.\nAdded: \`${target}\`\n(Sab par wapas chalane ke liye \`.reactallow clear\` likhein.)`);
});

cmd({
    pattern: 'reactlist',
    alias: ['reactfilters'],
    desc: 'Show Auto-React whitelist & blacklist',
    category: 'owner',
    react: '📋',
    filename: __filename
}, async (conn, mek, m, { isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const bl = parseList(config.AUTO_REACT_BLACKLIST);
    const wl = parseList(config.AUTO_REACT_WHITELIST);

    return reply(
        `*📋 Auto-React Filters*\n\n` +
        `• *Blacklist (${bl.length}):*\n${bl.length ? bl.map(x => `  - \`${x}\``).join('\n') : '  _(Empty)_'}\n\n` +
        `• *Whitelist (${wl.length}):*\n${wl.length ? wl.map(x => `  - \`${x}\``).join('\n') : '  _(Empty — All chats allowed)_'}\n\n` +
        `*Commands:*\n` +
        `• \`.reactblock\` / \`.reactunblock\` / \`.reactunblock clear\`\n` +
        `• \`.reactallow\` / \`.reactallow clear\``
    );
});

// =====================================================
// 5. MANUAL NUMBER AUTO-REACT (.addreact / .delreact / .reactusers)
// =====================================================
function normalizePhoneInput(raw) {
    let digits = String(raw || '').replace(/[^0-9]/g, '');
    // Auto-convert local Pakistani 03xxxxxxxxx to 923xxxxxxxxx
    if (digits.length === 11 && digits.startsWith('03')) {
        digits = '92' + digits.slice(1);
    }
    return digits;
}

cmd({
    pattern: 'addreact',
    alias: ['reactnum', 'setreactnum'],
    desc: 'Save manual phone number(s) so auto-react ONLY works on their chats',
    category: 'owner',
    react: '➕',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    let targets = [];
    if (args.length > 0) {
        targets = args
            .join(',')
            .split(/[,\s]+/)
            .map(normalizePhoneInput)
            .filter(n => n.length >= 10);
    } else if (from.endsWith('@s.whatsapp.net')) {
        targets = [from.split('@')[0]];
    }

    if (!targets.length) {
        return reply(
            'ℹ️ *Usage:*\n' +
            '• `.addreact 923001234567`\n' +
            '• `.addreact 03001234567` (auto +92 ban jayega)\n' +
            '• `.addreact 923001234567, 923111234567` (multiple numbers)\n' +
            '• Ya kisi ki DM chat mein sirf `.addreact` likh dein.'
        );
    }

    const list = parseList(config.AUTO_REACT_WHITELIST);
    for (const num of targets) {
        if (!list.includes(num)) list.push(num);
    }
    saveList('AUTO_REACT_WHITELIST', list);
    config.AUTO_REACT = 'true';
    config.REACT_SAVED_NUMS = 'true';
    config.REACT_ALL_CHATS = 'false';
    saveSettings({ AUTO_REACT: 'true', REACT_SAVED_NUMS: 'true', REACT_ALL_CHATS: 'false' });

    return reply(
        `✅ *Manual Auto-React Saved!*\n\n` +
        `➕ Added: ${targets.map(n => `\`+${n}\``).join(', ')}\n` +
        `📋 Total Saved Chats: *${list.length}*\n\n` +
        `Ab sirf inhi saved numbers ki chats par auto-react jayega. List dekhne ke liye \`.reactusers\` likhein.`
    );
});

cmd({
    pattern: 'delreact',
    alias: ['removereact', 'rmreact'],
    desc: 'Remove a saved number from manual auto-react list (or all)',
    category: 'owner',
    react: '➖',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    if ((args[0] || '').toLowerCase() === 'all') {
        saveList('AUTO_REACT_WHITELIST', []);
        return reply('✅ Tamam saved numbers hata diye gaye hain (ab sab chats par normal auto-react chalega).');
    }

    const num = args[0]
        ? normalizePhoneInput(args[0])
        : (from.endsWith('@s.whatsapp.net') ? from.split('@')[0] : '');

    if (!num) {
        return reply('ℹ️ Usage: `.delreact 923001234567` ya `.delreact all`');
    }

    const before = parseList(config.AUTO_REACT_WHITELIST);
    const after = before.filter(x => x !== num);
    saveList('AUTO_REACT_WHITELIST', after);

    if (before.length === after.length) {
        return reply(`ℹ️ \`+${num}\` saved list mein maujood nahi tha.`);
    }

    return reply(`✅ \`+${num}\` ko Auto-React list se hata diya gaya hai. Baqi saved numbers: *${after.length}*`);
});

cmd({
    pattern: 'reactusers',
    alias: ['reactnums', 'savedreacts'],
    desc: 'View all manually saved numbers for auto-react',
    category: 'owner',
    react: '📱',
    filename: __filename
}, async (conn, mek, m, { from, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const pfx = config.PREFIX || '.';
    const list = parseList(config.AUTO_REACT_WHITELIST);
    const bodyText =
        `*📱 Manual Auto-React Numbers (${list.length})*\n\n` +
        (list.length
            ? list.map((n, i) => `${i + 1}. \`+${n}\``).join('\n') + '\n\n_Sirf inhi saved numbers ki chats par auto-react chal raha hai._'
            : '_Koi number save nahi hai (abhi sab chats par auto-react allowed hai)._') +
        `\n\n*Add:* \`${pfx}addreact 03001234567\`\n*Remove:* \`${pfx}delreact 03001234567\``;

    return await sendInteractiveButtons(conn, from, {
        quoted: mek,
        text: bodyText,
        buttons: [
            { text: '🧹 Clear All Numbers', id: `${pfx}delreact all` },
            { text: '⚡ Auto-React Menu', id: `${pfx}autoreact` }
        ]
    });
});

// =====================================================
// 6. SAVED GROUPS AUTO-REACT (.addgpreact / .delgpreact / .reactgroups)
// =====================================================
cmd({
    pattern: 'addgpreact',
    alias: ['addgroupreact', 'gpreact'],
    desc: 'Save current group for Auto-React',
    category: 'owner',
    react: '👥',
    filename: __filename
}, async (conn, mek, m, { from, isGroup, isOwner, groupName, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');
    if (!isGroup) return reply('❌ Ye command kisi WhatsApp Group ke andar chalayein.');

    const list = parseList(config.AUTO_REACT_GROUPS);
    if (!list.includes(from)) list.push(from);
    saveList('AUTO_REACT_GROUPS', list);

    config.AUTO_REACT = 'true';
    config.REACT_SAVED_GROUPS = 'true';
    config.REACT_ALL_CHATS = 'false';
    saveSettings({
        AUTO_REACT: 'true',
        REACT_SAVED_GROUPS: 'true',
        REACT_ALL_CHATS: 'false'
    });

    return reply(
        `✅ *Group Auto-React Saved!*\n\n` +
        `👥 Group: *${groupName || from}*\n` +
        `📋 Total Saved Groups: *${list.length}*\n` +
        `• Saved Groups Mode: ✅ ON\n` +
        `• Saved Numbers Mode: ${badge(config.REACT_SAVED_NUMS)}\n\n` +
        `Multiple options ON/OFF karne ke liye \`.reacttarget\` likhein.`
    );
});

cmd({
    pattern: 'delgpreact',
    alias: ['delgroupreact', 'rmgpreact'],
    desc: 'Remove current group from Saved Groups Auto-React (or all)',
    category: 'owner',
    react: '➖',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isOwner, groupName, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    if ((args[0] || '').toLowerCase() === 'all') {
        saveList('AUTO_REACT_GROUPS', []);
        return reply('✅ Tamam saved groups list se hata diye gaye hain.');
    }

    if (!isGroup) return reply('ℹ️ Group ke andar `.delgpreact` likhein ya sab hatane ke liye `.delgpreact all`.');

    const before = parseList(config.AUTO_REACT_GROUPS);
    const after = before.filter(x => x !== from);
    saveList('AUTO_REACT_GROUPS', after);

    if (before.length === after.length) {
        return reply('ℹ️ Ye group saved list mein maujood nahi tha.');
    }
    return reply(`✅ *${groupName || from}* ko Saved Groups Auto-React list se hata diya gaya hai. Baqi: *${after.length}*`);
});

cmd({
    pattern: 'reactgroups',
    alias: ['savedgroups', 'gpreactlist'],
    desc: 'Show all saved groups for Auto-React',
    category: 'owner',
    react: '📋',
    filename: __filename
}, async (conn, mek, m, { from, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const pfx = config.PREFIX || '.';
    const list = parseList(config.AUTO_REACT_GROUPS);
    const text =
        `*👥 Saved Auto-React Groups (${list.length})*\n\n` +
        (list.length
            ? list.map((g, i) => `${i + 1}. \`${g}\``).join('\n')
            : '_Koi group save nahi hai. Kisi bhi group mein `.addgpreact` likh kar add karein._') +
        `\n\n• Saved Groups Mode: ${badge(config.REACT_SAVED_GROUPS)}\n` +
        `• All Groups Mode: ${badge(config.REACT_ALL_GROUPS)}`;

    return await sendInteractiveButtons(conn, from, {
        quoted: mek,
        text,
        buttons: [
            { text: '🎯 Target Settings', id: `${pfx}reacttarget` },
            { text: '🧹 Clear Saved Groups', id: `${pfx}delgpreact all` }
        ]
    });
});

// =====================================================
// 7. MULTI-TOGGLE AUTO-REACT TARGETS (.reacttarget / .reactmode)
// =====================================================
cmd({
    pattern: 'reacttarget',
    alias: ['reactmode', 'reacttargets'],
    desc: 'Toggle multiple Auto-React targets (Everyone, Saved Numbers, All Groups, Saved Groups)',
    category: 'owner',
    react: '🎯',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Ye command sirf Bot Owner use kar sakta hai.');

    const pfx = config.PREFIX || '.';
    const opt = (args[0] || '').toLowerCase();
    const state = (args[1] || '').toLowerCase();

    const toggleMap = {
        everyone: { key: 'REACT_ALL_CHATS', label: 'Everyone (All Chats)' },
        all: { key: 'REACT_ALL_CHATS', label: 'Everyone (All Chats)' },
        savednums: { key: 'REACT_SAVED_NUMS', label: 'Saved Numbers Only' },
        nums: { key: 'REACT_SAVED_NUMS', label: 'Saved Numbers Only' },
        allgroups: { key: 'REACT_ALL_GROUPS', label: 'All Groups' },
        savedgroups: { key: 'REACT_SAVED_GROUPS', label: 'Saved Groups' },
        groups: { key: 'REACT_SAVED_GROUPS', label: 'Saved Groups' }
    };

    if (opt === 'onlysaved') {
        Object.assign(config, {
            AUTO_REACT: 'true',
            REACT_ALL_CHATS: 'false',
            REACT_SAVED_NUMS: 'true',
            REACT_ALL_GROUPS: 'false',
            REACT_SAVED_GROUPS: 'false'
        });
        saveSettings({
            AUTO_REACT: 'true',
            REACT_ALL_CHATS: 'false',
            REACT_SAVED_NUMS: 'true',
            REACT_ALL_GROUPS: 'false',
            REACT_SAVED_GROUPS: 'false'
        });
        return reply('✅ Ab *SIRF Saved Numbers* ki chats par auto-react chalega.');
    }

    if (opt === 'savedboth') {
        Object.assign(config, {
            AUTO_REACT: 'true',
            REACT_ALL_CHATS: 'false',
            REACT_SAVED_NUMS: 'true',
            REACT_ALL_GROUPS: 'false',
            REACT_SAVED_GROUPS: 'true'
        });
        saveSettings({
            AUTO_REACT: 'true',
            REACT_ALL_CHATS: 'false',
            REACT_SAVED_NUMS: 'true',
            REACT_ALL_GROUPS: 'false',
            REACT_SAVED_GROUPS: 'true'
        });
        return reply('✅ Ab *Saved Numbers + Saved Groups* dono par auto-react chalega!');
    }

    if (toggleMap[opt] && ['on', 'off', 'toggle'].includes(state || 'toggle')) {
        const { key, label } = toggleMap[opt];
        const nextVal = state === 'on'
            ? 'true'
            : state === 'off'
                ? 'false'
                : (String(config[key]) === 'true' ? 'false' : 'true');
        config[key] = nextVal;
        if (nextVal === 'true') config.AUTO_REACT = 'true';
        saveSettings({ [key]: nextVal, AUTO_REACT: config.AUTO_REACT });
        return reply(`✅ *${label}* ab ${badge(nextVal)} ho gaya hai.`);
    }

    const numCount = parseList(config.AUTO_REACT_WHITELIST).length;
    const gpCount = parseList(config.AUTO_REACT_GROUPS).length;

    const text =
        `*🎯 Auto-React Multi-Target Control*\n` +
        `_Aap ek sath jitne chahein options ON rakh sakte hain:_\n\n` +
        `1️⃣ *Everyone (All Chats):* ${badge(config.REACT_ALL_CHATS)}\n` +
        `2️⃣ *Saved Numbers (${numCount}):* ${badge(config.REACT_SAVED_NUMS)}\n` +
        `3️⃣ *All Groups:* ${badge(config.REACT_ALL_GROUPS)}\n` +
        `4️⃣ *Saved Groups (${gpCount}):* ${badge(config.REACT_SAVED_GROUPS)}\n\n` +
        `*Quick Commands:*\n` +
        `• \`${pfx}reacttarget everyone on|off\`\n` +
        `• \`${pfx}reacttarget savednums on|off\`\n` +
        `• \`${pfx}reacttarget allgroups on|off\`\n` +
        `• \`${pfx}reacttarget savedgroups on|off\`\n` +
        `• \`${pfx}reacttarget onlysaved\` (Sirf Saved Numbers)\n` +
        `• \`${pfx}reacttarget savedboth\` (Saved Numbers + Saved Groups)`;

    return await sendInteractiveButtons(conn, from, {
        quoted: mek,
        text,
        buttons: [
            { text: `🌍 Everyone: ${String(config.REACT_ALL_CHATS) === 'true' ? 'ON' : 'OFF'}`, id: `${pfx}reacttarget everyone toggle` },
            { text: `📱 Saved Nums: ${String(config.REACT_SAVED_NUMS) === 'true' ? 'ON' : 'OFF'}`, id: `${pfx}reacttarget savednums toggle` },
            { text: `👥 All Groups: ${String(config.REACT_ALL_GROUPS) === 'true' ? 'ON' : 'OFF'}`, id: `${pfx}reacttarget allgroups toggle` },
            { text: `⭐ Saved Groups: ${String(config.REACT_SAVED_GROUPS) === 'true' ? 'ON' : 'OFF'}`, id: `${pfx}reacttarget savedgroups toggle` },
            { text: '🔥 Saved Nums + Groups', id: `${pfx}reacttarget savedboth` }
        ]
    });
});
