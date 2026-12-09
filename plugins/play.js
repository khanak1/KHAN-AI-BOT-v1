const { cmd } = require('../command');
const yts = require('yt-search');
const { downloadYoutube } = require('../lib/media-dl');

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
        const search = await yts(q);
        const data = search.videos?.[0];
        if (!data) return reply("❌ No matching results found.");

        const desc = `╭━━━〔 *⎈ ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ⎈* 〕━━━┈⊷
┃▸┃๏ *MUSIC DOWNLOADER*
┃▸ *Title:* ${data.title}
┃▸ *Duration:* ${data.timestamp}
┃▸ *Views:* ${data.views}
┃▸ *Link:* ${data.url}
╰━━━━━━━━━━━━━━━⪼
> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`;
        await conn.sendMessage(from, { image: { url: data.thumbnail }, caption: desc }, { quoted: mek });

        const dl = await downloadYoutube(data.url, 'mp3');
        await conn.sendMessage(from, { audio: { url: dl.url }, mimetype: "audio/mpeg" }, { quoted: mek });
        await conn.sendMessage(from, { document: { url: dl.url }, mimetype: "audio/mpeg", fileName: `${data.title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'song'}.mp3`, caption: "© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭" }, { quoted: mek });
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
        const search = await yts(q);
        const data = search.videos?.[0];
        if (!data) return reply("❌ No matching results found.");

        const des = `╭━━━〔 *⎈ ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ⎈* 〕━━━┈⊷
┃▸┃๏ *VIDEO DOWNLOADER*
┃▸ *Title:* ${data.title}
┃▸ *Duration:* ${data.timestamp}
┃▸ *Views:* ${data.views}
┃▸ *Link:* ${data.url}
╰━━━━━━━━━━━━━━━⪼
> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`;
        await conn.sendMessage(from, { image: { url: data.thumbnail }, caption: des }, { quoted: mek });

        const dl = await downloadYoutube(data.url, 'mp4');
        await conn.sendMessage(from, { video: { url: dl.url }, mimetype: "video/mp4" }, { quoted: mek });
        await conn.sendMessage(from, { document: { url: dl.url }, mimetype: "video/mp4", fileName: `${data.title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'video'}.mp4`, caption: "© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭" }, { quoted: mek });
    } catch (e) {
        reply(`❌ ${e.message}`);
    }
});
