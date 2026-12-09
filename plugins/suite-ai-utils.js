const os = require('os');
const axios = require('axios');
const FormData = require('form-data');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const config = require('../config');
const { cmd } = require('../command');
const { saveSettings } = require('../lib/custom-settings');
const { readSuite, saveSuite } = require('../lib/suite-store');

function badge(v) {
    return String(v).toLowerCase() === 'true' ? '✅ ON' : '❌ OFF';
}

function formatUptime(sec) {
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return `${d}d ${h}h ${m}m ${s}s`;
}

// =====================================================
// 1. AUTO-DOWNLOADER, AI CHAT, AUTO-TRANSLATE, GHOSTMODE, AUTOBLUE
// =====================================================
cmd({
    pattern: 'autodl',
    desc: 'Auto-download TikTok/Instagram/Facebook links sent in chat',
    category: 'owner',
    react: '📥',
    filename: __filename
}, async (conn, mek, m, { args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Sirf Bot Owner use kar sakta hai.');
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on' || sub === 'off') {
        const val = sub === 'on' ? 'true' : 'false';
        config.AUTO_DL = val;
        saveSettings({ AUTO_DL: val });
        return reply(`📥 *Auto-Link Downloader* ab ${badge(val)} hai.`);
    }
    return reply(`*📥 Auto-DL:* ${badge(config.AUTO_DL)} — Usage: \`.autodl on|off\``);
});

cmd({
    pattern: 'aichat',
    desc: 'Enable/disable AI auto-responder for current chat',
    category: 'owner',
    react: '🤖',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Sirf Bot Owner use kar sakta hai.');
    const state = readSuite();
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on') {
        state.aiChat[from] = true;
        saveSuite(state);
        return reply('🤖 *AI Chat ON!* Is chat mein aane wale messages ka AI auto-reply dega.');
    }
    if (sub === 'off') {
        delete state.aiChat[from];
        saveSuite(state);
        return reply('❌ Is chat ke liye *AI Chat OFF* kar diya gaya hai.');
    }
    return reply(`*🤖 AI Chat (this chat):* ${state.aiChat[from] ? '✅ ON' : '❌ OFF'}\nUsage: \`.aichat on|off\``);
});

cmd({
    pattern: 'autotranslate',
    alias: ['autotr'],
    desc: 'Auto-translate incoming messages in this chat (e.g. .autotranslate ur / en / off)',
    category: 'owner',
    react: '🌐',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Sirf Bot Owner use kar sakta hai.');
    const state = readSuite();
    const lang = (args[0] || '').toLowerCase();
    if (!lang) {
        return reply(`*🌐 Auto-Translate (this chat):* \`${state.autoTranslate[from] || 'OFF'}\`\nUsage: \`.autotranslate ur\`, \`.autotranslate en\`, ya \`.autotranslate off\``);
    }
    if (lang === 'off') {
        delete state.autoTranslate[from];
        saveSuite(state);
        return reply('❌ Is chat ke liye *Auto-Translate OFF* ho gaya hai.');
    }
    state.autoTranslate[from] = lang.slice(0, 5);
    saveSuite(state);
    return reply(`🌐 *Auto-Translate ON!* Is chat ke messages automatically \`${lang.slice(0, 5)}\` mein translate honge.`);
});

cmd({
    pattern: 'ghostmode',
    desc: 'Disable blue ticks and typing/online indicators globally',
    category: 'owner',
    react: '👻',
    filename: __filename
}, async (conn, mek, m, { args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Sirf Bot Owner use kar sakta hai.');
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on') {
        config.GHOST_MODE = 'true';
        config.READ_MESSAGE = 'false';
        config.AUTO_TYPING = 'false';
        config.ALWAYS_ONLINE = 'false';
        saveSettings({ GHOST_MODE: 'true', READ_MESSAGE: 'false', AUTO_TYPING: 'false', ALWAYS_ONLINE: 'false' });
        await conn.sendPresenceUpdate('unavailable').catch(() => {});
        return reply('👻 *Ghost Mode ON!* Ab blue ticks, typing, aur online status band hain.');
    }
    if (sub === 'off') {
        config.GHOST_MODE = 'false';
        saveSettings({ GHOST_MODE: 'false' });
        return reply('✅ *Ghost Mode OFF* kar diya gaya hai.');
    }
    return reply(`*👻 Ghost Mode:* ${badge(config.GHOST_MODE)} — Usage: \`.ghostmode on|off\``);
});

cmd({
    pattern: 'autoblue',
    desc: 'Enable/disable auto blue tick (read receipt) for this chat',
    category: 'owner',
    react: '🔵',
    filename: __filename
}, async (conn, mek, m, { from, args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Sirf Bot Owner use kar sakta hai.');
    const state = readSuite();
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'on') {
        if (!state.autoBlue.includes(from)) state.autoBlue.push(from);
        saveSuite(state);
        return reply('🔵 Is chat ke liye *Auto Blue Tick ON* ho gaya hai.');
    }
    if (sub === 'off') {
        state.autoBlue = state.autoBlue.filter(x => x !== from);
        saveSuite(state);
        return reply('❌ Is chat ke liye *Auto Blue Tick OFF* ho gaya hai.');
    }
    return reply(`*🔵 Auto Blue Tick:* ${state.autoBlue.includes(from) ? '✅ ON' : '❌ OFF'} — Usage: \`.autoblue on|off\``);
});

// =====================================================
// 2. SUMMARIZE, TOTEXT, GETBIO, MYGROUPS, STATS
// =====================================================
cmd({
    pattern: 'summarize',
    alias: ['summary'],
    desc: 'AI summary of recent chat messages or a replied long message',
    category: 'ai',
    react: '📝',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const quotedText = mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
            || mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text;

        const recentMap = global.__recentChatLogs;
        const chatLines = recentMap?.get(from) || [];
        const sourceText = quotedText || chatLines.slice(-40).join('\n');

        if (!sourceText || sourceText.length < 20) {
            return reply('ℹ️ Kisi lambe message par reply karein ya group mein kuch messages aane ke baad `.summarize` likhein.');
        }

        const prompt = `Summarize the following WhatsApp messages in 4-5 clear bullet points (keep it concise, same language as the chat):\n\n${sourceText.slice(0, 3500)}`;
        const res = await axios.get(`https://lance-frank-asta.onrender.com/api/gpt?q=${encodeURIComponent(prompt)}`, { timeout: 25000 });
        const out = res.data?.message || res.data?.result || res.data?.response;
        if (!out) return reply('❌ Summary generate nahi ho saki, dobara try karein.');
        return reply(`📝 *Chat Summary (${config.BOT_NAME})*\n\n${out}`);
    } catch (e) {
        return reply(`❌ Summarize error: ${e.message}`);
    }
});

cmd({
    pattern: 'totext',
    alias: ['stt', 'transcribe'],
    desc: 'Transcribe replied voice note to text (Free Groq Whisper or OpenAI)',
    category: 'ai',
    react: '🎙️',
    filename: __filename
}, async (conn, mek, m, { reply }) => {
    try {
        const qAudio = mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.audioMessage;
        if (!qAudio) return reply('❌ Kisi voice note par reply karke `.totext` likhein.');
        const groqKey = process.env.GROQ_API_KEY || config.GROQ_API_KEY || '';
        const openaiKey = process.env.OPENAI_API_KEY || config.OPENAI_API_KEY || '';
        if (!groqKey && !openaiKey) {
            return reply('ℹ️ Voice-to-Text ke liye `config.env` mein apni free `GROQ_API_KEY` (console.groq.com/keys — 2000/day free, no credit card) add karein.');
        }
        const stream = await downloadContentFromMessage(qAudio, 'audio');
        let buf = Buffer.from([]);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);

        const endpoint = groqKey
            ? 'https://api.groq.com/openai/v1/audio/transcriptions'
            : 'https://api.openai.com/v1/audio/transcriptions';
        const model = groqKey ? 'whisper-large-v3-turbo' : 'whisper-1';
        const key = groqKey || openaiKey;

        const form = new FormData();
        form.append('file', buf, { filename: 'voice.ogg', contentType: 'audio/ogg' });
        form.append('model', model);
        const res = await axios.post(endpoint, form, {
            headers: { ...form.getHeaders(), Authorization: `Bearer ${key}` },
            timeout: 30000
        });
        return reply(`🎙️ *Voice Transcription:*\n\n${res.data?.text || '(No speech detected)'}`);
    } catch (e) {
        return reply(`❌ Transcription error: ${e.message}`);
    }
});

cmd({
    pattern: 'getbio',
    alias: ['bio', 'about'],
    desc: 'Get WhatsApp About/Bio of tagged/replied user',
    category: 'utility',
    react: 'ℹ️',
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {
    try {
        const ctx = mek.message?.extendedTextMessage?.contextInfo;
        let target = ctx?.mentionedJid?.[0] || ctx?.participant;
        if (!target && args[0]) {
            let n = args[0].replace(/[^0-9]/g, '');
            if (n.length === 11 && n.startsWith('03')) n = '92' + n.slice(1);
            if (n.length >= 10) target = `${n}@s.whatsapp.net`;
        }
        if (!target) target = from.endsWith('@s.whatsapp.net') ? from : m.sender;

        const status = await conn.fetchStatus(target).catch(() => null);
        const bioText = status?.status || status?.[0]?.status?.status || '_(Hidden / No Bio)_';
        return await conn.sendMessage(from, {
            text: `ℹ️ *WhatsApp Bio*\n👤 User: @${target.split('@')[0]}\n📝 Bio: ${bioText}`,
            mentions: [target]
        }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Bio fetch error: ${e.message}`);
    }
});

cmd({
    pattern: 'mygroups',
    alias: ['listgroups', 'gclist'],
    desc: 'List all WhatsApp groups the bot is currently in',
    category: 'owner',
    react: '👥',
    filename: __filename
}, async (conn, mek, m, { isOwner, reply }) => {
    if (!isOwner) return reply('❌ Sirf Bot Owner use kar sakta hai.');
    try {
        const groups = await conn.groupFetchAllParticipating();
        const list = Object.values(groups || {});
        if (!list.length) return reply('ℹ️ Bot abhi kisi group mein nahi hai.');
        const lines = list.slice(0, 40).map((g, i) => `${i + 1}. *${g.subject}* (${g.participants?.length || 0} members)`);
        return reply(`👥 *Joined Groups (${list.length})*\n\n${lines.join('\n')}${list.length > 40 ? `\n... +${list.length - 40} more` : ''}`);
    } catch (e) {
        return reply(`❌ Groups fetch error: ${e.message}`);
    }
});

cmd({
    pattern: 'stats',
    alias: ['botstats', 'sysinfo'],
    desc: 'Live bot health, RAM, CPU, uptime & command stats',
    category: 'utility',
    react: '📊',
    filename: __filename
}, async (conn, mek, m, { reply }) => {
    const usedMem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const totalMem = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
    const cmdsRun = readSuite().stats?.commandsRun || 0;
    const totalCmds = (require('../command').commands || []).length;
    return reply(
        `╭━━〔 *📊 ${config.BOT_NAME} STATS* 〕━━┈⊷\n` +
        `┃ ⏱️ *Uptime:* ${formatUptime(process.uptime())}\n` +
        `┃ 💾 *Bot RAM:* ${usedMem} MB / ${totalMem} GB\n` +
        `┃ ⚙️ *CPU:* ${os.cpus()?.[0]?.model?.slice(0, 28) || 'Node.js'}\n` +
        `┃ 📦 *Total Commands:* ${totalCmds}\n` +
        `┃ 🚀 *Commands Executed:* ${cmdsRun}\n` +
        `┃ 👑 *Owner:* ${config.OWNER_NAME}\n` +
        `╰━━━━━━━━━━━━━━━━━━━━┈⊷`
    );
});

// =====================================================
// 3. QUICK NOTES / SNIPPETS VAULT (.savenote / .note / .delnote / .notes)
// =====================================================
cmd({
    pattern: 'savenote',
    alias: ['addnote'],
    desc: 'Save a quick note/snippet (Usage: .savenote name | text)',
    category: 'utility',
    react: '📌',
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Sirf Bot Owner notes save kar sakta hai.');
    if (!q || !q.includes('|')) return reply('ℹ️ Usage: `.savenote promo | Follow our channel!`');
    const idx = q.indexOf('|');
    const name = q.slice(0, idx).trim().toLowerCase();
    const content = q.slice(idx + 1).trim();
    if (!name || !content) return reply('❌ Note name aur text dono likhein.');
    const state = readSuite();
    state.notes[name] = content;
    saveSuite(state);
    return reply(`📌 Note \`${name}\` save ho gaya! Use karne ke liye \`.note ${name}\` likhein.`);
});

cmd({
    pattern: 'note',
    alias: ['getnote'],
    desc: 'Retrieve a saved quick note',
    category: 'utility',
    react: '📝',
    filename: __filename
}, async (conn, mek, m, { args, reply }) => {
    const name = (args[0] || '').trim().toLowerCase();
    const notes = readSuite().notes || {};
    if (!name) return reply('ℹ️ Usage: `.note <name>` — Sab notes dekhne ke liye `.notes` likhein.');
    if (!notes[name]) return reply(`❌ \`${name}\` naam ka koi note nahi mila.`);
    return reply(notes[name]);
});

cmd({
    pattern: 'delnote',
    desc: 'Delete a saved note',
    category: 'utility',
    react: '🗑️',
    filename: __filename
}, async (conn, mek, m, { args, isOwner, reply }) => {
    if (!isOwner) return reply('❌ Sirf Bot Owner delete kar sakta hai.');
    const name = (args[0] || '').trim().toLowerCase();
    const state = readSuite();
    if (!name || !state.notes[name]) return reply('❌ Valid note name dein (`.notes` se list dekhein).');
    delete state.notes[name];
    saveSuite(state);
    return reply(`🗑️ Note \`${name}\` delete kar diya gaya.`);
});

cmd({
    pattern: 'notes',
    alias: ['listnotes'],
    desc: 'List all saved notes',
    category: 'utility',
    react: '📋',
    filename: __filename
}, async (conn, mek, m, { reply }) => {
    const keys = Object.keys(readSuite().notes || {});
    if (!keys.length) return reply('ℹ️ Koi note save nahi hai. Save karne ke liye: `.savenote name | text`');
    return reply(`📋 *Saved Notes (${keys.length}):*\n${keys.map((k, i) => `${i + 1}. \`.note ${k}\``).join('\n')}`);
});

// =====================================================
// 4. PDF, OCR, SCREENSHOT, QR, SHORTURL, TEMPMAIL, FAKECHAT
// =====================================================
cmd({
    pattern: 'img2pdf',
    alias: ['pdf', 'topdf'],
    desc: 'Convert replied image or text into a clean PDF document',
    category: 'utility',
    react: '📄',
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const qImg = mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage || mek.message?.imageMessage;
        if (!qImg && !q) return reply('❌ Kisi photo par reply karke `.img2pdf` likhein ya `.pdf aapka text` likhein.');

        const pdfBuffer = await new Promise(async (resolve, reject) => {
            try {
                const doc = new PDFDocument({ autoFirstPage: true, margin: 40 });
                const chunks = [];
                doc.on('data', c => chunks.push(c));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                doc.on('error', reject);

                if (qImg) {
                    const stream = await downloadContentFromMessage(qImg, 'image');
                    let imgBuf = Buffer.from([]);
                    for await (const chunk of stream) imgBuf = Buffer.concat([imgBuf, chunk]);
                    doc.image(imgBuf, { fit: [515, 740], align: 'center', valign: 'center' });
                } else {
                    doc.fontSize(14).text(q, { align: 'left' });
                }
                doc.end();
            } catch (err) {
                reject(err);
            }
        });

        await conn.sendMessage(from, {
            document: pdfBuffer,
            mimetype: 'application/pdf',
            fileName: `document_${Date.now()}.pdf`,
            caption: `📄 *Generated by ${config.BOT_NAME}*`
        }, { quoted: mek });
    } catch (e) {
        return reply(`❌ PDF generation error: ${e.message}`);
    }
});

cmd({
    pattern: 'ocr',
    alias: ['img2text', 'readtext'],
    desc: 'Extract text from replied image/screenshot',
    category: 'utility',
    react: '🔍',
    filename: __filename
}, async (conn, mek, m, { reply }) => {
    try {
        const qImg = mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage || mek.message?.imageMessage;
        if (!qImg) return reply('❌ Kisi photo ya screenshot par reply karke `.ocr` likhein.');
        const stream = await downloadContentFromMessage(qImg, 'image');
        let buf = Buffer.from([]);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);

        const form = new FormData();
        form.append('file', buf, { filename: 'image.jpg', contentType: 'image/jpeg' });
        form.append('language', 'eng');
        form.append('OCREngine', '2');
        const res = await axios.post('https://api.ocr.space/parse/image', form, {
            headers: { ...form.getHeaders(), apikey: process.env.OCR_API_KEY || 'helloworld' },
            timeout: 25000
        });
        const text = res.data?.ParsedResults?.[0]?.ParsedText?.trim();
        if (!text) return reply('❌ Image mein koi readable text nahi mila.');
        return reply(`🔍 *Extracted Text:*\n\n${text}`);
    } catch (e) {
        return reply(`❌ OCR error: ${e.message}`);
    }
});

cmd({
    pattern: 'ss',
    alias: ['screenshot', 'webss'],
    desc: 'Capture a live screenshot of any website URL',
    category: 'utility',
    react: '📸',
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply('ℹ️ Usage: `.ss https://google.com`');
        const targetUrl = /^https?:\/\//i.test(q.trim()) ? q.trim() : `https://${q.trim()}`;
        const ssUrl = `https://image.thum.io/get/width/1280/crop/800/noanimate/${targetUrl}`;
        const res = await axios.get(ssUrl, { responseType: 'arraybuffer', timeout: 25000 });
        await conn.sendMessage(from, {
            image: Buffer.from(res.data),
            caption: `📸 *Screenshot:* ${targetUrl}\n> *${config.BOT_NAME}*`
        }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Screenshot error: ${e.message}`);
    }
});

cmd({
    pattern: 'qr',
    alias: ['makeqr'],
    desc: 'Generate a QR code PNG from text or link',
    category: 'utility',
    react: '📱',
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply('ℹ️ Usage: `.qr https://whatsapp.com/channel/0029VaHJSUeC6Zvq89X23w2k`');
        const buf = await QRCode.toBuffer(q, { width: 512, margin: 2 });
        await conn.sendMessage(from, { image: buf, caption: `📱 *QR Code Generated by ${config.BOT_NAME}*` }, { quoted: mek });
    } catch (e) {
        return reply(`❌ QR error: ${e.message}`);
    }
});

cmd({
    pattern: 'readqr',
    alias: ['scanqr'],
    desc: 'Decode/scan a replied QR code image',
    category: 'utility',
    react: '🔎',
    filename: __filename
}, async (conn, mek, m, { reply }) => {
    try {
        const qImg = mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage || mek.message?.imageMessage;
        if (!qImg) return reply('❌ Kisi QR image par reply karke `.readqr` likhein.');
        const stream = await downloadContentFromMessage(qImg, 'image');
        let buf = Buffer.from([]);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);

        const form = new FormData();
        form.append('file', buf, { filename: 'qr.png', contentType: 'image/png' });
        const res = await axios.post('https://api.qrserver.com/v1/read-qr-code/', form, {
            headers: form.getHeaders(),
            timeout: 20000
        });
        const decoded = res.data?.[0]?.symbol?.[0]?.data;
        if (!decoded) return reply('❌ QR code decode nahi ho saka.');
        return reply(`🔎 *QR Code Data:*\n\n${decoded}`);
    } catch (e) {
        return reply(`❌ QR scan error: ${e.message}`);
    }
});

cmd({
    pattern: 'shorturl',
    alias: ['shorten', 'tiny'],
    desc: 'Shorten any long URL using TinyURL',
    category: 'utility',
    react: '🔗',
    filename: __filename
}, async (conn, mek, m, { q, reply }) => {
    try {
        if (!q) return reply('ℹ️ Usage: `.shorturl https://example.com/very/long/link`');
        const url = /^https?:\/\//i.test(q.trim()) ? q.trim() : `https://${q.trim()}`;
        const res = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`, { timeout: 15000 });
        return reply(`🔗 *Shortened URL:*\n${res.data}`);
    } catch (e) {
        return reply(`❌ ShortURL error: ${e.message}`);
    }
});

cmd({
    pattern: 'tempmail',
    alias: ['tmpmail'],
    desc: 'Generate a temporary email address & check inbox with .checkmail',
    category: 'utility',
    react: '📧',
    filename: __filename
}, async (conn, mek, m, { sender, reply }) => {
    try {
        const domRes = await axios.get('https://api.mail.tm/domains', { timeout: 15000 });
        const domain = domRes.data?.['hydra:member']?.[0]?.domain;
        if (!domain) return reply('❌ TempMail service abhi busy hai, thodi der baad try karein.');

        const rand = `khan${Math.random().toString(36).slice(2, 9)}`;
        const address = `${rand}@${domain}`;
        const password = `Pass#${Math.random().toString(36).slice(2, 10)}`;

        await axios.post('https://api.mail.tm/accounts', { address, password }, { timeout: 15000 });
        const tokRes = await axios.post('https://api.mail.tm/token', { address, password }, { timeout: 15000 });
        const token = tokRes.data?.token;

        const state = readSuite();
        state.tempMails[sender] = { address, password, token };
        saveSuite(state);

        return reply(`📧 *Temporary Email Ready!*\n\n• Email: \`${address}\`\n• Inbox check karne ke liye: \`.checkmail\``);
    } catch (e) {
        return reply(`❌ TempMail error: ${e.message}`);
    }
});

cmd({
    pattern: 'checkmail',
    alias: ['tempinbox'],
    desc: 'Check inbox of your generated .tempmail',
    category: 'utility',
    react: '📬',
    filename: __filename
}, async (conn, mek, m, { sender, reply }) => {
    try {
        const saved = readSuite().tempMails?.[sender];
        if (!saved?.token) return reply('❌ Pehle `.tempmail` se temporary email banayein.');
        const res = await axios.get('https://api.mail.tm/messages', {
            headers: { Authorization: `Bearer ${saved.token}` },
            timeout: 15000
        });
        const msgs = res.data?.['hydra:member'] || [];
        if (!msgs.length) return reply(`📭 \`${saved.address}\` ka inbox abhi khali hai.`);
        const latest = msgs.slice(0, 5).map((x, i) => `${i + 1}. *${x.subject || '(No Subject)'}*\n   From: ${x.from?.address || 'Unknown'}\n   ${x.intro || ''}`).join('\n\n');
        return reply(`📬 *Inbox (${saved.address}):*\n\n${latest}`);
    } catch (e) {
        return reply(`❌ CheckMail error: ${e.message}`);
    }
});

cmd({
    pattern: 'fakechat',
    alias: ['quotely', 'qc'],
    desc: 'Turn text into a stylish WhatsApp quote sticker',
    category: 'fun',
    react: '💬',
    filename: __filename
}, async (conn, mek, m, { from, q, pushname, reply }) => {
    try {
        const text = q || mek.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation;
        if (!text) return reply('ℹ️ Usage: `.quotely Hello World!` ya kisi message par reply karein.');
        const payload = {
            type: 'quote',
            format: 'webp',
            backgroundColor: '#111b21',
            width: 512,
            height: 768,
            scale: 2,
            messages: [{
                entities: [],
                avatar: true,
                from: { id: 1, name: pushname || config.OWNER_NAME },
                text: text.slice(0, 200),
                replyMessage: {}
            }]
        };
        const res = await axios.post('https://bot.lyo.su/quote/generate', payload, { timeout: 20000 });
        const b64 = res.data?.result?.image;
        if (!b64) return reply('❌ Quote sticker generate nahi ho saka.');
        await conn.sendMessage(from, { sticker: Buffer.from(b64, 'base64') }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Quote sticker error: ${e.message}`);
    }
});

// =====================================================
// 5. DAILY PAKISTAN UTILITIES: .namaz, .currency, .cricket
// =====================================================
cmd({
    pattern: 'namaz',
    alias: ['prayer', 'salah', 'namaztime'],
    desc: 'Today Namaz timings & Sehri/Iftar for any city (default Lahore, Pakistan)',
    category: 'utility',
    react: '🕌',
    filename: __filename
}, async (conn, mek, m, { q, reply }) => {
    try {
        const city = (q || 'Lahore').trim();
        const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=Pakistan&method=1`;
        const res = await axios.get(url, { timeout: 15000 });
        const t = res.data?.data?.timings;
        const d = res.data?.data?.date?.readable || '';
        const hijri = res.data?.data?.date?.hijri;
        if (!t) return reply(`❌ \`${city}\` ke Namaz timings nahi mile.`);
        return reply(
            `🕌 *Namaz Timings — ${city}*\n` +
            `📅 ${d}${hijri ? ` (${hijri.day} ${hijri.month?.en} ${hijri.year} AH)` : ''}\n\n` +
            `• *Fajr (Sehri):* ${t.Fajr}\n` +
            `• *Sunrise:* ${t.Sunrise}\n` +
            `• *Dhuhr:* ${t.Dhuhr}\n` +
            `• *Asr:* ${t.Asr}\n` +
            `• *Maghrib (Iftar):* ${t.Maghrib}\n` +
            `• *Isha:* ${t.Isha}\n\n` +
            `> *${config.BOT_NAME}*`
        );
    } catch (e) {
        return reply(`❌ Namaz timing error: ${e.message}`);
    }
});

cmd({
    pattern: 'currency',
    alias: ['rate', 'fx', 'convert'],
    desc: 'Live currency conversion (Usage: .currency 100 usd pkr)',
    category: 'utility',
    react: '💱',
    filename: __filename
}, async (conn, mek, m, { args, reply }) => {
    try {
        const amount = parseFloat(args[0]);
        const fromCur = (args[1] || 'USD').toUpperCase();
        const toCur = (args[2] || 'PKR').toUpperCase();
        if (isNaN(amount)) return reply('ℹ️ Usage: `.currency 100 usd pkr`');
        const res = await axios.get(`https://open.er-api.com/v6/latest/${fromCur}`, { timeout: 15000 });
        const rate = res.data?.rates?.[toCur];
        if (!rate) return reply(`❌ Currency code \`${fromCur}\` ya \`${toCur}\` invalid hai.`);
        const converted = (amount * rate).toFixed(2);
        return reply(`💱 *Live Exchange Rate*\n\n*${amount} ${fromCur}* = *${converted} ${toCur}*\n_(1 ${fromCur} = ${rate.toFixed(2)} ${toCur})_`);
    } catch (e) {
        return reply(`❌ Currency error: ${e.message}`);
    }
});

cmd({
    pattern: 'cricket',
    alias: ['score', 'cric'],
    desc: 'Live cricket match scores & updates',
    category: 'utility',
    react: '🏏',
    filename: __filename
}, async (conn, mek, m, { reply }) => {
    try {
        const res = await axios.get('https://static.cricinfo.com/rss/livescores.xml', { timeout: 15000 });
        const xml = String(res.data || '');
        const items = [...xml.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/gi)]
            .map(m => m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim())
            .filter(Boolean);
        if (!items.length) return reply('🏏 Abhi koi live cricket match score available nahi hai.');
        return reply(`🏏 *Live Cricket Scores*\n\n${items.slice(0, 10).map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\n> *${config.BOT_NAME}*`);
    } catch (e) {
        return reply(`❌ Cricket score error: ${e.message}`);
    }
});
