const { cmd } = require("../command");
const { downloadContentFromMessage } = require("../lib/baileys");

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
    quoted?.message ||
    null;

  if (!raw && quoted) {
    if (quoted.imageMessage || quoted.videoMessage || quoted.audioMessage) {
      raw = quoted;
    } else if (quoted.mimetype && quoted.url) {
      if (quoted.mimetype.startsWith("image/")) raw = { imageMessage: quoted };
      else if (quoted.mimetype.startsWith("video/")) raw = { videoMessage: quoted };
      else if (quoted.mimetype.startsWith("audio/")) raw = { audioMessage: quoted };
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
  pattern: "vv2",
  alias: ["wah", "ohh", "oho", "🙂", "nice", "ok"],
  desc: "Owner Only - retrieve quoted view-once message to your DM",
  category: "owner",
  filename: __filename
}, async (client, message, match, { from, isCreator }) => {
  try {
    if (!isCreator) return;

    const qMsg = extractRawQuoted(message, match, match?.quoted);
    if (!qMsg) {
      return await client.sendMessage(from, {
        text: "*🍁 Please reply to a view once message!*"
      }, { quoted: message });
    }

    const imgMsg = qMsg.imageMessage;
    const vidMsg = qMsg.videoMessage;
    const audMsg = qMsg.audioMessage;

    if (!imgMsg && !vidMsg && !audMsg) {
      return await client.sendMessage(from, {
        text: "❌ Only image, video, and audio messages are supported"
      }, { quoted: message });
    }

    const mediaType = imgMsg ? "image" : vidMsg ? "video" : "audio";
    const mediaObj = imgMsg || vidMsg || audMsg;

    if (!mediaObj.url && !mediaObj.directPath) {
      return await client.sendMessage(from, {
        text: "❌ WhatsApp ne is view-once ka media link strip/expire kar diya hai (bot chalne ke baad aane wale naye view-once par `.vv2` chalega)."
      }, { quoted: message });
    }

    const buffer = await downloadToBuffer(mediaObj, mediaType);

    let messageContent = {};
    if (mediaType === "image") {
      messageContent = {
        image: buffer,
        caption: mediaObj.caption || "",
        mimetype: mediaObj.mimetype || "image/jpeg"
      };
    } else if (mediaType === "video") {
      messageContent = {
        video: buffer,
        caption: mediaObj.caption || "",
        mimetype: mediaObj.mimetype || "video/mp4"
      };
    } else {
      messageContent = {
        audio: buffer,
        mimetype: mediaObj.mimetype || "audio/mp4",
        ptt: Boolean(mediaObj.ptt)
      };
    }

    await client.sendMessage(match.sender, messageContent, { quoted: message });
  } catch (error) {
    console.error("vv2 Error:", error);
    await client.sendMessage(from, {
      text: "❌ Error fetching vv message:\n" + error.message
    }, { quoted: message });
  }
});