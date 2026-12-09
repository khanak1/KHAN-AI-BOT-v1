const { cmd } = require('../command');
const { downloadYoutube, searchYoutube } = require('../lib/media-dl');

cmd({
    pattern: "play3",
    alias: ["audio2", "song2", "ytsong"],
    react: "🎶",
    desc: "Download Youtube song",
    category: "main",
    use: '.play3 < Yt url or Name >',
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return await reply("Please give me Yt url or Name");

        const video = await searchYoutube(q);
        if (!video) return reply("Results not found!");

        const dl = await downloadYoutube(video.url, 'mp3');
        const mediaSource = dl.buffer ? dl.buffer : { url: dl.url };
        const mime = dl.mimetype || "audio/mpeg";
        const ext = mime.includes("mp4") ? "m4a" : "mp3";

        let ytmsg = `╭━━━〔 *ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭* 〕━━━┈⊷
┃▸┃๏ *MUSIC DOWNLOADER*
╭━━❐━⪼
┇๏ *Title* -  ${video.title}
${video.timestamp ? `┇๏ *Duration* - ${video.timestamp}\n` : ''}${video.views ? `┇๏ *Views* -  ${video.views}\n` : ''}┇๏ *Author* -  ${video.author || 'YouTube'}
┇๏ *Link* -  ${video.url}
╰━━❑━⪼
> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ♡*`;

        if (video.thumbnail) {
            await conn.sendMessage(from, {
                image: { url: video.thumbnail },
                caption: ytmsg
            }, { quoted: mek });
        }

        await conn.sendMessage(from, {
            audio: mediaSource,
            mimetype: mime,
            ptt: false
        }, { quoted: mek });

        await conn.sendMessage(from, {
            document: mediaSource,
            mimetype: mime,
            fileName: `${video.title.replace(/[^a-zA-Z0-9]/g, '_')}.${ext}`,
            caption: `> *© Powered By ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 ♡*`
        }, { quoted: mek });

    } catch (e) {
        console.error(e);
        reply("Error processing request: " + e.message);
    }
});
