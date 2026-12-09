const { cmd } = require('../command');
const { downloadYoutube, searchYoutube } = require('../lib/media-dl');

cmd({
    pattern: "play2",
    alias: ["ytmp3", "audio"],
    desc: "download songs",
    category: "download",
    react: "🎵",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("*Please provide a link or a name 🔎...*");
        const data = await searchYoutube(q);
        if (!data) return reply("❌ No matching results found.");

        const desc = `╭━━━〔 *⎈ ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ⎈* 〕━━━┈⊷
┃▸┃๏ *MUSIC DOWNLOADER*
┃▸ *Title:* ${data.title}
${data.timestamp ? `┃▸ *Duration:* ${data.timestamp}\n` : ''}${data.views ? `┃▸ *Views:* ${data.views}\n` : ''}┃▸ *Link:* ${data.url}
╰━━━━━━━━━━━━━━━⪼
> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`;
        await conn.sendMessage(from, { image: { url: data.thumbnail }, caption: desc }, { quoted: mek });

        const dl = await downloadYoutube(data.url, 'mp3');
        const mediaSource = dl.buffer ? dl.buffer : { url: dl.url };
        const mime = dl.mimetype || "audio/mpeg";
        const ext = mime.includes("mp4") ? "m4a" : "mp3";

        await conn.sendMessage(from, { audio: mediaSource, mimetype: mime }, { quoted: mek });
        await conn.sendMessage(from, { document: mediaSource, mimetype: mime, fileName: `${data.title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'song'}.${ext}`, caption: "© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭" }, { quoted: mek });
    } catch (e) {
        reply(`❌ ${e.message}`);
    }
});

cmd({
    pattern: "darama",
    alias: ["video2", "ytmp4"],
    desc: "download video",
    category: "download",
    react: "🎥",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("*Please provide a link or a name 🔎...*");
        const data = await searchYoutube(q);
        if (!data) return reply("❌ No matching results found.");

        const des = `╭━━━〔 *⎈ ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ⎈* 〕━━━┈⊷
┃▸┃๏ *VIDEO DOWNLOADER*
┃▸ *Title:* ${data.title}
${data.timestamp ? `┃▸ *Duration:* ${data.timestamp}\n` : ''}${data.views ? `┃▸ *Views:* ${data.views}\n` : ''}┃▸ *Link:* ${data.url}
╰━━━━━━━━━━━━━━━⪼
> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`;
        await conn.sendMessage(from, { image: { url: data.thumbnail }, caption: des }, { quoted: mek });

        const dl = await downloadYoutube(data.url, 'mp4');
        const mediaSource = dl.buffer ? dl.buffer : { url: dl.url };

        await conn.sendMessage(from, { video: mediaSource, mimetype: "video/mp4" }, { quoted: mek });
        await conn.sendMessage(from, { document: mediaSource, mimetype: "video/mp4", fileName: `${data.title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'video'}.mp4`, caption: "© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭" }, { quoted: mek });
    } catch (e) {
        reply(`❌ ${e.message}`);
    }
});
