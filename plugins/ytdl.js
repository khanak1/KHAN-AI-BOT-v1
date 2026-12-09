const { cmd } = require('../command');
const yts = require('yt-search');
const { downloadYoutube, extractYoutubeId } = require('../lib/media-dl');

function normalizeYoutubeQuery(input) {
    const id = extractYoutubeId(input);
    return id ? `https://www.youtube.com/watch?v=${id}` : input;
}

cmd({
    pattern: "yt",
    alias: ["youtube", "ytv", "ytdl", "video"],
    desc: "Download YouTube video (MP4) from URL or search query",
    react: "🎥",
    category: "download",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("*Please provide a YouTube URL or video name.*\n\nExample: `.yt Tum hi ho`");

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        const query = normalizeYoutubeQuery(q.trim());
        const search = await yts(query);
        const video = search.videos?.[0];
        if (!video) return reply("❌ No matching YouTube video found.");

        const infoMsg = `╭━━━〔 *ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 YOUTUBE* 〕━━━┈⊷
┃ 🎬 *Title:* ${video.title}
┃ ⏱ *Duration:* ${video.timestamp}
┃ 👀 *Views:* ${video.views}
┃ 🔗 *Link:* ${video.url}
╰━━━━━━━━━━━━━━━━━━┈⊷
⬇️ _Downloading video, please wait..._`;
        await conn.sendMessage(from, { image: { url: video.thumbnail }, caption: infoMsg }, { quoted: mek });

        const dl = await downloadYoutube(video.url, 'mp4');
        const mediaSource = dl.buffer ? dl.buffer : { url: dl.url };

        await conn.sendMessage(from, {
            video: mediaSource,
            mimetype: "video/mp4",
            caption: `🎬 *${video.title}*\n\n> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`
        }, { quoted: mek });

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error("YT Video Error:", e.message);
        reply(`❌ YouTube download failed: ${e.message}`);
    }
});

cmd({
    pattern: "yta",
    alias: ["son", "play4"],
    desc: "Download YouTube audio (MP3) from URL or search query",
    react: "🎵",
    category: "download",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("*Need a YouTube URL or song name!*");

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        const query = normalizeYoutubeQuery(q.trim());
        const search = await yts(query);
        const video = search.videos?.[0];
        if (!video) return reply("❌ No matching YouTube track found.");

        const dl = await downloadYoutube(video.url, 'mp3');
        const mediaSource = dl.buffer ? dl.buffer : { url: dl.url };
        const mime = dl.mimetype || "audio/mpeg";
        const ext = mime.includes("mp4") ? "m4a" : "mp3";

        await conn.sendMessage(from, {
            audio: mediaSource,
            mimetype: mime,
            ptt: false
        }, { quoted: mek });

        await conn.sendMessage(from, {
            document: mediaSource,
            mimetype: mime,
            fileName: `${video.title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'audio'}.${ext}`,
            caption: `🎵 *${video.title}*\n> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`
        }, { quoted: mek });

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error("YT Audio Error:", e.message);
        reply(`❌ YouTube audio download failed: ${e.message}`);
    }
});
