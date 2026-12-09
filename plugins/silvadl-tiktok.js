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
        if (!/tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com/i.test(q)) return reply("Invalid TikTok link.");

        reply("⏳ Downloading TikTok video, please wait...");

        const res = await downloadTiktok(q.trim());
        const caption = `🎵 *TikTok Video* 🎵\n\n` +
                        `👤 *User:* ${res.author}${res.username ? ` (@${res.username})` : ''}\n` +
                        `📖 *Title:* ${res.title}\n` +
                        `👍 *Likes:* ${res.likes} | 💬 *Comments:* ${res.comments} | 🔁 *Shares:* ${res.shares}\n\n` +
                        `> *© ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭*`;

        if (res.images && res.images.length > 0 && !res.video && !res.buffer) {
            for (const [i, imgUrl] of res.images.slice(0, 10).entries()) {
                await conn.sendMessage(from, {
                    image: { url: imgUrl },
                    caption: i === 0 ? caption : ''
                }, { quoted: mek });
            }
            return;
        }

        const mediaSource = res.buffer ? res.buffer : { url: res.video };
        await conn.sendMessage(from, {
            video: mediaSource,
            caption
        }, { quoted: mek });

    } catch (e) {
        console.error("Error in TikTok downloader command:", e.message);
        reply(`❌ TikTok download failed: ${e.message}`);
    }
});
