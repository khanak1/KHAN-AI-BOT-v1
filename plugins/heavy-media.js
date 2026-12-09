const fs = require('fs');
const path = require('path');
const os = require('os');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const { cmd } = require('../command');
const config = require('../config');

try {
    ffmpeg.setFfmpegPath(ffmpegInstaller.path);
} catch (_) {}

function tmpFile(ext) {
    return path.join(os.tmpdir(), `khan_media_${Date.now()}_${Math.floor(Math.random() * 10000)}.${ext}`);
}

function safeUnlink(...files) {
    for (const f of files) {
        try { if (f && fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
    }
}

function escapeDrawtext(str) {
    return String(str || '')
        .replace(/\\/g, '\\\\')
        .replace(/:/g, '\\:')
        .replace(/'/g, "\\'")
        .replace(/%/g, '\\%')
        .replace(/\n/g, ' ');
}

function getQuotedMediaType(quoted) {
    if (!quoted) return '';
    const t = String(quoted.type || quoted.mtype || '');
    if (t.includes('video')) return 'video';
    if (t.includes('image')) return 'image';
    if (t.includes('audio')) return 'audio';
    return '';
}

function parseSeconds(str) {
    const s = String(str || '').trim();
    if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
    const parts = s.split(':').map(Number);
    if (parts.some(isNaN)) return NaN;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return NaN;
}

function probeDuration(filePath) {
    return new Promise((resolve) => {
        ffmpeg.ffprobe(filePath, (err, meta) => {
            if (err || !meta?.format?.duration) return resolve(0);
            resolve(Number(meta.format.duration) || 0);
        });
    });
}

// ==================== 1. TRIM (VIDEO / AUDIO CUTTER) ====================
cmd({
    pattern: "trim",
    alias: ["cut", "cutvideo", "cutaudio"],
    desc: "Trim video or audio to exact timestamps (e.g. .trim 0:10 0:40)",
    category: "media",
    react: "✂️",
    filename: __filename
}, async (conn, mek, m, { from, q, quoted, reply }) => {
    const mtype = getQuotedMediaType(quoted);
    if (mtype !== 'video' && mtype !== 'audio') {
        return reply('📌 Kisi *video* ya *audio* par reply kar ke likhein:\n`.trim 0:10 0:40` (start aur end time)');
    }
    const parts = (q || '').trim().split(/\s+/);
    const startSec = parseSeconds(parts[0]);
    const endSec = parseSeconds(parts[1]);
    if (isNaN(startSec) || isNaN(endSec) || endSec <= startSec) {
        return reply('❌ Sahi start aur end time dein! Example: `.trim 0:05 0:35`');
    }
    const duration = Math.min(endSec - startSec, 180);
    const inFile = tmpFile(mtype === 'video' ? 'mp4' : 'mp3');
    const outFile = tmpFile(mtype === 'video' ? 'mp4' : 'mp3');

    try {
        await reply('✂️ *Trimming media...*');
        const buf = await quoted.download();
        fs.writeFileSync(inFile, buf);

        await new Promise((resolve, reject) => {
            const proc = ffmpeg(inFile).setStartTime(startSec).setDuration(duration);
            if (mtype === 'video') {
                proc.outputOptions(['-c:v libx264', '-preset veryfast', '-crf 26', '-c:a aac', '-movflags +faststart']);
            } else {
                proc.audioCodec('libmp3lame');
            }
            proc.on('end', resolve).on('error', reject).save(outFile);
        });

        const outBuf = fs.readFileSync(outFile);
        if (mtype === 'video') {
            await conn.sendMessage(from, { video: outBuf, caption: `✂️ *Trimmed (${parts[0]} → ${parts[1]})*` }, { quoted: mek });
        } else {
            await conn.sendMessage(from, { audio: outBuf, mimetype: 'audio/mpeg' }, { quoted: mek });
        }
    } catch (e) {
        return reply('❌ Trim error: ' + e.message);
    } finally {
        safeUnlink(inFile, outFile);
    }
});

// ==================== 2. SPLITSTATUS (AUTO 30s WHATSAPP STATUS SPLITTER) ====================
cmd({
    pattern: "splitstatus",
    alias: ["statussplit", "split30"],
    desc: "Split a long video into exact 30-second WhatsApp Status parts",
    category: "media",
    react: "📲",
    filename: __filename
}, async (conn, mek, m, { from, quoted, reply }) => {
    if (getQuotedMediaType(quoted) !== 'video') {
        return reply('📌 Kisi lambi *video* par reply kar ke `.splitstatus` likhein—bot usay 30-30 second ke parts mein kaat dega.');
    }
    const inFile = tmpFile('mp4');
    const created = [inFile];

    try {
        const buf = await quoted.download();
        fs.writeFileSync(inFile, buf);

        const dur = await probeDuration(inFile);
        if (!dur || dur <= 30) {
            return reply('ℹ️ Yeh video pehle hi 30 seconds ya us se kam hai—seedha status par lag sakti hai!');
        }

        const totalParts = Math.min(Math.ceil(dur / 30), 8);
        await reply(`📲 *Status Splitter:* Video ${Math.round(dur)}s lambi hai. ${totalParts} parts (30s each) bana raha hoon...`);

        for (let i = 0; i < totalParts; i++) {
            const outPart = tmpFile('mp4');
            created.push(outPart);
            await new Promise((resolve, reject) => {
                ffmpeg(inFile)
                    .setStartTime(i * 30)
                    .setDuration(30)
                    .outputOptions(['-c:v libx264', '-preset veryfast', '-crf 26', '-c:a aac', '-movflags +faststart'])
                    .on('end', resolve)
                    .on('error', reject)
                    .save(outPart);
            });
            await conn.sendMessage(from, {
                video: fs.readFileSync(outPart),
                caption: `📲 *Status Part ${i + 1}/${totalParts}* — ${config.BOT_NAME}`
            }, { quoted: mek });
        }
    } catch (e) {
        return reply('❌ SplitStatus error: ' + e.message);
    } finally {
        safeUnlink(...created);
    }
});

// ==================== 3. COMPRESS (SMART VIDEO COMPRESSOR) ====================
cmd({
    pattern: "compress",
    alias: ["compressvid", "shrink"],
    desc: "Compress heavy video to smaller size with clean quality",
    category: "media",
    react: "🗜️",
    filename: __filename
}, async (conn, mek, m, { from, quoted, reply }) => {
    if (getQuotedMediaType(quoted) !== 'video') {
        return reply('📌 Kisi *video* par reply kar ke `.compress` likhein.');
    }
    const inFile = tmpFile('mp4');
    const outFile = tmpFile('mp4');

    try {
        await reply('🗜️ *Video compress ho rahi hai...*');
        const buf = await quoted.download();
        fs.writeFileSync(inFile, buf);
        const beforeMB = (buf.length / (1024 * 1024)).toFixed(2);

        await new Promise((resolve, reject) => {
            ffmpeg(inFile)
                .outputOptions([
                    '-vf scale=\'min(720,iw)\':-2',
                    '-c:v libx264',
                    '-preset veryfast',
                    '-crf 31',
                    '-c:a aac',
                    '-b:a 96k',
                    '-movflags +faststart'
                ])
                .on('end', resolve)
                .on('error', reject)
                .save(outFile);
        });

        const outBuf = fs.readFileSync(outFile);
        const afterMB = (outBuf.length / (1024 * 1024)).toFixed(2);
        await conn.sendMessage(from, {
            video: outBuf,
            caption: `🗜️ *Video Compressed!*\n📦 Before: ${beforeMB} MB → After: *${afterMB} MB*`
        }, { quoted: mek });
    } catch (e) {
        return reply('❌ Compress error: ' + e.message);
    } finally {
        safeUnlink(inFile, outFile);
    }
});

// ==================== 4. WATERMARK (PHOTO / VIDEO BRAND STAMP) ====================
cmd({
    pattern: "watermark",
    alias: ["wm"],
    desc: "Stamp custom text or bot brand watermark on replied photo/video",
    category: "media",
    react: "🏷️",
    filename: __filename
}, async (conn, mek, m, { from, q, quoted, reply }) => {
    const mtype = getQuotedMediaType(quoted);
    if (mtype !== 'image' && mtype !== 'video') {
        return reply('📌 Kisi *photo* ya *video* par reply kar ke `.watermark` (ya `.watermark Custom Text`) likhein.');
    }
    const wmText = escapeDrawtext((q || '').trim() || 'THE KHAN-AI');
    const ext = mtype === 'video' ? 'mp4' : 'jpg';
    const inFile = tmpFile(ext);
    const outFile = tmpFile(ext);

    try {
        const buf = await quoted.download();
        fs.writeFileSync(inFile, buf);

        const filter = `drawtext=text='${wmText}':fontcolor=white@0.85:fontsize=max(22\\,h/24):box=1:boxcolor=black@0.45:boxborderw=8:x=w-tw-20:y=h-th-20`;

        await new Promise((resolve, reject) => {
            const proc = ffmpeg(inFile).videoFilters(filter);
            if (mtype === 'video') {
                proc.outputOptions(['-c:v libx264', '-preset veryfast', '-crf 26', '-c:a copy', '-movflags +faststart']);
            }
            proc.on('end', resolve).on('error', reject).save(outFile);
        });

        const outBuf = fs.readFileSync(outFile);
        if (mtype === 'video') {
            await conn.sendMessage(from, { video: outBuf, caption: `🏷️ *Watermarked*` }, { quoted: mek });
        } else {
            await conn.sendMessage(from, { image: outBuf, caption: `🏷️ *Watermarked*` }, { quoted: mek });
        }
    } catch (e) {
        return reply('❌ Watermark error: ' + e.message);
    } finally {
        safeUnlink(inFile, outFile);
    }
});

// ==================== 5. REVERSE (VIDEO / AUDIO REVERSE) ====================
cmd({
    pattern: "reverse",
    alias: ["rev"],
    desc: "Reverse a replied video or audio",
    category: "media",
    react: "⏪",
    filename: __filename
}, async (conn, mek, m, { from, quoted, reply }) => {
    const mtype = getQuotedMediaType(quoted);
    if (mtype !== 'video' && mtype !== 'audio') {
        return reply('📌 Kisi *video* ya *audio* par reply kar ke `.reverse` likhein.');
    }
    const ext = mtype === 'video' ? 'mp4' : 'mp3';
    const inFile = tmpFile(ext);
    const outFile = tmpFile(ext);

    try {
        await reply('⏪ *Reversing media...*');
        fs.writeFileSync(inFile, await quoted.download());

        await new Promise((resolve, reject) => {
            const proc = ffmpeg(inFile);
            if (mtype === 'video') {
                proc.videoFilters('reverse').audioFilters('areverse')
                    .outputOptions(['-c:v libx264', '-preset veryfast', '-crf 27', '-movflags +faststart']);
            } else {
                proc.audioFilters('areverse').audioCodec('libmp3lame');
            }
            proc.on('end', resolve).on('error', reject).save(outFile);
        });

        const outBuf = fs.readFileSync(outFile);
        if (mtype === 'video') {
            await conn.sendMessage(from, { video: outBuf, caption: '⏪ *Reversed Video*' }, { quoted: mek });
        } else {
            await conn.sendMessage(from, { audio: outBuf, mimetype: 'audio/mpeg' }, { quoted: mek });
        }
    } catch (e) {
        return reply('❌ Reverse error: ' + e.message);
    } finally {
        safeUnlink(inFile, outFile);
    }
});

// ==================== 6. SPEED (FAST / SLOW-MOTION FX) ====================
cmd({
    pattern: "speed",
    alias: ["slowmo", "fastmo"],
    desc: "Change video/audio playback speed (0.5x to 2.0x)",
    category: "media",
    react: "⚡",
    filename: __filename
}, async (conn, mek, m, { from, command, q, quoted, reply }) => {
    const mtype = getQuotedMediaType(quoted);
    if (mtype !== 'video' && mtype !== 'audio') {
        return reply('📌 Kisi *video* ya *audio* par reply kar ke `.speed 2` (fast) ya `.speed 0.5` (slow-mo) likhein.');
    }
    let factor = parseFloat((q || '').trim());
    if (isNaN(factor)) {
        if (String(command).toLowerCase() === 'slowmo') factor = 0.5;
        else if (String(command).toLowerCase() === 'fastmo') factor = 1.75;
        else return reply('📌 Speed value dein (0.5 se 2.0 tak). Example: `.speed 1.5` ya `.speed 0.5`');
    }
    factor = Math.max(0.5, Math.min(2.0, factor));

    const ext = mtype === 'video' ? 'mp4' : 'mp3';
    const inFile = tmpFile(ext);
    const outFile = tmpFile(ext);

    try {
        await reply(`⚡ *Speed ${factor}x apply ho raha hai...*`);
        fs.writeFileSync(inFile, await quoted.download());

        await new Promise((resolve, reject) => {
            const proc = ffmpeg(inFile);
            if (mtype === 'video') {
                const pts = (1 / factor).toFixed(4);
                proc.videoFilters(`setpts=${pts}*PTS`).audioFilters(`atempo=${factor}`)
                    .outputOptions(['-c:v libx264', '-preset veryfast', '-crf 27', '-movflags +faststart']);
            } else {
                proc.audioFilters(`atempo=${factor}`).audioCodec('libmp3lame');
            }
            proc.on('end', resolve).on('error', reject).save(outFile);
        });

        const outBuf = fs.readFileSync(outFile);
        if (mtype === 'video') {
            await conn.sendMessage(from, { video: outBuf, caption: `⚡ *Speed: ${factor}x*` }, { quoted: mek });
        } else {
            await conn.sendMessage(from, { audio: outBuf, mimetype: 'audio/mpeg' }, { quoted: mek });
        }
    } catch (e) {
        return reply('❌ Speed FX error: ' + e.message);
    } finally {
        safeUnlink(inFile, outFile);
    }
});

// ==================== 7. MEME MAKER ====================
cmd({
    pattern: "meme",
    alias: ["smeme"],
    desc: "Add classic Top | Bottom meme text to a replied photo",
    category: "media",
    react: "😂",
    filename: __filename
}, async (conn, mek, m, { from, q, quoted, reply }) => {
    if (getQuotedMediaType(quoted) !== 'image') {
        return reply('📌 Kisi *photo* par reply kar ke likhein:\n`.meme Top Text | Bottom Text`');
    }
    const raw = (q || '').trim();
    if (!raw) return reply('📌 Usage: `.meme Jab Light Jaye | Aur Battery 2% Ho`');

    const [topRaw, botRaw = ''] = raw.split('|').map(s => s.trim());
    const top = escapeDrawtext(topRaw.toUpperCase());
    const bot = escapeDrawtext(botRaw.toUpperCase());

    const inFile = tmpFile('jpg');
    const outFile = tmpFile('jpg');

    try {
        fs.writeFileSync(inFile, await quoted.download());
        const filters = [];
        if (top) {
            filters.push(`drawtext=text='${top}':fontcolor=white:borderw=4:bordercolor=black:fontsize=max(32\\,h/11):x=(w-tw)/2:y=20`);
        }
        if (bot) {
            filters.push(`drawtext=text='${bot}':fontcolor=white:borderw=4:bordercolor=black:fontsize=max(32\\,h/11):x=(w-tw)/2:y=h-th-24`);
        }

        await new Promise((resolve, reject) => {
            ffmpeg(inFile).videoFilters(filters).on('end', resolve).on('error', reject).save(outFile);
        });

        await conn.sendMessage(from, { image: fs.readFileSync(outFile), caption: '😂 *Meme Ready!*' }, { quoted: mek });
    } catch (e) {
        return reply('❌ Meme error: ' + e.message);
    } finally {
        safeUnlink(inFile, outFile);
    }
});

// ==================== 8. TTP & ATTP (LOCAL NEON TEXT STICKERS — ZERO API) ====================
cmd({
    pattern: "ttp",
    alias: ["attp"],
    desc: "Convert text into a local styled/animated neon WhatsApp sticker",
    category: "media",
    react: "✨",
    filename: __filename
}, async (conn, mek, m, { from, command, q, reply }) => {
    const text = (q || '').trim();
    if (!text) return reply('📌 Usage: `.ttp Khan AI` ya `.attp Assalam o Alaikum`');

    const isAnim = String(command).toLowerCase() === 'attp';
    const outFile = tmpFile(isAnim ? 'webp' : 'png');

    // Wrap text cleanly for 512x512 canvas
    const words = text.slice(0, 60).split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
        if ((cur + ' ' + w).trim().length > 14) {
            if (cur) lines.push(cur);
            cur = w;
        } else {
            cur = (cur + ' ' + w).trim();
        }
    }
    if (cur) lines.push(cur);
    const wrapped = escapeDrawtext(lines.slice(0, 4).join('\n'));
    const fontSize = lines.length > 2 ? 48 : 64;

    try {
        if (isAnim) {
            // Animated color-shifting glowing sticker via FFmpeg
            await new Promise((resolve, reject) => {
                ffmpeg()
                    .input('color=c=0x0b0e17:s=512x512:d=2.4')
                    .inputFormat('lavfi')
                    .videoFilters([
                        `drawtext=text='${wrapped}':fontcolor=0x00ffff:borderw=5:bordercolor=0xff00aa:fontsize=${fontSize}:x=(w-tw)/2:y=(h-th)/2`,
                        'hue=H=2*PI*t/2.4'
                    ])
                    .outputOptions(['-vcodec libwebp', '-lossless 0', '-compression_level 4', '-q:v 65', '-loop 0', '-r 12', '-an'])
                    .on('end', resolve)
                    .on('error', reject)
                    .save(outFile);
            });
            await conn.sendMessage(from, { sticker: fs.readFileSync(outFile) }, { quoted: mek });
        } else {
            await new Promise((resolve, reject) => {
                ffmpeg()
                    .input('color=c=0x101422:s=512x512:d=1')
                    .inputFormat('lavfi')
                    .frames(1)
                    .videoFilters(`drawtext=text='${wrapped}':fontcolor=0xffd700:borderw=5:bordercolor=0x000000:fontsize=${fontSize}:x=(w-tw)/2:y=(h-th)/2`)
                    .on('end', resolve)
                    .on('error', reject)
                    .save(outFile);
            });
            const sticker = new Sticker(fs.readFileSync(outFile), {
                pack: config.BOT_NAME || 'THE KHAN-AI',
                author: config.OWNER_NAME || 'Afzaal Khan',
                type: StickerTypes.FULL,
                quality: 80
            });
            await conn.sendMessage(from, await sticker.toMessage(), { quoted: mek });
        }
    } catch (e) {
        return reply('❌ Sticker render error: ' + e.message);
    } finally {
        safeUnlink(outFile);
    }
});
