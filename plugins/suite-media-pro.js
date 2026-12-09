const fs = require('fs');
const os = require('os');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');
const { execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);
const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const config = require('../config');
const { cmd } = require('../command');

let FFMPEG_BIN = 'ffmpeg';
try {
    const installer = require('@ffmpeg-installer/ffmpeg');
    if (installer?.path) FFMPEG_BIN = installer.path;
} catch (_) {}

async function downloadQuotedMedia(mek, allowedTypes) {
    const ctx = mek.message?.extendedTextMessage?.contextInfo;
    const raw = ctx?.quotedMessage || mek.message;
    const inner = raw?.ephemeralMessage?.message || raw?.viewOnceMessage?.message || raw?.viewOnceMessageV2?.message || raw;
    for (const t of allowedTypes) {
        if (inner?.[t]) {
            const mediaType = t.replace('Message', '');
            const stream = await downloadContentFromMessage(inner[t], mediaType);
            let buf = Buffer.from([]);
            for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
            return { buffer: buf, type: t, obj: inner[t] };
        }
    }
    return null;
}

async function runFfmpeg(inputBuf, inExt, outExt, argsList) {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const inFile = path.join(os.tmpdir(), `khan_in_${id}.${inExt}`);
    const outFile = path.join(os.tmpdir(), `khan_out_${id}.${outExt}`);
    fs.writeFileSync(inFile, inputBuf);
    try {
        await execFileAsync(FFMPEG_BIN, ['-y', '-i', inFile, ...argsList, outFile], { timeout: 45000 });
        return fs.readFileSync(outFile);
    } finally {
        try { if (fs.existsSync(inFile)) fs.unlinkSync(inFile); } catch (_) {}
        try { if (fs.existsSync(outFile)) fs.unlinkSync(outFile); } catch (_) {}
    }
}

// 1. .take <pack> | <author> — Steal/Rebrand Sticker
cmd({
    pattern: 'take',
    alias: ['steal', 'wm'],
    desc: 'Change sticker pack & author name (Usage: .take Pack | Author)',
    category: 'media',
    react: '🏷️',
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['stickerMessage', 'imageMessage']);
        if (!media) return reply('❌ Kisi sticker ya image par reply karke `.take Pack | Author` likhein.');
        const [pack, author] = q && q.includes('|')
            ? q.split('|').map(s => s.trim())
            : [q || config.BOT_NAME, config.OWNER_NAME];

        const sticker = new Sticker(media.buffer, {
            pack: pack || config.BOT_NAME,
            author: author || config.OWNER_NAME,
            type: StickerTypes.FULL,
            quality: 70
        });
        const buf = await sticker.toBuffer();
        await conn.sendMessage(from, { sticker: buf }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Sticker rebrand error: ${e.message}`);
    }
});

// 2. .toimg — Sticker to PNG Image
cmd({
    pattern: 'toimg',
    alias: ['topng', 's2img'],
    desc: 'Convert replied sticker to PNG image',
    category: 'media',
    react: '🖼️',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['stickerMessage']);
        if (!media) return reply('❌ Kisi sticker par reply karke `.toimg` likhein.');
        const out = await runFfmpeg(media.buffer, 'webp', 'png', ['-frames:v', '1']);
        await conn.sendMessage(from, { image: out, caption: `🖼️ *Converted by ${config.BOT_NAME}*` }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Sticker to image error: ${e.message}`);
    }
});

// 3. .togif — Video/Sticker to GIF Playback MP4
cmd({
    pattern: 'togif',
    alias: ['tovideo'],
    desc: 'Convert replied video or animated sticker to GIF',
    category: 'media',
    react: '🎞️',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['videoMessage', 'stickerMessage']);
        if (!media) return reply('❌ Kisi video ya sticker par reply karke `.togif` likhein.');
        const ext = media.type === 'videoMessage' ? 'mp4' : 'webp';
        const out = await runFfmpeg(media.buffer, ext, 'mp4', ['-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']);
        await conn.sendMessage(from, { video: out, gifPlayback: true, caption: `🎞️ *GIF by ${config.BOT_NAME}*` }, { quoted: mek });
    } catch (e) {
        return reply(`❌ GIF conversion error: ${e.message}`);
    }
});

// 4. .tomp3 — Video to MP3 Audio
cmd({
    pattern: 'tomp3',
    alias: ['toaudio'],
    desc: 'Extract MP3 audio from replied video',
    category: 'media',
    react: '🎵',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['videoMessage', 'audioMessage']);
        if (!media) return reply('❌ Kisi video ya audio par reply karke `.tomp3` likhein.');
        const ext = media.type === 'videoMessage' ? 'mp4' : 'ogg';
        const out = await runFfmpeg(media.buffer, ext, 'mp3', ['-vn', '-acodec', 'libmp3lame', '-b:a', '192k']);
        await conn.sendMessage(from, { audio: out, mimetype: 'audio/mpeg', ptt: false }, { quoted: mek });
    } catch (e) {
        return reply(`❌ MP3 conversion error: ${e.message}`);
    }
});

// 5. .tovn — Audio/Video to WhatsApp Voice Note (PTT)
cmd({
    pattern: 'tovn',
    alias: ['toptt', 'tovoice'],
    desc: 'Convert replied audio or video into a WhatsApp Voice Note',
    category: 'media',
    react: '🎙️',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['audioMessage', 'videoMessage']);
        if (!media) return reply('❌ Kisi audio ya video par reply karke `.tovn` likhein.');
        const ext = media.type === 'videoMessage' ? 'mp4' : 'mp3';
        const out = await runFfmpeg(media.buffer, ext, 'ogg', ['-vn', '-c:a', 'libopus', '-b:a', '64k']);
        await conn.sendMessage(from, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Voice note error: ${e.message}`);
    }
});

// 6. Audio Effects: .bass, .slow, .robot, .nightcore
const audioEffects = [
    { pattern: 'bass', desc: 'Add heavy bass boost to audio', filter: 'equalizer=f=94:width_type=o:width=2:g=18' },
    { pattern: 'slow', desc: 'Slowed + reverb style audio', filter: 'asetrate=44100*0.8,aresample=44100,atempo=1.0' },
    { pattern: 'robot', desc: 'Robotic voice effect', filter: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75" },
    { pattern: 'nightcore', desc: 'Fast & pitched nightcore audio', filter: 'asetrate=44100*1.25,aresample=44100,atempo=1.0' }
];

for (const fx of audioEffects) {
    cmd({
        pattern: fx.pattern,
        desc: fx.desc,
        category: 'media',
        react: '🎧',
        filename: __filename
    }, async (conn, mek, m, { from, reply }) => {
        try {
            const media = await downloadQuotedMedia(mek, ['audioMessage', 'videoMessage']);
            if (!media) return reply(`❌ Kisi audio ya voice note par reply karke \`.${fx.pattern}\` likhein.`);
            const ext = media.type === 'videoMessage' ? 'mp4' : 'ogg';
            const out = await runFfmpeg(media.buffer, ext, 'mp3', ['-vn', '-af', fx.filter, '-acodec', 'libmp3lame', '-b:a', '192k']);
            await conn.sendMessage(from, { audio: out, mimetype: 'audio/mpeg', ptt: false }, { quoted: mek });
        } catch (e) {
            return reply(`❌ Audio effect error: ${e.message}`);
        }
    });
}

// 7. Image Effects: .blur, .circle, .crop, .remini/.hd
cmd({
    pattern: 'blur',
    desc: 'Apply smooth blur to replied image',
    category: 'media',
    react: '🌫️',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['imageMessage']);
        if (!media) return reply('❌ Kisi photo par reply karke `.blur` likhein.');
        const out = await runFfmpeg(media.buffer, 'jpg', 'png', ['-vf', 'boxblur=10:2']);
        await conn.sendMessage(from, { image: out, caption: `🌫️ *Blurred by ${config.BOT_NAME}*` }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Blur error: ${e.message}`);
    }
});

cmd({
    pattern: 'crop',
    desc: 'Center square crop replied image (1:1 DP ready)',
    category: 'media',
    react: '✂️',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['imageMessage']);
        if (!media) return reply('❌ Kisi photo par reply karke `.crop` likhein.');
        const out = await runFfmpeg(media.buffer, 'jpg', 'png', ['-vf', "crop='min(iw,ih)':'min(iw,ih)'"]);
        await conn.sendMessage(from, { image: out, caption: `✂️ *Square Cropped by ${config.BOT_NAME}*` }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Crop error: ${e.message}`);
    }
});

cmd({
    pattern: 'circle',
    alias: ['rounddp'],
    desc: 'Convert replied image into a circular transparent PNG',
    category: 'media',
    react: '⭕',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['imageMessage']);
        if (!media) return reply('❌ Kisi photo par reply karke `.circle` likhein.');
        const vf = "crop='min(iw,ih)':'min(iw,ih)',scale=512:512,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(hypot(X-W/2,Y-H/2),W/2),255,0)'";
        const out = await runFfmpeg(media.buffer, 'jpg', 'png', ['-vf', vf]);
        await conn.sendMessage(from, { image: out, caption: `⭕ *Circular DP by ${config.BOT_NAME}*` }, { quoted: mek });
    } catch (e) {
        return reply(`❌ Circle error: ${e.message}`);
    }
});

cmd({
    pattern: 'remini',
    alias: ['hd', 'enhance', 'upscale'],
    desc: 'Upscale & sharpen replied image to crisp HD quality',
    category: 'media',
    react: '✨',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['imageMessage']);
        if (!media) return reply('❌ Kisi photo par reply karke `.remini` ya `.hd` likhein.');
        const out = await runFfmpeg(media.buffer, 'jpg', 'png', [
            '-vf', 'scale=iw*2:ih*2:flags=lanczos,unsharp=5:5:1.15:5:5:0.0,eq=contrast=1.06:saturation=1.08'
        ]);
        await conn.sendMessage(from, { image: out, caption: `✨ *HD Enhanced by ${config.BOT_NAME}*` }, { quoted: mek });
    } catch (e) {
        return reply(`❌ HD enhance error: ${e.message}`);
    }
});

cmd({
    pattern: 'removebg',
    alias: ['rmbg', 'nobg'],
    desc: 'Remove background from replied image (works 100% locally without any API key!)',
    category: 'media',
    react: '🪄',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await downloadQuotedMedia(mek, ['imageMessage']);
        if (!media) return reply('❌ Kisi photo par reply karke `.removebg` likhein.');
        const apiKey = process.env.REMOVEBG_API_KEY || config.REMOVEBG_API_KEY || '';
        let outBuffer = null;

        if (apiKey) {
            const form = new FormData();
            form.append('size', 'auto');
            form.append('image_file', media.buffer, { filename: 'image.jpg', contentType: 'image/jpeg' });
            const res = await axios.post('https://api.remove.bg/v1.0/removebg', form, {
                headers: { ...form.getHeaders(), 'X-Api-Key': apiKey },
                responseType: 'arraybuffer',
                timeout: 30000
            });
            outBuffer = Buffer.from(res.data);
        } else {
            // 100% Free Local AI Background Removal (Zero API Key Required!)
            const { removeBackground } = require('@imgly/background-removal-node');
            const blobInput = new Blob([media.buffer], { type: 'image/jpeg' });
            const resultBlob = await removeBackground(blobInput);
            outBuffer = Buffer.from(await resultBlob.arrayBuffer());
        }

        await conn.sendMessage(from, {
            document: outBuffer,
            mimetype: 'image/png',
            fileName: 'no-bg.png',
            caption: `🪄 *Background Removed by ${config.BOT_NAME}*`
        }, { quoted: mek });
    } catch (e) {
        return reply(`❌ RemoveBG error: ${e.response?.statusText || e.message}`);
    }
});
