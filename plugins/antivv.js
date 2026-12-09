const config = require('../config');
const { cmd } = require('../command');
const { downloadContentFromMessage } = require('../lib/baileys');

function extractRawQuoted(mek, m, quoted) {
    const stanzaId =
        m?.msg?.contextInfo?.stanzaId ||
        mek?.message?.extendedTextMessage?.contextInfo?.stanzaId ||
        null;

    if (stanzaId && global.__viewOnceCache?.has(stanzaId)) {
        const cached = global.__viewOnceCache.get(stanzaId);
        if (cached?.vvInner) return cached.vvInner;
    }

    let raw =
        m?.msg?.contextInfo?.quotedMessage ||
        mek?.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
        mek?.message?.conversation?.contextInfo?.quotedMessage ||
        quoted?.message ||
        null;

    if (!raw && quoted) {
        if (quoted.imageMessage || quoted.videoMessage || quoted.audioMessage) {
            raw = quoted;
        } else if (quoted.mimetype && quoted.url) {
            if (quoted.mimetype.startsWith('image/')) raw = { imageMessage: quoted };
            else if (quoted.mimetype.startsWith('video/')) raw = { videoMessage: quoted };
            else if (quoted.mimetype.startsWith('audio/')) raw = { audioMessage: quoted };
        }
    }

    if (raw?.ephemeralMessage?.message) raw = raw.ephemeralMessage.message;
    if (raw?.viewOnceMessage?.message) raw = raw.viewOnceMessage.message;
    if (raw?.viewOnceMessageV2?.message) raw = raw.viewOnceMessageV2.message;
    if (raw?.viewOnceMessageV2Extension?.message) raw = raw.viewOnceMessageV2Extension.message;

    return raw;
}

async function downloadToBuffer(mediaObj, type) {
    const stream = await downloadContentFromMessage(mediaObj, type);
    const chunks = [];
    for await (const chunk of stream) {
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

cmd({
    pattern: "vv",
    alias: ["viewonce"],
    desc: "Unlock view-once image, video, or audio",
    category: "extra",
    react: "👁️",
    filename: __filename
},
async (conn, mek, m, { from, quoted, reply }) => {
    try {
        const pushname = m.pushName || "there";

        const qMsg = extractRawQuoted(mek, m, quoted);
        if (!qMsg) {
            return reply("❌ Reply to a *view-once image, video, or voice note*.");
        }

        const imgMsg = qMsg.imageMessage;
        const vidMsg = qMsg.videoMessage;
        const audMsg = qMsg.audioMessage;

        if (!imgMsg && !vidMsg && !audMsg) {
            return reply("❌ That message is not a view-once image, video, or audio.");
        }

        const mediaType = imgMsg ? "image" : vidMsg ? "video" : "audio";
        const mediaObj = imgMsg || vidMsg || audMsg;

        if (!mediaObj.url && !mediaObj.directPath) {
            return reply("❌ WhatsApp ne is view-once ka media link strip/expire kar diya hai (bot chalne ke baad aane wale naye view-once par `.vv` chalega).");
        }

        const buffer = await downloadToBuffer(mediaObj, mediaType);

        if (!buffer || buffer.length === 0) {
            return reply("❌ Failed to download view-once media (empty buffer).");
        }

        const origCaption = mediaObj.caption ? `\n📝 ${mediaObj.caption}` : "";
        const caption = `✨ *VIEW-ONCE UNLOCKED*\n👤 Requested by: ${pushname}${origCaption}\n⚡ ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭`;

        const mediaMsg =
            mediaType === "image"
                ? { image: buffer, caption }
                : mediaType === "video"
                    ? { video: buffer, caption }
                    : { audio: buffer, mimetype: mediaObj.mimetype || "audio/mp4", ptt: Boolean(mediaObj.ptt) };

        await conn.sendMessage(from, mediaMsg, { quoted: mek });
    } catch (error) {
        console.error("VV Error:", error);
        reply(`❌ View-once error:\n${error.message}`);
    }
});