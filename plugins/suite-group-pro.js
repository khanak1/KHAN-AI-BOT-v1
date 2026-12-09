const config = require('../config');
const { cmd } = require('../command');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const {
    readSuite,
    saveSuite,
    getGroupSetting,
    updateGroupSetting
} = require('../lib/suite-store');

function getTargetUser(mek, args) {
    const ctx = mek.message?.extendedTextMessage?.contextInfo;
    if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
    if (ctx?.participant) return ctx.participant;
    if (args[0]) {
        let num = args[0].replace(/[^0-9]/g, '');
        if (num.length === 11 && num.startsWith('03')) num = '92' + num.slice(1);
        if (num.length >= 10) return `${num}@s.whatsapp.net`;
    }
    return null;
}

function requireGroupAdmin({ isGroup, isAdmins, isOwner, reply }) {
    if (!isGroup) {
        reply('❌ Ye command sirf WhatsApp Groups mein kaam karti hai.');
        return false;
    }
    if (!isAdmins && !isOwner) {
        reply('❌ Ye command sirf Group Admin ya Bot Owner use kar sakta hai.');
        return false;
    }
    return true;
}

// 1. ANTI-FAKE COUNTRY FILTER
cmd({
    pattern: 'antifake',
    desc: 'Allow only specific country codes in group (auto-kick others)',
    category: 'group',
    react: '🛡️',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const sub = (args[0] || '').toLowerCase();
    const cur = getGroupSetting(from);

    if (sub === 'on') {
        updateGroupSetting(from, { antifake: true });
        return reply(`🛡️ *Anti-Fake ON!* Allowed country codes: \`+${(cur.allowedCodes || ['92']).join(', +')}\`\nCodes badalne ke liye: \`.antifake code 92,91\``);
    }
    if (sub === 'off') {
        updateGroupSetting(from, { antifake: false });
        return reply('❌ *Anti-Fake OFF* kar diya gaya hai.');
    }
    if (sub === 'code' || sub === 'codes') {
        const codes = args.slice(1).join(',').split(/[,\s]+/).map(c => c.replace(/[^0-9]/g, '')).filter(Boolean);
        if (!codes.length) return reply('ℹ️ Usage: `.antifake code 92,971,44`');
        updateGroupSetting(from, { antifake: true, allowedCodes: codes });
        return reply(`✅ *Anti-Fake Updated!* Allowed codes: \`+${codes.join(', +')}\``);
    }
    return reply(`*🛡️ Anti-Fake Status:* ${cur.antifake ? '✅ ON' : '❌ OFF'}\nAllowed Codes: \`+${(cur.allowedCodes || ['92']).join(', +')}\`\nUsage: \`.antifake on|off\` ya \`.antifake code 92,971\``);
});

// 2. ANTI-SPAM / FLOOD PROTECTION
cmd({
    pattern: 'antispam',
    desc: 'Auto-warn or kick users who flood messages in group',
    category: 'group',
    react: '🚫',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on') {
        updateGroupSetting(from, { antispam: true });
        return reply('🚫 *Anti-Spam ON!* 5 second mein 5+ messages bhejne par automatic action hoga.');
    }
    if (sub === 'off') {
        updateGroupSetting(from, { antispam: false });
        return reply('❌ *Anti-Spam OFF* kar diya gaya hai.');
    }
    const cur = getGroupSetting(from);
    return reply(`*🚫 Anti-Spam:* ${cur.antispam ? '✅ ON' : '❌ OFF'}\nUsage: \`.antispam on|off\``);
});

// 3. 3-STRIKE WARNING SYSTEM (.warn / .warnings / .resetwarn)
cmd({
    pattern: 'warn',
    desc: 'Warn a group member (3 warnings = auto-kick)',
    category: 'group',
    react: '⚠️',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const target = getTargetUser(mek, args);
    if (!target) return reply('ℹ️ Kisi member ko tag ya uske message par reply karke `.warn [reason]` likhein.');

    const state = readSuite();
    if (!state.warnings[from]) state.warnings[from] = {};
    const count = (state.warnings[from][target] || 0) + 1;
    state.warnings[from][target] = count;
    saveSuite(state);

    const reason = args.filter(a => !a.startsWith('@') && !/^\+?\d{10,}$/.test(a)).join(' ') || 'Group rules violation';
    const num = target.split('@')[0];

    if (count >= 3) {
        state.warnings[from][target] = 0;
        saveSuite(state);
        await conn.sendMessage(from, {
            text: `🚨 *@${num}* ki 3/3 warnings poori ho gayin!\n📝 Reason: ${reason}\n${isBotAdmins ? '❌ Removing from group...' : '⚠️ Bot ko Admin banayein taake auto-kick kar sake.'}`,
            mentions: [target]
        }, { quoted: mek });
        if (isBotAdmins) {
            await conn.groupParticipantsUpdate(from, [target], 'remove').catch(() => {});
        }
        return;
    }

    return await conn.sendMessage(from, {
        text: `⚠️ *WARNING (${count}/3)*\n👤 User: @${num}\n📝 Reason: ${reason}\n_3 warnings par auto-kick ho jayega._`,
        mentions: [target]
    }, { quoted: mek });
});

cmd({
    pattern: 'warnings',
    desc: 'Check warning count of a member',
    category: 'group',
    react: '📋',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, reply }) => {
    if (!isGroup) return reply('❌ Ye command sirf groups mein chalti hai.');
    const target = getTargetUser(mek, args) || m.sender;
    const count = readSuite().warnings?.[from]?.[target] || 0;
    return await conn.sendMessage(from, {
        text: `⚠️ *@${target.split('@')[0]}* ki current warnings: *${count}/3*`,
        mentions: [target]
    }, { quoted: mek });
});

cmd({
    pattern: 'resetwarn',
    desc: 'Reset warnings of a group member',
    category: 'group',
    react: '✅',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const target = getTargetUser(mek, args);
    if (!target) return reply('ℹ️ Usage: `.resetwarn @user` ya message par reply karein.');
    const state = readSuite();
    if (state.warnings[from]) delete state.warnings[from][target];
    saveSuite(state);
    return await conn.sendMessage(from, {
        text: `✅ *@${target.split('@')[0]}* ki saari warnings reset (0/3) kar di gayin.`,
        mentions: [target]
    }, { quoted: mek });
});

// 4. ANTI-DEMOTE GUARD
cmd({
    pattern: 'antidemote',
    desc: 'Auto-restore demoted admins and demote rogue admin',
    category: 'group',
    react: '🛡️',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on') {
        updateGroupSetting(from, { antidemote: true });
        return reply('🛡️ *Anti-Demote ON!* Agar koi admin kisi ko demote karega to bot original admin ko restore kar dega.');
    }
    if (sub === 'off') {
        updateGroupSetting(from, { antidemote: false });
        return reply('❌ *Anti-Demote OFF* kar diya gaya hai.');
    }
    const cur = getGroupSetting(from);
    return reply(`*🛡️ Anti-Demote:* ${cur.antidemote ? '✅ ON' : '❌ OFF'}\nUsage: \`.antidemote on|off\``);
});

// 5. GROUP AUTO-OPEN / AUTO-CLOSE TIMER
cmd({
    pattern: 'gctimer',
    alias: ['grouptimer'],
    desc: 'Schedule daily group auto-open & auto-close (PKT 24h HH:MM)',
    category: 'group',
    react: '⏰',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const sub = (args[0] || '').toLowerCase();
    const tVal = (args[1] || '').trim();
    const timeOk = /^([01]\d|2[0-3]):([0-5]\d)$/.test(tVal);

    if (sub === 'open' && timeOk) {
        updateGroupSetting(from, { openTime: tVal });
        return reply(`⏰ Group har roz *${tVal} PKT* par automatically OPEN ho jayega.`);
    }
    if (sub === 'close' && timeOk) {
        updateGroupSetting(from, { closeTime: tVal });
        return reply(`🔒 Group har roz *${tVal} PKT* par automatically LOCK (Admins Only) ho jayega.`);
    }
    if (sub === 'off' || sub === 'clear') {
        updateGroupSetting(from, { openTime: '', closeTime: '' });
        return reply('❌ Group timer OFF kar diya gaya hai.');
    }
    const cur = getGroupSetting(from);
    return reply(
        `*⏰ Group Auto-Timer (PKT 24h)*\n` +
        `• Open Time: \`${cur.openTime || 'Not set'}\`\n` +
        `• Close Time: \`${cur.closeTime || 'Not set'}\`\n\n` +
        `*Usage:*\n• \`.gctimer open 08:00\`\n• \`.gctimer close 23:00\`\n• \`.gctimer off\``
    );
});

// 6. HIDETAG (SILENT TAG ALL)
cmd({
    pattern: 'hidetag',
    alias: ['htag', 'silenttag'],
    desc: 'Tag all group members silently without showing @list',
    category: 'group',
    react: '📢',
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, participants, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const mentions = (participants || []).map(p => p.id).filter(Boolean);
    const text = q || mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation || '📢 *Attention Everyone!*';
    return await conn.sendMessage(from, { text, mentions }, { quoted: mek });
});

// 7. ANTI-STICKER, ANTI-MEDIA & ANTI-BOT
cmd({
    pattern: 'antisticker',
    desc: 'Auto-delete stickers sent by non-admins in group',
    category: 'group',
    react: '🚫',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on' || sub === 'off') {
        updateGroupSetting(from, { antisticker: sub === 'on' });
        return reply(`✅ *Anti-Sticker* ab ${sub === 'on' ? '✅ ON' : '❌ OFF'} hai.`);
    }
    return reply(`*Anti-Sticker:* ${getGroupSetting(from).antisticker ? '✅ ON' : '❌ OFF'} — Usage: \`.antisticker on|off\``);
});

cmd({
    pattern: 'antimedia',
    desc: 'Auto-delete photos/videos sent by non-admins in group',
    category: 'group',
    react: '🚫',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on' || sub === 'off') {
        updateGroupSetting(from, { antimedia: sub === 'on' });
        return reply(`✅ *Anti-Media* ab ${sub === 'on' ? '✅ ON' : '❌ OFF'} hai.`);
    }
    return reply(`*Anti-Media:* ${getGroupSetting(from).antimedia ? '✅ ON' : '❌ OFF'} — Usage: \`.antimedia on|off\``);
});

cmd({
    pattern: 'antibot',
    desc: 'Auto-kick other unofficial bots detected in group',
    category: 'group',
    react: '🤖',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on' || sub === 'off') {
        updateGroupSetting(from, { antibot: sub === 'on' });
        return reply(`✅ *Anti-Bot* ab ${sub === 'on' ? '✅ ON' : '❌ OFF'} hai.`);
    }
    return reply(`*Anti-Bot:* ${getGroupSetting(from).antibot ? '✅ ON' : '❌ OFF'} — Usage: \`.antibot on|off\``);
});

// 8. INACTIVE MEMBERS LIST & KICK
cmd({
    pattern: 'inactive',
    desc: 'List silent group members inactive for X days (default 7)',
    category: 'group',
    react: '👻',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isOwner, participants, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    const days = Math.max(1, Number(args[0]) || 7);
    const cutoff = Date.now() - days * 86400000;
    const act = readSuite().activity?.[from] || {};
    const inactive = (participants || [])
        .filter(p => !p.admin && (!act[p.id] || act[p.id] < cutoff))
        .map(p => p.id);

    if (!inactive.length) return reply(`✅ Pichle *${days}* din mein koi inactive non-admin member nahi mila.`);
    const list = inactive.slice(0, 40).map((id, i) => `${i + 1}. @${id.split('@')[0]}`).join('\n');
    return await conn.sendMessage(from, {
        text: `👻 *Inactive Members (${inactive.length})* — _${days}+ din se silent:_\n\n${list}${inactive.length > 40 ? `\n... +${inactive.length - 40} more` : ''}`,
        mentions: inactive.slice(0, 40)
    }, { quoted: mek });
});

cmd({
    pattern: 'kickinactive',
    desc: 'Remove silent non-admin members inactive for X days (default 14)',
    category: 'group',
    react: '🧹',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isBotAdmins, isOwner, participants, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    if (!isBotAdmins) return reply('❌ Bot ko pehle Group Admin banayein.');
    const days = Math.max(1, Number(args[0]) || 14);
    const cutoff = Date.now() - days * 86400000;
    const act = readSuite().activity?.[from] || {};
    const inactive = (participants || [])
        .filter(p => !p.admin && (!act[p.id] || act[p.id] < cutoff))
        .map(p => p.id);

    if (!inactive.length) return reply(`✅ Koi member *${days}+* din se inactive nahi hai.`);
    const batch = inactive.slice(0, 15); // Safe batch cap per run to prevent WhatsApp ban
    await conn.groupParticipantsUpdate(from, batch, 'remove');
    return reply(`🧹 *${batch.length}* inactive members remove kar diye gaye hain (safe batch limit: 15/run).`);
});

// 9. PIN / UNPIN MESSAGE
cmd({
    pattern: 'pin',
    desc: 'Pin a replied message in group (duration: 24h / 7d / 30d)',
    category: 'group',
    react: '📌',
    filename: __filename
}, async (conn, mek, m, { from, args, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    if (!isBotAdmins) return reply('❌ Pin karne ke liye bot ka Group Admin hona zaroori hai.');
    const ctx = mek.message?.extendedTextMessage?.contextInfo;
    if (!ctx?.stanzaId) return reply('❌ Jis message ko pin karna hai us par reply karke `.pin` likhein.');
    const durArg = (args[0] || '7d').toLowerCase();
    const timeSec = durArg === '24h' ? 86400 : durArg === '30d' ? 2592000 : 604800;
    try {
        await conn.sendMessage(from, {
            pin: {
                remoteJid: from,
                fromMe: false,
                id: ctx.stanzaId,
                participant: ctx.participant
            },
            type: 1,
            time: timeSec
        });
        return reply('📌 Message pin kar diya gaya hai.');
    } catch (e) {
        return reply(`❌ Pin error: ${e.message}`);
    }
});

cmd({
    pattern: 'unpin',
    desc: 'Unpin a replied message in group',
    category: 'group',
    react: '📍',
    filename: __filename
}, async (conn, mek, m, { from, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    if (!isBotAdmins) return reply('❌ Bot ka Group Admin hona zaroori hai.');
    const ctx = mek.message?.extendedTextMessage?.contextInfo;
    if (!ctx?.stanzaId) return reply('❌ Pinned message par reply karke `.unpin` likhein.');
    try {
        await conn.sendMessage(from, {
            pin: {
                remoteJid: from,
                fromMe: false,
                id: ctx.stanzaId,
                participant: ctx.participant
            },
            type: 0
        });
        return reply('📍 Message unpin kar diya gaya hai.');
    } catch (e) {
        return reply(`❌ Unpin error: ${e.message}`);
    }
});

// 10. GROUP LINK, REVOKE, SETNAME, SETDESC, SETPPGC
cmd({
    pattern: 'grouplink',
    alias: ['gclink', 'invitelink'],
    desc: 'Get group invite link',
    category: 'group',
    react: '🔗',
    filename: __filename
}, async (conn, mek, m, { from, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    if (!isBotAdmins) return reply('❌ Bot ka Group Admin hona zaroori hai.');
    const code = await conn.groupInviteCode(from);
    return reply(`🔗 *Group Invite Link:*\nhttps://chat.whatsapp.com/${code}`);
});

cmd({
    pattern: 'revoke',
    alias: ['resetlink'],
    desc: 'Reset/revoke group invite link',
    category: 'group',
    react: '♻️',
    filename: __filename
}, async (conn, mek, m, { from, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    if (!isBotAdmins) return reply('❌ Bot ka Group Admin hona zaroori hai.');
    const code = await conn.groupRevokeInvite(from);
    return reply(`♻️ *Group Link Reset Ho Gaya!*\nNew Link: https://chat.whatsapp.com/${code}`);
});

cmd({
    pattern: 'setname',
    alias: ['setgcname'],
    desc: 'Change group name',
    category: 'group',
    react: '✏️',
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    if (!isBotAdmins) return reply('❌ Bot ka Group Admin hona zaroori hai.');
    if (!q) return reply('ℹ️ Usage: `.setname New Group Name`');
    await conn.groupUpdateSubject(from, q.slice(0, 100));
    return reply(`✅ Group ka naam *${q.slice(0, 100)}* set ho gaya hai.`);
});

cmd({
    pattern: 'setdesc',
    alias: ['setgcdesc'],
    desc: 'Change group description',
    category: 'group',
    react: '📝',
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    if (!isBotAdmins) return reply('❌ Bot ka Group Admin hona zaroori hai.');
    if (!q) return reply('ℹ️ Usage: `.setdesc Group description here`');
    await conn.groupUpdateDescription(from, q);
    return reply('✅ Group description update ho gayi hai.');
});

cmd({
    pattern: 'setppgc',
    alias: ['setgcpp'],
    desc: 'Reply to an image to set it as Group DP',
    category: 'group',
    react: '🖼️',
    filename: __filename
}, async (conn, mek, m, { from, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!requireGroupAdmin({ isGroup, isAdmins, isOwner, reply })) return;
    if (!isBotAdmins) return reply('❌ Bot ka Group Admin hona zaroori hai.');
    const qImg = mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage || mek.message?.imageMessage;
    if (!qImg) return reply('❌ Kisi photo par reply karke `.setppgc` likhein.');
    const stream = await downloadContentFromMessage(qImg, 'image');
    let buf = Buffer.from([]);
    for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
    await conn.updateProfilePicture(from, buf);
    return reply('✅ Group ki DP update ho gayi hai!');
});

// 11. NATIVE WHATSAPP POLL CREATOR
cmd({
    pattern: 'poll',
    alias: ['vote', 'createpoll'],
    desc: 'Create an interactive WhatsApp poll (Usage: .poll Question | Opt1 | Opt2)',
    category: 'group',
    react: '📊',
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    if (!q || !q.includes('|')) {
        return reply('ℹ️ *Usage:*\n`.poll Best Timing? | 8 PM | 9 PM | 10 PM`');
    }
    const parts = q.split('|').map(x => x.trim()).filter(Boolean);
    if (parts.length < 3) {
        return reply('❌ Kam az kam 1 question aur 2 options dein (`|` se separate karke).');
    }
    const name = parts[0];
    const values = parts.slice(1, 13);
    await conn.sendMessage(from, {
        poll: {
            name,
            values,
            selectableCount: 1
        }
    }, { quoted: mek });
});
