const fs = require('fs');
const path = require('path');
const { cmd } = require('../command');
const config = require('../config');
const heavyStore = require('../lib/heavy-store');
const proStore = require('../lib/pro-store');
const suiteStore = require('../lib/suite-store');
const customSettings = require('../lib/custom-settings');

function extractTargetNumber(mek, m, q) {
    const mentioned = mek?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
    if (mentioned) return heavyStore.normalizePhone(mentioned);
    const quotedParticipant = mek?.message?.extendedTextMessage?.contextInfo?.participant || m?.quoted?.sender;
    if (quotedParticipant) return heavyStore.normalizePhone(quotedParticipant);
    if (q) return heavyStore.normalizePhone(q);
    return '';
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ==================== 1. ANTI-DELETE ====================
cmd({
    pattern: "antidelete",
    alias: ["antidel"],
    desc: "Recover deleted text/media messages to Owner DM",
    category: "owner",
    react: "🛡️",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Yeh command sirf Owner use kar sakta hai.');
    const arg = (q || '').trim().toLowerCase();
    if (arg === 'on') {
        heavyStore.setAntiDelete(true);
        return reply('✅ *Anti-Delete ON!* Ab koi bhi DM ya group mein text, photo, video, voice note ya sticker delete karega to foran aap ke DM mein aa jayega.');
    }
    if (arg === 'off') {
        heavyStore.setAntiDelete(false);
        return reply('❌ *Anti-Delete OFF* kar diya gaya hai.');
    }
    const status = heavyStore.readHeavy().antiDelete ? 'ON ✅' : 'OFF ❌';
    return reply(`🛡️ *Anti-Delete Status:* ${status}\nUse: \`.antidelete on\` ya \`.antidelete off\``);
});

// ==================== 2. AFK MODE ====================
cmd({
    pattern: "afk",
    alias: ["unafk"],
    desc: "Enable/disable Away From Keyboard auto-responder",
    category: "owner",
    react: "💤",
    filename: __filename
}, async (conn, mek, m, { command, q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 AFK sirf Owner ke liye hai.');
    if (String(command).toLowerCase() === 'unafk' || (q || '').trim().toLowerCase() === 'off') {
        heavyStore.setAfk(false);
        return reply('✅ *AFK Mode OFF!* Welcome back boss.');
    }
    const reason = (q || '').trim() || 'Abhi busy hoon, free ho kar reply karta hoon.';
    heavyStore.setAfk(true, reason);
    return reply(`💤 *AFK Mode ON!*\n📝 *Reason:* ${reason}\n\nJab bhi koi aap ko DM ya tag karega, bot khud bata dega. Aap ke wapas message karte hi AFK auto-off ho jayega.`);
});

// ==================== 3. SUDO (CO-OWNER) ====================
cmd({
    pattern: "sudo",
    alias: ["addsudo"],
    desc: "Add a trusted Co-Owner (Sudo) number",
    category: "owner",
    react: "👑",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner Sudo add kar sakta hai.');
    const num = extractTargetNumber(mek, m, q);
    if (!num) return reply('📌 Usage: `.sudo 03001234567` ya kisi message par reply karein.');
    heavyStore.addSudo(num);
    return reply(`👑 *+${num}* ko Co-Owner (Sudo) list mein add kar diya gaya hai.`);
});

cmd({
    pattern: "delsudo",
    alias: ["removesudo"],
    desc: "Remove a Sudo number",
    category: "owner",
    react: "🗑️",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner Sudo remove kar sakta hai.');
    const num = extractTargetNumber(mek, m, q);
    if (!num) return reply('📌 Usage: `.delsudo 03001234567`');
    heavyStore.removeSudo(num);
    return reply(`✅ *+${num}* ko Sudo list se hata diya gaya hai.`);
});

cmd({
    pattern: "sudolist",
    desc: "Show all Co-Owner (Sudo) numbers",
    category: "owner",
    react: "📋",
    filename: __filename
}, async (conn, mek, m, { isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner dekh sakta hai.');
    const list = heavyStore.readHeavy().sudo || [];
    if (!list.length) return reply('📋 Abhi koi Sudo number add nahi hai.');
    return reply(`👑 *SUDO (CO-OWNER) LIST (${list.length}):*\n\n` + list.map((n, i) => `${i + 1}. +${n}`).join('\n'));
});

// ==================== 4. CMD BAN / UNBAN ====================
cmd({
    pattern: "cmdban",
    alias: ["banuser"],
    desc: "Block a user from using bot commands",
    category: "owner",
    react: "🚫",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner use kar sakta hai.');
    const num = extractTargetNumber(mek, m, q);
    if (!num) return reply('📌 Usage: `.cmdban 03001234567` ya user ko tag/reply karein.');
    heavyStore.banUserCmd(num);
    return reply(`🚫 *+${num}* ko bot commands se block kar diya gaya hai.`);
});

cmd({
    pattern: "cmdunban",
    alias: ["unbanuser"],
    desc: "Unblock a user from bot commands",
    category: "owner",
    react: "✅",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner use kar sakta hai.');
    const num = extractTargetNumber(mek, m, q);
    if (!num) return reply('📌 Usage: `.cmdunban 03001234567`');
    heavyStore.unbanUserCmd(num);
    return reply(`✅ *+${num}* ko bot commands ke liye unblock kar diya gaya hai.`);
});

cmd({
    pattern: "cmdbanlist",
    desc: "List users blocked from bot commands",
    category: "owner",
    react: "📋",
    filename: __filename
}, async (conn, mek, m, { isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner dekh sakta hai.');
    const list = heavyStore.readHeavy().cmdBan || [];
    if (!list.length) return reply('✅ Koi bhi user bot se banned nahi hai.');
    return reply(`🚫 *BOT BANNED USERS (${list.length}):*\n\n` + list.map((n, i) => `${i + 1}. +${n}`).join('\n'));
});

// ==================== 5. LIVE COMMAND ON/OFF SWITCH ====================
cmd({
    pattern: "cmdoff",
    alias: ["disablecmd"],
    desc: "Disable any bot command live without restart",
    category: "owner",
    react: "🔴",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner commands disable kar sakta hai.');
    const target = (q || '').trim().replace(/^\./, '').toLowerCase();
    if (!target) return reply('📌 Usage: `.cmdoff sticker`');
    if (['cmdon', 'cmdoff', 'disabledcmds', 'panel', 'settings'].includes(target)) {
        return reply('⚠️ Core system commands ko disable nahi kiya ja sakta.');
    }
    heavyStore.disableCmd(target);
    return reply(`🔴 Command *\`.${target}\`* live OFF kar di gayi hai.\nWapas on karne ke liye: \`.cmdon ${target}\``);
});

cmd({
    pattern: "cmdon",
    alias: ["enablecmd"],
    desc: "Re-enable a disabled command live",
    category: "owner",
    react: "🟢",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner commands enable kar sakta hai.');
    const target = (q || '').trim().replace(/^\./, '').toLowerCase();
    if (!target) return reply('📌 Usage: `.cmdon sticker`');
    heavyStore.enableCmd(target);
    return reply(`🟢 Command *\`.${target}\`* dobara ON kar di gayi hai.`);
});

cmd({
    pattern: "disabledcmds",
    desc: "List all currently disabled commands",
    category: "owner",
    react: "📋",
    filename: __filename
}, async (conn, mek, m, { isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner dekh sakta hai.');
    const list = heavyStore.readHeavy().disabledCmds || [];
    if (!list.length) return reply('🟢 Saari commands ON hain!');
    return reply(`🔴 *DISABLED COMMANDS (${list.length}):*\n\n` + list.map((c, i) => `${i + 1}. \`.${c}\``).join('\n'));
});

// ==================== 6. SMART PRESENCE (AUTOTYPE / AUTORECORD) ====================
cmd({
    pattern: "autotype",
    desc: "Toggle realistic Typing... presence on incoming messages",
    category: "owner",
    react: "⌨️",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner change kar sakta hai.');
    const arg = (q || '').trim().toLowerCase();
    if (arg === 'on') {
        heavyStore.setPresence('autotype', true);
        heavyStore.setPresence('autorecord', false);
        return reply('⌨️ *Auto-Type ON!* Message aate hi kuch seconds ke liye "Typing..." show hoga.');
    }
    if (arg === 'off') {
        heavyStore.setPresence('autotype', false);
        return reply('❌ *Auto-Type OFF!*');
    }
    const st = heavyStore.readHeavy().presence?.autotype ? 'ON ✅' : 'OFF ❌';
    return reply(`⌨️ *Auto-Type:* ${st}\nUse: \`.autotype on\` ya \`.autotype off\``);
});

cmd({
    pattern: "autorecord",
    desc: "Toggle realistic Recording audio... presence on incoming messages",
    category: "owner",
    react: "🎙️",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner change kar sakta hai.');
    const arg = (q || '').trim().toLowerCase();
    if (arg === 'on') {
        heavyStore.setPresence('autorecord', true);
        heavyStore.setPresence('autotype', false);
        return reply('🎙️ *Auto-Record ON!* Message aate hi kuch seconds ke liye "Recording audio..." show hoga.');
    }
    if (arg === 'off') {
        heavyStore.setPresence('autorecord', false);
        return reply('❌ *Auto-Record OFF!*');
    }
    const st = heavyStore.readHeavy().presence?.autorecord ? 'ON ✅' : 'OFF ❌';
    return reply(`🎙️ *Auto-Record:* ${st}\nUse: \`.autorecord on\` ya \`.autorecord off\``);
});

// ==================== 7. ANTI-BAN SMART GROUP BROADCAST ====================
cmd({
    pattern: "bcgc",
    alias: ["smartbc"],
    desc: "Anti-ban broadcast to all joined groups with random 4-7s delay",
    category: "owner",
    react: "📢",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner broadcast bhej sakta hai.');
    const text = (q || '').trim();
    if (!text) return reply('📌 Usage: `.bcgc Assalam o Alaikum! Nayi update aa gayi hai.`');

    try {
        const groupsObj = await conn.groupFetchAllParticipating();
        const groupIds = Object.keys(groupsObj || {});
        if (!groupIds.length) return reply('❌ Bot kisi bhi group mein shamil nahi hai.');

        await reply(`📢 *Smart Anti-Ban Broadcast shuru!*\nTotal Groups: ${groupIds.length}\nDelay: 4–7 seconds per group (safe mode)...`);

        let sent = 0;
        let failed = 0;
        const msgBody = `📢 *BROADCAST — ${config.BOT_NAME}*\n\n${text}`;

        for (const gid of groupIds) {
            try {
                await conn.sendMessage(gid, { text: msgBody });
                sent++;
            } catch (_) {
                failed++;
            }
            const delayMs = 4000 + Math.floor(Math.random() * 3000);
            await sleep(delayMs);
        }

        return reply(`✅ *Broadcast Complete!*\n✔️ Sent: ${sent}\n❌ Failed: ${failed}`);
    } catch (e) {
        return reply('❌ Broadcast error: ' + e.message);
    }
});

// ==================== 8. ONE-CLICK BACKUP & RESTORE ====================
cmd({
    pattern: "backup",
    desc: "Export all bot settings, rules, auto-replies & data as JSON backup",
    category: "owner",
    react: "💾",
    filename: __filename
}, async (conn, mek, m, { from, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Backup sirf Owner le sakta hai.');
    try {
        const payload = {
            version: '1.0',
            bot: config.BOT_NAME,
            exportedAt: new Date().toISOString(),
            heavyStore: heavyStore.readHeavy(),
            proStore: proStore.readStore ? proStore.readStore() : {},
            suiteStore: suiteStore.readSuite ? suiteStore.readSuite() : {},
            customSettings: customSettings.loadOverrides ? customSettings.loadOverrides() : {}
        };
        const buf = Buffer.from(JSON.stringify(payload, null, 2), 'utf8');
        const fname = `THE-KHAN-AI-backup-${Date.now()}.json`;
        await conn.sendMessage(from, {
            document: buf,
            mimetype: 'application/json',
            fileName: fname,
            caption: `💾 *${config.BOT_NAME} Full Data Backup*\nRestore karne ke liye is file par reply kar ke \`.restore\` likhein.`
        }, { quoted: mek });
    } catch (e) {
        return reply('❌ Backup error: ' + e.message);
    }
});

cmd({
    pattern: "restore",
    desc: "Restore bot data by replying to a backup JSON file",
    category: "owner",
    react: "♻️",
    filename: __filename
}, async (conn, mek, m, { isOwner, quoted, reply }) => {
    if (!isOwner) return reply('🚫 Restore sirf Owner kar sakta hai.');
    try {
        if (!quoted || typeof quoted.download !== 'function') {
            return reply('📌 Apni backup `.json` file par reply kar ke `.restore` likhein.');
        }
        const buf = await quoted.download();
        const data = JSON.parse(buf.toString('utf8'));
        if (!data || !data.exportedAt) {
            return reply('❌ Yeh valid backup JSON file nahi hai.');
        }
        if (data.heavyStore) heavyStore.writeHeavy(data.heavyStore);
        if (data.proStore && proStore.writeStore) proStore.writeStore(data.proStore);
        if (data.suiteStore && suiteStore.writeSuite) suiteStore.writeSuite(data.suiteStore);
        if (data.customSettings && customSettings.saveOverride) {
            for (const [k, v] of Object.entries(data.customSettings)) {
                customSettings.saveOverride(k, v);
            }
        }
        return reply(`♻️ *Backup Successfully Restored!*\n📅 Backup Date: ${data.exportedAt}\nSaari settings, rules, auto-replies aur lists wapas aa gayi hain.`);
    } catch (e) {
        return reply('❌ Restore error: ' + e.message);
    }
});

// ==================== 9. PKT SCHEDULED MESSAGES ====================
cmd({
    pattern: "schedule",
    alias: ["schedules", "delschedule"],
    desc: "Schedule a timed message in Pakistan Time (HH:MM)",
    category: "owner",
    react: "⏰",
    filename: __filename
}, async (conn, mek, m, { from, command, q, isOwner, senderNumber, reply }) => {
    if (!isOwner) return reply('🚫 Schedule sirf Owner set kar sakta hai.');
    const cmdLow = String(command).toLowerCase();

    if (cmdLow === 'schedules' || !q) {
        const list = heavyStore.readHeavy().schedules || [];
        if (!list.length) return reply('⏰ Koi scheduled message set nahi hai.\nExample: `.schedule 08:00 Good Morning Everyone!`');
        const lines = list.map((s, i) => `${i + 1}. ID \`${s.id}\` | 🕒 *${s.time} PKT*\n   💬 ${s.text.slice(0, 60)}`);
        return reply(`⏰ *SCHEDULED MESSAGES (PKT):*\n\n${lines.join('\n\n')}\n\nDelete: \`.delschedule <ID>\``);
    }

    if (cmdLow === 'delschedule') {
        const ok = heavyStore.removeSchedule(q.trim());
        return reply(ok ? `✅ Schedule \`${q.trim()}\` delete kar diya gaya.` : '❌ Is ID ka schedule nahi mila.');
    }

    const match = q.trim().match(/^(\d{1,2}:\d{2})\s+([\s\S]+)$/);
    if (!match) return reply('📌 Format: `.schedule HH:MM Message`\nExample: `.schedule 21:30 Assalam o Alaikum!` (24-hour Pakistan Time)');
    const [hh, mm] = match[1].split(':').map(Number);
    if (hh > 23 || mm > 59) return reply('❌ Valid 24-hour time dein (00:00 se 23:59 tak).');
    const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const id = heavyStore.addSchedule(from, timeStr, match[2].trim(), senderNumber);
    return reply(`⏰ *Message Scheduled!*\n🆔 ID: \`${id}\`\n🕒 Time: *${timeStr} PKT*\n💬 Text: ${match[2].trim()}`);
});

// ==================== 10. REMINDERS & PERSONAL TODO ====================
cmd({
    pattern: "remind",
    alias: ["reminder"],
    desc: "Set a personal PKT reminder ping",
    category: "tools",
    react: "🔔",
    filename: __filename
}, async (conn, mek, m, { from, q, senderNumber, reply }) => {
    const match = (q || '').trim().match(/^(\d{1,2}:\d{2})\s+([\s\S]+)$/);
    if (!match) return reply('📌 Format: `.remind HH:MM Kaam`\nExample: `.remind 17:30 Asr namaz aur client call` (24h PKT)');
    const [hh, mm] = match[1].split(':').map(Number);
    if (hh > 23 || mm > 59) return reply('❌ Valid 24-hour time dein (00:00 se 23:59).');
    const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const id = heavyStore.addReminder(from, timeStr, match[2].trim(), senderNumber);
    return reply(`🔔 *Reminder Set!*\n🆔 ID: \`${id}\`\n🕒 Time: *${timeStr} PKT*\n📝 Note: ${match[2].trim()}`);
});

cmd({
    pattern: "todo",
    alias: ["todos", "deltodo"],
    desc: "Manage your personal To-Do task list",
    category: "tools",
    react: "✅",
    filename: __filename
}, async (conn, mek, m, { command, q, senderNumber, reply }) => {
    const cmdLow = String(command).toLowerCase();
    const userKey = heavyStore.normalizePhone(senderNumber) || 'default';

    if (cmdLow === 'deltodo') {
        const ok = heavyStore.deleteTodo(userKey, (q || '').trim());
        return reply(ok ? '✅ Task delete ho gaya!' : '❌ Sahi task number dein (e.g. `.deltodo 1`).');
    }

    if (cmdLow === 'todos' || !(q || '').trim()) {
        const list = heavyStore.listTodos(userKey);
        if (!list.length) return reply('📝 Aap ki To-Do list khali hai.\nAdd karne ke liye: `.todo Video edit karni hai`');
        const lines = list.map((t, i) => `${i + 1}. ${t.text}`);
        return reply(`📝 *AAP KI TO-DO LIST (${list.length}):*\n\n${lines.join('\n')}\n\nDelete: \`.deltodo <number>\``);
    }

    heavyStore.addTodo(userKey, q.trim());
    return reply(`✅ *Task Added:* ${q.trim()}\nList dekhne ke liye \`.todos\` likhein.`);
});

// ==================== 11. WHOIS (DEEP PROFILE INSPECTOR) ====================
cmd({
    pattern: "whois",
    alias: ["stalk", "userinfo"],
    desc: "Inspect WhatsApp user HD DP, Bio/About & Common Groups",
    category: "tools",
    react: "🔍",
    filename: __filename
}, async (conn, mek, m, { from, q, sender, reply }) => {
    try {
        const num = extractTargetNumber(mek, m, q) || heavyStore.normalizePhone(sender);
        if (!num) return reply('📌 Usage: `.whois @user` ya `.whois 03001234567` ya kisi message par reply karein.');
        const targetJid = `${num}@s.whatsapp.net`;

        let onWa = true;
        try {
            const [res] = await conn.onWhatsApp(targetJid);
            onWa = !!(res && res.exists);
        } catch (_) {}

        let bio = 'Hidden / Private';
        let bioDate = '';
        try {
            const st = await conn.fetchStatus(targetJid);
            if (st?.status) bio = st.status;
            if (st?.setAt) bioDate = new Date(st.setAt).toLocaleDateString('en-PK');
        } catch (_) {}

        let ppUrl = null;
        try {
            ppUrl = await conn.profilePictureUrl(targetJid, 'image');
        } catch (_) {}

        let commonGroups = 0;
        try {
            const allGroups = await conn.groupFetchAllParticipating();
            for (const g of Object.values(allGroups || {})) {
                if ((g.participants || []).some(p => p.id === targetJid)) commonGroups++;
            }
        } catch (_) {}

        const info =
            `🔍 *DEEP PROFILE INSPECTOR*\n\n` +
            `📱 *Number:* +${num}\n` +
            `✅ *On WhatsApp:* ${onWa ? 'Yes' : 'No'}\n` +
            `📝 *Bio / About:* ${bio}${bioDate ? ` _(${bioDate})_` : ''}\n` +
            `👥 *Common Groups:* ${commonGroups}\n` +
            `🔗 *Direct Chat:* https://wa.me/${num}\n\n` +
            `_Powered by ${config.BOT_NAME}_`;

        if (ppUrl) {
            await conn.sendMessage(from, { image: { url: ppUrl }, caption: info }, { quoted: mek });
        } else {
            await reply(info);
        }
    } catch (e) {
        return reply('❌ Profile inspect error: ' + e.message);
    }
});
