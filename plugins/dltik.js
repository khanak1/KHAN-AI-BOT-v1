const { cmd } = require("../command");
const { downloadTiktok } = require("../lib/media-dl");

cmd({
  pattern: "tiktok2",
  alias: ["tt2", "tiktokdl2", "ttdown2", "tiktokvid2"],
  desc: "Download videos or images from TikTok.",
  react: "✅",
  category: "tools",
  filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {
  try {
    const url = args[0];
    if (!url || !url.startsWith("http")) {
      return reply("Please provide a valid TikTok link.\n\n*Usage Example:*\n\n.tt2 <TikTok video URL>");
    }

    const res = await downloadTiktok(url);
    const caption = `🎵 *TikTok Downloader* 🎵\n\n` +
      `👤 *User:* ${res.author}${res.username ? ` (@${res.username})` : ''}\n` +
      `📖 *Title:* ${res.title}\n` +
      `👍 *Likes:* ${res.likes} | 💬 *Comments:* ${res.comments} | 🔁 *Shares:* ${res.shares}\n\n` +
      `> © ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭`;

    if (res.images && res.images.length > 0 && !res.video && !res.buffer) {
      for (const [i, imgUrl] of res.images.slice(0, 10).entries()) {
        await conn.sendMessage(from, {
          image: { url: imgUrl },
          caption: `*💜 Image:* ${i + 1}\n\n${caption}`
        }, { quoted: mek });
      }
      return;
    }

    const mediaSource = res.buffer ? res.buffer : { url: res.video };
    await conn.sendMessage(from, {
      video: mediaSource,
      caption
    }, { quoted: mek });
  } catch (err) {
    console.error("ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 Error in TikTok2 command:", err.message);
    reply(`❌ TikTok download failed: ${err.message}`);
  }
});
