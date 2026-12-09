const { cmd } = require('../command');
const config = require('../config');
const heavyStore = require('../lib/heavy-store');
const suiteStore = require('../lib/suite-store');

// In-memory active games (per group)
const tttGames = new Map();
const quizGames = new Map();

const QUIZ_BANK = [
    { q: 'Pakistan ka qomi phool kaunsa hai?', opts: ['Gulab', 'Chambeli (Jasmine)', 'Surajmukhi', 'Kamal'], ans: 'B' },
    { q: 'Quran Majeed mein kul kitni Suratein hain?', opts: ['110', '112', '114', '116'], ans: 'C' },
    { q: 'Dunya ka sab se bada samandar (ocean) kaunsa hai?', opts: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], ans: 'C' },
    { q: 'Pakistan ka sab se uncha pahad K2 kis pahadi silsile mein hai?', opts: ['Himalaya', 'Karakoram', 'Hindukush', 'Koh-e-Suleman'], ans: 'B' },
    { q: 'Islam ka pehla rukn kaunsa hai?', opts: ['Namaz', 'Kalma Tayyaba (Shahadah)', 'Roza', 'Zakat'], ans: 'B' },
    { q: 'Computer ka dimagh (brain) kise kaha jata hai?', opts: ['RAM', 'Hard Disk', 'CPU', 'Monitor'], ans: 'C' },
    { q: 'Surah Al-Fatiha mein kitni Ayatein hain?', opts: ['5', '6', '7', '8'], ans: 'C' },
    { q: 'Solar System ka sab se bada sayyara (planet) kaunsa hai?', opts: ['Earth', 'Mars', 'Saturn', 'Jupiter'], ans: 'D' },
    { q: 'Pakistan kab qaim hua?', opts: ['14 August 1947', '23 March 1940', '15 August 1947', '6 September 1965'], ans: 'A' },
    { q: 'Insani jism mein kul kitni haddiyan (bones) hoti hain?', opts: ['196', '206', '216', '226'], ans: 'B' },
    { q: 'Quran ki sab se lambi Surah kaunsi hai?', opts: ['Surah Yaseen', 'Surah Al-Baqarah', 'Surah Al-Imran', 'Surah An-Nisa'], ans: 'B' },
    { q: 'Dunya ki sab se tez zameeni janwar kaunsi hai?', opts: ['Sher', 'Cheetah', 'Ghoda', 'Hiran'], ans: 'B' }
];

function renderTttBoard(board) {
    const icons = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
    const cell = (i) => board[i] === 'X' ? '❌' : board[i] === 'O' ? '⭕' : icons[i];
    return `${cell(0)}${cell(1)}${cell(2)}\n${cell(3)}${cell(4)}${cell(5)}\n${cell(6)}${cell(7)}${cell(8)}`;
}

function checkTttWinner(b) {
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    for (const [a, c, d] of wins) {
        if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
    }
    return b.every(Boolean) ? 'DRAW' : null;
}

// ==================== 1. CUSTOM ANTI-BADWORD ====================
cmd({
    pattern: "antibadword",
    desc: "Enable/disable custom bad-word filter in this group",
    category: "group",
    react: "🤬",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (!isGroup) return reply('❌ Yeh command sirf groups mein chalti hai.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Group Admins use kar sakte hain.');
    const arg = (q || '').trim().toLowerCase();
    if (arg === 'on') {
        heavyStore.setGroupToggle('antiBadWord', from, true);
        return reply('✅ *Custom Anti-BadWord ON!* Words add karne ke liye: `.addbadword <lafz>`');
    }
    if (arg === 'off') {
        heavyStore.setGroupToggle('antiBadWord', from, false);
        return reply('❌ *Custom Anti-BadWord OFF!*');
    }
    const st = heavyStore.getGroupToggle('antiBadWord', from) ? 'ON ✅' : 'OFF ❌';
    return reply(`🤬 *Anti-BadWord:* ${st}\nWords count: ${heavyStore.getBadWords(from).length}\nUse: \`.antibadword on/off\`, \`.addbadword <word>\`, \`.badwordlist\``);
});

cmd({
    pattern: "addbadword",
    desc: "Add a custom blocked word for this group",
    category: "group",
    react: "➕",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Admins use kar sakte hain.');
    const w = (q || '').trim().toLowerCase();
    if (!w) return reply('📌 Usage: `.addbadword <lafz>`');
    heavyStore.addBadWord(from, w);
    return reply(`✅ Word *"${w}"* block list mein add ho gaya (Anti-BadWord auto-ON).`);
});

cmd({
    pattern: "delbadword",
    desc: "Remove a word from this group's bad-word list",
    category: "group",
    react: "🗑️",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Admins use kar sakte hain.');
    const w = (q || '').trim().toLowerCase();
    if (!w) return reply('📌 Usage: `.delbadword <lafz>`');
    const ok = heavyStore.removeBadWord(from, w);
    return reply(ok ? `✅ Word *"${w}"* hata diya gaya.` : '❌ Yeh word list mein nahi tha.');
});

cmd({
    pattern: "badwordlist",
    desc: "Show custom blocked words in this group",
    category: "group",
    react: "📋",
    filename: __filename
}, async (conn, mek, m, { from, isGroup, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    const words = heavyStore.getBadWords(from);
    if (!words.length) return reply('📋 Is group mein koi custom bad word add nahi hai.');
    return reply(`🤬 *BLOCKED WORDS (${words.length}):*\n\n${words.map((w, i) => `${i + 1}. ${w}`).join('\n')}`);
});

// ==================== 2. ANTI-TAGALL & ANTI-FORWARD ====================
cmd({
    pattern: "antitagall",
    alias: ["antimention"],
    desc: "Auto-delete mass-mention/hidden-tag spam from non-admins",
    category: "group",
    react: "🛡️",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Admins use kar sakte hain.');
    const arg = (q || '').trim().toLowerCase();
    if (arg === 'on') {
        heavyStore.setGroupToggle('antiTagAll', from, true);
        return reply('✅ *Anti-TagAll ON!* Koi non-admin 5+ logon ko ek sath tag karega to message foran delete hoga.');
    }
    if (arg === 'off') {
        heavyStore.setGroupToggle('antiTagAll', from, false);
        return reply('❌ *Anti-TagAll OFF!*');
    }
    return reply(`🛡️ *Anti-TagAll:* ${heavyStore.getGroupToggle('antiTagAll', from) ? 'ON ✅' : 'OFF ❌'}`);
});

cmd({
    pattern: "antiforward",
    desc: "Auto-delete forwarded spam messages in this group",
    category: "group",
    react: "↪️",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Admins use kar sakte hain.');
    const arg = (q || '').trim().toLowerCase();
    if (arg === 'on') {
        heavyStore.setGroupToggle('antiForward', from, true);
        return reply('✅ *Anti-Forward ON!* Non-admins ke forwarded messages auto-delete honge.');
    }
    if (arg === 'off') {
        heavyStore.setGroupToggle('antiForward', from, false);
        return reply('❌ *Anti-Forward OFF!*');
    }
    return reply(`↪️ *Anti-Forward:* ${heavyStore.getGroupToggle('antiForward', from) ? 'ON ✅' : 'OFF ❌'}`);
});

// ==================== 3. LOCKDOWN & UNLOCKDOWN (PANIC MODE) ====================
cmd({
    pattern: "lockdown",
    alias: ["panic"],
    desc: "One-tap group raid protection (lock + anti-spam/media/forward/tagall)",
    category: "group",
    react: "🚨",
    filename: __filename
}, async (conn, mek, m, { from, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Admins use kar sakte hain.');
    if (!isBotAdmins) return reply('⚠️ Pehle bot ko Group Admin banayein!');
    try {
        await conn.groupSettingUpdate(from, 'announcement');
        suiteStore.setGroupSetting(from, 'antispam', true);
        suiteStore.setGroupSetting(from, 'antimedia', true);
        suiteStore.setGroupSetting(from, 'antisticker', true);
        heavyStore.setGroupToggle('antiForward', from, true);
        heavyStore.setGroupToggle('antiTagAll', from, true);
        return reply(
            `🚨 *GROUP LOCKDOWN ACTIVATED!*\n\n` +
            `🔒 Group Admins-Only Locked\n` +
            `🛡️ Anti-Spam, Anti-Media, Anti-Sticker, Anti-Forward & Anti-TagAll sab ON!\n\n` +
            `Normal karne ke liye: \`.unlockdown\``
        );
    } catch (e) {
        return reply('❌ Lockdown error: ' + e.message);
    }
});

cmd({
    pattern: "unlockdown",
    desc: "Disable lockdown panic mode and reopen group",
    category: "group",
    react: "🔓",
    filename: __filename
}, async (conn, mek, m, { from, isGroup, isAdmins, isBotAdmins, isOwner, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Admins use kar sakte hain.');
    if (!isBotAdmins) return reply('⚠️ Bot Admin nahi hai.');
    try {
        await conn.groupSettingUpdate(from, 'not_announcement');
        suiteStore.setGroupSetting(from, 'antimedia', false);
        suiteStore.setGroupSetting(from, 'antisticker', false);
        heavyStore.setGroupToggle('antiForward', from, false);
        return reply('🔓 *Lockdown Khatam!* Group dobara sab members ke liye khul gaya hai.');
    } catch (e) {
        return reply('❌ Unlockdown error: ' + e.message);
    }
});

// ==================== 4. GROUP RULES ====================
cmd({
    pattern: "setrules",
    desc: "Set custom rules for this group",
    category: "group",
    react: "📜",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Admins rules set kar sakte hain.');
    if (!(q || '').trim()) return reply('📌 Usage: `.setrules 1. Gaali mana hai\\n2. Links mana hain`');
    heavyStore.setGroupRules(from, q.trim());
    return reply('✅ *Group Rules Save Ho Gaye!* Dekhne ke liye `.rules` likhein.');
});

cmd({
    pattern: "rules",
    desc: "Show this group's rules",
    category: "group",
    react: "📜",
    filename: __filename
}, async (conn, mek, m, { from, isGroup, groupName, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein.');
    const r = heavyStore.getGroupRules(from);
    if (!r) return reply('📜 Is group ke rules abhi set nahi hue. Admin `.setrules <text>` se set kar sakta hai.');
    return reply(`📜 *GROUP RULES — ${groupName || 'Group'}*\n\n${r}`);
});

// ==================== 5. GROUP XP RANK & LEADERBOARD ====================
cmd({
    pattern: "rank",
    alias: ["level", "myxp"],
    desc: "Check your XP, level & rank in this group",
    category: "group",
    react: "🏆",
    filename: __filename
}, async (conn, mek, m, { from, isGroup, sender, pushname, reply }) => {
    if (!isGroup) return reply('❌ Rank system sirf groups mein chalta hai.');
    const board = heavyStore.getXpBoard(from);
    const idx = board.findIndex(u => u.jid === sender);
    if (idx === -1) return reply('📊 Abhi aap ka XP record start nahi hua—group mein chat karein!');
    const u = board[idx];
    const nextLvXp = Math.pow(u.level, 2) * 25;
    const pct = Math.min(100, Math.round((u.xp / Math.max(1, nextLvXp)) * 100));
    const bars = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));

    return reply(
        `🏆 *GROUP RANK CARD*\n\n` +
        `👤 *Member:* ${u.name || pushname}\n` +
        `🥇 *Rank:* #${idx + 1} / ${board.length}\n` +
        `⭐ *Level:* ${u.level}\n` +
        `⚡ *XP:* ${u.xp} | 💬 *Messages:* ${u.msgs}\n` +
        `📈 *Progress:* [${bars}] ${pct}%`
    );
});

cmd({
    pattern: "leaderboard",
    alias: ["top", "xptop"],
    desc: "Show Top 10 most active members in this group",
    category: "group",
    react: "🏅",
    filename: __filename
}, async (conn, mek, m, { from, isGroup, groupName, reply }) => {
    if (!isGroup) return reply('❌ Sirf groups mein chalta hai.');
    const board = heavyStore.getXpBoard(from).slice(0, 10);
    if (!board.length) return reply('🏅 Abhi is group ka leaderboard khali hai.');
    const medals = ['🥇', '🥈', '🥉'];
    const lines = board.map((u, i) =>
        `${medals[i] || `${i + 1}.`} *${u.name}* — Lv.${u.level} (${u.xp} XP | ${u.msgs} msgs)`
    );
    return reply(`🏅 *TOP ACTIVE MEMBERS — ${groupName || 'Group'}*\n\n${lines.join('\n')}`);
});

// ==================== 6. GIVEAWAY (AUTO LUCKY DRAW) ====================
cmd({
    pattern: "giveaway",
    alias: ["luckydraw", "pickwinner"],
    desc: "Pick random lucky draw winner(s) from this group",
    category: "group",
    react: "🎉",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, participants, reply }) => {
    if (!isGroup) return reply('❌ Giveaway sirf groups mein chalta hai.');
    if (!isAdmins && !isOwner) return reply('🚫 Sirf Admins giveaway kar sakte hain.');
    const list = (participants || []).map(p => p.id).filter(Boolean);
    if (list.length < 2) return reply('❌ Group mein kam se kam 2 members hone chahiye.');

    const parts = (q || '').trim().split(/\s+/).filter(Boolean);
    let count = 1;
    let prize = (q || '').trim() || 'Special Prize 🎁';
    if (parts[0] && /^\d+$/.test(parts[0])) {
        count = Math.max(1, Math.min(5, parseInt(parts[0], 10)));
        prize = parts.slice(1).join(' ') || 'Special Prize 🎁';
    }

    const shuffled = list.sort(() => Math.random() - 0.5);
    const winners = shuffled.slice(0, Math.min(count, shuffled.length));
    const lines = winners.map((w, i) => `${i + 1}. @${w.split('@')[0]}`);

    return conn.sendMessage(from, {
        text: `🎉 *LUCKY DRAW GIVEAWAY WINNER!* 🎉\n\n🎁 *Prize:* ${prize}\n🏆 *Winner(s):*\n${lines.join('\n')}\n\nMubarak ho! 🥳`,
        mentions: winners
    }, { quoted: mek });
});

// ==================== 7. TIC-TAC-TOE (LIVE GROUP GAME) ====================
cmd({
    pattern: "tictactoe",
    alias: ["ttt", "xo"],
    desc: "Start an interactive Tic-Tac-Toe game with a group member",
    category: "games",
    react: "🎮",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, sender, reply }) => {
    if (!isGroup) return reply('🎮 Tic-Tac-Toe groups mein khela jata hai.');
    if ((q || '').trim().toLowerCase() === 'end') {
        tttGames.delete(from);
        return reply('🛑 Tic-Tac-Toe game band kar diya gaya.');
    }
    const opponent = mek?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.quoted?.sender;
    if (!opponent || opponent === sender) {
        return reply('🎮 Kisi dost ko tag ya reply kar ke `.tictactoe @user` likhein!');
    }
    const game = {
        board: Array(9).fill(''),
        players: { X: sender, O: opponent },
        turn: 'X',
        updatedAt: Date.now()
    };
    tttGames.set(from, game);
    return conn.sendMessage(from, {
        text:
            `🎮 *TIC-TAC-TOE STARTED!*\n\n` +
            `❌ @${sender.split('@')[0]}\n⭕ @${opponent.split('@')[0]}\n\n` +
            `${renderTttBoard(game.board)}\n\n` +
            `👉 Turn: ❌ @${sender.split('@')[0]}\n_Chaal chalne ke liye sirf \`1\` se \`9\` likhein (band karne ke liye \`.ttt end\`)_`,
        mentions: [sender, opponent]
    }, { quoted: mek });
});

// ==================== 8. INTERACTIVE QUIZ ====================
cmd({
    pattern: "quiz",
    alias: ["trivia"],
    desc: "Start a multiple-choice Urdu/Islamic/GK quiz in chat",
    category: "games",
    react: "🧠",
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    const item = QUIZ_BANK[Math.floor(Math.random() * QUIZ_BANK.length)];
    quizGames.set(from, { ...item, startedAt: Date.now() });
    return reply(
        `🧠 *LIVE QUIZ CHALLENGE!*\n\n` +
        `❓ *Sawal:* ${item.q}\n\n` +
        `A) ${item.opts[0]}\n` +
        `B) ${item.opts[1]}\n` +
        `C) ${item.opts[2]}\n` +
        `D) ${item.opts[3]}\n\n` +
        `_Jawab dene ke liye sirf \`A\`, \`B\`, \`C\` ya \`D\` likhein! (+25 XP Bonus)_`
    );
});

// ==================== LIVE GAME INPUT LISTENER (TTT & QUIZ) ====================
cmd({
    on: "body"
}, async (conn, mek, m, { from, body, sender, pushname, isGroup }) => {
    try {
        if (!body || mek.key.fromMe) return;
        const txt = body.trim().toUpperCase();

        // Handle Quiz Answer
        if (quizGames.has(from) && ['A', 'B', 'C', 'D'].includes(txt)) {
            const qg = quizGames.get(from);
            if (Date.now() - qg.startedAt > 120000) {
                quizGames.delete(from);
                return;
            }
            if (txt === qg.ans) {
                quizGames.delete(from);
                if (isGroup) heavyStore.addXp(from, sender, pushname, 25);
                await conn.sendMessage(from, {
                    text: `🎉 *SAHI JAWAB!* @${sender.split('@')[0]} ne bilkul sahi jawab diya (*${qg.ans}*)! +25 XP 🏆`,
                    mentions: [sender]
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, { text: `❌ Galat jawab *${txt}*! Dobara koshish karein.` }, { quoted: mek });
            }
            return;
        }

        // Handle Tic-Tac-Toe Move (1-9)
        if (tttGames.has(from) && /^[1-9]$/.test(txt)) {
            const game = tttGames.get(from);
            if (Date.now() - game.updatedAt > 300000) {
                tttGames.delete(from);
                return;
            }
            const currentPlayer = game.players[game.turn];
            if (sender !== currentPlayer) return;

            const idx = parseInt(txt, 10) - 1;
            if (game.board[idx]) return;

            game.board[idx] = game.turn;
            game.updatedAt = Date.now();
            const winner = checkTttWinner(game.board);

            if (winner === 'DRAW') {
                tttGames.delete(from);
                await conn.sendMessage(from, {
                    text: `🤝 *GAME DRAW!*\n\n${renderTttBoard(game.board)}`
                }, { quoted: mek });
            } else if (winner) {
                const winJid = game.players[winner];
                tttGames.delete(from);
                if (isGroup) heavyStore.addXp(from, winJid, pushname, 40);
                await conn.sendMessage(from, {
                    text: `🏆 *WINNER: @${winJid.split('@')[0]} (${winner === 'X' ? '❌' : '⭕'})!* +40 XP\n\n${renderTttBoard(game.board)}`,
                    mentions: [winJid]
                }, { quoted: mek });
            } else {
                game.turn = game.turn === 'X' ? 'O' : 'X';
                const nextJid = game.players[game.turn];
                await conn.sendMessage(from, {
                    text: `${renderTttBoard(game.board)}\n\n👉 Turn: ${game.turn === 'X' ? '❌' : '⭕'} @${nextJid.split('@')[0]}`,
                    mentions: [nextJid]
                }, { quoted: mek });
            }
        }
    } catch (_) {}
});
