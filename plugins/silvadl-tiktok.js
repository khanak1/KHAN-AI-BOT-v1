const { cmd } = require('../command');
const { downloadTiktok } = require('../lib/media-dl');

cmd({
    pattern: "tiktok",
    alias: ["ttdl", "tt", "tiktokdl"],
    desc: "Download TikTok video without watermark",
    category: "downloader",
    react: "💥",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("Please provide a TikTok video link.");
        if (!q.includes("tiktok.com")) return reply("Invalid TikTok link.");

        reply("⏳ Downloading TikTok video, please wait...");

        const res = await downloadTiktok(q.trim());
        const caption = `🎵 *TikTok Video* 🎵\n\n` +
                        `👤 *User:* ${res.author}${res.username ? ` (@${res.username})` : ''}\n` +
                        `📖 *Title:* ${res.title}\n` +
                        `👍 *Likes:* ${res.likes} | 💬 *Comments:* ${res.comments} | 🔁 *Shares:* ${res.shares}\n\n` +
                        `> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`;

        await conn.sendMessage(from, {
            video: { url: res.video },
            caption
        }, { quoted: mek });

    } catch (e) {
        console.error("Error in TikTok downloader command:", e.message);
        reply(`❌ TikTok download failed: ${e.message}`);
    }
});
